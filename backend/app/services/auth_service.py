"""Authentication business logic: password hashing, HMAC OAuth state validation, and Google ID token verification."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import re
import secrets
import time
from threading import Lock
from typing import Dict, Optional, Tuple
from urllib.parse import urlencode, urlparse

import httpx
from fastapi import HTTPException, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.models.user import User
from app.security import issue_session_token

logger = logging.getLogger("ai_resume_builder.auth")

GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}
OAUTH_STATE_TTL_SECONDS = 600


class _OAuthStateReplayGuard:
    """In-memory single-use JTI tracker preventing OAuth callback replay attacks."""

    def __init__(self) -> None:
        self._used_jtis: Dict[str, float] = {}
        self._lock = Lock()

    def consume(self, jti: str, exp: float) -> bool:
        now = time.time()
        with self._lock:
            expired = [k for k, v in self._used_jtis.items() if v < now]
            for k in expired:
                self._used_jtis.pop(k, None)
            if jti in self._used_jtis:
                return False
            self._used_jtis[jti] = exp
            return True


_state_replay_guard = _OAuthStateReplayGuard()


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode((encoded + padding).encode("ascii"))


def normalize_email(email: str) -> str:
    return email.strip().lower()


def hash_password(password: str) -> str:
    """Hash a password with per-user random salt using stdlib scrypt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=64)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification against a stored scrypt password hash."""
    try:
        scheme, salt_hex, expected_hex = stored_hash.split("$", 2)
        if scheme != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(expected_hex)
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=64)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def validate_google_redirect_uri(requested_uri: Optional[str], settings: Settings) -> str:
    """Ensure OAuth redirect_uri matches an explicitly configured or CORS-allowed callback."""
    candidate = (requested_uri or settings.google_redirect_uri or "").strip().rstrip("/")
    if not candidate and settings.google_allowed_redirect_uris:
        candidate = settings.google_allowed_redirect_uris[0]
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing redirect_uri for Google OAuth.",
        )

    if candidate in settings.google_allowed_redirect_uris:
        return candidate

    parsed = urlparse(candidate)
    if (
        settings.cors_origin_regex
        and parsed.scheme in {"http", "https"}
        and parsed.netloc
        and parsed.path == "/auth/google/callback"
        and not parsed.query
        and not parsed.fragment
    ):
        origin = f"{parsed.scheme}://{parsed.netloc}"
        if re.fullmatch(settings.cors_origin_regex, origin):
            return candidate

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unauthorized Google OAuth redirect_uri.",
    )


def issue_oauth_state(redirect_uri: str, nonce: str, settings: Settings) -> str:
    """Create an HMAC-SHA256 signed, expiring state token bound to redirect_uri and nonce."""
    now = int(time.time())
    payload = {
        "jti": secrets.token_hex(12),
        "nonce": nonce,
        "redirect_uri": redirect_uri,
        "iat": now,
        "exp": now + OAUTH_STATE_TTL_SECONDS,
    }
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(
        settings.session_secret.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{payload_b64}.{_b64url_encode(sig)}"


def verify_oauth_state(state: str, expected_redirect_uri: str, settings: Settings) -> dict:
    """Validate OAuth state HMAC signature, expiration, redirect URI binding, and single-use JTI."""
    parts = state.strip().split(".")
    if len(parts) != 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Google OAuth state format.",
        )
    payload_b64, sig_b64 = parts
    expected_sig = hmac.new(
        settings.session_secret.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()
    try:
        provided_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, provided_sig):
            raise ValueError("State signature mismatch")
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google OAuth state verification failed. Please restart sign-in.",
        ) from exc

    exp = float(payload.get("exp", 0))
    if exp < time.time():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google OAuth sign-in session expired. Please click Continue with Google again.",
        )

    if payload.get("redirect_uri") != expected_redirect_uri:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google OAuth redirect URI mismatch.",
        )

    jti = str(payload.get("jti", "")).strip()
    if not jti or not _state_replay_guard.consume(jti, exp):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google OAuth state has already been used. Please sign in again.",
        )

    return payload


def build_google_oauth_url(requested_redirect_uri: Optional[str] = None) -> dict:
    """Build Google's official OAuth 2.0 Authorization Code + PKCE URL."""
    settings = get_settings()
    if not settings.is_google_oauth_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Google OAuth 2.0 is not configured on the backend yet. "
                "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables."
            ),
        )

    redirect_uri = validate_google_redirect_uri(requested_redirect_uri, settings)
    code_verifier = secrets.token_urlsafe(48)
    code_challenge = _b64url_encode(hashlib.sha256(code_verifier.encode("ascii")).digest())
    nonce = secrets.token_urlsafe(24)
    state = issue_oauth_state(redirect_uri=redirect_uri, nonce=nonce, settings=settings)

    params = {
        "client_id": settings.google_client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "nonce": nonce,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
        "access_type": "online",
        "prompt": "select_account",
    }
    return {
        "authorization_url": f"{GOOGLE_AUTH_ENDPOINT}?{urlencode(params)}",
        "state": state,
        "code_verifier": code_verifier,
        "redirect_uri": redirect_uri,
    }


