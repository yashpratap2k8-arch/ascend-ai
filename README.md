# ASCEND AI — AI-Powered Resume Builder

> **"Your Career. Your Next Chapter."** — *Build smarter resumes. Showcase your potential. Rise beyond limits.*

A futuristic, full-stack SaaS platform for building **truthful, evidence-backed, one-page A4 resumes** powered by **React + TypeScript + Tailwind CSS + Framer Motion**, **FastAPI + SQLAlchemy + SQLite**, **ReportLab PDF generation**, and the **Google Gemini API** (`google-genai`).

> **Core Principle — Zero Hallucinations:** The AI assistant never invents qualifications, degrees, grades, marks, skills, metrics, or work experience. Every skill must include supporting evidence, and missing facts trigger clarifying questions for the user instead of assumptions.

---

## Key Features

- **8 Complete Application Views**: Landing Page, Dashboard, My Details, Education, Projects & Skills (with optional Experience), AI Resume Assistant, One-Page A4 Resume Preview, and Saved Versions.
- **Strict Validation (Client + Server)**:
  - Email, phone, and URL validation (`http://`/`https://`).
  - **Education date invariant**: `end_year` can never be earlier than `start_year` (enforced by React form validation, Pydantic `@model_validator`, and SQLite `CHECK` constraint).
  - **Evidence-backed skills**: Skills cannot be saved without concrete supporting evidence.
- **Google Gemini AI Assistant (`google-genai` SDK)**:
  - Structured JSON output (`response_mime_type="application/json"`, `response_schema=...`) using `gemini-3.5-flash-lite`.
  - Summary generation strictly from user-entered facts, project bullet refinement, grammar correction, action verb suggestions, evidence-based skill grouping, missing-info questioning, and cross-section consistency auditing.
  - **Transparent DEMO MODE**: When `GEMINI_API_KEY` is unavailable, the backend runs a clearly labelled deterministic `DEMO MODE` without pretending real AI ran.
  - Sliding-window rate limiting on `/api/ai/*` endpoints.
- **Single-Page A4 Preview & PDF Export**:
  - Live A4 preview with 3 professional templates (`classic`, `modern`, `minimal`), browser print support, ReportLab PDF download, and multi-page overflow warnings.
- **Saved Versions & Snapshots**:
  - Save resumes, capture named point-in-time snapshots, rename versions, restore snapshots, edit drafts, and delete records in SQLite with full `created_at` / `updated_at` timestamps.
- **Sample Demo Seed Data**:
  - One-click clearly labelled `[SAMPLE DEMO] First-Year B.Tech CSE Resume` for demonstrations and viva walkthroughs.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, React Router v6, Axios, Lucide React |
| **Backend** | Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.x, ReportLab, PyPDF, `python-dotenv` |
| **Database** | SQLite (with foreign keys & check constraints enabled) |
| **AI Integration** | Official `google-genai` Python SDK (`gemini-3.5-flash-lite`) |
| **Testing** | Pytest + FastAPI `TestClient` + HTTPX |

---

## Database Schema & Ownership Model

### Relational Tables (`backend/app/models/resume.py`)

1. **`resumes`**: `id`, `owner_id` (indexed), `label`, `summary`, `template_id`, `is_sample`, `created_at`, `updated_at`
2. **`personal_details`**: `id`, `resume_id` (FK -> `resumes.id`, `ON DELETE CASCADE`, unique), `full_name`, `email`, `phone`, `city`, `country`, `linkedin_url`, `github_url`, `portfolio_url`
3. **`education`**: `id`, `resume_id` (FK -> `resumes.id`), `institution`, `degree`, `field_of_study`, `start_year`, `end_year`, `is_current` + `CHECK (end_year IS NULL OR end_year >= start_year)`
4. **`projects`**: `id`, `resume_id` (FK -> `resumes.id`), `title`, `description`, `tools`, `contribution`, `project_url`
5. **`skills`**: `id`, `resume_id` (FK -> `resumes.id`), `name`, `evidence`, `related_item`
6. **`experiences`** *(optional)*: `id`, `resume_id` (FK -> `resumes.id`), `organization`, `role`, `start_date`, `end_date`, `is_current`, `description`
7. **`resume_versions`**: `id`, `resume_id` (FK -> `resumes.id`), `owner_id`, `version_label`, `snapshot_json`, `created_at`, `updated_at`

