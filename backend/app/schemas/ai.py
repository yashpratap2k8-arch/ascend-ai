"""Pydantic schemas for Gemini AI Assistant requests and structured responses."""

from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class AISummaryRequest(BaseModel):
    resume_id: int
    target_role: Optional[str] = Field(default=None, max_length=120)
    tone: Literal["concise", "academic", "technical"] = "concise"


class AIProjectImproveRequest(BaseModel):
    resume_id: int
    project_id: Optional[int] = None
    title: str = Field(min_length=1, max_length=180)
    raw_description: str = Field(min_length=5, max_length=2000)
    tools: str = Field(default="", max_length=300)
    contribution: str = Field(default="", max_length=2000)


class AIGrammarRequest(BaseModel):
    text: str = Field(min_length=3, max_length=3000)
    context: str = Field(default="resume_section", max_length=100)


class AISkillOrganizeRequest(BaseModel):
    resume_id: int


class AIReviewRequest(BaseModel):
    resume_id: int


# Structured outputs returned by Gemini (or DEMO MODE fallback)
class AISummaryOutput(BaseModel):
    generated_summary: str
    verified_facts_used: List[str]
    missing_information_questions: List[str]
    action_verb_suggestions: List[str]


class AIProjectImproveOutput(BaseModel):
    improved_bullets: List[str]
    grammar_notes: List[str]
    suggested_action_verbs: List[str]
    missing_details_questions: List[str]


class AIGrammarOutput(BaseModel):
    corrected_text: str
    changes_explained: List[str]
    suggested_action_verbs: List[str]


class SkillCategoryGroup(BaseModel):
    category: str
    skills: List[str]
    evidence_summary: str


class AISkillOrganizeOutput(BaseModel):
    organized_groups: List[SkillCategoryGroup]
    unsupported_or_weak_skills: List[str]
    missing_information_questions: List[str]


class ConsistencyIssue(BaseModel):
    severity: Literal["high", "medium", "low"]
    section: str
    issue: str
    recommendation: str


class AIReviewOutput(BaseModel):
    overall_assessment: str
    consistency_checks: List[ConsistencyIssue]
    missing_information_questions: List[str]
    quality_suggestions: List[str]
    action_verb_upgrades: List[str]


class AIEnvelope(BaseModel):
    mode: Literal["gemini", "demo"]
    is_demo_mode: bool
    model_used: str
    notice: str
    ai_generated: bool = True
    editable: bool = True
    disclaimer: str = (
        "AI suggestions are editable drafts derived strictly from your entered facts. "
        "Review every line before saving to your resume."
    )


class AISummaryResponse(AIEnvelope):
    result: AISummaryOutput


class AIProjectImproveResponse(AIEnvelope):
    result: AIProjectImproveOutput


class AIGrammarResponse(AIEnvelope):
    result: AIGrammarOutput


class AISkillOrganizeResponse(AIEnvelope):
    result: AISkillOrganizeOutput


class AIReviewResponse(AIEnvelope):
    result: AIReviewOutput


class AIStatusResponse(BaseModel):
    gemini_configured: bool
    mode: Literal["gemini", "demo"]
    model: str
    message: str


class AISummaryJobCreated(BaseModel):
    job_id: str
    status: Literal["pending", "completed", "failed"] = "pending"


class AISummaryJobStatus(BaseModel):
    job_id: str
    status: Literal["pending", "completed", "failed"]
    result: Optional[AISummaryResponse] = None
    error: Optional[str] = None
