# Automated & Manual Test Report

**Test Environment:** Python 3.11.0, `pytest 9.2.0`, FastAPI `TestClient`, isolated SQLite test DB (`tmp_path`), `GEMINI_API_KEY` unset (deterministic `DEMO MODE` verified).

## Required Six Test Scenarios

| Test # | Scenario | Endpoint / Flow Tested | Expected Behavior | Status |
| --- | --- | --- | --- | --- |
| **TEST 1** | Create a resume with valid personal information | `POST /api/resumes` | Returns HTTP `201`, stores `resume` + `personal_details` in SQLite | **PASSED** |
| **TEST 2** | Reject an education end year earlier than its start year | `POST /api/resumes/{id}/education` (`start_year=2025, end_year=2022`) | Returns HTTP `422` with clear message (`End year (2022) cannot be earlier than start year (2025).`) | **PASSED** |
| **TEST 3** | Add multiple education records, projects, and skills | `POST /education`, `/projects`, `/skills` (plus empty-evidence rejection) | Persists 2 education, 2 projects, 2 skills; rejects skill with empty evidence (`422`) | **PASSED** |
| **TEST 4** | Generate an AI-assisted summary using actual user information | `POST /api/ai/summary` | Returns structured summary referencing actual university, project, and skill without fabricating data; clearly labels `DEMO MODE` when key is absent | **PASSED** |
| **TEST 5** | Save a resume and retrieve it from Saved Versions | `POST /versions`, `GET /versions`, `GET /api/resumes` | Persists version snapshot and retrieves it with timestamps and version count | **PASSED** |
| **TEST 6** | Edit and delete a saved resume and verify DB changes | `PATCH /versions/{vid}`, `PATCH /api/resumes/{id}`, `DELETE /api/resumes/{id}` | Renames version, updates resume label/summary, deletes resume, subsequent `GET` returns `404` | **PASSED** |
| **BONUS** | Ownership isolation & A4 PDF export | Cross-owner `GET /api/resumes/{id}`, `GET /api/resumes/{id}/pdf` | Non-owner receives HTTP `403`; owner receives valid 1-page `application/pdf` verified via `pypdf` | **PASSED** |

## Latest Pytest Output

```text
7 passed in 3.17s
```

## Live Full-Stack Verification

- Verified `uvicorn` FastAPI backend (`http://127.0.0.1:8000`) + `vite` React frontend (`http://127.0.0.1:5173`) communicating end-to-end via `/api/*` proxy.
- Verified `tsc -b && vite build` TypeScript type-checking and production bundle build (`dist/`).
- Captured live rendered browser screenshots of **My Details**, **Saved Versions**, and **Resume Preview** in `docs/screenshots/`.
