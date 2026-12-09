"""Automated tests for Google OAuth 2.0 Sign-In, Email/Password accounts, state validation, linking, and isolation."""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture()
def oauth_client(tmp_path: Path):
    db_file = tmp_path / "test_oauth.db"
    os.environ["DATABASE_URL"] = f"sqlite:///{db_file.as_posix()}"
    os.environ["SESSION_SECRET"] = "oauth-test-session-secret-key-12345"
    os.environ["GEMINI_API_KEY"] = ""
    os.environ["GOOGLE_CLIENT_ID"] = "test-google-client-id.apps.googleusercontent.com"
    os.environ["GOOGLE_CLIENT_SECRET"] = "test-super-secret-never-expose"
    os.environ["GOOGLE_REDIRECT_URI"] = "http://localhost:5173/auth/google/callback"
    os.environ["CORS_ORIGINS"] = "http://localhost:5173,http://127.0.0.1:5173"

    from app import config, database

    config.get_settings.cache_clear()
    database.engine = database._build_engine(os.environ["DATABASE_URL"])
    database.SessionLocal.configure(bind=database.engine)
    database.init_db()

    from app.main import app

    with TestClient(app) as client:
        yield client

    os.environ.pop("GOOGLE_CLIENT_ID", None)
    os.environ.pop("GOOGLE_CLIENT_SECRET", None)
    os.environ.pop("GOOGLE_REDIRECT_URI", None)
    config.get_settings.cache_clear()


def _extract_nonce_from_auth_url(authorization_url: str) -> str:
    query = parse_qs(urlparse(authorization_url).query)
    return query["nonce"][0]


def _mock_google_exchange(monkeypatch: pytest.MonkeyPatch, claims_factory):
    class FakeResponse:
        status_code = 200

        def __init__(self, payload: dict[str, Any]) -> None:
            self._payload = payload

        def json(self) -> dict[str, Any]:
            return self._payload

    def fake_httpx_post(url: str, data: dict[str, Any], timeout: float):  # noqa: ARG001
        assert url == "https://oauth2.googleapis.com/token"
        assert data["client_secret"] == "test-super-secret-never-expose"
        return FakeResponse({"id_token": "mock.jwt.id_token"})

    def fake_verify_oauth2_token(raw_token: str, request_obj: Any, audience: str):  # noqa: ARG001
        assert audience == "test-google-client-id.apps.googleusercontent.com"
        return claims_factory(raw_token)

    monkeypatch.setattr("app.services.auth_service.httpx.post", fake_httpx_post)
    monkeypatch.setattr("app.services.auth_service.google_id_token.verify_oauth2_token", fake_verify_oauth2_token)


def test_google_oauth_unconfigured_and_secret_non_exposure(tmp_path: Path) -> None:
    db_file = tmp_path / "unconfigured.db"
    os.environ["DATABASE_URL"] = f"sqlite:///{db_file.as_posix()}"
    os.environ["SESSION_SECRET"] = "oauth-test-session-secret-key-12345"
    os.environ["GOOGLE_CLIENT_ID"] = ""
    os.environ["GOOGLE_CLIENT_SECRET"] = ""

    from app import config, database

    config.get_settings.cache_clear()
    database.engine = database._build_engine(os.environ["DATABASE_URL"])
    database.SessionLocal.configure(bind=database.engine)
    database.init_db()

    from app.main import app

    with TestClient(app) as client:
        status_resp = client.get("/api/auth/google/status")
        assert status_resp.status_code == 200
        assert status_resp.json()["google_enabled"] is False

        url_resp = client.get("/api/auth/google/url?redirect_uri=http://localhost:5173/auth/google/callback")
        assert url_resp.status_code == 503


