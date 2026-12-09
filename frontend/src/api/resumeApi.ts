import axios from "axios";
import { AI_TIMEOUT_MS, api } from "./client";
import type {
  AIEnvelope,
  AIGrammarOutput,
  AIProjectImproveOutput,
  AIReviewOutput,
  AISkillOrganizeOutput,
  AIStatus,
  AISummaryOutput,
  Education,
  EducationPayload,
  Experience,
  ExperiencePayload,
  PersonalDetails,
  PreviewData,
  Project,
  ProjectPayload,
  Resume,
  ResumeListItem,
  ResumeVersion,
  Skill,
  SkillPayload,
  TemplateId,
} from "../types/resume";

interface AISummaryJobCreated {
  job_id: string;
  status: "pending" | "completed" | "failed";
}

interface AISummaryJobStatus {
  job_id: string;
  status: "pending" | "completed" | "failed";
  result: AIEnvelope<AISummaryOutput> | null;
  error: string | null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const COLD_START_TIMEOUT_MS = 65000;
let inFlightWarmPromise: Promise<void> | null = null;
let lastWarmAt = 0;

function isTransientWakeupError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  const statusCode = err.response?.status;
  return (
    err.code === "ERR_NETWORK" ||
    err.code === "ECONNABORTED" ||
    err.message.toLowerCase().includes("timeout") ||
    statusCode === 502 ||
    statusCode === 503
  );
}

