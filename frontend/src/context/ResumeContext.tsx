import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ensureSession, extractApiError, getStoredOwnerId } from "../api/client";
import { resumeApi } from "../api/resumeApi";
import type { AIStatus, Resume, ResumeListItem } from "../types/resume";
import { useToast } from "./ToastContext";

interface ResumeContextValue {
  ownerId: string | null;
  resumes: ResumeListItem[];
  activeResume: Resume | null;
  aiStatus: AIStatus | null;
  loading: boolean;
  refreshResumes: () => Promise<ResumeListItem[]>;
  selectResume: (id: number) => Promise<Resume | null>;
  createNewResume: (label?: string) => Promise<Resume | null>;
  loadSampleResume: () => Promise<Resume | null>;
  refreshActiveResume: () => Promise<void>;
  switchWorkspace: (workspaceKey: string) => Promise<void>;
}

const ACTIVE_RESUME_KEY = "arb_active_resume_id";
const ResumeContext = createContext<ResumeContextValue | undefined>(undefined);

export function ResumeProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [ownerId, setOwnerId] = useState<string | null>(getStoredOwnerId());
  const [resumes, setResumes] = useState<ResumeListItem[]>([]);
  const [activeResume, setActiveResume] = useState<Resume | null>(null);
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const selectResume = useCallback(
    async (id: number): Promise<Resume | null> => {
      try {
        const full = await resumeApi.getResume(id);
        setActiveResume(full);
        localStorage.setItem(ACTIVE_RESUME_KEY, String(full.id));
        return full;
      } catch (err) {
        showToast(extractApiError(err, "Failed to load resume."), "error");
        return null;
      }
    },
    [showToast]
  );

  const refreshResumes = useCallback(async (): Promise<ResumeListItem[]> => {
    try {
      const list = await resumeApi.listResumes();
      setResumes(list);
      return list;
    } catch (err) {
      showToast(extractApiError(err, "Failed to fetch resumes."), "error");
      return [];
    }
  }, [showToast]);

  const refreshActiveResume = useCallback(async () => {
    if (!activeResume) return;
    await selectResume(activeResume.id);
    await refreshResumes();
  }, [activeResume, selectResume, refreshResumes]);

  const createNewResume = useCallback(
    async (label = "My Technical Resume"): Promise<Resume | null> => {
      try {
        const created = await resumeApi.createResume({ label, template_id: "classic" });
        setActiveResume(created);
        localStorage.setItem(ACTIVE_RESUME_KEY, String(created.id));
        await refreshResumes();
        showToast(`Created "${created.label}"`, "success");
        return created;
      } catch (err) {
        showToast(extractApiError(err, "Could not create resume."), "error");
        return null;
      }
    },
    [refreshResumes, showToast]
  );

  const loadSampleResume = useCallback(async (): Promise<Resume | null> => {
    try {
      const sample = await resumeApi.seedSampleResume();
      setActiveResume(sample);
      localStorage.setItem(ACTIVE_RESUME_KEY, String(sample.id));
      await refreshResumes();
      showToast("Loaded clearly labelled B.Tech CSE sample demo resume.", "success");
      return sample;
    } catch (err) {
      showToast(extractApiError(err, "Could not load sample data."), "error");
      return null;
    }
  }, [refreshResumes, showToast]);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const session = await ensureSession();
      setOwnerId(session.owner_id);
      const [list, status] = await Promise.all([resumeApi.listResumes(), resumeApi.getAiStatus()]);
      setResumes(list);
      setAiStatus(status);

      const savedId = Number(localStorage.getItem(ACTIVE_RESUME_KEY));
      const targetId = list.some((r) => r.id === savedId) ? savedId : list[0]?.id;
      if (targetId) {
        const full = await resumeApi.getResume(targetId);
        setActiveResume(full);
      } else {
        setActiveResume(null);
      }
    } catch (err) {
      showToast(extractApiError(err, "Unable to connect to backend API."), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const switchWorkspace = useCallback(
    async (workspaceKey: string) => {
      localStorage.removeItem(ACTIVE_RESUME_KEY);
      const session = await ensureSession(workspaceKey);
      setOwnerId(session.owner_id);
      await bootstrap();
      showToast("Switched isolated workspace session.", "info");
    },
    [bootstrap, showToast]
  );

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return (
    <ResumeContext.Provider
      value={{
        ownerId,
        resumes,
        activeResume,
        aiStatus,
        loading,
        refreshResumes,
        selectResume,
        createNewResume,
        loadSampleResume,
        refreshActiveResume,
        switchWorkspace,
      }}
    >
      {children}
    </ResumeContext.Provider>
  );
}

export function useResume() {
  const ctx = useContext(ResumeContext);
  if (!ctx) throw new Error("useResume must be used within ResumeProvider");
  return ctx;
}
