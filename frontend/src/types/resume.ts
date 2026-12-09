export type TemplateId = "classic" | "modern" | "minimal";

export interface PersonalDetails {
  id?: number;
  resume_id?: number;
  full_name: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  linkedin_url: string;
  github_url: string;
  portfolio_url: string;
}

export interface Education {
  id: number;
  resume_id: number;
  institution: string;
  degree: string;
  field_of_study: string;
  start_year: number;
  end_year: number | null;
  is_current: boolean;
}

export interface EducationPayload {
  institution: string;
  degree: string;
  field_of_study: string;
  start_year: number;
  end_year: number | null;
  is_current: boolean;
}

export interface Project {
  id: number;
  resume_id: number;
  title: string;
  description: string;
  tools: string;
  contribution: string;
  project_url: string;
}

export interface ProjectPayload {
  title: string;
  description: string;
  tools: string;
  contribution: string;
  project_url: string;
}

export interface Skill {
  id: number;
  resume_id: number;
  name: string;
  evidence: string;
  related_item: string;
}

export interface SkillPayload {
  name: string;
  evidence: string;
  related_item: string;
}

export interface Experience {
  id: number;
  resume_id: number;
  organization: string;
  role: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  description: string;
}

export interface ExperiencePayload {
  organization: string;
  role: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  description: string;
}

export interface ResumeVersion {
  id: number;
  resume_id: number;
  version_label: string;
  created_at: string;
  updated_at: string;
}

export interface ResumeCompletion {
  percentage: number;
  has_personal_details: boolean;
  has_summary: boolean;
  has_education: boolean;
  has_projects: boolean;
  has_skills: boolean;
  missing_sections: string[];
}

export interface Resume {
  id: number;
  owner_id: string;
  label: string;
  summary: string;
  template_id: TemplateId;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  personal_details: PersonalDetails | null;
  education: Education[];
  projects: Project[];
  skills: Skill[];
  experiences: Experience[];
  versions: ResumeVersion[];
  completion: ResumeCompletion;
}

export interface ResumeListItem {
  id: number;
  label: string;
  template_id: TemplateId;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  full_name: string;
  education_count: number;
  project_count: number;
  skill_count: number;
  version_count: number;
  completion: ResumeCompletion;
}

export interface PreviewData {
  resume: Resume;
  template_id: TemplateId;
  overflow_warning: boolean;
  estimated_pages: number;
  overflow_message: string;
}

export interface AIStatus {
  gemini_configured: boolean;
  mode: "gemini" | "demo";
  model: string;
  message: string;
}

export interface AIEnvelope<T> {
  mode: "gemini" | "demo";
  is_demo_mode: boolean;
  model_used: string;
  notice: string;
  ai_generated: boolean;
  editable: boolean;
  disclaimer: string;
  result: T;
}

export interface AISummaryOutput {
  generated_summary: string;
  verified_facts_used: string[];
  missing_information_questions: string[];
  action_verb_suggestions: string[];
}

export interface AIProjectImproveOutput {
  improved_bullets: string[];
  grammar_notes: string[];
  suggested_action_verbs: string[];
  missing_details_questions: string[];
}

export interface AIGrammarOutput {
  corrected_text: string;
  changes_explained: string[];
  suggested_action_verbs: string[];
}

export interface AISkillOrganizeOutput {
  organized_groups: {
    category: string;
    skills: string[];
    evidence_summary: string;
  }[];
  unsupported_or_weak_skills: string[];
  missing_information_questions: string[];
}

export interface AIReviewOutput {
  overall_assessment: string;
  consistency_checks: {
    severity: "high" | "medium" | "low";
    section: string;
    issue: string;
    recommendation: string;
  }[];
  missing_information_questions: string[];
  quality_suggestions: string[];
  action_verb_upgrades: string[];
}

export interface AuthUser {
  id: number;
  owner_id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  email_verified: boolean;
  auth_provider: string;
}

export interface AuthTokenResponse {
  owner_id: string;
  token: string;
  mode: string;
  linked_existing_account: boolean;
  user: AuthUser;
}

export interface AuthMeResponse {
  owner_id: string;
  authenticated: boolean;
  is_authenticated_account: boolean;
  token_present: boolean;
  user: AuthUser | null;
}

export interface GoogleAuthStatusResponse {
  google_enabled: boolean;
  redirect_uri_hint: string | null;
}

export interface GoogleAuthUrlResponse {
  authorization_url: string;
  state: string;
  code_verifier: string;
  redirect_uri: string;
}
