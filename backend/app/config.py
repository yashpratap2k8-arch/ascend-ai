"""Application configuration loaded securely from environment variables."""

from __future__ import annotations

import logging
import os
import secrets
from functools import lru_cache
from pathlib import Path
from typing import List

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")


class Settings:
    """Central settings object reading from environment variables."""

    def __init__(self) -> None:
        self.app_name: str = "ASCEND AI API"
        self.app_version: str = "1.0.0"

        raw_db_url = os.getenv("DATABASE_URL", "").strip()
        if not raw_db_url:
            default_db = BASE_DIR / "ai_resume_builder.db"
            raw_db_url = f"sqlite:///{default_db.as_posix()}"
        self.database_url: str = raw_db_url

        # Never log or expose secret values
        raw_api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if raw_api_key in {"", "your_api_key_here", "REPLACE_ME"}:
            self.gemini_api_key: str = ""
        else:
            self.gemini_api_key = raw_api_key

        self.gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
        self.gemini_timeout_seconds: int = max(10, int(os.getenv("GEMINI_TIMEOUT_SECONDS", "120")))

        raw_secret = os.getenv("SESSION_SECRET", "").strip()
        if not raw_secret or raw_secret == "change-me-to-a-long-random-secret-in-production":
            # Generate an ephemeral secret per process if none configured (safe local default)
            raw_secret = os.environ.setdefault("_EPHEMERAL_SESSION_SECRET", secrets.token_hex(32))
        self.session_secret: str = raw_secret

        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
        )
        self.cors_origins: List[str] = [o.strip().rstrip("/") for o in raw_origins.split(",") if o.strip()]
        raw_regex = os.getenv("CORS_ORIGIN_REGEX", "").strip()
        self.cors_origin_regex: str | None = raw_regex or None

        self.ai_rate_limit_max_requests: int = int(os.getenv("AI_RATE_LIMIT_MAX_REQUESTS", "20"))
        self.ai_rate_limit_window_seconds: int = int(os.getenv("AI_RATE_LIMIT_WINDOW_SECONDS", "60"))

        raw_g_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
        self.google_client_id: str = (
            "" if raw_g_id in {"", "your_google_client_id_here", "REPLACE_ME"} else raw_g_id
        )
        raw_g_secret = os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
        self.google_client_secret: str = (
            "" if raw_g_secret in {"", "your_google_client_secret_here", "REPLACE_ME"} else raw_g_secret
        )
        self.google_redirect_uri: str = os.getenv("GOOGLE_REDIRECT_URI", "").strip()

        raw_extra_redirects = os.getenv("GOOGLE_ALLOWED_REDIRECT_URIS", "")
        allowed_redirects = [
            u.strip().rstrip("/")
            for u in raw_extra_redirects.split(",")
            if u.strip()
        ]
        if self.google_redirect_uri:
            allowed_redirects.append(self.google_redirect_uri.rstrip("/"))
        for origin in self.cors_origins:
            allowed_redirects.append(f"{origin.rstrip('/')}/auth/google/callback")
        self.google_allowed_redirect_uris: List[str] = list(dict.fromkeys(allowed_redirects))

    @property
    def is_gemini_configured(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def is_google_oauth_configured(self) -> bool:
        return bool(self.google_client_id and self.google_client_secret)


@lru_cache
def get_settings() -> Settings:
    return Settings()


def configure_logging() -> logging.Logger:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    return logging.getLogger("ai_resume_builder")
