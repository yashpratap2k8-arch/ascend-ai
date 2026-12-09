"""Cryptographic session identity, ownership enforcement, and AI endpoint rate limiting."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from collections import defaultdict, deque
from threading import Lock
from typing import Deque, Dict, Optional

from fastapi import Depends, Header, HTTPException, status

from app.config import get_settings


def _b64_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode((encoded + padding).encode("ascii"))


def issue_session_token(owner_id: str) -> str:
    """Create an HMAC-SHA256 signed token binding an owner_id to the server secret."""
    settings = get_settings()
    payload = {
        "sub": owner_id,
        "iat": int(time.time()),
        "jti": secrets.token_hex(8),
    }
    payload_b64 = _b64_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(
        settings.session_secret.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{payload_b64}.{_b64_encode(sig)}"


def verify_session_token(token: str) -> str:
    """Verify HMAC signature and return the trusted owner_id."""
    settings = get_settings()
    parts = token.strip().split(".")
    if len(parts) != 2:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid session token format.",
        )
    payload_b64, sig_b64 = parts
    expected_sig = hmac.new(
        settings.session_secret.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()
    try:
        provided_sig = _b64_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, provided_sig):
            raise ValueError("Signature mismatch")
        payload = json.loads(_b64_decode(payload_b64).decode("utf-8"))
        owner_id = str(payload.get("sub", "")).strip()
        if not owner_id:
            raise ValueError("Missing subject")
        return owner_id
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session token could not be verified.",
        ) from exc


def get_current_owner_id(
    authorization: Optional[str] = Header(default=None),
    x_session_token: Optional[str] = Header(default=None),
) -> str:
    """Extract and verify owner_id strictly from signed headers — never from request body."""
    token: Optional[str] = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    elif x_session_token:
        token = x_session_token.strip()

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token. Initialize a workspace session via POST /api/auth/session.",
        )
    return verify_session_token(token)


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by verified owner_id."""

    def __init__(self) -> None:
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - bucket[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"AI rate limit exceeded ({max_requests} requests per {window_seconds}s). Retry in {retry_after}s.",
                    headers={"Retry-After": str(retry_after)},
                )
            bucket.append(now)


ai_rate_limiter = SlidingWindowRateLimiter()


def enforce_ai_rate_limit(owner_id: str = Depends(get_current_owner_id)) -> str:
    """Dependency that enforces AI rate limiting per verified owner."""
    settings = get_settings()
    ai_rate_limiter.check(
        key=owner_id,
        max_requests=settings.ai_rate_limit_max_requests,
        window_seconds=settings.ai_rate_limit_window_seconds,
    )
    return owner_id
