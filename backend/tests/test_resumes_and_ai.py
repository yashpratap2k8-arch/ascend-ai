"""Automated test suite covering all 6 required scenarios plus security, ownership, and PDF checks."""

from __future__ import annotations

import io
import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_resume_builder.db"
    os.environ["DATABASE_URL"] = f"sqlite:///{db_file.as_posix()}"
    os.environ["SESSION_SECRET"] = "test-secret-key-for-automated-suite"
    os.environ["GEMINI_API_KEY"] = ""  # Explicit deterministic DEMO MODE for reproducible CI tests

    # Reset cached settings and rebind engine for isolated test database
    from app import config, database

    config.get_settings.cache_clear()
    database.engine = database._build_engine(os.environ["DATABASE_URL"])
    database.SessionLocal.configure(bind=database.engine)
    database.init_db()

    from app.main import app

    with TestClient(app) as test_client:
        yield test_client


def _auth_headers(client: TestClient, workspace_key: str = "student-alpha") -> dict:
    resp = client.post("/api/auth/session", json={"workspace_key": workspace_key})
    assert resp.status_code == 200
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


def test_1_create_resume_with_valid_personal_information(client: TestClient) -> None:
    """TEST 1: Create a resume with valid personal information."""
    headers = _auth_headers(client, "test1-user")
    create_resp = client.post(
        "/api/resumes",
        headers=headers,
        json={
            "label": "B.Tech Internship Resume",
            "summary": "First-year Computer Science student focused on Python and web fundamentals.",
            "template_id": "classic",
            "personal_details": {
                "full_name": "Riya Verma",
                "email": "riya.verma@example.edu",
                "phone": "+91 98111 22334",
                "city": "Pune",
                "country": "India",
                "linkedin_url": "https://linkedin.com/in/riya-verma",
                "github_url": "https://github.com/riya-verma",
                "portfolio_url": "https://riyaverma.dev",
            },
        },
    )
    assert create_resp.status_code == 201
    data = create_resp.json()
    assert data["label"] == "B.Tech Internship Resume"
    assert data["personal_details"]["full_name"] == "Riya Verma"
    assert data["personal_details"]["email"] == "riya.verma@example.edu"
    assert data["personal_details"]["city"] == "Pune"
    assert data["personal_details"]["country"] == "India"
    assert data["id"] > 0


def test_2_reject_education_end_year_earlier_than_start_year(client: TestClient) -> None:
    """TEST 2: Reject an education end year earlier than its start year."""
    headers = _auth_headers(client, "test2-user")
    resume_id = client.post("/api/resumes", headers=headers, json={"label": "Validation Check"}).json()["id"]

    bad_resp = client.post(
        f"/api/resumes/{resume_id}/education",
        headers=headers,
        json={
            "institution": "National Institute of Technology",
            "degree": "B.Tech",
            "field_of_study": "Computer Science",
            "start_year": 2025,
            "end_year": 2022,
            "is_current": False,
        },
    )
    assert bad_resp.status_code == 422
    body = bad_resp.json()
    assert "earlier than start year" in body["detail"].lower()


