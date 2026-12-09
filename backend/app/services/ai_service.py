"""Google Gemini AI service with strict anti-hallucination guardrails and explicit DEMO MODE fallback."""

from __future__ import annotations

import json
import logging
import re
import secrets
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Any, Dict, List, Literal, Optional, Tuple, Type, TypeVar

from fastapi import HTTPException, status
from pydantic import BaseModel, ValidationError

from app.config import get_settings
from app.models.resume import Resume
from app.schemas.ai import (
    AIGrammarOutput,
    AIGrammarResponse,
    AIProjectImproveOutput,
    AIProjectImproveResponse,
    AIReviewOutput,
    AIReviewResponse,
    AISkillOrganizeOutput,
    AISkillOrganizeResponse,
    AIStatusResponse,
    AISummaryOutput,
    AISummaryResponse,
    ConsistencyIssue,
    SkillCategoryGroup,
)

logger = logging.getLogger("ai_resume_builder.ai")
T = TypeVar("T", bound=BaseModel)

TRUTHFUL_SYSTEM_INSTRUCTION = """You are a strict, truthful career and academic resume editor.
CRITICAL RULES — NEVER VIOLATE THESE:
1. NEVER invent, assume, or fabricate qualifications, degrees, grades/GPA/marks, skills, technologies, projects, achievements, metrics (e.g., do not invent "improved performance by 40%"), or work experience.
2. Only use facts explicitly present in the provided user resume JSON.
3. If important information is missing (such as target role, project outcome, dates, or skill evidence), put clear questions for the user inside missing_information_questions / missing_details_questions instead of guessing.
4. Keep every suggestion concise, truthful, grammatically strong, and suitable for a one-page A4 resume.
5. Output strictly valid JSON matching the requested schema."""


def _resume_facts_payload(resume: Resume) -> Dict[str, Any]:
    pd = resume.personal_details
    return {
        "label": resume.label,
        "current_summary": resume.summary,
        "personal_details": {
            "full_name": pd.full_name if pd else "",
            "city": pd.city if pd else "",
            "country": pd.country if pd else "",
            "has_email": bool(pd and pd.email),
            "has_phone": bool(pd and pd.phone),
            "has_linkedin": bool(pd and pd.linkedin_url),
            "has_github": bool(pd and pd.github_url),
            "has_portfolio": bool(pd and pd.portfolio_url),
        },
        "education": [
            {
                "institution": e.institution,
                "degree": e.degree,
                "field_of_study": e.field_of_study,
                "start_year": e.start_year,
                "end_year": e.end_year,
                "is_current": e.is_current,
            }
            for e in resume.education
        ],
        "projects": [
            {
                "title": p.title,
                "description": p.description,
                "tools": p.tools,
                "contribution": p.contribution,
                "project_url": p.project_url,
            }
            for p in resume.projects
        ],
        "skills": [
            {
                "name": s.name,
                "evidence": s.evidence,
                "related_item": s.related_item,
            }
            for s in resume.skills
        ],
        "experiences": [
            {
                "organization": ex.organization,
                "role": ex.role,
                "start_date": ex.start_date,
                "end_date": ex.end_date,
                "is_current": ex.is_current,
                "description": ex.description,
            }
            for ex in resume.experiences
        ],
    }


def get_ai_status() -> AIStatusResponse:
    settings = get_settings()
    if settings.is_gemini_configured:
        return AIStatusResponse(
            gemini_configured=True,
            mode="gemini",
            model=settings.gemini_model,
            message=f"Connected to Google Gemini ({settings.gemini_model}).",
        )
    return AIStatusResponse(
        gemini_configured=False,
        mode="demo",
        model="demo-rule-based",
        message="DEMO MODE: GEMINI_API_KEY is not configured. Using transparent rule-based assistance strictly from your entered facts.",
    )