def exchange_google_code_for_id_token(
    code: str,
    redirect_uri: str,
    code_verifier: str,
    settings: Settings,
) -> str:
    """Exchange the OAuth authorization code with Google's token endpoint on the backend."""
    try:
        response = httpx.post(
            GOOGLE_TOKEN_ENDPOINT,
            data={
                "code": code,
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
                "code_verifier": code_verifier,
            },
            timeout=15.0,
        )
    except httpx.HTTPError as exc:
        logger.warning("Google OAuth token endpoint network error: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not reach Google OAuth servers. Please retry sign-in.",
        ) from exc

    if response.status_code != 200:
        err_code = "oauth_exchange_failed"
        try:
            err_body = response.json()
            err_code = str(err_body.get("error") or err_code)
        except Exception:
            pass
        logger.warning("Google OAuth token exchange rejected (%s): %s", response.status_code, err_code)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Google sign-in authorization failed ({err_code}). Please try again.",
        )

    token_data = response.json()
    raw_id_token = token_data.get("id_token")
    if not raw_id_token or not isinstance(raw_id_token, str):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google did not return a verifiable ID token.",
        )
    return raw_id_token


def verify_google_id_token_claims(raw_id_token: str, expected_nonce: Optional[str], settings: Settings) -> dict:
    """Cryptographically verify Google's OIDC ID token using Google's official public certificates."""
    try:
        claims = google_id_token.verify_oauth2_token(
            raw_id_token,
            google_requests.Request(),
            settings.google_client_id,
        )
    except ValueError as exc:
        logger.warning("Google ID token verification rejected: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Google ID token.",
        ) from exc
    except Exception as exc:
        logger.warning("Google ID token verification failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unable to verify Google identity token.",
        ) from exc

    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google ID token issuer check failed.",
        )

    if expected_nonce and claims.get("nonce") != expected_nonce:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google ID token nonce validation failed.",
        )

    sub = str(claims.get("sub") or "").strip()
    email = normalize_email(str(claims.get("email") or ""))
    if not sub or not email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google ID token is missing required subject or email claims.",
        )

    if claims.get("email_verified") is not True:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your Google account email is not verified. Verify your email with Google before signing in.",
        )

    return claims


