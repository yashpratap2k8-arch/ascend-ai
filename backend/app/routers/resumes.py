"""REST API endpoints for resumes, personal details, education, projects, skills, experiences, preview, PDF, and saved versions."""

from __future__ import annotations

import json
import re
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.resume import (
    Education,
    Experience,
    PersonalDetails,
    Project,
    Resume,
    ResumeVersion,
    Skill,
    utcnow,
)
from app.schemas.resume import (
    EducationCreate,
    EducationRead,
    EducationUpdate,
    ExperienceCreate,
    ExperienceRead,
    ExperienceUpdate,
    PersonalDetailsRead,
    PersonalDetailsUpdate,
    PreviewResponse,
    ProjectCreate,
    ProjectRead,
    ProjectUpdate,
    ResumeCreate,
    ResumeRead,
    ResumeSummaryListItem,
    ResumeUpdate,
    ResumeVersionCreate,
    ResumeVersionRead,
    ResumeVersionRename,
    SkillCreate,
    SkillRead,
    SkillUpdate,
    TemplateId,
)
from app.security import get_current_owner_id
from app.services.pdf_service import estimate_overflow, generate_resume_pdf
from app.services.resume_service import (
    compute_completion,
    get_owned_resume_or_404,
    serialize_resume,
    snapshot_to_json,
)
from app.services.seed_service import create_sample_btech_resume

router = APIRouter(prefix="/api/resumes", tags=["Resumes"])