def _sanitize_gemini_error(raw: str, api_key: str) -> str:
    """Strip any API keys or URL key query parameters from upstream exception messages."""
    cleaned = raw or ""
    if api_key:
        cleaned = cleaned.replace(api_key, "[REDACTED]")
    cleaned = re.sub(r"([?&]key=)[^&\s\"']+", r"\1[REDACTED]", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bAQ\.[A-Za-z0-9_-]{12,}\b", "[REDACTED]", cleaned)
    cleaned = re.sub(r"\bAIza[0-9A-Za-z_-]{12,}\b", "[REDACTED]", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:240] if len(cleaned) > 240 else cleaned


def _map_gemini_exception(
    exc: Exception,
    model: str,
    timeout_seconds: int,
    api_key: str,
) -> Tuple[int, str, bool]:
    """Map Google Gemini SDK/HTTP exceptions to (http_status, actionable_message, should_retry)."""
    err_name = type(exc).__name__
    raw_code = getattr(exc, "code", None)
    upstream_code: Optional[int] = int(raw_code) if isinstance(raw_code, int) else None
    google_status = str(getattr(exc, "status", "") or "").strip()
    raw_msg = getattr(exc, "message", None) or str(exc)
    clean_msg = _sanitize_gemini_error(str(raw_msg), api_key) or err_name

    code_label = f"{upstream_code} {google_status}".strip() if upstream_code else (google_status or err_name)

    if upstream_code == 400:
        return (
            status.HTTP_400_BAD_REQUEST,
            f"Gemini rejected the request ({code_label}): {clean_msg}",
            False,
        )
    if upstream_code == 401:
        return (
            status.HTTP_502_BAD_GATEWAY,
            f"Gemini API authentication failed ({code_label}): verify GEMINI_API_KEY configuration. ({clean_msg})",
            False,
        )
    if upstream_code == 403:
        return (
            status.HTTP_502_BAD_GATEWAY,
            f"Gemini API permission denied ({code_label}): verify API key permissions or quota. ({clean_msg})",
            False,
        )
    if upstream_code == 404:
        return (
            status.HTTP_502_BAD_GATEWAY,
            f"Gemini model '{model}' was not found or is unsupported ({code_label}): {clean_msg}",
            False,
        )
    if upstream_code == 429 or "RESOURCE_EXHAUSTED" in google_status.upper():
        return (
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Gemini API rate limit or quota exceeded ({code_label}): {clean_msg}. Please wait a moment and retry.",
            True,
        )

    is_timeout = upstream_code == 504 or "Timeout" in err_name or "timed out" in clean_msg.lower()
    if is_timeout:
        return (
            status.HTTP_504_GATEWAY_TIMEOUT,
            f"Gemini API timed out after {timeout_seconds}s ({code_label}): {clean_msg}. Please retry.",
            True,
        )

    is_transient_upstream = (
        upstream_code in {500, 502, 503}
        or any(tok in err_name for tok in ("Connect", "Unavailable", "ServerError"))
    )
    if is_transient_upstream:
        return (
            status.HTTP_502_BAD_GATEWAY,
            f"Gemini upstream service error ({code_label}): {clean_msg}. Please retry.",
            True,
        )

    return (
        status.HTTP_502_BAD_GATEWAY,
        f"Gemini API request failed ({code_label}): {clean_msg}. Please retry.",
        False,
    )


def _call_gemini_structured(prompt: str, output_schema: Type[T]) -> Tuple[Optional[T], Optional[str], int]:
    """Invoke Google Gemini via the official google-genai SDK with structured JSON validation and 1 transient retry."""
    settings = get_settings()
    if not settings.is_gemini_configured:
        return None, "GEMINI_API_KEY not configured", status.HTTP_503_SERVICE_UNAVAILABLE

    from google import genai
    from google.genai import types

    timeout_ms = settings.gemini_timeout_seconds * 1000
    last_err = "Gemini API request failed."
    last_code = status.HTTP_502_BAD_GATEWAY

    for attempt in range(2):
        try:
            client = genai.Client(
                api_key=settings.gemini_api_key,
                http_options=types.HttpOptions(timeout=timeout_ms),
            )
            config_kwargs: Dict[str, Any] = {
                "system_instruction": TRUTHFUL_SYSTEM_INSTRUCTION,
                "response_mime_type": "application/json",
                "response_schema": output_schema,
                "temperature": 0.2,
            }
            if "3.8" in settings.gemini_model:
                config_kwargs["thinking_config"] = types.ThinkingConfig(thinking_level="low")

            response = client.models.generate_content(
                model=settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(**config_kwargs),
            )

            if getattr(response, "parsed", None) is not None:
                parsed = response.parsed
                if isinstance(parsed, output_schema):
                    return parsed, None, 200
                return output_schema.model_validate(parsed), None, 200

            raw_text = (getattr(response, "text", None) or "").strip()
            if not raw_text:
                last_err = "Gemini returned an empty response."
                last_code = status.HTTP_502_BAD_GATEWAY
                continue
            return output_schema.model_validate_json(raw_text), None, 200
        except (ValidationError, json.JSONDecodeError) as exc:
            logger.warning("Gemini returned invalid structured JSON (attempt %d): %s", attempt + 1, type(exc).__name__)
            last_err = f"Gemini returned invalid structured output ({type(exc).__name__})."
            last_code = status.HTTP_502_BAD_GATEWAY
        except Exception as exc:
            mapped_code, mapped_err, should_retry = _map_gemini_exception(
                exc=exc,
                model=settings.gemini_model,
                timeout_seconds=settings.gemini_timeout_seconds,
                api_key=settings.gemini_api_key,
            )
            logger.error("Gemini API error (attempt %d): %s", attempt + 1, mapped_err)
            last_code = mapped_code
            last_err = mapped_err
            if attempt == 0 and should_retry:
                time.sleep(1.0 if mapped_code == status.HTTP_429_TOO_MANY_REQUESTS else 0.8)
                continue
            break

    return None, last_err, last_code


def _missing_questions_for_facts(facts: Dict[str, Any]) -> List[str]:
    questions: List[str] = []
    pd = facts.get("personal_details", {})
    if not (pd.get("full_name") or "").strip():
        questions.append("What is your full legal/professional name?")
    if not pd.get("has_email"):
        questions.append("Which professional email address should recruiters use to contact you?")
    if not (pd.get("has_github") or pd.get("has_linkedin") or pd.get("has_portfolio")):
        questions.append("Do you have a GitHub, LinkedIn, or portfolio link you can share?")
    if not facts.get("education"):
        questions.append("What is your current or highest educational qualification (institution, degree, and years)?")
    if not facts.get("projects"):
        questions.append("Which academic or personal projects can you add to demonstrate your practical skills?")
    if not facts.get("skills"):
        questions.append("Which technical skills can you list along with concrete project or coursework evidence?")
    return questions


def _missing_questions_for_resume(resume: Resume) -> List[str]:
    return _missing_questions_for_facts(_resume_facts_payload(resume))


def generate_summary_from_facts(
    facts: Dict[str, Any],
    target_role: Optional[str],
    tone: str,
) -> AISummaryResponse:
    settings = get_settings()

    if settings.is_gemini_configured:
        prompt = (
            f"Generate a truthful {tone} professional resume summary (2-4 sentences) using ONLY these verified resume facts.\n"
            f"Target role (if specified by user): {target_role or 'Not specified'}\n"
            f"Resume facts JSON:\n{json.dumps(facts, indent=2)}\n"
            "List the exact verified_facts_used, ask missing_information_questions for any missing details, "
            "and provide action_verb_suggestions suitable for their projects."
        )
        parsed, err, err_code = _call_gemini_structured(prompt, AISummaryOutput)
        if parsed is not None:
            return AISummaryResponse(
                mode="gemini",
                is_demo_mode=False,
                model_used=settings.gemini_model,
                notice=f"Generated by Google Gemini ({settings.gemini_model}) strictly from your entered data.",
                result=parsed,
            )
        raise HTTPException(status_code=err_code, detail=err or "Gemini summary generation failed.")

    # Explicit DEMO MODE when GEMINI_API_KEY is not configured
    demo_notice = (
        "DEMO MODE: GEMINI_API_KEY is not configured. Generated deterministically using only your entered facts."
    )

    verified_facts: List[str] = []
    sentences: List[str] = []

    education = facts.get("education", [])
    skills = facts.get("skills", [])
    projects = facts.get("projects", [])
    experiences = facts.get("experiences", [])

    if education:
        top_edu = education[0]
        field = top_edu.get("field_of_study", "")
        degree = top_edu.get("degree", "")
        inst = top_edu.get("institution", "")
        degree_str = f"{degree} in {field}".strip() if field else degree
        verified_facts.append(f"{degree_str} at {inst}")
        status_word = "pursuing" if top_edu.get("is_current") else "completed"
        sentences.append(f"Student {status_word} {degree_str} at {inst}.")
    else:
        sentences.append("Motivated candidate building a verified, project-focused academic profile.")

    if skills:
        skill_names = [s["name"] for s in skills[:6]]
        verified_facts.append(f"Skills with evidence: {', '.join(skill_names)}")
        sentences.append(f"Demonstrated hands-on experience with {', '.join(skill_names)}.")

    if projects:
        proj_titles = [p["title"] for p in projects[:2]]
        verified_facts.append(f"Projects: {', '.join(proj_titles)}")
        sentences.append(f"Applied technical concepts across projects including {' and '.join(proj_titles)}.")

    if experiences:
        exp = experiences[0]
        verified_facts.append(f"Experience: {exp['role']} at {exp['organization']}")
        sentences.append(f"Gained practical exposure as {exp['role']} at {exp['organization']}.")

    if target_role:
        sentences.append(f"Focused on contributing effectively toward {target_role} opportunities.")

    questions = _missing_questions_for_facts(facts)
    if not target_role:
        questions.append("What specific role, internship, or domain are you targeting?")

    return AISummaryResponse(
        mode="demo",
        is_demo_mode=True,
        model_used="demo-rule-based",
        notice=demo_notice,
        result=AISummaryOutput(
            generated_summary=" ".join(sentences),
            verified_facts_used=verified_facts,
            missing_information_questions=questions,
            action_verb_suggestions=["Built", "Designed", "Implemented", "Structured", "Tested", "Collaborated"],
        ),
    )


def generate_summary(resume: Resume, target_role: Optional[str], tone: str) -> AISummaryResponse:
    return generate_summary_from_facts(_resume_facts_payload(resume), target_role, tone)


@dataclass
class _SummaryJob:
    job_id: str
    owner_id: str
    status: Literal["pending", "completed", "failed"] = "pending"
    result: Optional[AISummaryResponse] = None
    error: Optional[str] = None
    created_at: float = field(default_factory=time.time)


_JOBS_LOCK = threading.Lock()
_SUMMARY_JOBS: Dict[str, _SummaryJob] = {}
_JOB_EXECUTOR = ThreadPoolExecutor(max_workers=4, thread_name_prefix="ascend_ai_job")


def _prune_old_jobs_locked() -> None:
    cutoff = time.time() - 900  # 15 minutes TTL
    stale = [jid for jid, job in _SUMMARY_JOBS.items() if job.created_at < cutoff]
    for jid in stale:
        _SUMMARY_JOBS.pop(jid, None)


def create_summary_job(
    resume: Resume,
    owner_id: str,
    target_role: Optional[str],
    tone: str,
) -> str:
    """Enqueue an async summary job detached from the request DB session."""
    facts = _resume_facts_payload(resume)
    job_id = secrets.token_urlsafe(12)
    with _JOBS_LOCK:
        _prune_old_jobs_locked()
        _SUMMARY_JOBS[job_id] = _SummaryJob(job_id=job_id, owner_id=owner_id)

    def _run() -> None:
        try:
            res = generate_summary_from_facts(facts, target_role, tone)
            with _JOBS_LOCK:
                job = _SUMMARY_JOBS.get(job_id)
                if job:
                    job.status = "completed"
                    job.result = res
        except HTTPException as exc:
            with _JOBS_LOCK:
                job = _SUMMARY_JOBS.get(job_id)
                if job:
                    job.status = "failed"
                    job.error = str(exc.detail)
        except Exception as exc:
            logger.error("Async AI summary job failed: %s", type(exc).__name__)
            with _JOBS_LOCK:
                job = _SUMMARY_JOBS.get(job_id)
                if job:
                    job.status = "failed"
                    job.error = f"AI summary generation failed ({type(exc).__name__})."

    _JOB_EXECUTOR.submit(_run)
    return job_id


def get_summary_job(job_id: str, owner_id: str) -> _SummaryJob:
    with _JOBS_LOCK:
        _prune_old_jobs_locked()
        job = _SUMMARY_JOBS.get(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Summary job not found or expired. Please click Retry to generate a new summary.",
        )
    if job.owner_id != owner_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this AI job.",
        )
    return job


