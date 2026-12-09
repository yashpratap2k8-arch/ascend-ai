"""Relational SQLAlchemy ORM models for resumes, details, education, projects, skills, experiences, and saved versions."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Resume(Base):
    """Primary resume record owned by an authenticated/verified owner_id."""

    __tablename__ = "resumes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    label: Mapped[str] = mapped_column(String(160), nullable=False, default="Untitled Resume")
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    template_id: Mapped[str] = mapped_column(String(32), nullable=False, default="classic")
    is_sample: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    personal_details: Mapped[Optional["PersonalDetails"]] = relationship(
        "PersonalDetails",
        back_populates="resume",
        uselist=False,
        cascade="all, delete-orphan",
    )
    education: Mapped[List["Education"]] = relationship(
        "Education",
        back_populates="resume",
        cascade="all, delete-orphan",
        order_by="Education.start_year.desc(), Education.id.asc()",
    )
    projects: Mapped[List["Project"]] = relationship(
        "Project",
        back_populates="resume",
        cascade="all, delete-orphan",
        order_by="Project.id.asc()",
    )
    skills: Mapped[List["Skill"]] = relationship(
        "Skill",
        back_populates="resume",
        cascade="all, delete-orphan",
        order_by="Skill.id.asc()",
    )
    experiences: Mapped[List["Experience"]] = relationship(
        "Experience",
        back_populates="resume",
        cascade="all, delete-orphan",
        order_by="Experience.id.asc()",
    )
    versions: Mapped[List["ResumeVersion"]] = relationship(
        "ResumeVersion",
        back_populates="resume",
        cascade="all, delete-orphan",
        order_by="ResumeVersion.created_at.desc(), ResumeVersion.id.desc()",
    )


class PersonalDetails(Base):
    """One-to-one personal and contact details associated with a resume."""

    __tablename__ = "personal_details"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    resume_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    full_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    email: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    phone: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    city: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    country: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    linkedin_url: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    github_url: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    portfolio_url: Mapped[str] = mapped_column(String(255), nullable=False, default="")

    resume: Mapped["Resume"] = relationship("Resume", back_populates="personal_details")


class Education(Base):
    """Educational qualification record with start/end year invariant enforced at DB and schema levels."""

    __tablename__ = "education"
    __table_args__ = (
        CheckConstraint(
            "end_year IS NULL OR end_year >= start_year",
            name="ck_education_end_year_ge_start_year",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    resume_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    institution: Mapped[str] = mapped_column(String(200), nullable=False)
    degree: Mapped[str] = mapped_column(String(140), nullable=False)
    field_of_study: Mapped[str] = mapped_column(String(140), nullable=False, default="")
    start_year: Mapped[int] = mapped_column(Integer, nullable=False)
    end_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    is_current: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    resume: Mapped["Resume"] = relationship("Resume", back_populates="education")


class Project(Base):
    """Academic or personal project entry with technologies and personal contribution."""

    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    resume_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    tools: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    contribution: Mapped[str] = mapped_column(Text, nullable=False, default="")
    project_url: Mapped[str] = mapped_column(String(255), nullable=False, default="")

    resume: Mapped["Resume"] = relationship("Resume", back_populates="projects")


class Skill(Base):
    """Evidence-backed skill entry; evidence must always be supplied."""

    __tablename__ = "skills"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    resume_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    evidence: Mapped[str] = mapped_column(Text, nullable=False)
    related_item: Mapped[str] = mapped_column(String(180), nullable=False, default="")

    resume: Mapped["Resume"] = relationship("Resume", back_populates="skills")


class Experience(Base):
    """Optional internship, volunteer, or work experience entry."""

    __tablename__ = "experiences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    resume_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    organization: Mapped[str] = mapped_column(String(180), nullable=False)
    role: Mapped[str] = mapped_column(String(140), nullable=False)
    start_date: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    end_date: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    is_current: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")

    resume: Mapped["Resume"] = relationship("Resume", back_populates="experiences")


class ResumeVersion(Base):
    """Point-in-time saved snapshot of a resume for Saved Versions history & restore."""

    __tablename__ = "resume_versions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    resume_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    owner_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    version_label: Mapped[str] = mapped_column(String(160), nullable=False)
    snapshot_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    resume: Mapped["Resume"] = relationship("Resume", back_populates="versions")