def authenticate_with_verified_google_claims(db: Session, claims: dict) -> Tuple[User, bool]:
    """Find, safely link, or create a User exclusively from verified Google ID token claims."""
    google_sub = str(claims["sub"]).strip()
    email = normalize_email(str(claims["email"]))
    full_name = str(claims.get("name") or "").strip()[:160]
    avatar_url = str(claims.get("picture") or "").strip()[:500]

    # 1. Exact Google subject match
    user_by_sub = db.query(User).filter(User.google_sub == google_sub).first()
    if user_by_sub:
        conflicting_email_owner = (
            db.query(User).filter(User.email == email, User.id != user_by_sub.id).first()
        )
        if conflicting_email_owner:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This email belongs to another account.",
            )
        user_by_sub.email = email
        user_by_sub.email_verified = True
        if full_name:
            user_by_sub.full_name = full_name
        if avatar_url:
            user_by_sub.avatar_url = avatar_url
        db.commit()
        db.refresh(user_by_sub)
        return user_by_sub, False

    # 2. Verified email match for safe account linking
    user_by_email = db.query(User).filter(User.email == email).first()
    if user_by_email:
        if user_by_email.google_sub and user_by_email.google_sub != google_sub:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email is already linked to a different Google identity.",
            )
        user_by_email.google_sub = google_sub
        user_by_email.email_verified = True
        user_by_email.auth_provider = "email+google" if user_by_email.password_hash else "google"
        if not user_by_email.full_name and full_name:
            user_by_email.full_name = full_name
        if avatar_url:
            user_by_email.avatar_url = avatar_url
        db.commit()
        db.refresh(user_by_email)
        return user_by_email, True

    # 3. Brand new user via Google OAuth 2.0
    new_user = User(
        owner_id=f"acct_{secrets.token_hex(8)}",
        email=email,
        email_verified=True,
        full_name=full_name or email.split("@", 1)[0],
        avatar_url=avatar_url,
        password_hash=None,
        google_sub=google_sub,
        auth_provider="google",
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user, False


def register_email_user(db: Session, full_name: str, email: str, password: str) -> User:
    """Create a new email/password user account with a unique isolated owner_id."""
    normalized = normalize_email(email)
    existing = db.query(User).filter(User.email == normalized).first()
    if existing:
        if existing.auth_provider == "google" and not existing.password_hash:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists via Google Sign-In. Please click 'Continue with Google'.",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please sign in instead.",
        )

    user = User(
        owner_id=f"acct_{secrets.token_hex(8)}",
        email=normalized,
        email_verified=False,
        full_name=full_name.strip(),
        avatar_url="",
        password_hash=hash_password(password),
        google_sub=None,
        auth_provider="email",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_email_user(db: Session, email: str, password: str) -> User:
    """Verify email/password credentials and return the authenticated user."""
    normalized = normalize_email(email)
    user = db.query(User).filter(User.email == normalized).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.password_hash:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This account uses Google Sign-In. Please click 'Continue with Google' to sign in.",
        )
    if not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    return user


def build_auth_response(user: User, mode: str, linked_existing_account: bool = False) -> dict:
    """Issue the existing HMAC-SHA256 ASCEND AI session token for the authenticated user."""
    token = issue_session_token(user.owner_id)
    return {
        "owner_id": user.owner_id,
        "token": token,
        "mode": mode,
        "linked_existing_account": linked_existing_account,
        "user": {
            "id": user.id,
            "owner_id": user.owner_id,
            "email": user.email,
            "full_name": user.full_name,
            "avatar_url": user.avatar_url,
            "email_verified": user.email_verified,
            "auth_provider": user.auth_provider,
        },
    }


def complete_google_oauth_login(
    db: Session,
    code: str,
    state: str,
    requested_redirect_uri: Optional[str],
    code_verifier: str,
) -> dict:
    """Verify OAuth state, exchange code on backend, verify Google ID token, and issue session token."""
    settings = get_settings()
    if not settings.is_google_oauth_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth 2.0 is not configured on this server.",
        )

    redirect_uri = validate_google_redirect_uri(requested_redirect_uri, settings)
    state_payload = verify_oauth_state(state=state, expected_redirect_uri=redirect_uri, settings=settings)
    raw_id_token = exchange_google_code_for_id_token(
        code=code,
        redirect_uri=redirect_uri,
        code_verifier=code_verifier,
        settings=settings,
    )
    claims = verify_google_id_token_claims(
        raw_id_token=raw_id_token,
        expected_nonce=state_payload.get("nonce"),
        settings=settings,
    )
    user, linked = authenticate_with_verified_google_claims(db=db, claims=claims)
    return build_auth_response(user=user, mode="google", linked_existing_account=linked)