def improve_project_description(
    resume: Resume,
    title: str,
    raw_description: str,
    tools: str,
    contribution: str,
) -> AIProjectImproveResponse:
    settings = get_settings()
    if settings.is_gemini_configured:
        prompt = (
            "Convert this rough project description into 2-4 crisp, professional resume bullet points.\n"
            "Do NOT invent metrics, users, performance numbers, or technologies not listed below.\n"
            f"Project Title: {title}\n"
            f"Raw Description: {raw_description}\n"
            f"Technologies Listed: {tools or 'None provided'}\n"
            f"Personal Contribution: {contribution or 'None provided'}\n"
        )
        parsed, err, err_code = _call_gemini_structured(prompt, AIProjectImproveOutput)
        if parsed is not None:
            return AIProjectImproveResponse(
                mode="gemini",
                is_demo_mode=False,
                model_used=settings.gemini_model,
                notice=f"Generated by Google Gemini ({settings.gemini_model}) strictly from your project details.",
                result=parsed,
            )
        raise HTTPException(status_code=err_code, detail=err or "Gemini project improvement failed.")
    else:
        demo_notice = "DEMO MODE: GEMINI_API_KEY is not configured. Formatted deterministically from your project text."

    bullets: List[str] = []
    cleaned_desc = re.sub(r"\s+", " ", raw_description).strip().rstrip(".")
    if cleaned_desc:
        first_char = cleaned_desc[0].upper() + cleaned_desc[1:]
        if tools.strip():
            bullets.append(f"Developed {title} using {tools.strip()}: {first_char}.")
        else:
            bullets.append(f"Developed {title}: {first_char}.")

    if contribution.strip():
        cleaned_contrib = re.sub(r"\s+", " ", contribution).strip().rstrip(".")
        bullets.append(f"Executed individual responsibilities: {cleaned_contrib}.")

    missing_q: List[str] = []
    if not tools.strip():
        missing_q.append("Which programming languages, frameworks, or tools did you use in this project?")
    if not contribution.strip():
        missing_q.append("What specific part of this project did you personally build or test?")

    grammar_notes = [
        "Start each bullet with a strong past-tense action verb (e.g., Built, Designed, Implemented).",
        "Keep project bullets to 1-2 lines so your resume fits cleanly on a single A4 page.",
    ]

    return AIProjectImproveResponse(
        mode="demo",
        is_demo_mode=True,
        model_used="demo-rule-based",
        notice=demo_notice,
        result=AIProjectImproveOutput(
            improved_bullets=bullets,
            grammar_notes=grammar_notes,
            suggested_action_verbs=["Architected", "Implemented", "Developed", "Validated", "Integrated"],
            missing_details_questions=missing_q,
        ),
    )


