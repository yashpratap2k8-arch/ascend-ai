"""Pydantic request and response schemas with strict validation and sanitization."""

from __future__ import annotations

import re
from datetime import datetime
from typing import List, Literal, Optional
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

TemplateId = Literal["classic", "modern", "minimal"]
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def clean_text(value: Optional[str]) -> str:
    """Strip unsafe control characters and surrounding whitespace."""
    if value is None:
        return ""
    return _CONTROL_CHARS_RE.sub("", value).strip()


def validate_optional_http_url(value: Optional[str], field_label: str) -> str:
    """Validate optional URLs cleanly, allowing empty string or valid http/https URLs."""
    cleaned = clean_text(value)
    if not cleaned:
        return ""
    if not cleaned.startswith(("http://", "https://")):
        cleaned = f"https://{cleaned}"
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc or "." not in parsed.netloc:
        raise ValueError(f"{field_label} must be a valid URL (e.g., https://example.com).")
    return cleaned


class PersonalDetailsBase(BaseModel):
    full_name: str = Field(default="", max_length=120)
    email: str = Field(default="", max_length=160)
    phone: str = Field(default="", max_length=40)
    city: str = Field(default="", max_length=80)
    country: str = Field(default="", max_length=80)
    linkedin_url: str = Field(default="", max_length=255)
    github_url: str = Field(default="", max_length=255)
    portfolio_url: str = Field(default="", max_length=255)

    @field_validator("full_name", "phone", "city", "country", mode="before")
    @classmethod
    def sanitize_strings(cls, v: Optional[str]) -> str:
        return clean_text(v)

    @field_validator("email", mode="before")
    @classmethod
    def validate_email_optional(cls, v: Optional[str]) -> str:
        cleaned = clean_text(v)
        if not cleaned:
            return ""
        # Use Pydantic EmailStr validation when non-empty
        from pydantic import TypeAdapter

        return str(TypeAdapter(EmailStr).validate_python(cleaned))

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        if not v:
            return ""
        if not re.fullmatch(r"[+\d\s().-]{7,25}", v):
            raise ValueError("Phone number must contain 7 to 25 valid digits or phone characters.")
        return v

    @field_validator("linkedin_url", mode="before")
    @classmethod
    def validate_linkedin(cls, v: Optional[str]) -> str:
        return validate_optional_http_url(v, "LinkedIn URL")

    @field_validator("github_url", mode="before")
    @classmethod
    def validate_github(cls, v: Optional[str]) -> str:
        return validate_optional_http_url(v, "GitHub URL")

    @field_validator("portfolio_url", mode="before")
    @classmethod
    def validate_portfolio(cls, v: Optional[str]) -> str:
        return validate_optional_http_url(v, "Portfolio URL")


class PersonalDetailsUpdate(PersonalDetailsBase):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr


class PersonalDetailsRead(PersonalDetailsBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    resume_id: int


class EducationBase(BaseModel):
    institution: str = Field(min_length=2, max_length=200)
    degree: str = Field(min_length=2, max_length=140)
    field_of_study: str = Field(default="", max_length=140)
    start_year: int = Field(ge=1950, le=2100)
    end_year: Optional[int] = Field(default=None, ge=1950, le=2100)
    is_current: bool = False

    @field_validator("institution", "degree", "field_of_study", mode="before")
    @classmethod
    def sanitize_fields(cls, v: Optional[str]) -> str:
        return clean_text(v)

    @model_validator(mode="after")
    def validate_year_order(self) -> "EducationBase":
        if not self.is_current and self.end_year is None:
            raise ValueError("End year is required unless this is your current education.")
        if self.end_year is not None and self.end_year < self.start_year:
            raise ValueError(
                f"End year ({self.end_year}) cannot be earlier than start year ({self.start_year})."
            )
        return self


class EducationCreate(EducationBase):
    pass


class EducationUpdate(EducationBase):
    pass


class EducationRead(EducationBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    resume_id: int


class ProjectBase(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    description: str = Field(min_length=10, max_length=2000)
    tools: str = Field(default="", max_length=300)
    contribution: str = Field(default="", max_length=2000)
    project_url: str = Field(default="", max_length=255)

    @field_validator("title", "description", "tools", "contribution", mode="before")
    @classmethod
    def sanitize_fields(cls, v: Optional[str]) -> str:
        return clean_text(v)

    @field_validator("project_url", mode="before")
    @classmethod
    def validate_project_url(cls, v: Optional[str]) -> str:
        return validate_optional_http_url(v, "Project link")


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(ProjectBase):
    pass


class ProjectRead(ProjectBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    resume_id: int


class SkillBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    evidence: str = Field(
        min_length=5,
        max_length=1000,
        description="Concrete evidence demonstrating where and how this skill was applied.",
    )
    related_item: str = Field(default="", max_length=180)

    @field_validator("name", "evidence", "related_item", mode="before")
    @classmethod
    def sanitize_fields(cls, v: Optional[str]) -> str:
        return clean_text(v)


class SkillCreate(SkillBase):
    pass


class SkillUpdate(SkillBase):
    pass


class SkillRead(SkillBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    resume_id: int


class ExperienceBase(BaseModel):
    organization: str = Field(min_length=2, max_length=180)
    role: str = Field(min_length=2, max_length=140)
    start_date: str = Field(default="", max_length=40)
    end_date: str = Field(default="", max_length=40)
    is_current: bool = False
    description: str = Field(default="", max_length=2000)

    @field_validator("organization", "role", "start_date", "end_date", "description", mode="before")
    @classmethod
    def sanitize_fields(cls, v: Optional[str]) -> str:
        return clean_text(v)


class ExperienceCreate(ExperienceBase):
    pass


class ExperienceUpdate(ExperienceBase):
    pass


class ExperienceRead(ExperienceBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    resume_id: int


class ResumeCreate(BaseModel):
    label: str = Field(default="My Resume", min_length=1, max_length=160)
    summary: str = Field(default="", max_length=2000)
    template_id: TemplateId = "classic"
    personal_details: Optional[PersonalDetailsBase] = None

    @field_validator("label", "summary", mode="before")
    @classmethod
    def sanitize_fields(cls, v: Optional[str]) -> str:
        return clean_text(v)


class ResumeUpdate(BaseModel):
    label: Optional[str] = Field(default=None, min_length=1, max_length=160)
    summary: Optional[str] = Field(default=None, max_length=2000)
    template_id: Optional[TemplateId] = None
    personal_details: Optional[PersonalDetailsBase] = None

    @field_validator("label", "summary", mode="before")
    @classmethod
    def sanitize_optional(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return clean_text(v)


class ResumeVersionCreate(BaseModel):
    version_label: str = Field(min_length=1, max_length=160)

    @field_validator("version_label", mode="before")
    @classmethod
    def sanitize_label(cls, v: Optional[str]) -> str:
        return clean_text(v)


class ResumeVersionRename(BaseModel):
    version_label: str = Field(min_length=1, max_length=160)

    @field_validator("version_label", mode="before")
    @classmethod
    def sanitize_label(cls, v: Optional[str]) -> str:
        return clean_text(v)


class ResumeVersionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    resume_id: int
    version_label: str
    created_at: datetime
    updated_at: datetime


class ResumeCompletion(BaseModel):
    percentage: int
    has_personal_details: bool
    has_summary: bool
    has_education: bool
    has_projects: bool
    has_skills: bool
    missing_sections: List[str]


class ResumeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    owner_id: str
    label: str
    summary: str
    template_id: str
    is_sample: bool
    created_at: datetime
    updated_at: datetime
    personal_details: Optional[PersonalDetailsRead] = None
    education: List[EducationRead] = []
    projects: List[ProjectRead] = []
    skills: List[SkillRead] = []
    experiences: List[ExperienceRead] = []
    versions: List[ResumeVersionRead] = []
    completion: Optional[ResumeCompletion] = None


class ResumeSummaryListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    label: str
    template_id: str
    is_sample: bool
    created_at: datetime
    updated_at: datetime
    full_name: str = ""
    education_count: int = 0
    project_count: int = 0
    skill_count: int = 0
    version_count: int = 0
    completion: ResumeCompletion


class PreviewResponse(BaseModel):
    resume: ResumeRead
    template_id: TemplateId
    overflow_warning: bool
    estimated_pages: int
    overflow_message: str = ""
