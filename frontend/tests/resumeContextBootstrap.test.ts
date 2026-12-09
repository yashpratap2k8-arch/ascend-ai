import assert from "node:assert/strict";
import test from "node:test";
import { runBootstrapFlow, type BootstrapGuards } from "../src/context/resumeBootstrap.ts";
import type { AIStatus, Resume, ResumeListItem } from "../src/types/resume.ts";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeResume(id: number, label: string): Resume {
  return {
    id,
    owner_id: "demo_test",
    label,
    summary: "",
    template_id: "classic",
    is_sample: false,
    created_at: "2026-12-09T00:00:00Z",
    updated_at: "2026-12-09T00:00:00Z",
    personal_details: null,
    education: [],
    projects: [],
    skills: [],
    versions: [],
    completion: {
      percentage: 0,
      has_personal_details: false,
      has_summary: false,
      has_education: false,
      has_projects: false,
      has_skills: false,
      missing_items: [],
    },
  };
}

function makeListItem(id: number, label: string): ResumeListItem {
  return {
    id,
    owner_id: "demo_test",
    label,
    template_id: "classic",
    is_sample: false,
    created_at: "2026-12-09T00:00:00Z",
    updated_at: "2026-12-09T00:00:00Z",
    version_count: 0,
    completion: {
      percentage: 0,
      has_personal_details: false,
      has_summary: false,
      has_education: false,
      has_projects: false,
      has_skills: false,
      missing_items: [],
    },
  };
}

const LIVE_AI_STATUS: AIStatus = {
  gemini_configured: true,
  mode: "gemini",
  model: "gemini-3.5-flash-lite",
  rate_limit_rpm: 20,
  message: "ok",
};

test("bootstrap does not overwrite a resume created while listResumes is in flight", async () => {
  const guards: BootstrapGuards = {
    bootstrapIdRef: { current: 0 },
    mutationVersionRef: { current: 0 },
  };

  let ownerId: string | null = null;
  let resumes: ResumeListItem[] = [];
  let activeResume: Resume | null = makeResume(999, "Stale Placeholder");
  let aiStatus: AIStatus | null = null;
  let loading = false;

  const listGate = deferred<ResumeListItem[]>();

  const bootstrapPromise = runBootstrapFlow(guards, {
    ensureSession: async () => ({ token: "tok", owner_id: "demo_owner" }),
    listResumes: () => listGate.promise,
    getAiStatus: async () => LIVE_AI_STATUS,
    getResume: async () => {
      throw new Error("Should not fetch stale resume");
    },
    getSavedResumeId: () => null,
    setOwnerId: (v) => {
      ownerId = v;
    },
    setResumes: (v) => {
      resumes = v;
    },
    setAiStatus: (v) => {
      aiStatus = v;
    },
    setActiveResume: (v) => {
      activeResume = v;
    },
    setLoading: (v) => {
      loading = v;
    },
    onError: (err) => {
      throw err;
    },
  });

  // Simulate user clicking Create while bootstrap's listResumes() is still pending.
  await Promise.resolve();
  const created = makeResume(10, "[E2E TEST] Prod Verify Resume");
  guards.mutationVersionRef.current += 1;
  activeResume = created;
  resumes = [makeListItem(10, created.label)];

  // Stale initial bootstrap list resolves empty as it did before creation.
  listGate.resolve([]);
  await bootstrapPromise;

  assert.equal(ownerId, "demo_owner");
  assert.deepEqual(aiStatus, LIVE_AI_STATUS);
  assert.equal(loading, false);
  assert.equal(activeResume?.id, 10);
  assert.equal(activeResume?.label, "[E2E TEST] Prod Verify Resume");
  assert.equal(resumes.length, 1);
  assert.equal(resumes[0].id, 10);
});

test("bootstrap does not overwrite a resume selected or created while getResume is in flight", async () => {
  const guards: BootstrapGuards = {
    bootstrapIdRef: { current: 0 },
    mutationVersionRef: { current: 0 },
  };

  let activeResume: Resume | null = null;
  const oldResumeGate = deferred<Resume>();

  const bootstrapPromise = runBootstrapFlow(guards, {
    ensureSession: async () => ({ token: "tok", owner_id: "demo_owner" }),
    listResumes: async () => [makeListItem(1, "Old Resume")],
    getAiStatus: async () => LIVE_AI_STATUS,
    getResume: () => oldResumeGate.promise,
    getSavedResumeId: () => 1,
    setOwnerId: () => {},
    setResumes: () => {},
    setAiStatus: () => {},
    setActiveResume: (v) => {
      activeResume = v;
    },
    setLoading: () => {},
    onError: (err) => {
      throw err;
    },
  });

  // Wait until getResume(1) is awaited, then simulate loadSampleResume / createNewResume.
  await new Promise((r) => setTimeout(r, 10));
  const sampleResume = makeResume(2, "B.Tech CSE Sample");
  guards.mutationVersionRef.current += 1;
  activeResume = sampleResume;

  oldResumeGate.resolve(makeResume(1, "Old Resume"));
  await bootstrapPromise;

  assert.equal(activeResume?.id, 2);
  assert.equal(activeResume?.label, "B.Tech CSE Sample");
});