def correct_grammar(text: str, context: str) -> AIGrammarResponse:
    settings = get_settings()
    if settings.is_gemini_configured:
        prompt = (
            f"Improve grammar, clarity, and sentence structure for this {context} text without adding any new facts or claims.\n"
            f"Original text:\n{text}"
        )
        parsed, err, err_code = _call_gemini_structured(prompt, AIGrammarOutput)
        if parsed is not None:
            return AIGrammarResponse(
                mode="gemini",
                is_demo_mode=False,
                model_used=settings.gemini_model,
                notice=f"Grammar review generated by Google Gemini ({settings.gemini_model}).",
                result=parsed,
            )
        raise HTTPException(status_code=err_code, detail=err or "Gemini grammar check failed.")
    else:
        demo_notice = "DEMO MODE: GEMINI_API_KEY is not configured. Applied deterministic grammar & capitalization cleanup."

    normalized = re.sub(r"\s+", " ", text).strip()
    if normalized:
        normalized = normalized[0].upper() + normalized[1:]
        if normalized[-1] not in ".!?":
            normalized += "."
    normalized = re.sub(r"\bi\b", "I", normalized)
    normalized = re.sub(r"\s+([,.;:!?])", r"\1", normalized)

    changes = []
    if normalized != text.strip():
        changes.append("Normalized spacing, punctuation, and sentence capitalization.")
    else:
        changes.append("Sentence structure and punctuation already look clean.")

    return AIGrammarResponse(
        mode="demo",
        is_demo_mode=True,
        model_used="demo-rule-based",
        notice=demo_notice,
        result=AIGrammarOutput(
            corrected_text=normalized,
            changes_explained=changes,
            suggested_action_verbs=["Engineered", "Created", "Organized", "Delivered", "Verified"],
        ),
    )