def test_3_add_multiple_education_projects_and_skills(client: TestClient) -> None:
    """TEST 3: Add multiple education records, projects, and skills."""
    headers = _auth_headers(client, "test3-user")
    resume_id = client.post("/api/resumes", headers=headers, json={"label": "Multi Record Resume"}).json()["id"]

    # Add 2 education records
    edu1 = client.post(
        f"/api/resumes/{resume_id}/education",
        headers=headers,
        json={
            "institution": "ABC University",
            "degree": "B.Tech",
            "field_of_study": "Computer Science",
            "start_year": 2025,
            "end_year": 2029,
            "is_current": True,
        },
    )
    edu2 = client.post(
        f"/api/resumes/{resume_id}/education",
        headers=headers,
        json={
            "institution": "Central Public School",
            "degree": "Class XII",
            "field_of_study": "PCM + CS",
            "start_year": 2023,
            "end_year": 2025,
            "is_current": False,
        },
    )
    assert edu1.status_code == 201 and edu2.status_code == 201

    # Add 2 projects
    p1 = client.post(
        f"/api/resumes/{resume_id}/projects",
        headers=headers,
        json={
            "title": "Library Book Tracker",
            "description": "Created a Python and SQLite CLI tool to track issued books and due dates.",
            "tools": "Python, SQLite",
            "contribution": "Built database schema and CRUD queries.",
            "project_url": "https://github.com/example/library-tracker",
        },
    )
    p2 = client.post(
        f"/api/resumes/{resume_id}/projects",
        headers=headers,
        json={
            "title": "Responsive Notes App",
            "description": "Developed a browser notes organizer using React and Tailwind CSS.",
            "tools": "React, TypeScript, Tailwind CSS",
            "contribution": "Implemented tag filtering and local storage persistence.",
            "project_url": "https://github.com/example/notes-app",
        },
    )
    assert p1.status_code == 201 and p2.status_code == 201

    # Add 2 skills (with required evidence)
    s1 = client.post(
        f"/api/resumes/{resume_id}/skills",
        headers=headers,
        json={
            "name": "Python",
            "evidence": "Built CLI menu and SQLite queries in Library Book Tracker.",
            "related_item": "Library Book Tracker",
        },
    )
    s2 = client.post(
        f"/api/resumes/{resume_id}/skills",
        headers=headers,
        json={
            "name": "React",
            "evidence": "Created reusable note card components in Responsive Notes App.",
            "related_item": "Responsive Notes App",
        },
    )
    assert s1.status_code == 201 and s2.status_code == 201

    # Verify skill without evidence is rejected
    s_bad = client.post(
        f"/api/resumes/{resume_id}/skills",
        headers=headers,
        json={"name": "Kubernetes", "evidence": "", "related_item": ""},
    )
    assert s_bad.status_code == 422

    fetched = client.get(f"/api/resumes/{resume_id}", headers=headers).json()
    assert len(fetched["education"]) == 2
    assert len(fetched["projects"]) == 2
    assert len(fetched["skills"]) == 2


def test_4_generate_ai_assisted_summary_from_actual_user_info(client: TestClient) -> None:
    """TEST 4: Generate an AI-assisted summary using actual user information (truthful & no hallucination)."""
    headers = _auth_headers(client, "test4-user")
    resume_id = client.post(
        "/api/resumes",
        headers=headers,
        json={
            "label": "AI Summary Resume",
            "personal_details": {"full_name": "Kabir Nair", "email": "kabir@example.edu"},
        },
    ).json()["id"]

    client.post(
        f"/api/resumes/{resume_id}/education",
        headers=headers,
        json={
            "institution": "XYZ Engineering College",
            "degree": "B.Tech",
            "field_of_study": "Computer Science",
            "start_year": 2025,
            "end_year": 2029,
            "is_current": True,
        },
    )
    client.post(
        f"/api/resumes/{resume_id}/projects",
        headers=headers,
        json={
            "title": "Expense Split Calculator",
            "description": "Built a web calculator to split hostel expenses among roommates.",
            "tools": "Python, FastAPI",
            "contribution": "Wrote REST endpoints and validation.",
        },
    )
    client.post(
        f"/api/resumes/{resume_id}/skills",
        headers=headers,
        json={
            "name": "FastAPI",
            "evidence": "Implemented REST endpoints for Expense Split Calculator.",
            "related_item": "Expense Split Calculator",
        },
    )

    ai_resp = client.post(
        "/api/ai/summary",
        headers=headers,
        json={"resume_id": resume_id, "target_role": "Backend Intern", "tone": "concise"},
    )
    assert ai_resp.status_code == 200
    payload = ai_resp.json()
    assert payload["mode"] == "demo"
    assert payload["is_demo_mode"] is True
    assert "DEMO MODE" in payload["notice"]
    summary_text = payload["result"]["generated_summary"]
    assert "XYZ Engineering College" in summary_text
    assert "FastAPI" in summary_text
    assert "Expense Split Calculator" in summary_text
    assert len(payload["result"]["verified_facts_used"]) >= 3


