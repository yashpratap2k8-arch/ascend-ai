"""Business logic helpers for resume completion, ownership checks, and version snapshots."""

from __future__ import annotations

import json
from typing import Dict, List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.resume import Resume
from app.schemas.resume import ResumeCompletion, ResumeRead


def compute_completion(resume: Resume) -> ResumeCompletion:
    """Calculate deterministic completion percentage and missing sections."""
    pd = resume.personal_details
    has_personal = bool(pd and pd.full_name.strip() and pd.email.strip())
    has_summary = bool(resume.summary and len(resume.summary.strip()) >= 20)
    has_education = len(resume.education) > 0
    has_projects = len(resume.projects) > 0
    has_skills = len(resume.skills) > 0

    checks = [
        ("Personal Details", has_personal),
        ("Professional Summary", has_summary),
        ("Education", has_education),
        ("Projects", has_projects),
        ("Evidence-Backed Skills", has_skills),
    ]
    completed = sum(1 for _, ok in checks if ok)
    missing = [label for label, ok in checks if not ok]
    percentage = int((completed / len(checks)) * 100)

    return ResumeCompletion(
        percentage=percentage,
        has_personal_details=has_personal,
        has_summary=has_summary,
        has_education=has_education,
        has_projects=has_projects,
        has_skills=has_skills,
        missing_sections=missing,
    )


def serialize_resume(resume: Resume) -> ResumeRead:
    """Convert an ORM Resume into a ResumeRead schema with completion stats."""
    data = ResumeRead.model_validate(resume)
    data.completion = compute_completion(resume)
    return data


def get_owned_resume_or_404(db: Session, resume_id: int, owner_id: str) -> Resume:
    """Fetch a resume with all relations and enforce strict owner_id isolation."""
    resume = (
        db.query(Resume)
        .options(
            joinedload(Resume.personal_details),
            joinedload(Resume.education),
            joinedload(Resume.projects),
            joinedload(Resume.skills),
            joinedload(Resume.experiences),
            joinedload(Resume.versions),
        )
        .filter(Resume.id == resume_id)
        .first()
    )
    if not resume:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Resume {resume_id} was not found.",
        )
    if resume.owner_id != owner_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access or modify this resume.",
        )
    return resume


def build_resume_snapshot_dict(resume: Resume) -> Dict:
    """Create a JSON-serializable point-in-time snapshot of all resume sections."""
    pd = resume.personal_details
    return {
        "label": resume.label,
        "summary": resume.summary,
        "template_id": resume.template_id,
        "personal_details": {
            "full_name": pd.full_name if pd else "",
            "email": pd.email if pd else "",
            "phone": pd.phone if pd else "",
            "city": pd.city if pd else "",
            "country": pd.country if pd else "",
            "linkedin_url": pd.linkedin_url if pd else "",
            "github_url": pd.github_url if pd else "",
            "portfolio_url": pd.portfolio_url if pd else "",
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


def snapshot_to_json(resume: Resume) -> str:
    return json.dumps(build_resume_snapshot_dict(resume), ensure_ascii=False)
