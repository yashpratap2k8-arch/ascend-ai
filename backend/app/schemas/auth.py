"""Pydantic request and response schemas for session, email/password, and Google OAuth 2.0 auth."""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class SessionCreateRequest(BaseModel):
    workspace_key: Optional[str] = Field(
        default=None,
        max_length=120,
        description="Optional demo workspace identifier to derive a consistent isolated owner identity.",
    )


class SessionResponse(BaseModel):
    owner_id: str
    token: str
    mode: str
    note: str


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Full name must contain at least 2 characters.")
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v.strip()) < 8:
            raise ValueError("Password must be at least 8 characters long.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserProfile(BaseModel):
    id: int
    owner_id: str
    email: EmailStr
    full_name: str
    avatar_url: str
    email_verified: bool
    auth_provider: str


class AuthTokenResponse(BaseModel):
    owner_id: str
    token: str
    mode: str
    linked_existing_account: bool = False
    user: UserProfile


class GoogleAuthStatusResponse(BaseModel):
    google_enabled: bool
    redirect_uri_hint: Optional[str] = None


class GoogleAuthUrlResponse(BaseModel):
    authorization_url: str
    state: str
    code_verifier: str
    redirect_uri: str


class GoogleCallbackRequest(BaseModel):
    code: str = Field(..., min_length=4, max_length=2048)
    state: str = Field(..., min_length=8, max_length=4096)
    redirect_uri: Optional[str] = Field(default=None, max_length=500)
    code_verifier: str = Field(..., min_length=32, max_length=256)