def test_5_save_resume_and_retrieve_from_saved_versions(client: TestClient) -> None:
    """TEST 5: Save a resume and retrieve it from Saved Versions."""
    headers = _auth_headers(client, "test5-user")
    resume_id = client.post(
        "/api/resumes",
        headers=headers,
        json={
            "label": "Campus Placement Draft",
            "summary": "Undergraduate CSE student interested in backend engineering.",
            "personal_details": {"full_name": "Meera Iyer", "email": "meera@example.edu"},
        },
    ).json()["id"]

    v_resp = client.post(
        f"/api/resumes/{resume_id}/versions",
        headers=headers,
        json={"version_label": "v1.0 - Placement Cell Submission"},
    )
    assert v_resp.status_code == 201
    version_id = v_resp.json()["id"]

    versions_list = client.get(f"/api/resumes/{resume_id}/versions", headers=headers).json()
    assert len(versions_list) == 1
    assert versions_list[0]["id"] == version_id
    assert versions_list[0]["version_label"] == "v1.0 - Placement Cell Submission"

    all_resumes = client.get("/api/resumes", headers=headers).json()
    assert any(r["id"] == resume_id and r["version_count"] == 1 for r in all_resumes)


def test_6_edit_and_delete_saved_resume_and_verify_db_changes(client: TestClient) -> None:
    """TEST 6: Edit and delete a saved resume and verify the database changes."""
    headers = _auth_headers(client, "test6-user")
    resume_id = client.post(
        "/api/resumes",
        headers=headers,
        json={"label": "Initial Draft", "summary": "Original summary text."},
    ).json()["id"]

    version_id = client.post(
        f"/api/resumes/{resume_id}/versions",
        headers=headers,
        json={"version_label": "Saved v1"},
    ).json()["id"]

    # Rename saved version and edit resume label/summary
    rename_resp = client.patch(
        f"/api/resumes/{resume_id}/versions/{version_id}",
        headers=headers,
        json={"version_label": "Renamed Final v2"},
    )
    assert rename_resp.status_code == 200
    assert rename_resp.json()["version_label"] == "Renamed Final v2"

    edit_resp = client.patch(
        f"/api/resumes/{resume_id}",
        headers=headers,
        json={"label": "Updated Draft Label", "summary": "Edited summary persisted to SQLite."},
    )
    assert edit_resp.status_code == 200
    assert edit_resp.json()["label"] == "Updated Draft Label"
    assert edit_resp.json()["summary"] == "Edited summary persisted to SQLite."

    # Delete the resume and confirm it is removed from DB
    del_resp = client.delete(f"/api/resumes/{resume_id}", headers=headers)
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True

    get_after_del = client.get(f"/api/resumes/{resume_id}", headers=headers)
    assert get_after_del.status_code == 404
    assert client.get("/api/resumes", headers=headers).json() == []


def test_ownership_isolation_and_pdf_export(client: TestClient) -> None:
    """Verify owner isolation (User B cannot access User A's resume) and valid single-page PDF export."""
    headers_a = _auth_headers(client, "owner-a")
    headers_b = _auth_headers(client, "owner-b")

    sample_resp = client.post("/api/resumes/seed-sample", headers=headers_a)
    assert sample_resp.status_code == 201
    resume_id = sample_resp.json()["id"]

    # User B must receive 403 Forbidden
    forbidden = client.get(f"/api/resumes/{resume_id}", headers=headers_b)
    assert forbidden.status_code == 403

    # Owner A can download valid A4 PDF
    pdf_resp = client.get(f"/api/resumes/{resume_id}/pdf?template=modern", headers=headers_a)
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    reader = PdfReader(io.BytesIO(pdf_resp.content))
    assert len(reader.pages) == 1


def test_async_ai_summary_job_and_ownership_isolation(client: TestClient) -> None:
    """Verify async summary job completes with structured output and enforces owner isolation."""
    import time

    headers_a = _auth_headers(client, "job-owner-a")
    headers_b = _auth_headers(client, "job-owner-b")

    resume_id = client.post("/api/resumes/seed-sample", headers=headers_a).json()["id"]

    start_resp = client.post(
        "/api/ai/jobs/summary",
        headers=headers_a,
        json={"resume_id": resume_id, "target_role": "Software Intern", "tone": "concise"},
    )
    assert start_resp.status_code == 202
    job_id = start_resp.json()["job_id"]

    # Owner B must be forbidden from polling Owner A's AI job
    forbidden_poll = client.get(f"/api/ai/jobs/{job_id}", headers=headers_b)
    assert forbidden_poll.status_code == 403

    # Owner A polls until completed
    final_data = None
    for _ in range(25):
        poll = client.get(f"/api/ai/jobs/{job_id}", headers=headers_a)
        assert poll.status_code == 200
        body = poll.json()
        if body["status"] == "completed":
            final_data = body
            break
        assert body["status"] == "pending"
        time.sleep(0.1)

    assert final_data is not None
    assert final_data["result"]["result"]["generated_summary"]


