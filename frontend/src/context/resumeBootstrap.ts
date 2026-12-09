import type { AIStatus, Resume, ResumeListItem } from "../types/resume";

export interface BootstrapGuards {
  bootstrapIdRef: { current: number };
  mutationVersionRef: { current: number };
}

export interface BootstrapDeps {
  ensureSession: () => Promise<{ token: string; owner_id: string }>;
  listResumes: () => Promise<ResumeListItem[]>;
  getAiStatus: () => Promise<AIStatus>;
  getResume: (id: number) => Promise<Resume>;
  getSavedResumeId: () => number | null;
  setOwnerId: (ownerId: string | null) => void;
  setResumes: (list: ResumeListItem[]) => void;
  setAiStatus: (status: AIStatus) => void;
  setActiveResume: (resume: Resume | null) => void;
  setLoading: (loading: boolean) => void;
  onError: (err: unknown) => void;
}

/**
 * Loads session, AI status, resume list, and active resume while preventing stale
 * bootstrap completions from overwriting newer workspace switches or user actions
 * (creating, loading sample, or selecting a resume) that happened mid-flight.
 */
export async function runBootstrapFlow(guards: BootstrapGuards, deps: BootstrapDeps): Promise<void> {
  const currentBootstrapId = ++guards.bootstrapIdRef.current;
  const startMutationVersion = guards.mutationVersionRef.current;
  deps.setLoading(true);
  try {
    const session = await deps.ensureSession();
    if (currentBootstrapId !== guards.bootstrapIdRef.current) return;
    deps.setOwnerId(session.owner_id);

    const [list, status] = await Promise.all([deps.listResumes(), deps.getAiStatus()]);
    if (currentBootstrapId !== guards.bootstrapIdRef.current) return;
    deps.setAiStatus(status);

    // Preserve any resume created, sampled, or selected while bootstrap was in flight.
    if (guards.mutationVersionRef.current !== startMutationVersion) return;

    deps.setResumes(list);

    const savedId = deps.getSavedResumeId();
    const targetId = savedId !== null && list.some((r) => r.id === savedId) ? savedId : list[0]?.id;
    if (targetId) {
      const full = await deps.getResume(targetId);
      if (
        currentBootstrapId !== guards.bootstrapIdRef.current ||
        guards.mutationVersionRef.current !== startMutationVersion
      ) {
        return;
      }
      deps.setActiveResume(full);
    } else {
      deps.setActiveResume(null);
    }
  } catch (err) {
    if (currentBootstrapId === guards.bootstrapIdRef.current) {
      deps.onError(err);
    }
  } finally {
    if (currentBootstrapId === guards.bootstrapIdRef.current) {
      deps.setLoading(false);
    }
  }
}