def organize_skills(resume: Resume) -> AISkillOrganizeResponse:
    settings = get_settings()
    facts = _resume_facts_payload(resume)

    if settings.is_gemini_configured:
        prompt = (
            "Organize ONLY the user's provided skills into logical categories based strictly on their provided evidence.\n"
            "Do NOT add any new skills not already in the list. Flag any skill whose evidence is vague.\n"
            f"Resume facts JSON:\n{json.dumps(facts, indent=2)}"
        )
        parsed, err, err_code = _call_gemini_structured(prompt, AISkillOrganizeOutput)
        if parsed is not None:
            return AISkillOrganizeResponse(
                mode="gemini",
                is_demo_mode=False,
                model_used=settings.gemini_model,
                notice=f"Skills organized by Google Gemini ({settings.gemini_model}) strictly from provided evidence.",
                result=parsed,
            )
        raise HTTPException(status_code=err_code, detail=err or "Gemini skill organization failed.")
    else:
        demo_notice = "DEMO MODE: GEMINI_API_KEY is not configured. Grouped your skills deterministically using provided evidence."

    buckets: Dict[str, List[str]] = {
        "Programming Languages": [],
        "Web & Frameworks": [],
        "Tools & Platforms": [],
        "Other Verified Skills": [],
    }
    weak_skills: List[str] = []

    lang_keywords = {"python", "c", "c++", "java", "javascript", "typescript", "sql", "go", "rust"}
    web_keywords = {"html", "css", "react", "tailwind", "fastapi", "node", "django", "flask", "vite"}
    tool_keywords = {"git", "github", "docker", "linux", "pytest", "sqlite", "vscode"}

    for skill in resume.skills:
        lower = skill.name.lower()
        if any(k in lower for k in lang_keywords):
            buckets["Programming Languages"].append(skill.name)
        elif any(k in lower for k in web_keywords):
            buckets["Web & Frameworks"].append(skill.name)
        elif any(k in lower for k in tool_keywords):
            buckets["Tools & Platforms"].append(skill.name)
        else:
            buckets["Other Verified Skills"].append(skill.name)

        if len(skill.evidence.strip()) < 15:
            weak_skills.append(f"{skill.name}: evidence is brief ('{skill.evidence}') — add concrete project details.")

    groups = [
        SkillCategoryGroup(
            category=cat,
            skills=names,
            evidence_summary=f"Backed by {len(names)} user-verified skill entry/entries.",
        )
        for cat, names in buckets.items()
        if names
    ]

    questions = []
    if not resume.skills:
        questions.append("You have not added any skills yet. Which skills can you back with coursework or project evidence?")
    elif weak_skills:
        questions.append("Can you expand the brief skill evidence with specific tasks or deliverables you built?")

    return AISkillOrganizeResponse(
        mode="demo",
        is_demo_mode=True,
        model_used="demo-rule-based",
        notice=demo_notice,
        result=AISkillOrganizeOutput(
            organized_groups=groups,
            unsupported_or_weak_skills=weak_skills,
            missing_information_questions=questions,
        ),
    )


