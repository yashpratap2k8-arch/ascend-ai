import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Check,
  AlertTriangle,
  RefreshCw,
  Wand2,
  ListChecks,
  HelpCircle,
  ShieldCheck,
  Bot,
} from "lucide-react";
import { EmptyResumeGuard } from "../components/EmptyResumeGuard";
import { extractApiError } from "../api/client";
import { resumeApi } from "../api/resumeApi";
import { useResume } from "../context/ResumeContext";
import { useToast } from "../context/ToastContext";
import type {
  AIEnvelope,
  AIGrammarOutput,
  AIProjectImproveOutput,
  AIReviewOutput,
  AISkillOrganizeOutput,
  AISummaryOutput,
} from "../types/resume";

function AISkeletonLoader({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-indigo-500/30 bg-[#10182B] p-4 space-y-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
        <Sparkles className="w-4 h-4 text-indigo-400 animate-spin" />
        {label}
      </div>
      <div className="space-y-2">
        <div className="h-3 rounded bg-slate-800 animate-pulse w-11/12" />
        <div className="h-3 rounded bg-slate-800 animate-pulse w-4/5" />
        <div className="h-3 rounded bg-slate-800 animate-pulse w-2/3" />
      </div>
    </div>
  );
}

export function AIAssistantPage() {
  const { activeResume, aiStatus, refreshActiveResume } = useResume();
  const { showToast } = useToast();

  // Summary generation state
  const [targetRole, setTargetRole] = useState("");
  const [tone, setTone] = useState<"concise" | "academic" | "technical">("concise");
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryElapsedSec, setSummaryElapsedSec] = useState(0);
  const summaryInFlightRef = useRef(false);
  const [summaryResp, setSummaryResp] = useState<AIEnvelope<AISummaryOutput> | null>(null);
  const [editableSummary, setEditableSummary] = useState("");

  // Project bullet enhancer state
  const [selectedProjId, setSelectedProjId] = useState<string>("");
  const [rawProjTitle, setRawProjTitle] = useState("");
  const [rawProjDesc, setRawProjDesc] = useState("");
  const [rawProjTools, setRawProjTools] = useState("");
  const [rawProjContrib, setRawProjContrib] = useState("");
  const [projLoading, setProjLoading] = useState(false);
  const [projResp, setProjResp] = useState<AIEnvelope<AIProjectImproveOutput> | null>(null);

  // Grammar checker state
  const [grammarInput, setGrammarInput] = useState("");
  const [grammarLoading, setGrammarLoading] = useState(false);
  const [grammarResp, setGrammarResp] = useState<AIEnvelope<AIGrammarOutput> | null>(null);

  // Skills & Consistency audit state
  const [skillsLoading, setSkillsLoading] = useState(false);
  const [skillsResp, setSkillsResp] = useState<AIEnvelope<AISkillOrganizeOutput> | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewResp, setReviewResp] = useState<AIEnvelope<AIReviewOutput> | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    void resumeApi.warmBackend();
  }, []);

  useEffect(() => {
    if (!summaryLoading) {
      setSummaryElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setSummaryElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [summaryLoading]);

  const handleGenerateSummary = async () => {
    if (!activeResume || summaryInFlightRef.current) return;
    summaryInFlightRef.current = true;
    setSummaryLoading(true);
    setSummaryElapsedSec(0);
    setLastError(null);
    try {
      const resp = await resumeApi.generateSummary(activeResume.id, targetRole, tone);
      setSummaryResp(resp);
      setEditableSummary(resp.result.generated_summary);
    } catch (err) {
      const msg = extractApiError(err, "AI summary generation failed.");
      setLastError(msg);
      showToast(msg, "error");
    } finally {
      summaryInFlightRef.current = false;
      setSummaryLoading(false);
    }
  };

  const handleApplySummary = async () => {
    if (!activeResume || !editableSummary.trim()) return;
    try {
      await resumeApi.updateResume(activeResume.id, { summary: editableSummary.trim() });
      await refreshActiveResume();
      showToast("Edited summary saved to your resume.", "success");
    } catch (err) {
      showToast(extractApiError(err, "Could not apply summary."), "error");
    }
  };

  const handleSelectProject = (idStr: string) => {
    setSelectedProjId(idStr);
    const proj = activeResume?.projects.find((p) => String(p.id) === idStr);
    if (proj) {
      setRawProjTitle(proj.title);
      setRawProjDesc(proj.description);
      setRawProjTools(proj.tools);
      setRawProjContrib(proj.contribution);
    }
  };

  const handleImproveProject = async () => {
    if (!activeResume) return;
    if (!rawProjTitle.trim() || rawProjDesc.trim().length < 5) {
      showToast("Provide a project title and rough description first.", "error");
      return;
    }
    setProjLoading(true);
    setLastError(null);
    try {
      const resp = await resumeApi.improveProject({
        resume_id: activeResume.id,
        project_id: selectedProjId ? Number(selectedProjId) : undefined,
        title: rawProjTitle.trim(),
        raw_description: rawProjDesc.trim(),
        tools: rawProjTools.trim(),
        contribution: rawProjContrib.trim(),
      });
      setProjResp(resp);
    } catch (err) {
      const msg = extractApiError(err, "Could not improve project description.");
      setLastError(msg);
      showToast(msg, "error");
    } finally {
      setProjLoading(false);
    }
  };

  const handleGrammarCheck = async () => {
    if (grammarInput.trim().length < 3) {
      showToast("Enter at least 3 characters to check grammar.", "error");
      return;
    }
    setGrammarLoading(true);
    setLastError(null);
    try {
      const resp = await resumeApi.checkGrammar(grammarInput);
      setGrammarResp(resp);
    } catch (err) {
      const msg = extractApiError(err, "Grammar check failed.");
      setLastError(msg);
      showToast(msg, "error");
    } finally {
      setGrammarLoading(false);
    }
  };

  const handleOrganizeSkills = async () => {
    if (!activeResume) return;
    setSkillsLoading(true);
    setLastError(null);
    try {
      const resp = await resumeApi.organizeSkills(activeResume.id);
      setSkillsResp(resp);
    } catch (err) {
      const msg = extractApiError(err, "Skill organization failed.");
      setLastError(msg);
      showToast(msg, "error");
    } finally {
      setSkillsLoading(false);
    }
  };

  const handleReviewResume = async () => {
    if (!activeResume) return;
    setReviewLoading(true);
    setLastError(null);
    try {
      const resp = await resumeApi.reviewResume(activeResume.id);
      setReviewResp(resp);
    } catch (err) {
      const msg = extractApiError(err, "Consistency audit failed.");
      setLastError(msg);
      showToast(msg, "error");
    } finally {
      setReviewLoading(false);
    }
  };

  return (
    <EmptyResumeGuard>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#F8FAFC] flex items-center gap-2.5">
              <Sparkles className="w-6 h-6 text-violet-400" /> ASCEND AI Assistant
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Truthful Google Gemini workspace. Every suggestion is editable and grounded strictly in your verified facts.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/35 bg-gradient-to-r from-indigo-500/20 via-sky-500/15 to-violet-500/20 px-4 py-1.5 text-xs font-semibold text-sky-200 shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                aiStatus?.mode === "gemini" ? "bg-[#22C55E] animate-pulse" : "bg-amber-400"
              }`}
            />
            {aiStatus?.mode === "gemini" ? `Gemini (${aiStatus.model})` : "DEMO MODE"}
          </div>
        </div>

        {/* Mode Banner */}
        <div
          className={`rounded-2xl border p-4 flex items-start gap-3 ${
            aiStatus?.mode === "gemini"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-100"
              : "bg-amber-500/10 border-amber-500/30 text-amber-100"
          }`}
        >
          <ShieldCheck
            className={`w-5 h-5 shrink-0 mt-0.5 ${
              aiStatus?.mode === "gemini" ? "text-[#22C55E]" : "text-amber-400"
            }`}
          />
          <div className="text-xs sm:text-sm">
            <div className="font-bold">
              {aiStatus?.mode === "gemini"
                ? `Live Google Gemini Connected (${aiStatus.model})`
                : "DEMO MODE — Gemini API Key Not Configured"}
            </div>
            <p className="mt-0.5 text-slate-300">{aiStatus?.message}</p>
          </div>
        </div>

        {lastError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200 flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" /> {lastError}
            </span>
            <div className="flex items-center gap-3">
              <button
                onClick={handleGenerateSummary}
                disabled={summaryLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 px-3 py-1 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
              <button onClick={() => setLastError(null)} className="text-xs font-semibold underline">
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* 1. Summary Generator (Chat-inspired thread) */}
        <div className="ascend-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-sky-400 text-white flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-[#F8FAFC] text-lg">
                  1. Generate Truthful Professional Summary
                </h2>
                <p className="text-xs text-slate-400">
                  Synthesizes only your saved education, projects, skills, and optional experience.
                </p>
              </div>
            </div>
            <button
              onClick={handleGenerateSummary}
              disabled={summaryLoading}
              className="ascend-gradient-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {summaryLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {summaryLoading ? "Generating..." : "Generate Summary"}
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Target Role (Optional — leave blank if undecided)
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Software Engineering Intern"
                className="ascend-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Tone
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as "concise" | "academic" | "technical")}
                className="ascend-input w-full rounded-xl px-3.5 py-2 text-sm"
              >
                <option value="concise">Concise &amp; Professional</option>
                <option value="academic">Academic / First-Year Student</option>
                <option value="technical">Technical &amp; Project-Focused</option>
              </select>
            </div>
          </div>

          {summaryLoading && (
            <AISkeletonLoader
              label={
                summaryElapsedSec >= 10
                  ? `ASCEND AI is drafting your summary from verified facts... (${summaryElapsedSec}s — Gemini is still processing)`
                  : `ASCEND AI is drafting your summary from verified facts... (${summaryElapsedSec}s)`
              }
            />
          )}

          {!summaryLoading && summaryResp && (
            <div className="rounded-2xl border border-indigo-400/35 bg-[#10182B] p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  <Sparkles className="w-3 h-3" />
                  {summaryResp.is_demo_mode
                    ? "DEMO MODE SUGGESTION (EDITABLE)"
                    : "AI-GENERATED SUGGESTION (EDITABLE)"}
                </span>
                <span className="text-[11px] text-slate-400">{summaryResp.notice}</span>
              </div>

              <textarea
                rows={4}
                value={editableSummary}
                onChange={(e) => setEditableSummary(e.target.value)}
                className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm leading-relaxed"
              />

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl bg-[#080D1A] border border-emerald-500/25 p-3.5">
                  <div className="font-bold text-[#22C55E] mb-1.5">Verified User Facts Referenced</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-300">
                    {summaryResp.result.verified_facts_used.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-[#080D1A] border border-amber-500/25 p-3.5">
                  <div className="font-bold text-amber-300 mb-1.5 flex items-center gap-1">
                    <HelpCircle className="w-3.5 h-3.5" /> Missing Info Questions (Not Guessed)
                  </div>
                  {summaryResp.result.missing_information_questions.length === 0 ? (
                    <p className="text-slate-400">All key sections are present.</p>
                  ) : (
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {summaryResp.result.missing_information_questions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={handleApplySummary}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#080D1A] hover:brightness-110 transition-all"
                >
                  <Check className="w-4 h-4" /> Save Edited Summary to Resume
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 2. Project Bullet Improver */}
        <div className="ascend-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-[#F8FAFC] text-lg">
                2. Convert Rough Project Notes into Professional Bullets
              </h2>
              <p className="text-xs text-slate-400">
                Refines wording and suggests stronger action verbs without inventing metrics.
              </p>
            </div>
            <button
              onClick={handleImproveProject}
              disabled={projLoading}
              className="ascend-gradient-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {projLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              {projLoading ? "Improving..." : "Improve Project Bullets"}
            </button>
          </div>

          {activeResume && activeResume.projects.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Pre-fill from Saved Project (Optional)
              </label>
              <select
                value={selectedProjId}
                onChange={(e) => handleSelectProject(e.target.value)}
                className="ascend-input w-full sm:w-96 rounded-xl px-3 py-2 text-sm"
              >
                <option value="">-- Enter custom rough notes --</option>
                {activeResume.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <input
              type="text"
              value={rawProjTitle}
              onChange={(e) => setRawProjTitle(e.target.value)}
              placeholder="Project title"
              className="ascend-input rounded-xl px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={rawProjTools}
              onChange={(e) => setRawProjTools(e.target.value)}
              placeholder="Tools used (e.g., Python, SQLite)"
              className="ascend-input rounded-xl px-3.5 py-2 text-sm"
            />
            <textarea
              rows={2}
              value={rawProjDesc}
              onChange={(e) => setRawProjDesc(e.target.value)}
              placeholder="Rough project description..."
              className="ascend-input rounded-xl px-3.5 py-2 text-sm"
            />
            <textarea
              rows={2}
              value={rawProjContrib}
              onChange={(e) => setRawProjContrib(e.target.value)}
              placeholder="Your personal contribution..."
              className="ascend-input rounded-xl px-3.5 py-2 text-sm"
            />
          </div>

          {projLoading && <AISkeletonLoader label="Refining project bullets and extracting action verbs..." />}

          {!projLoading && projResp && (
            <div className="rounded-xl border border-indigo-400/30 bg-[#10182B] p-4 space-y-3 text-sm">
              <div className="text-xs font-bold text-sky-300">{projResp.notice}</div>
              <ul className="list-disc pl-5 space-y-1.5 text-slate-200">
                {projResp.result.improved_bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs font-semibold text-slate-400 mr-1">Action verbs:</span>
                {projResp.result.suggested_action_verbs.map((v) => (
                  <span
                    key={v}
                    className="rounded-full bg-indigo-500/20 border border-indigo-400/30 text-sky-300 px-2.5 py-0.5 text-xs font-medium"
                  >
                    {v}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3. Grammar & Structure + 4. Consistency & Skill Audit */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="ascend-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display font-bold text-[#F8FAFC]">3. Grammar &amp; Sentence Structure</h2>
            <textarea
              rows={4}
              value={grammarInput}
              onChange={(e) => setGrammarInput(e.target.value)}
              placeholder="Paste any sentence from your resume to check grammar and clarity..."
              className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
            <button
              onClick={handleGrammarCheck}
              disabled={grammarLoading}
              className="ascend-gradient-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {grammarLoading ? "Checking..." : "Check Grammar"}
            </button>
            {grammarLoading && <AISkeletonLoader label="Checking grammar and sentence structure..." />}
            {!grammarLoading && grammarResp && (
              <div className="rounded-xl bg-[#10182B] border border-slate-700/80 p-4 space-y-2 text-sm">
                <div className="text-xs font-semibold text-sky-300">{grammarResp.notice}</div>
                <p className="font-medium text-slate-100">{grammarResp.result.corrected_text}</p>
                <ul className="list-disc pl-4 text-xs text-slate-400 space-y-0.5">
                  {grammarResp.result.changes_explained.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="ascend-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display font-bold text-[#F8FAFC] flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-sky-400" /> 4. Consistency &amp; Skill Audit
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={handleOrganizeSkills}
                  disabled={skillsLoading}
                  className="rounded-xl border border-slate-700 bg-[#10182B] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400/50"
                >
                  {skillsLoading ? "Grouping..." : "Organize Skills"}
                </button>
                <button
                  onClick={handleReviewResume}
                  disabled={reviewLoading}
                  className="ascend-gradient-btn rounded-xl px-3.5 py-1.5 text-xs font-semibold"
                >
                  {reviewLoading ? "Auditing..." : "Run Full Audit"}
                </button>
              </div>
            </div>

            {(skillsLoading || reviewLoading) && (
              <AISkeletonLoader label="Auditing consistency across education, projects, and skills..." />
            )}

            {!skillsLoading && skillsResp && (
              <div className="rounded-xl bg-[#10182B] border border-slate-700/80 p-4 space-y-2 text-xs">
                <div className="font-bold text-sky-300">{skillsResp.notice}</div>
                {skillsResp.result.organized_groups.map((g) => (
                  <div key={g.category} className="text-slate-200">
                    <span className="font-bold text-violet-300">{g.category}:</span>{" "}
                    <span>{g.skills.join(", ")}</span>
                  </div>
                ))}
                {skillsResp.result.unsupported_or_weak_skills.length > 0 && (
                  <div className="text-amber-300 pt-1">
                    <strong>Needs stronger evidence:</strong>{" "}
                    {skillsResp.result.unsupported_or_weak_skills.join(" | ")}
                  </div>
                )}
              </div>
            )}

            {!reviewLoading && reviewResp && (
              <div className="rounded-xl bg-[#10182B] border border-slate-700/80 p-4 space-y-2.5 text-xs">
                <div className="font-bold text-sky-300">{reviewResp.notice}</div>
                <p className="text-slate-100 text-sm font-medium">{reviewResp.result.overall_assessment}</p>
                {reviewResp.result.consistency_checks.length > 0 && (
                  <div className="space-y-1.5">
                    {reviewResp.result.consistency_checks.map((c, i) => (
                      <div key={i} className="rounded-lg bg-[#080D1A] border border-slate-700 p-2.5">
                        <div className="font-bold text-slate-100">
                          [{c.severity.toUpperCase()}] {c.section}: {c.issue}
                        </div>
                        <div className="text-slate-400 mt-0.5">{c.recommendation}</div>
                      </div>
                    ))}
                  </div>
                )}
                {reviewResp.result.quality_suggestions.length > 0 && (
                  <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                    {reviewResp.result.quality_suggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {!skillsLoading && !reviewLoading && !skillsResp && !reviewResp && (
              <p className="text-sm text-slate-400 py-8 text-center">
                Click &ldquo;Organize Skills&rdquo; or &ldquo;Run Full Audit&rdquo; to verify consistency between education, projects, and skills.
              </p>
            )}
          </div>
        </div>
      </div>
    </EmptyResumeGuard>
  );
}