def test_successful_google_oauth_login_and_replay_rejection(
    oauth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    status_resp = oauth_client.get("/api/auth/google/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["google_enabled"] is True
    assert "test-super-secret-never-expose" not in status_resp.text

    # Unauthorized redirect URI must be rejected
    bad_redirect = oauth_client.get("/api/auth/google/url?redirect_uri=https://evil.example.com/steal")
    assert bad_redirect.status_code == 400

    url_resp = oauth_client.get("/api/auth/google/url?redirect_uri=http://localhost:5173/auth/google/callback")
    assert url_resp.status_code == 200
    assert "test-super-secret-never-expose" not in url_resp.text
    url_data = url_resp.json()
    nonce = _extract_nonce_from_auth_url(url_data["authorization_url"])

    _mock_google_exchange(
        monkeypatch,
        lambda _raw: {
            "iss": "https://accounts.google.com",
            "aud": "test-google-client-id.apps.googleusercontent.com",
            "sub": "google-sub-1001",
            "email": "Riya.Google@Example.EDU",
            "email_verified": True,
            "name": "Riya Google",
            "picture": "https://lh3.googleusercontent.com/a/example",
            "nonce": nonce,
        },
    )

    cb_resp = oauth_client.post(
        "/api/auth/google/callback",
        json={
            "code": "auth-code-xyz-123",
            "state": url_data["state"],
            "redirect_uri": url_data["redirect_uri"],
            "code_verifier": url_data["code_verifier"],
        },
    )
    assert cb_resp.status_code == 200
    assert "test-super-secret-never-expose" not in cb_resp.text
    auth_payload = cb_resp.json()
    assert auth_payload["mode"] == "google"
    assert auth_payload["linked_existing_account"] is False
    assert auth_payload["owner_id"].startswith("acct_")
    assert auth_payload["user"]["email"] == "riya.google@example.edu"
    assert auth_payload["user"]["email_verified"] is True
    assert auth_payload["user"]["auth_provider"] == "google"

    # Token must work with existing HMAC /api/auth/me and resume endpoints
    headers = {"Authorization": f"Bearer {auth_payload['token']}"}
    me_resp = oauth_client.get("/api/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["is_authenticated_account"] is True
    assert me_resp.json()["owner_id"] == auth_payload["owner_id"]
    assert me_resp.json()["user"]["email"] == "riya.google@example.edu"

    # Single-use OAuth state replay must be rejected
    replay_resp = oauth_client.post(
        "/api/auth/google/callback",
        json={
            "code": "auth-code-xyz-123",
            "state": url_data["state"],
            "redirect_uri": url_data["redirect_uri"],
            "code_verifier": url_data["code_verifier"],
        },
    )
    assert replay_resp.status_code == 400


def test_google_invalid_token_unverified_email_and_bad_state_rejected(
    oauth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    url_data = oauth_client.get(
        "/api/auth/google/url?redirect_uri=http://localhost:5173/auth/google/callback"
    ).json()

    # 1. Tampered state rejected
    bad_state_resp = oauth_client.post(
        "/api/auth/google/callback",
        json={
            "code": "auth-code-123",
            "state": url_data["state"] + "tamper",
            "redirect_uri": url_data["redirect_uri"],
            "code_verifier": url_data["code_verifier"],
        },
    )
    assert bad_state_resp.status_code == 400

    # 2. Invalid/untrusted ID token rejected by google-auth verifier
    class FakeResp:
        status_code = 200

        def json(self):
            return {"id_token": "forged.jwt.token"}

    monkeypatch.setattr("app.services.auth_service.httpx.post", lambda *a, **k: FakeResp())

    def reject_token(*_args, **_kwargs):
        raise ValueError("Invalid token signature")

    monkeypatch.setattr("app.services.auth_service.google_id_token.verify_oauth2_token", reject_token)

    invalid_tok_resp = oauth_client.post(
        "/api/auth/google/callback",
        json={
            "code": "auth-code-123",
            "state": url_data["state"],
            "redirect_uri": url_data["redirect_uri"],
            "code_verifier": url_data["code_verifier"],
        },
    )
    assert invalid_tok_resp.status_code == 401

    # 3. Unverified email claim rejected (403 Forbidden)
    url_data_2 = oauth_client.get(
        "/api/auth/google/url?redirect_uri=http://localhost:5173/auth/google/callback"
    ).json()
    nonce_2 = _extract_nonce_from_auth_url(url_data_2["authorization_url"])
    _mock_google_exchange(
        monkeypatch,
        lambda _raw: {
            "iss": "https://accounts.google.com",
            "aud": "test-google-client-id.apps.googleusercontent.com",
            "sub": "google-sub-unverified",
            "email": "unverified@example.com",
            "email_verified": False,
            "nonce": nonce_2,
        },
    )
    unverified_resp = oauth_client.post(
        "/api/auth/google/callback",
        json={
            "code": "auth-code-456",
            "state": url_data_2["state"],
            "redirect_uri": url_data_2["redirect_uri"],
            "code_verifier": url_data_2["code_verifier"],
        },
    )
    assert unverified_resp.status_code == 403


def test_email_accounts_duplicate_rejection_and_safe_google_linking(
    oauth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # 1. Register email/password user
    reg = oauth_client.post(
        "/api/auth/register",
        json={
            "full_name": "Kabir Mehta",
            "email": "kabir@example.edu",
            "password": "StrongPassword123",
        },
    )
    assert reg.status_code == 201
    kabir_owner = reg.json()["owner_id"]
    kabir_headers = {"Authorization": f"Bearer {reg.json()['token']}"}

    # Create a resume under Kabir's account
    created_res = oauth_client.post(
        "/api/resumes",
        headers=kabir_headers,
        json={"label": "Kabir Core Resume", "summary": "CS undergraduate", "template_id": "classic"},
    )
    assert created_res.status_code == 201
    kabir_resume_id = created_res.json()["id"]

    # 2. Duplicate registration rejected
    dup = oauth_client.post(
        "/api/auth/register",
        json={
            "full_name": "Kabir Imposter",
            "email": "KABIR@example.edu",
            "password": "AnotherPassword123",
        },
    )
    assert dup.status_code == 409

    # 3. Wrong password rejected; correct password succeeds
    bad_login = oauth_client.post(
        "/api/auth/login",
        json={"email": "kabir@example.edu", "password": "WrongPassword!"},
    )
    assert bad_login.status_code == 401

    good_login = oauth_client.post(
        "/api/auth/login",
        json={"email": "kabir@example.edu", "password": "StrongPassword123"},
    )
    assert good_login.status_code == 200
    assert good_login.json()["owner_id"] == kabir_owner

    # 4. Google Sign-In with same verified email safely links account and preserves resumes
    url_data = oauth_client.get(
        "/api/auth/google/url?redirect_uri=http://localhost:5173/auth/google/callback"
    ).json()
    nonce = _extract_nonce_from_auth_url(url_data["authorization_url"])
    _mock_google_exchange(
        monkeypatch,
        lambda _raw: {
            "iss": "accounts.google.com",
            "aud": "test-google-client-id.apps.googleusercontent.com",
            "sub": "google-sub-kabir",
            "email": "kabir@example.edu",
            "email_verified": True,
            "name": "Kabir Mehta",
            "picture": "https://lh3.googleusercontent.com/a/kabir",
            "nonce": nonce,
        },
    )

    linked_resp = oauth_client.post(
        "/api/auth/google/callback",
        json={
            "code": "google-link-code",
            "state": url_data["state"],
            "redirect_uri": url_data["redirect_uri"],
            "code_verifier": url_data["code_verifier"],
        },
    )
    assert linked_resp.status_code == 200
    linked_data = linked_resp.json()
    assert linked_data["linked_existing_account"] is True
    assert linked_data["owner_id"] == kabir_owner
    assert linked_data["user"]["auth_provider"] == "email+google"

    # Existing resume still accessible via Google-issued HMAC session token
    google_headers = {"Authorization": f"Bearer {linked_data['token']}"}
    get_res = oauth_client.get(f"/api/resumes/{kabir_resume_id}", headers=google_headers)
    assert get_res.status_code == 200
    assert get_res.json()["label"] == "Kabir Core Resume"

    # Password login still works after linking
    pw_after_link = oauth_client.post(
        "/api/auth/login",
        json={"email": "kabir@example.edu", "password": "StrongPassword123"},
    )
    assert pw_after_link.status_code == 200

    # 5. Different Google sub attempting to hijack same email must be rejected
    url_data_hijack = oauth_client.get(
        "/api/auth/google/url?redirect_uri=http://localhost:5173/auth/google/callback"
    ).json()
    nonce_hijack = _extract_nonce_from_auth_url(url_data_hijack["authorization_url"])
    _mock_google_exchange(
        monkeypatch,
        lambda _raw: {
            "iss": "https://accounts.google.com",
            "aud": "test-google-client-id.apps.googleusercontent.com",
            "sub": "google-sub-different-attacker",
            "email": "kabir@example.edu",
            "email_verified": True,
            "nonce": nonce_hijack,
        },
    )
    hijack_resp = oauth_client.post(
        "/api/auth/google/callback",
        json={
            "code": "google-hijack-code",
            "state": url_data_hijack["state"],
            "redirect_uri": url_data_hijack["redirect_uri"],
            "code_verifier": url_data_hijack["code_verifier"],
        },
    )
    assert hijack_resp.status_code == 409


def test_resume_ownership_isolation_for_google_and_email_users(
    oauth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Google User A
    url_a = oauth_client.get(
        "/api/auth/google/url?redirect_uri=http://localhost:5173/auth/google/callback"
    ).json()
    nonce_a = _extract_nonce_from_auth_url(url_a["authorization_url"])
    _mock_google_exchange(
        monkeypatch,
        lambda _raw: {
            "iss": "https://accounts.google.com",
            "aud": "test-google-client-id.apps.googleusercontent.com",
            "sub": "google-sub-user-a",
            "email": "user.a@example.edu",
            "email_verified": True,
            "name": "User A",
            "nonce": nonce_a,
        },
    )
    auth_a = oauth_client.post(
        "/api/auth/google/callback",
        json={
            "code": "code-a",
            "state": url_a["state"],
            "redirect_uri": url_a["redirect_uri"],
            "code_verifier": url_a["code_verifier"],
        },
    ).json()
    headers_a = {"Authorization": f"Bearer {auth_a['token']}"}

    # Google User B
    url_b = oauth_client.get(
        "/api/auth/google/url?redirect_uri=http://localhost:5173/auth/google/callback"
    ).json()
    nonce_b = _extract_nonce_from_auth_url(url_b["authorization_url"])
    _mock_google_exchange(
        monkeypatch,
        lambda _raw: {
            "iss": "https://accounts.google.com",
            "aud": "test-google-client-id.apps.googleusercontent.com",
            "sub": "google-sub-user-b",
            "email": "user.b@example.edu",
            "email_verified": True,
            "name": "User B",
            "nonce": nonce_b,
        },
    )
    auth_b = oauth_client.post(
        "/api/auth/google/callback",
        json={
            "code": "code-b",
            "state": url_b["state"],
            "redirect_uri": url_b["redirect_uri"],
            "code_verifier": url_b["code_verifier"],
        },
    ).json()
    headers_b = {"Authorization": f"Bearer {auth_b['token']}"}

    # Guest workspace User C
    sess_c = oauth_client.post("/api/auth/session", json={}).json()
    headers_c = {"Authorization": f"Bearer {sess_c['token']}"}

    # User A creates a private resume
    res_a = oauth_client.post(
        "/api/resumes",
        headers=headers_a,
        json={"label": "User A Private Resume", "summary": "Private summary", "template_id": "classic"},
    )
    assert res_a.status_code == 201
    res_a_id = res_a.json()["id"]

    # User B and Guest C cannot list, read, modify, or delete User A's resume
    assert oauth_client.get("/api/resumes", headers=headers_b).json() == []
    assert oauth_client.get(f"/api/resumes/{res_a_id}", headers=headers_b).status_code == 403
    assert oauth_client.delete(f"/api/resumes/{res_a_id}", headers=headers_b).status_code == 403
    assert oauth_client.get(f"/api/resumes/{res_a_id}", headers=headers_c).status_code == 403