def review_resume_consistency(resume: Resume) -> AIReviewResponse:
    settings = get_settings()
    facts = _resume_facts_payload(resume)

    if settings.is_gemini_configured:
        prompt = (
            "Review this resume strictly for truthfulness, consistency between education, projects, and skills, "
            "missing information, and actionable quality improvements. NEVER invent facts or metrics.\n"
            f"Resume facts JSON:\n{json.dumps(facts, indent=2)}"
        )
        parsed, err, err_code = _call_gemini_structured(prompt, AIReviewOutput)
        if parsed is not None:
            return AIReviewResponse(
                mode="gemini",
                is_demo_mode=False,
                model_used=settings.gemini_model,
                notice=f"Consistency & quality audit by Google Gemini ({settings.gemini_model}).",
                result=parsed,
            )
        raise HTTPException(status_code=err_code, detail=err or "Gemini consistency audit failed.")
    else:
        demo_notice = "DEMO MODE: GEMINI_API_KEY is not configured. Performed deterministic consistency & completeness audit."

    issues: List[ConsistencyIssue] = []
    suggestions: List[str] = []
    questions = _missing_questions_for_resume(resume)

    # Check consistency between project tools and listed skills
    project_tools_text = " ".join((p.tools or "").lower() + " " + (p.description or "").lower() for p in resume.projects)
    for skill in resume.skills:
        skill_token = skill.name.lower().split()[0]
        if resume.projects and skill_token not in project_tools_text and not skill.related_item.strip():
            issues.append(
                ConsistencyIssue(
                    severity="low",
                    section="Skills & Projects",
                    issue=f"Skill '{skill.name}' is not explicitly linked to a listed project.",
                    recommendation=f"Mention '{skill.name}' in the related project/experience field or reference the coursework where you used it.",
                )
            )

    if not resume.summary or len(resume.summary.strip()) < 30:
        issues.append(
            ConsistencyIssue(
                severity="high",
                section="Professional Summary",
                issue="Professional summary is missing or too short.",
                recommendation="Add a concise 2-3 sentence summary grounded in your degree and projects.",
            )
        )

    for edu in resume.education:
        if edu.end_year is not None and edu.end_year < edu.start_year:
            issues.append(
                ConsistencyIssue(
                    severity="high",
                    section="Education",
                    issue=f"Invalid year range for {edu.institution}: {edu.start_year}–{edu.end_year}.",
                    recommendation="Correct the end year so it is never earlier than the start year.",
                )
            )

    if len(resume.projects) == 1:
        suggestions.append("Consider adding a second academic or personal project if you have one to strengthen practical evidence.")
    if resume.personal_details and not resume.personal_details.github_url:
        suggestions.append("Add your GitHub profile URL if you host code repositories for your projects.")
    if not issues:
        suggestions.append("All entered sections are internally consistent with zero unsupported claims detected.")

    overall = (
        f"Checked {len(resume.education)} education record(s), {len(resume.projects)} project(s), "
        f"and {len(resume.skills)} evidence-backed skill(s). "
        + ("No major consistency errors found." if not issues else f"Found {len(issues)} item(s) to review.")
    )

    return AIReviewResponse(
        mode="demo",
        is_demo_mode=True,
        model_used="demo-rule-based",
        notice=demo_notice,
        result=AIReviewOutput(
            overall_assessment=overall,
            consistency_checks=issues,
            missing_information_questions=questions,
            quality_suggestions=suggestions,
            action_verb_upgrades=["Built", "Implemented", "Structured", "Tested", "Documented"],
        ),
    )