- **Ownership Permissions (`backend/app/security.py` & `backend/app/services/auth_service.py`)**:
  - The backend **never trusts an `owner_id` supplied in a client request body or query string**.
  - Supports **Email/Password accounts** (`POST /api/auth/register`, `POST /api/auth/login`), **Google OAuth 2.0 Sign-In** (`GET /api/auth/google/url`, `POST /api/auth/google/callback`), and **isolated guest workspaces** (`POST /api/auth/session`).
  - All authenticated flows issue the same **HMAC-SHA256 signed token** (`SESSION_SECRET`) bound to an isolated `owner_id` (`acct_<hex>` for accounts, `demo_<hex>`/`user_<hex>` for workspaces).
  - Every protected endpoint extracts `owner_id` exclusively from the verified token signature (`get_current_owner_id`) and enforces `resume.owner_id == owner_id`, returning `403 Forbidden` if another user or workspace attempts access.

---

## Setup Instructions

### 1. Environment Variables

Copy `.env.example` to `.env` (or `backend/.env`):

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
DATABASE_URL=sqlite:///./ai_resume_builder.db
SESSION_SECRET=change-me-to-a-long-random-secret-in-production
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
AI_RATE_LIMIT_MAX_REQUESTS=20
AI_RATE_LIMIT_WINDOW_SECONDS=60
```

> **Security Note:** Never commit `.env` or expose `GEMINI_API_KEY` in frontend JavaScript or logs. Leave `GEMINI_API_KEY` unset or `your_api_key_here` to run in clearly labelled **DEMO MODE**.

### 2. Backend Setup (FastAPI + SQLite)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- SQLite tables are initialized automatically on FastAPI startup via `init_db()`.
- Open interactive Swagger API docs at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup (React + Vite)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

- Frontend runs at `http://localhost:5173` and proxies `/api/*` requests to `http://127.0.0.1:8000`.

### 4. Loading Sample Seed Data

Click **Load B.Tech Sample** in the Dashboard (or call `POST /api/resumes/seed-sample`) to insert a clearly labelled `[SAMPLE DEMO] First-Year B.Tech CSE Resume` with sample education, 2 academic projects, evidence-backed skills, and an initial saved snapshot.

### 5. Google Gemini API Setup

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Add `GEMINI_API_KEY=your_actual_key` to `backend/.env`.
3. Restart the backend server; `GET /api/ai/status` will report `"mode": "gemini"` with `"gemini_configured": true`.

### 6. Google Sign-In (OAuth 2.0) Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Go to **Google Auth Platform → Branding / OAuth consent screen**:
   - User Type: **External**.
   - App name: `ASCEND AI`.
   - Scopes: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   - While in **Testing** mode, add your Gmail address(es) under **Audience → Test users**.
3. Go to **Clients → Create Client → Web application**:
   - **Authorized JavaScript origins**:
     - `http://localhost:5173`
     - `https://ascend-ai-yash.vercel.app`
   - **Authorized redirect URIs** (exact matches):
     - `http://localhost:5173/auth/google/callback`
     - `http://127.0.0.1:5173/auth/google/callback`
     - `https://ascend-ai-yash.vercel.app/auth/google/callback`
4. Copy the generated **Client ID** and **Client Secret** into `backend/.env` (locally) and Render Environment Variables (production):

```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5173/auth/google/callback
```

> **Security Note:** Never expose `GOOGLE_CLIENT_SECRET` in `frontend/.env`, client JavaScript, or GitHub. The FastAPI backend performs code-for-token exchange with `GOOGLE_CLIENT_SECRET`, verifies the OIDC `id_token` cryptographically via `google-auth`, validates HMAC-signed OAuth `state` + PKCE `code_verifier`, and rejects unverified emails.

---

## REST API Overview

