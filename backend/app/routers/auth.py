"""Authentication router for HMAC workspace sessions, email/password accounts, and Google OAuth 2.0."""

from __future__ import annotations

import hashlib
import secrets
from typing import Optional

from fastapi import APIRouter, Depends, Header, Query, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    GoogleAuthStatusResponse,
    GoogleAuthUrlResponse,
    GoogleCallbackRequest,
    LoginRequest,
    RegisterRequest,
    SessionCreateRequest,
    SessionResponse,
)
from app.security import get_current_owner_id, issue_session_token
from app.services.auth_service import (
    authenticate_email_user,
    build_auth_response,
    build_google_oauth_url,
    complete_google_oauth_login,
    register_email_user,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/session", response_model=SessionResponse)
def create_or_resume_session(payload: Optional[SessionCreateRequest] = None) -> SessionResponse:
    """Issue a cryptographically signed session token for an isolated workspace."""
    workspace_key = (payload.workspace_key if payload else None) or ""
    workspace_key = workspace_key.strip().lower()
    if workspace_key:
        digest = hashlib.sha256(workspace_key.encode("utf-8")).hexdigest()[:16]
        owner_id = f"user_{digest}"
        mode = "workspace_key"
    else:
        owner_id = f"demo_{secrets.token_hex(8)}"
        mode = "ephemeral_demo"

    token = issue_session_token(owner_id)
    return SessionResponse(
        owner_id=owner_id,
        token=token,
        mode=mode,
        note="Server-signed HMAC session token. The backend verifies ownership strictly from this token.",
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register_account(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Register an email/password account and issue a signed ASCEND AI session token."""
    user = register_email_user(
        db=db,
        full_name=payload.full_name,
        email=str(payload.email),
        password=payload.password,
    )
    return AuthTokenResponse(**build_auth_response(user=user, mode="email"))


@router.post("/login", response_model=AuthTokenResponse)
def login_account(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Authenticate an email/password account and issue a signed ASCEND AI session token."""
    user = authenticate_email_user(db=db, email=str(payload.email), password=payload.password)
    return AuthTokenResponse(**build_auth_response(user=user, mode="email"))


@router.get("/google/status", response_model=GoogleAuthStatusResponse)
def get_google_auth_status() -> GoogleAuthStatusResponse:
    """Report whether Google OAuth 2.0 is configured on the backend (never exposes secrets)."""
    settings = get_settings()
    hint = settings.google_redirect_uri or (
        settings.google_allowed_redirect_uris[0] if settings.google_allowed_redirect_uris else None
    )
    return GoogleAuthStatusResponse(
        google_enabled=settings.is_google_oauth_configured,
        redirect_uri_hint=hint,
    )


@router.get("/google/url", response_model=GoogleAuthUrlResponse)
def get_google_auth_url(
    redirect_uri: Optional[str] = Query(default=None, max_length=500),
) -> GoogleAuthUrlResponse:
    """Generate a Google OAuth 2.0 authorization URL with HMAC-signed state and PKCE."""
    data = build_google_oauth_url(requested_redirect_uri=redirect_uri)
    return GoogleAuthUrlResponse(**data)


@router.post("/google/callback", response_model=AuthTokenResponse)
def handle_google_callback(
    payload: GoogleCallbackRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    """Exchange Google authorization code on backend, verify Google ID token, and issue session token."""
    result = complete_google_oauth_login(
        db=db,
        code=payload.code,
        state=payload.state,
        requested_redirect_uri=payload.redirect_uri,
        code_verifier=payload.code_verifier,
    )
    return AuthTokenResponse(**result)


@router.get("/me")
def get_current_identity(
    owner_id: str = Depends(get_current_owner_id),
    x_session_token: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> dict:
    """Return the verified owner_id and authenticated user profile if bound to a registered account."""
    user = db.query(User).filter(User.owner_id == owner_id).first()
    return {
        "owner_id": owner_id,
        "authenticated": True,
        "is_authenticated_account": user is not None,
        "token_present": bool(x_session_token) or True,
        "user": (
            {
                "id": user.id,
                "owner_id": user.owner_id,
                "email": user.email,
                "full_name": user.full_name,
                "avatar_url": user.avatar_url,
                "email_verified": user.email_verified,
                "auth_provider": user.auth_provider,
            }
            if user
            else None
        ),
    }