export const resumeApi = {
  listResumes: async (): Promise<ResumeListItem[]> => {
    const res = await api.get<ResumeListItem[]>("/api/resumes");
    return res.data;
  },

  getResume: async (id: number): Promise<Resume> => {
    const res = await api.get<Resume>(`/api/resumes/${id}`);
    return res.data;
  },

  createResume: async (payload: {
    label: string;
    summary?: string;
    template_id?: TemplateId;
    personal_details?: Partial<PersonalDetails>;
  }): Promise<Resume> => {
    const res = await api.post<Resume>("/api/resumes", payload);
    return res.data;
  },

  seedSampleResume: async (): Promise<Resume> => {
    const res = await api.post<Resume>("/api/resumes/seed-sample");
    return res.data;
  },

  updateResume: async (
    id: number,
    payload: {
      label?: string;
      summary?: string;
      template_id?: TemplateId;
      personal_details?: Partial<PersonalDetails>;
    }
  ): Promise<Resume> => {
    const res = await api.patch<Resume>(`/api/resumes/${id}`, payload);
    return res.data;
  },

  deleteResume: async (id: number): Promise<void> => {
    await api.delete(`/api/resumes/${id}`);
  },

  upsertPersonalDetails: async (id: number, payload: PersonalDetails): Promise<PersonalDetails> => {
    const res = await api.put<PersonalDetails>(`/api/resumes/${id}/personal-details`, payload);
    return res.data;
  },

  addEducation: async (resumeId: number, payload: EducationPayload): Promise<Education> => {
    const res = await api.post<Education>(`/api/resumes/${resumeId}/education`, payload);
    return res.data;
  },

  updateEducation: async (resumeId: number, eduId: number, payload: EducationPayload): Promise<Education> => {
    const res = await api.put<Education>(`/api/resumes/${resumeId}/education/${eduId}`, payload);
    return res.data;
  },

  deleteEducation: async (resumeId: number, eduId: number): Promise<void> => {
    await api.delete(`/api/resumes/${resumeId}/education/${eduId}`);
  },

  addProject: async (resumeId: number, payload: ProjectPayload): Promise<Project> => {
    const res = await api.post<Project>(`/api/resumes/${resumeId}/projects`, payload);
    return res.data;
  },

  updateProject: async (resumeId: number, projectId: number, payload: ProjectPayload): Promise<Project> => {
    const res = await api.put<Project>(`/api/resumes/${resumeId}/projects/${projectId}`, payload);
    return res.data;
  },

  deleteProject: async (resumeId: number, projectId: number): Promise<void> => {
    await api.delete(`/api/resumes/${resumeId}/projects/${projectId}`);
  },

  addSkill: async (resumeId: number, payload: SkillPayload): Promise<Skill> => {
    const res = await api.post<Skill>(`/api/resumes/${resumeId}/skills`, payload);
    return res.data;
  },

  updateSkill: async (resumeId: number, skillId: number, payload: SkillPayload): Promise<Skill> => {
    const res = await api.put<Skill>(`/api/resumes/${resumeId}/skills/${skillId}`, payload);
    return res.data;
  },

  deleteSkill: async (resumeId: number, skillId: number): Promise<void> => {
    await api.delete(`/api/resumes/${resumeId}/skills/${skillId}`);
  },

  addExperience: async (resumeId: number, payload: ExperiencePayload): Promise<Experience> => {
    const res = await api.post<Experience>(`/api/resumes/${resumeId}/experiences`, payload);
    return res.data;
  },

  updateExperience: async (resumeId: number, expId: number, payload: ExperiencePayload): Promise<Experience> => {
    const res = await api.put<Experience>(`/api/resumes/${resumeId}/experiences/${expId}`, payload);
    return res.data;
  },

  deleteExperience: async (resumeId: number, expId: number): Promise<void> => {
    await api.delete(`/api/resumes/${resumeId}/experiences/${expId}`);
  },

  getPreview: async (resumeId: number, template?: TemplateId): Promise<PreviewData> => {
    const res = await api.get<PreviewData>(`/api/resumes/${resumeId}/preview`, {
      params: template ? { template } : undefined,
    });
    return res.data;
  },

  downloadPdf: async (resumeId: number, template?: TemplateId): Promise<{ blob: Blob; filename: string; pageCount: number }> => {
    const res = await api.get(`/api/resumes/${resumeId}/pdf`, {
      params: template ? { template } : undefined,
      responseType: "blob",
    });
    const disposition = (res.headers["content-disposition"] as string) || "";
    const match = disposition.match(/filename="?([^"]+)"?/);
    const filename = match ? match[1] : `resume_${resumeId}.pdf`;
    const pageCount = Number(res.headers["x-resume-page-count"] || "1");
    return { blob: res.data as Blob, filename, pageCount };
  },

  listVersions: async (resumeId: number): Promise<ResumeVersion[]> => {
    const res = await api.get<ResumeVersion[]>(`/api/resumes/${resumeId}/versions`);
    return res.data;
  },

  saveVersion: async (resumeId: number, version_label: string): Promise<ResumeVersion> => {
    const res = await api.post<ResumeVersion>(`/api/resumes/${resumeId}/versions`, { version_label });
    return res.data;
  },

  renameVersion: async (resumeId: number, versionId: number, version_label: string): Promise<ResumeVersion> => {
    const res = await api.patch<ResumeVersion>(`/api/resumes/${resumeId}/versions/${versionId}`, { version_label });
    return res.data;
  },

  restoreVersion: async (resumeId: number, versionId: number): Promise<Resume> => {
    const res = await api.post<Resume>(`/api/resumes/${resumeId}/versions/${versionId}/restore`);
    return res.data;
  },

  deleteVersion: async (resumeId: number, versionId: number): Promise<void> => {
    await api.delete(`/api/resumes/${resumeId}/versions/${versionId}`);
  },

  // AI endpoints
  warmBackend: async (): Promise<void> => {
    const now = Date.now();
    if (now - lastWarmAt < 30000) return;
    if (inFlightWarmPromise) return inFlightWarmPromise;

    inFlightWarmPromise = api
      .get("/api/health", { timeout: COLD_START_TIMEOUT_MS })
      .then(() => {
        lastWarmAt = Date.now();
      })
      .catch(() => {
        // Silent background pre-warm; never block or show error toast
      })
      .finally(() => {
        inFlightWarmPromise = null;
      });
    return inFlightWarmPromise;
  },

  getAiStatus: async (): Promise<AIStatus> => {
    const res = await api.get<AIStatus>("/api/ai/status");
    return res.data;
  },

  generateSummary: async (
    resume_id: number,
    target_role: string,
    tone: "concise" | "academic" | "technical"
  ): Promise<AIEnvelope<AISummaryOutput>> => {
    const body = {
      resume_id,
      target_role: target_role || null,
      tone,
    };

    try {
      // Async job avoids reverse-proxy 100s timeouts on slow AI calls; up to 2 safe wake-up retries for Render Free
      let startRes: { data: AISummaryJobCreated } | undefined;
      for (let attempt = 0; attempt <= 2; attempt += 1) {
        try {
          startRes = await api.post<AISummaryJobCreated>("/api/ai/jobs/summary", body, {
            timeout: COLD_START_TIMEOUT_MS,
          });
          break;
        } catch (startErr) {
          if (attempt < 2 && isTransientWakeupError(startErr)) {
            await sleep(2000);
            continue;
          }
          throw startErr;
        }
      }
      if (!startRes) {
        throw new Error("Could not start summary generation. Please click Retry.");
      }

      const jobId = startRes.data.job_id;
      const deadline = Date.now() + AI_TIMEOUT_MS;
      let transientErrors = 0;

      while (Date.now() < deadline) {
        await sleep(2000);
        try {
          const poll = await api.get<AISummaryJobStatus>(`/api/ai/jobs/${jobId}`, { timeout: 25000 });
          transientErrors = 0;
          if (poll.data.status === "completed" && poll.data.result) {
            return poll.data.result;
          }
          if (poll.data.status === "failed") {
            throw new Error(poll.data.error || "Gemini summary generation failed. Please retry.");
          }
        } catch (pollErr) {
          if ((isTransientWakeupError(pollErr) || (axios.isAxiosError(pollErr) && (pollErr.response?.status ?? 0) >= 500)) && transientErrors < 2) {
            transientErrors += 1;
            continue;
          }
          throw pollErr;
        }
      }

      throw new Error(`Summary generation exceeded ${Math.round(AI_TIMEOUT_MS / 1000)}s timeout. Please click Retry.`);
    } catch (err) {
      // Fallback to direct sync endpoint if backend does not yet expose /api/ai/jobs/summary (404)
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        const res = await api.post<AIEnvelope<AISummaryOutput>>("/api/ai/summary", body, {
          timeout: AI_TIMEOUT_MS,
        });
        return res.data;
      }
      throw err;
    }
  },

  improveProject: async (payload: {
    resume_id: number;
    project_id?: number;
    title: string;
    raw_description: string;
    tools: string;
    contribution: string;
  }): Promise<AIEnvelope<AIProjectImproveOutput>> => {
    const res = await api.post<AIEnvelope<AIProjectImproveOutput>>("/api/ai/project-improve", payload, {
      timeout: AI_TIMEOUT_MS,
    });
    return res.data;
  },

  checkGrammar: async (text: string, context = "resume_section"): Promise<AIEnvelope<AIGrammarOutput>> => {
    const res = await api.post<AIEnvelope<AIGrammarOutput>>(
      "/api/ai/grammar",
      { text, context },
      { timeout: AI_TIMEOUT_MS }
    );
    return res.data;
  },

  organizeSkills: async (resume_id: number): Promise<AIEnvelope<AISkillOrganizeOutput>> => {
    const res = await api.post<AIEnvelope<AISkillOrganizeOutput>>(
      "/api/ai/skills-organize",
      { resume_id },
      { timeout: AI_TIMEOUT_MS }
    );
    return res.data;
  },

  reviewResume: async (resume_id: number): Promise<AIEnvelope<AIReviewOutput>> => {
    const res = await api.post<AIEnvelope<AIReviewOutput>>(
      "/api/ai/review",
      { resume_id },
      { timeout: AI_TIMEOUT_MS }
    );
    return res.data;
  },
};
