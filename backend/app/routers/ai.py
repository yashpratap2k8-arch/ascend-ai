"""AI Assistant API endpoints backed by Google Gemini (with async job support, DEMO MODE when unconfigured, and rate limiting)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.ai import (
    AIGrammarRequest,
    AIGrammarResponse,
    AIProjectImproveRequest,
    AIProjectImproveResponse,
    AIReviewRequest,
    AIReviewResponse,
    AISkillOrganizeRequest,
    AISkillOrganizeResponse,
    AIStatusResponse,
    AISummaryJobCreated,
    AISummaryJobStatus,
    AISummaryRequest,
    AISummaryResponse,
)
from app.security import enforce_ai_rate_limit, get_current_owner_id
from app.services import ai_service
from app.services.resume_service import get_owned_resume_or_404

router = APIRouter(prefix="/api/ai", tags=["AI Assistant"])


@router.get("/status", response_model=AIStatusResponse)
def ai_status(_owner_id: str = Depends(get_current_owner_id)) -> AIStatusResponse:
    """Return whether live Google Gemini AI or transparent DEMO MODE is active."""
    return ai_service.get_ai_status()


@router.post("/summary", response_model=AISummaryResponse)
def generate_ai_summary(
    payload: AISummaryRequest,
    owner_id: str = Depends(enforce_ai_rate_limit),
    db: Session = Depends(get_db),
) -> AISummaryResponse:
    resume = get_owned_resume_or_404(db, payload.resume_id, owner_id)
    return ai_service.generate_summary(resume, payload.target_role, payload.tone)


@router.post("/jobs/summary", response_model=AISummaryJobCreated, status_code=status.HTTP_202_ACCEPTED)
def start_ai_summary_job(
    payload: AISummaryRequest,
    owner_id: str = Depends(enforce_ai_rate_limit),
    db: Session = Depends(get_db),
) -> AISummaryJobCreated:
    """Start summary generation asynchronously so proxy 100s timeouts cannot interrupt Gemini."""
    resume = get_owned_resume_or_404(db, payload.resume_id, owner_id)
    job_id = ai_service.create_summary_job(resume, owner_id, payload.target_role, payload.tone)
    return AISummaryJobCreated(job_id=job_id, status="pending")


@router.get("/jobs/{job_id}", response_model=AISummaryJobStatus)
def get_ai_summary_job(
    job_id: str,
    owner_id: str = Depends(get_current_owner_id),
) -> AISummaryJobStatus:
    job = ai_service.get_summary_job(job_id, owner_id)
    return AISummaryJobStatus(
        job_id=job.job_id,
        status=job.status,
        result=job.result,
        error=job.error,
    )


@router.post("/project-improve", response_model=AIProjectImproveResponse)
def improve_project(
    payload: AIProjectImproveRequest,
    owner_id: str = Depends(enforce_ai_rate_limit),
    db: Session = Depends(get_db),
) -> AIProjectImproveResponse:
    resume = get_owned_resume_or_404(db, payload.resume_id, owner_id)
    return ai_service.improve_project_description(
        resume=resume,
        title=payload.title,
        raw_description=payload.raw_description,
        tools=payload.tools,
        contribution=payload.contribution,
    )


@router.post("/grammar", response_model=AIGrammarResponse)
def check_grammar(
    payload: AIGrammarRequest,
    _owner_id: str = Depends(enforce_ai_rate_limit),
) -> AIGrammarResponse:
    return ai_service.correct_grammar(payload.text, payload.context)


@router.post("/skills-organize", response_model=AISkillOrganizeResponse)
def organize_skills(
    payload: AISkillOrganizeRequest,
    owner_id: str = Depends(enforce_ai_rate_limit),
    db: Session = Depends(get_db),
) -> AISkillOrganizeResponse:
    resume = get_owned_resume_or_404(db, payload.resume_id, owner_id)
    return ai_service.organize_skills(resume)


@router.post("/review", response_model=AIReviewResponse)
def review_resume(
    payload: AIReviewRequest,
    owner_id: str = Depends(enforce_ai_rate_limit),
    db: Session = Depends(get_db),
) -> AIReviewResponse:
    resume = get_owned_resume_or_404(db, payload.resume_id, owner_id)
    return ai_service.review_resume_consistency(resume)