| Method & Endpoint | Description |
| --- | --- |
| `GET /api/health` | Health and Gemini configuration status |
| `POST /api/auth/session` | Issue signed HMAC workspace token |
| `POST /api/auth/register` | Register email/password account (`409` on duplicate email) |
| `POST /api/auth/login` | Sign in with email/password |
| `GET /api/auth/google/status` | Check whether Google OAuth 2.0 is configured |
| `GET /api/auth/google/url` | Generate Google OAuth 2.0 PKCE + HMAC-state URL |
| `POST /api/auth/google/callback` | Exchange OAuth code, verify Google ID token, link/create user & issue session token |
| `GET /api/auth/me` | Return verified `owner_id` and authenticated user profile |
| `GET /api/resumes` | List resumes owned by current session |
| `POST /api/resumes` | Create a new resume |
| `POST /api/resumes/seed-sample` | Seed sample B.Tech CSE demo resume |
| `GET /api/resumes/{id}` | Get full resume with all sections |
| `PATCH /api/resumes/{id}` | Update label, summary, template, or personal details |
| `DELETE /api/resumes/{id}` | Delete resume and cascade relations |
| `PUT /api/resumes/{id}/personal-details` | Create or update personal details |
| `POST /api/resumes/{id}/education` | Add education (rejects `end_year < start_year` with `422`) |
| `PUT / DELETE /api/resumes/{id}/education/{edu_id}` | Update or delete education entry |
| `POST / PUT / DELETE /api/resumes/{id}/projects` | CRUD for projects |
| `POST / PUT / DELETE /api/resumes/{id}/skills` | CRUD for evidence-backed skills |
| `POST / PUT / DELETE /api/resumes/{id}/experiences` | CRUD for optional experience |
| `GET /api/resumes/{id}/preview` | Preview data + A4 overflow check |
| `GET /api/resumes/{id}/pdf` | Download A4 PDF (`classic`, `modern`, `minimal`) |
| `GET / POST / PATCH / DELETE /api/resumes/{id}/versions` | Manage saved snapshots + `/restore` |
| `GET /api/ai/status` | Check Gemini vs DEMO MODE status |
| `POST /api/ai/summary` | Generate truthful summary |
| `POST /api/ai/project-improve` | Turn rough project notes into bullet points |
| `POST /api/ai/grammar` | Improve grammar and suggest action verbs |
| `POST /api/ai/skills-organize` | Group skills strictly by provided evidence |
| `POST /api/ai/review` | Cross-section consistency & quality audit |

---

## Testing

Run the automated test suite covering all 6 required test scenarios plus ownership isolation and PDF verification:

```bash
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
```

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for the recorded results of Tests 1–6.

---

## Deployment (Vercel + Render)

### Backend on Render

1. Push this repository to GitHub.
2. Create a new **Web Service** on Render (or use `render.yaml` Blueprint) with Root Directory `backend`:
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
3. **Database Storage Note (Render FREE vs Paid):**
   - On **Render FREE**, the filesystem is ephemeral, so SQLite (`DATABASE_URL=sqlite:///./ai_resume_builder.db`) stores data in a writable application-local directory **temporarily**—resumes and saved versions reset whenever the free service spins down, restarts, or redeploys.
   - For **persistent SQLite** on Render, upgrade to a paid instance with a Persistent Disk mounted at `/var/data` (`DATABASE_URL=sqlite:////var/data/ai_resume_builder.db`), or connect a managed PostgreSQL database.
4. Configure Render environment variables:
   - `GEMINI_API_KEY` (secret)
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `SESSION_SECRET` (long random string)
   - `CORS_ORIGINS=https://ascend-ai-yash.vercel.app`
   - `GOOGLE_CLIENT_ID` (from Google Cloud Console)
   - `GOOGLE_CLIENT_SECRET` (secret, backend only)
   - `GOOGLE_REDIRECT_URI=https://ascend-ai-yash.vercel.app/auth/google/callback`

### Frontend on Vercel

1. Import the GitHub repository in Vercel and set **Root Directory** to `frontend`.
2. `frontend/vercel.json` is preconfigured for React Router SPA rewrites.
3. Add Vercel environment variable:
   - `VITE_API_BASE_URL=https://your-render-backend.onrender.com`
4. Deploy and verify `CORS_ORIGINS` on Render includes your exact Vercel production URL.
