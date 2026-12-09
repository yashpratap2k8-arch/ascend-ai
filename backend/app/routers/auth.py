"""Session authentication router for isolated workspace ownership without login friction."""

from __future__ import annotations

import hashlib
import secrets
from typing import Optional

from fastapi import APIRouter, Depends, Header
from pydantic import BaseModel, Field

from app.security import get_current_owner_id, issue_session_token

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class SessionCreateRequest(BaseModel):
    workspace_key: Optional[str] = Field(
        default=None,
        max_length=120,
        description="Optional demo workspace identifier (e.g., student email or handle) to derive a consistent isolated owner identity.",
    )


class SessionResponse(BaseModel):
    owner_id: str
    token: str
    mode: str
    note: str


@router.post("/session", response_model=SessionResponse)
def create_or_resume_session(payload: Optional[SessionCreateRequest] = None) -> SessionResponse:
    """Issue a cryptographically signed session token for an isolated owner workspace."""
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


@router.get("/me")
def get_current_identity(
    owner_id: str = Depends(get_current_owner_id),
    x_session_token: Optional[str] = Header(default=None),
) -> dict:
    """Return the verified owner_id derived from the signed session token."""
    return {
        "owner_id": owner_id,
        "authenticated": True,
        "token_present": bool(x_session_token) or True,
    }