@router.get("", response_model=List[ResumeSummaryListItem])
def list_resumes(
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> List[ResumeSummaryListItem]:
    """List all resumes belonging strictly to the authenticated owner."""
    resumes = (
        db.query(Resume)
        .options(
            joinedload(Resume.personal_details),
            joinedload(Resume.education),
            joinedload(Resume.projects),
            joinedload(Resume.skills),
            joinedload(Resume.versions),
        )
        .filter(Resume.owner_id == owner_id)
        .order_by(Resume.updated_at.desc(), Resume.id.desc())
        .all()
    )
    items: List[ResumeSummaryListItem] = []
    for r in resumes:
        items.append(
            ResumeSummaryListItem(
                id=r.id,
                label=r.label,
                template_id=r.template_id,
                is_sample=r.is_sample,
                created_at=r.created_at,
                updated_at=r.updated_at,
                full_name=r.personal_details.full_name if r.personal_details else "",
                education_count=len(r.education),
                project_count=len(r.projects),
                skill_count=len(r.skills),
                version_count=len(r.versions),
                completion=compute_completion(r),
            )
        )
    return items


@router.post("", response_model=ResumeRead, status_code=status.HTTP_201_CREATED)
def create_resume(
    payload: ResumeCreate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ResumeRead:
    """Create a new resume owned by the verified session identity."""
    resume = Resume(
        owner_id=owner_id,
        label=payload.label,
        summary=payload.summary,
        template_id=payload.template_id,
        is_sample=False,
    )
    db.add(resume)
    db.flush()

    pd_data = payload.personal_details.model_dump() if payload.personal_details else {}
    db.add(PersonalDetails(resume_id=resume.id, **pd_data))
    db.commit()
    db.refresh(resume)
    return serialize_resume(get_owned_resume_or_404(db, resume.id, owner_id))


@router.post("/seed-sample", response_model=ResumeRead, status_code=status.HTTP_201_CREATED)
def seed_sample_resume(
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ResumeRead:
    """Create a clearly labelled sample first-year B.Tech CSE resume for demo & viva."""
    sample = create_sample_btech_resume(db, owner_id)
    return serialize_resume(get_owned_resume_or_404(db, sample.id, owner_id))


@router.get("/{resume_id}", response_model=ResumeRead)
def get_resume(
    resume_id: int,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ResumeRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    return serialize_resume(resume)


@router.patch("/{resume_id}", response_model=ResumeRead)
def update_resume(
    resume_id: int,
    payload: ResumeUpdate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ResumeRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    if payload.label is not None:
        resume.label = payload.label
    if payload.summary is not None:
        resume.summary = payload.summary
    if payload.template_id is not None:
        resume.template_id = payload.template_id

    if payload.personal_details is not None:
        if resume.personal_details is None:
            resume.personal_details = PersonalDetails(resume_id=resume.id)
        for field, val in payload.personal_details.model_dump().items():
            setattr(resume.personal_details, field, val)

    resume.updated_at = utcnow()
    db.commit()
    return serialize_resume(get_owned_resume_or_404(db, resume.id, owner_id))


@router.delete("/{resume_id}", status_code=status.HTTP_200_OK)
def delete_resume(
    resume_id: int,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> dict:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    db.delete(resume)
    db.commit()
    return {"deleted": True, "resume_id": resume_id}


# --- Personal Details ---
@router.put("/{resume_id}/personal-details", response_model=PersonalDetailsRead)
def upsert_personal_details(
    resume_id: int,
    payload: PersonalDetailsUpdate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> PersonalDetailsRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    if resume.personal_details is None:
        pd = PersonalDetails(resume_id=resume.id, **payload.model_dump())
        db.add(pd)
    else:
        pd = resume.personal_details
        for field, val in payload.model_dump().items():
            setattr(pd, field, val)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(pd)
    return PersonalDetailsRead.model_validate(pd)


# --- Education ---
@router.post("/{resume_id}/education", response_model=EducationRead, status_code=status.HTTP_201_CREATED)
def add_education(
    resume_id: int,
    payload: EducationCreate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> EducationRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    edu = Education(resume_id=resume.id, **payload.model_dump())
    db.add(edu)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(edu)
    return EducationRead.model_validate(edu)


@router.put("/{resume_id}/education/{education_id}", response_model=EducationRead)
def update_education(
    resume_id: int,
    education_id: int,
    payload: EducationUpdate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> EducationRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    edu = db.query(Education).filter(Education.id == education_id, Education.resume_id == resume.id).first()
    if not edu:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Education record not found.")
    for field, val in payload.model_dump().items():
        setattr(edu, field, val)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(edu)
    return EducationRead.model_validate(edu)


@router.delete("/{resume_id}/education/{education_id}")
def delete_education(
    resume_id: int,
    education_id: int,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> dict:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    edu = db.query(Education).filter(Education.id == education_id, Education.resume_id == resume.id).first()
    if not edu:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Education record not found.")
    db.delete(edu)
    resume.updated_at = utcnow()
    db.commit()
    return {"deleted": True, "education_id": education_id}


# --- Projects ---
@router.post("/{resume_id}/projects", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def add_project(
    resume_id: int,
    payload: ProjectCreate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ProjectRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    proj = Project(resume_id=resume.id, **payload.model_dump())
    db.add(proj)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(proj)
    return ProjectRead.model_validate(proj)


@router.put("/{resume_id}/projects/{project_id}", response_model=ProjectRead)
def update_project(
    resume_id: int,
    project_id: int,
    payload: ProjectUpdate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ProjectRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    proj = db.query(Project).filter(Project.id == project_id, Project.resume_id == resume.id).first()
    if not proj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project record not found.")
    for field, val in payload.model_dump().items():
        setattr(proj, field, val)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(proj)
    return ProjectRead.model_validate(proj)


@router.delete("/{resume_id}/projects/{project_id}")
def delete_project(
    resume_id: int,
    project_id: int,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> dict:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    proj = db.query(Project).filter(Project.id == project_id, Project.resume_id == resume.id).first()
    if not proj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project record not found.")
    db.delete(proj)
    resume.updated_at = utcnow()
    db.commit()
    return {"deleted": True, "project_id": project_id}


# --- Skills (Evidence-backed) ---
@router.post("/{resume_id}/skills", response_model=SkillRead, status_code=status.HTTP_201_CREATED)
def add_skill(
    resume_id: int,
    payload: SkillCreate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> SkillRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    skill = Skill(resume_id=resume.id, **payload.model_dump())
    db.add(skill)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(skill)
    return SkillRead.model_validate(skill)


@router.put("/{resume_id}/skills/{skill_id}", response_model=SkillRead)
def update_skill(
    resume_id: int,
    skill_id: int,
    payload: SkillUpdate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> SkillRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    skill = db.query(Skill).filter(Skill.id == skill_id, Skill.resume_id == resume.id).first()
    if not skill:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill record not found.")
    for field, val in payload.model_dump().items():
        setattr(skill, field, val)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(skill)
    return SkillRead.model_validate(skill)


@router.delete("/{resume_id}/skills/{skill_id}")
def delete_skill(
    resume_id: int,
    skill_id: int,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> dict:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    skill = db.query(Skill).filter(Skill.id == skill_id, Skill.resume_id == resume.id).first()
    if not skill:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill record not found.")
    db.delete(skill)
    resume.updated_at = utcnow()
    db.commit()
    return {"deleted": True, "skill_id": skill_id}


# --- Optional Experience ---
@router.post("/{resume_id}/experiences", response_model=ExperienceRead, status_code=status.HTTP_201_CREATED)
def add_experience(
    resume_id: int,
    payload: ExperienceCreate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ExperienceRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    exp = Experience(resume_id=resume.id, **payload.model_dump())
    db.add(exp)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(exp)
    return ExperienceRead.model_validate(exp)


@router.put("/{resume_id}/experiences/{experience_id}", response_model=ExperienceRead)
def update_experience(
    resume_id: int,
    experience_id: int,
    payload: ExperienceUpdate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ExperienceRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    exp = db.query(Experience).filter(Experience.id == experience_id, Experience.resume_id == resume.id).first()
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experience record not found.")
    for field, val in payload.model_dump().items():
        setattr(exp, field, val)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(exp)
    return ExperienceRead.model_validate(exp)


@router.delete("/{resume_id}/experiences/{experience_id}")
def delete_experience(
    resume_id: int,
    experience_id: int,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> dict:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    exp = db.query(Experience).filter(Experience.id == experience_id, Experience.resume_id == resume.id).first()
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experience record not found.")
    db.delete(exp)
    resume.updated_at = utcnow()
    db.commit()
    return {"deleted": True, "experience_id": experience_id}


# --- Preview & PDF ---
@router.get("/{resume_id}/preview", response_model=PreviewResponse)
def get_resume_preview(
    resume_id: int,
    template: TemplateId | None = Query(default=None),
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> PreviewResponse:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    selected_template: TemplateId = template or (resume.template_id if resume.template_id in {"classic", "modern", "minimal"} else "classic")  # type: ignore[assignment]
    if template and template != resume.template_id:
        resume.template_id = template
        db.commit()
    overflow, pages, msg = estimate_overflow(resume)
    return PreviewResponse(
        resume=serialize_resume(resume),
        template_id=selected_template,
        overflow_warning=overflow,
        estimated_pages=pages,
        overflow_message=msg,
    )


@router.get("/{resume_id}/pdf")
def download_resume_pdf(
    resume_id: int,
    template: TemplateId | None = Query(default=None),
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> Response:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    chosen_template = template or resume.template_id or "classic"
    pdf_bytes, page_count = generate_resume_pdf(resume, chosen_template)
    safe_filename = re.sub(r"[^A-Za-z0-9._-]+", "_", resume.label).strip("_") or f"resume_{resume.id}"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_filename}.pdf"',
            "X-Resume-Page-Count": str(page_count),
            "X-Resume-Overflow": "true" if page_count > 1 else "false",
        },
    )


# --- Saved Versions ---
@router.get("/{resume_id}/versions", response_model=List[ResumeVersionRead])
def list_versions(
    resume_id: int,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> List[ResumeVersionRead]:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    return [ResumeVersionRead.model_validate(v) for v in resume.versions]


@router.post("/{resume_id}/versions", response_model=ResumeVersionRead, status_code=status.HTTP_201_CREATED)
def save_version(
    resume_id: int,
    payload: ResumeVersionCreate,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ResumeVersionRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    version = ResumeVersion(
        resume_id=resume.id,
        owner_id=owner_id,
        version_label=payload.version_label,
        snapshot_json=snapshot_to_json(resume),
    )
    db.add(version)
    resume.updated_at = utcnow()
    db.commit()
    db.refresh(version)
    return ResumeVersionRead.model_validate(version)


@router.patch("/{resume_id}/versions/{version_id}", response_model=ResumeVersionRead)
def rename_version(
    resume_id: int,
    version_id: int,
    payload: ResumeVersionRename,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ResumeVersionRead:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    version = (
        db.query(ResumeVersion)
        .filter(ResumeVersion.id == version_id, ResumeVersion.resume_id == resume.id)
        .first()
    )
    if not version:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved version not found.")
    version.version_label = payload.version_label
    version.updated_at = utcnow()
    db.commit()
    db.refresh(version)
    return ResumeVersionRead.model_validate(version)


@router.post("/{resume_id}/versions/{version_id}/restore", response_model=ResumeRead)
def restore_version(
    resume_id: int,
    version_id: int,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> ResumeRead:
    """Restore a resume's content from a saved snapshot."""
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    version = (
        db.query(ResumeVersion)
        .filter(ResumeVersion.id == version_id, ResumeVersion.resume_id == resume.id)
        .first()
    )
    if not version:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved version not found.")

    snap = json.loads(version.snapshot_json)
    resume.label = snap.get("label", resume.label)
    resume.summary = snap.get("summary", "")
    resume.template_id = snap.get("template_id", "classic")

    pd_data = snap.get("personal_details", {})
    if resume.personal_details is None:
        resume.personal_details = PersonalDetails(resume_id=resume.id)
    for field in ["full_name", "email", "phone", "city", "country", "linkedin_url", "github_url", "portfolio_url"]:
        setattr(resume.personal_details, field, pd_data.get(field, ""))

    resume.education.clear()
    for e in snap.get("education", []):
        resume.education.append(Education(resume_id=resume.id, **e))

    resume.projects.clear()
    for p in snap.get("projects", []):
        resume.projects.append(Project(resume_id=resume.id, **p))

    resume.skills.clear()
    for s in snap.get("skills", []):
        resume.skills.append(Skill(resume_id=resume.id, **s))

    resume.experiences.clear()
    for ex in snap.get("experiences", []):
        resume.experiences.append(Experience(resume_id=resume.id, **ex))

    resume.updated_at = utcnow()
    db.commit()
    return serialize_resume(get_owned_resume_or_404(db, resume.id, owner_id))


@router.delete("/{resume_id}/versions/{version_id}")
def delete_version(
    resume_id: int,
    version_id: int,
    owner_id: str = Depends(get_current_owner_id),
    db: Session = Depends(get_db),
) -> dict:
    resume = get_owned_resume_or_404(db, resume_id, owner_id)
    version = (
        db.query(ResumeVersion)
        .filter(ResumeVersion.id == version_id, ResumeVersion.resume_id == resume.id)
        .first()
    )
    if not version:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved version not found.")
    db.delete(version)
    db.commit()
    return {"deleted": True, "version_id": version_id}