def test_gemini_model_default_and_env_override(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify default Gemini model is gemini-3.5-flash-lite and GEMINI_MODEL env override works."""
    from app import config

    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    monkeypatch.delenv("GEMINI_TIMEOUT_SECONDS", raising=False)
    config.get_settings.cache_clear()
    s_default = config.get_settings()
    assert s_default.gemini_model == "gemini-3.5-flash-lite"
    assert s_default.gemini_timeout_seconds == 120

    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.8-flash")
    monkeypatch.setenv("GEMINI_TIMEOUT_SECONDS", "5")
    config.get_settings.cache_clear()
    s_override = config.get_settings()
    assert s_override.gemini_model == "gemini-3.8-flash"
    assert s_override.gemini_timeout_seconds == 10  # clamped >= 10s
    config.get_settings.cache_clear()


def test_gemini_transient_server_error_retries_and_succeeds(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Verify _call_gemini_structured retries once on transient ServerError and does not fall back to demo."""
    from types import SimpleNamespace
    from google import genai
    from app import config
    from app.schemas.ai import AISummaryOutput

    monkeypatch.setenv("GEMINI_API_KEY", "unit-test-placeholder-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    config.get_settings.cache_clear()

    attempts = {"count": 0}

    class ServerError(Exception):
        pass

    class _FakeModels:
        def generate_content(self, **_kwargs):
            attempts["count"] += 1
            if attempts["count"] == 1:
                raise ServerError("504 DEADLINE_EXCEEDED")
            return SimpleNamespace(
                parsed=AISummaryOutput(
                    generated_summary="Verified B.Tech student summary.",
                    verified_facts_used=["B.Tech CSE"],
                    missing_information_questions=[],
                    action_verb_suggestions=["Built"],
                )
            )

    monkeypatch.setattr(genai, "Client", lambda **_kw: SimpleNamespace(models=_FakeModels()))

    headers = _auth_headers(client, "retry-user")
    rid = client.post("/api/resumes/seed-sample", headers=headers).json()["id"]

    resp = client.post(
        "/api/ai/summary",
        headers=headers,
        json={"resume_id": rid, "target_role": "Backend Intern", "tone": "concise"},
    )
    config.get_settings.cache_clear()
    assert resp.status_code == 200
    body = resp.json()
    assert attempts["count"] == 2
    assert body["mode"] == "gemini"
    assert body["is_demo_mode"] is False
    assert body["model_used"] == "gemini-3.5-flash-lite"


def test_gemini_configured_failure_does_not_fallback_to_demo_mode(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Verify configured Gemini timeout/error returns 504/502 instead of silently falling back to demo mode."""
    from types import SimpleNamespace
    from google import genai
    from app import config

    monkeypatch.setenv("GEMINI_API_KEY", "unit-test-placeholder-key")
    config.get_settings.cache_clear()

    class _TimeoutModels:
        def generate_content(self, **_kwargs):
            raise TimeoutError("Read timed out")

    monkeypatch.setattr(genai, "Client", lambda **_kw: SimpleNamespace(models=_TimeoutModels()))

    headers = _auth_headers(client, "timeout-user")
    rid = client.post("/api/resumes/seed-sample", headers=headers).json()["id"]

    resp = client.post(
        "/api/ai/summary",
        headers=headers,
        json={"resume_id": rid, "target_role": "Backend Intern", "tone": "concise"},
    )
    config.get_settings.cache_clear()
    assert resp.status_code == 504
    assert "timed out" in resp.json()["detail"].lower()


def test_gemini_429_resource_exhausted_retries_and_maps_clearly(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Verify HTTP 429 RESOURCE_EXHAUSTED retries once safely and returns 429 if exhausted."""
    from types import SimpleNamespace
    from google import genai
    from google.genai.errors import ClientError
    from app import config
    from app.schemas.ai import AISummaryOutput

    monkeypatch.setenv("GEMINI_API_KEY", "unit-test-placeholder-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    config.get_settings.cache_clear()

    attempts = {"count": 0}

    class _Flaky429Models:
        def generate_content(self, **_kwargs):
            attempts["count"] += 1
            if attempts["count"] == 1:
                raise ClientError(
                    429,
                    {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "message": "Quota exceeded for minute."}},
                )
            return SimpleNamespace(
                parsed=AISummaryOutput(
                    generated_summary="Recovered after 429 retry.",
                    verified_facts_used=["B.Tech CSE"],
                    missing_information_questions=[],
                    action_verb_suggestions=["Built"],
                )
            )

    monkeypatch.setattr(genai, "Client", lambda **_kw: SimpleNamespace(models=_Flaky429Models()))
    headers = _auth_headers(client, "retry-429-user")
    rid = client.post("/api/resumes/seed-sample", headers=headers).json()["id"]

    ok_resp = client.post(
        "/api/ai/summary",
        headers=headers,
        json={"resume_id": rid, "target_role": "Backend Intern", "tone": "concise"},
    )
    assert ok_resp.status_code == 200
    assert attempts["count"] == 2
    assert ok_resp.json()["mode"] == "gemini"

    # Now verify exhausted 429 returns HTTP 429 with Google status and message
    class _Always429Models:
        def generate_content(self, **_kwargs):
            raise ClientError(
                429,
                {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "message": "Rate limit reached."}},
            )

    monkeypatch.setattr(genai, "Client", lambda **_kw: SimpleNamespace(models=_Always429Models()))
    fail_resp = client.post(
        "/api/ai/summary",
        headers=headers,
        json={"resume_id": rid, "target_role": "Backend Intern", "tone": "concise"},
    )
    config.get_settings.cache_clear()
    assert fail_resp.status_code == 429
    detail = fail_resp.json()["detail"]
    assert "429 RESOURCE_EXHAUSTED" in detail
    assert "Rate limit reached" in detail


@pytest.mark.parametrize(
    "upstream_code,google_status,google_msg,expected_http,expected_fragment",
    [
        (400, "INVALID_ARGUMENT", "Invalid schema field", 400, "400 INVALID_ARGUMENT"),
        (401, "UNAUTHENTICATED", "Invalid key ?key=AQ.SecretTestToken1234567890", 502, "401 UNAUTHENTICATED"),
        (403, "PERMISSION_DENIED", "Project billing disabled", 502, "403 PERMISSION_DENIED"),
        (404, "NOT_FOUND", "Model not found for API version", 502, "404 NOT_FOUND"),
    ],
)
def test_gemini_client_error_mapping_and_secret_redaction(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    upstream_code: int,
    google_status: str,
    google_msg: str,
    expected_http: int,
    expected_fragment: str,
) -> None:
    """Verify 400/401/403/404 ClientErrors map clearly and never leak API keys."""
    from types import SimpleNamespace
    from google import genai
    from google.genai.errors import ClientError
    from app import config

    fake_secret = "AQ.SecretTestToken1234567890"
    monkeypatch.setenv("GEMINI_API_KEY", fake_secret)
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    config.get_settings.cache_clear()

    class _ErrorModels:
        def generate_content(self, **_kwargs):
            raise ClientError(
                upstream_code,
                {"error": {"code": upstream_code, "status": google_status, "message": google_msg}},
            )

    monkeypatch.setattr(genai, "Client", lambda **_kw: SimpleNamespace(models=_ErrorModels()))
    headers = _auth_headers(client, f"err-{upstream_code}-user")
    rid = client.post("/api/resumes/seed-sample", headers=headers).json()["id"]

    resp = client.post(
        "/api/ai/summary",
        headers=headers,
        json={"resume_id": rid, "target_role": "Intern", "tone": "concise"},
    )
    config.get_settings.cache_clear()
    assert resp.status_code == expected_http
    detail = resp.json()["detail"]
    assert expected_fragment in detail
    assert fake_secret not in detail