test("superseded bootstrap call cannot overwrite newer workspace bootstrap state or loading flag", async () => {
  const guards: BootstrapGuards = {
    bootstrapIdRef: { current: 0 },
    mutationVersionRef: { current: 0 },
  };

  let activeResume: Resume | null = null;
  let resumes: ResumeListItem[] = [];
  let loading = false;

  const firstListGate = deferred<ResumeListItem[]>();
  const secondListGate = deferred<ResumeListItem[]>();

  const p1 = runBootstrapFlow(guards, {
    ensureSession: async () => ({ token: "t1", owner_id: "owner_old" }),
    listResumes: () => firstListGate.promise,
    getAiStatus: async () => LIVE_AI_STATUS,
    getResume: async (id) => makeResume(id, "Old"),
    getSavedResumeId: () => null,
    setOwnerId: () => {},
    setResumes: (v) => {
      resumes = v;
    },
    setAiStatus: () => {},
    setActiveResume: (v) => {
      activeResume = v;
    },
    setLoading: (v) => {
      loading = v;
    },
    onError: (err) => {
      throw err;
    },
  });

  const p2 = runBootstrapFlow(guards, {
    ensureSession: async () => ({ token: "t2", owner_id: "owner_new" }),
    listResumes: () => secondListGate.promise,
    getAiStatus: async () => LIVE_AI_STATUS,
    getResume: async (id) => makeResume(id, "New Workspace Resume"),
    getSavedResumeId: () => null,
    setOwnerId: () => {},
    setResumes: (v) => {
      resumes = v;
    },
    setAiStatus: () => {},
    setActiveResume: (v) => {
      activeResume = v;
    },
    setLoading: (v) => {
      loading = v;
    },
    onError: (err) => {
      throw err;
    },
  });

  firstListGate.resolve([makeListItem(1, "Old")]);
  await p1;
  assert.equal(loading, true, "Stale bootstrap #1 must not clear loading while #2 is active");
  assert.equal(activeResume, null);

  secondListGate.resolve([makeListItem(20, "New Workspace Resume")]);
  await p2;
  assert.equal(loading, false);
  assert.equal(resumes.length, 1);
  assert.equal(activeResume?.id, 20);
});

test("normal bootstrap restores saved resume id or falls back to null when empty", async () => {
  const guards: BootstrapGuards = {
    bootstrapIdRef: { current: 0 },
    mutationVersionRef: { current: 0 },
  };

  let activeResume: Resume | null = null;
  let resumes: ResumeListItem[] = [];

  await runBootstrapFlow(guards, {
    ensureSession: async () => ({ token: "tok", owner_id: "demo_owner" }),
    listResumes: async () => [makeListItem(5, "First"), makeListItem(6, "Saved")],
    getAiStatus: async () => LIVE_AI_STATUS,
    getResume: async (id) => makeResume(id, id === 6 ? "Saved" : "First"),
    getSavedResumeId: () => 6,
    setOwnerId: () => {},
    setResumes: (v) => {
      resumes = v;
    },
    setAiStatus: () => {},
    setActiveResume: (v) => {
      activeResume = v;
    },
    setLoading: () => {},
    onError: (err) => {
      throw err;
    },
  });

  assert.equal(resumes.length, 2);
  assert.equal(activeResume?.id, 6);

  await runBootstrapFlow(guards, {
    ensureSession: async () => ({ token: "tok", owner_id: "demo_owner" }),
    listResumes: async () => [],
    getAiStatus: async () => LIVE_AI_STATUS,
    getResume: async () => makeResume(99, "Unused"),
    getSavedResumeId: () => null,
    setOwnerId: () => {},
    setResumes: (v) => {
      resumes = v;
    },
    setAiStatus: () => {},
    setActiveResume: (v) => {
      activeResume = v;
    },
    setLoading: () => {},
    onError: (err) => {
      throw err;
    },
  });

  assert.equal(resumes.length, 0);
  assert.equal(activeResume, null);
});
