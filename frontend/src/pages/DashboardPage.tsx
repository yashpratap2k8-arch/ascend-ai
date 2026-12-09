import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FilePlus2,
  Sparkles,
  FileText,
  UserCheck,
  GraduationCap,
  FolderGit2,
  History,
  CheckCircle2,
  ArrowRight,
  Clock,
  Lightbulb,
} from "lucide-react";
import { useResume } from "../context/ResumeContext";

export function DashboardPage() {
  const { resumes, activeResume, user, selectResume, createNewResume, loadSampleResume, loading, aiStatus } =
    useResume();
  const [newLabel, setNewLabel] = useState("");
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const label = newLabel.trim() || `Technical Resume #${resumes.length + 1}`;
      const created = await createNewResume(label);
      if (created) {
        setNewLabel("");
        navigate("/details");
      }
    } finally {
      setCreating(false);
    }
  };

  const quickNav = [
    { to: "/details", label: "My Details", icon: UserCheck, desc: "Contact, links & summary" },
    { to: "/education", label: "Education", icon: GraduationCap, desc: "Timeline & year checks" },
    { to: "/projects-skills", label: "Projects & Skills", icon: FolderGit2, desc: "Evidence-backed skills" },
    { to: "/ai-assistant", label: "AI Assistant", icon: Sparkles, desc: "Gemini truthful review" },
    { to: "/preview", label: "Resume Preview", icon: FileText, desc: "A4 templates & PDF" },
    { to: "/saved-versions", label: "Saved Versions", icon: History, desc: "Snapshots & history" },
  ];

  const completionPct = activeResume?.completion.percentage ?? 0;
  const studentFirstName =
    activeResume?.personal_details?.full_name?.trim().split(" ")[0] ||
    user?.full_name?.trim().split(" ")[0] ||
    "Builder";

  const improvementTips: string[] = [];
  if (!activeResume) {
    improvementTips.push("Create your first resume or load the sample B.Tech CSE resume to get started.");
  } else {
    if (!activeResume.completion.has_personal_details) {
      improvementTips.push("Add your full name, email, and GitHub/LinkedIn links in My Details.");
    }
    if (!activeResume.completion.has_summary) {
      improvementTips.push("Use AI Assistant to draft a truthful 2–3 sentence summary from your facts.");
    }
    if (!activeResume.completion.has_education) {
      improvementTips.push("Add your degree and academic years in Education.");
    }
    if (!activeResume.completion.has_projects) {
      improvementTips.push("Add at least 1–2 academic or personal projects with clear contributions.");
    }
    if (!activeResume.completion.has_skills) {
      improvementTips.push("Document technical skills backed by project or coursework evidence.");
    }
    if (improvementTips.length === 0) {
      improvementTips.push("All core sections complete! Run an AI Consistency Audit before exporting your A4 PDF.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-indigo-400/25 bg-gradient-to-br from-[#141F35] via-[#10182B] to-[#172342] p-6 sm:p-8 shadow-2xl">
        <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 border border-indigo-400/30 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase text-sky-300 mb-3">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> ASCEND AI Workspace
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC] tracking-tight">
              Welcome back, {studentFirstName}
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1.5 max-w-2xl leading-relaxed">
              Your Career. Your Next Chapter. Build smarter resumes backed by verified projects and
              refined with {aiStatus?.mode === "gemini" ? "Google Gemini AI" : "truthful guidance"}.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              onClick={() => void loadSampleResume()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#080D1A]/70 hover:border-sky-400/50 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-sky-400" />
              Load B.Tech Sample
            </button>
            <button
              onClick={async () => {
                const r = await createNewResume(`Resume #${resumes.length + 1}`);
                if (r) navigate("/details");
              }}
              className="ascend-gradient-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              <FilePlus2 className="w-4 h-4" />
              Create New Resume
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="ascend-card rounded-2xl p-5 hover:border-indigo-400/40 transition-colors">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Resumes Created
          </div>
          <div className="font-display text-3xl font-bold text-[#F8FAFC] mt-2">{resumes.length}</div>
          <p className="text-xs text-slate-400 mt-1">Persisted in your isolated SQLite workspace</p>
        </div>

        <div className="ascend-card rounded-2xl p-5 hover:border-sky-400/40 transition-colors">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Resume Completion
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="font-display text-3xl font-bold bg-gradient-to-r from-indigo-400 to-sky-400 bg-clip-text text-transparent">
              {completionPct}%
            </span>
            <span className="text-xs text-slate-400 truncate">
              {activeResume ? activeResume.label : "No resume selected"}
            </span>
          </div>
          <div className="w-full bg-[#080D1A] rounded-full h-2 mt-3 overflow-hidden border border-slate-800">
            <div
              className="bg-gradient-to-r from-[#6366F1] via-[#38BDF8] to-[#22C55E] h-2 rounded-full transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        <div className="ascend-card rounded-2xl p-5 hover:border-violet-400/40 transition-colors">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Quick Create Resume
          </div>
          <form onSubmit={handleCreate} className="mt-2.5 flex gap-2">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g., Summer Intern CV"
              className="ascend-input flex-1 min-w-0 rounded-xl px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={creating}
              className="ascend-gradient-btn rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {creating ? "..." : "Create"}
            </button>
          </form>
        </div>
      </div>

      {/* Recent Resumes + Completion Checklist + AI Suggestions */}
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 ascend-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">Recent Resumes</h2>
            <button
              onClick={() => navigate("/saved-versions")}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300"
            >
              Manage All Versions →
            </button>
          </div>

          {loading ? (
            <div className="space-y-3 py-2">
              {[1, 2].map((n) => (
                <div key={n} className="h-20 rounded-xl bg-slate-800/40 animate-pulse" />
              ))}
            </div>
          ) : resumes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">
              <p className="text-sm text-slate-300 mb-3">
                You haven&apos;t created any resumes yet. Start a blank resume or load sample data.
              </p>
              <button
                onClick={() => void loadSampleResume()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/15 border border-indigo-400/30 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-indigo-500/25"
              >
                <Sparkles className="w-3.5 h-3.5" /> Seed First-Year B.Tech Sample
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {resumes.map((r) => {
                const isSelected = activeResume?.id === r.id;
                return (
                  <div
                    key={r.id}
                    className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                      isSelected
                        ? "border-indigo-500/60 bg-indigo-500/10"
                        : "border-slate-700/60 bg-[#10182B]/70 hover:border-slate-600"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-[#F8FAFC] truncate">{r.label}</span>
                        {r.is_sample && (
                          <span className="rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 px-2 py-0.5 text-[10px] font-bold">
                            SAMPLE DEMO
                          </span>
                        )}
                        {isSelected && (
                          <span className="rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 px-2 py-0.5 text-[10px] font-bold">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-400 mt-1 flex-wrap">
                        <span>{r.completion.percentage}% complete</span>
                        <span>• {r.education_count} edu</span>
                        <span>• {r.project_count} projects</span>
                        <span>• {r.skill_count} skills</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(r.updated_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={async () => {
                          await selectResume(r.id);
                          navigate("/details");
                        }}
                        className="rounded-lg border border-slate-700 bg-[#141F35] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-indigo-400/50"
                      >
                        Open &amp; Edit
                      </button>
                      <button
                        onClick={async () => {
                          await selectResume(r.id);
                          navigate("/preview");
                        }}
                        className="ascend-gradient-btn rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        Preview
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Completion Breakdown & AI Improvement Suggestions */}
        <div className="lg:col-span-2 space-y-5">
          <div className="ascend-card rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC] mb-1">Completion Status</h2>
            <p className="text-xs text-slate-400 mb-4 truncate">
              {activeResume ? `Checklist for "${activeResume.label}"` : "Select or create a resume"}
            </p>

            <div className="space-y-2.5">
              {[
                {
                  label: "Personal Details",
                  done: activeResume?.completion.has_personal_details ?? false,
                  to: "/details",
                },
                {
                  label: "Professional Summary",
                  done: activeResume?.completion.has_summary ?? false,
                  to: "/details",
                },
                {
                  label: "Education History",
                  done: activeResume?.completion.has_education ?? false,
                  to: "/education",
                },
                {
                  label: "Projects",
                  done: activeResume?.completion.has_projects ?? false,
                  to: "/projects-skills",
                },
                {
                  label: "Evidence-Backed Skills",
                  done: activeResume?.completion.has_skills ?? false,
                  to: "/projects-skills",
                },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => navigate(item.to)}
                  className="w-full flex items-center justify-between rounded-xl border border-slate-700/60 bg-[#10182B]/70 px-3.5 py-2.5 text-left hover:border-indigo-400/50 transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium text-slate-200">
                    <CheckCircle2
                      className={`w-4 h-4 ${item.done ? "text-[#22C55E]" : "text-slate-600"}`}
                    />
                    {item.label}
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      item.done ? "text-[#22C55E]" : "text-amber-400"
                    }`}
                  >
                    {item.done ? "Complete" : "Pending"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="ascend-card rounded-2xl p-5 border-indigo-500/25">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-display text-sm font-bold text-[#F8FAFC] flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-violet-400" /> AI Improvement Suggestions
              </h3>
              <button
                onClick={() => navigate("/ai-assistant")}
                className="text-xs font-semibold text-sky-400 hover:text-sky-300"
              >
                Open AI →
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
              {improvementTips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div>
        <h2 className="font-display text-lg font-bold text-[#F8FAFC] mb-3">Quick Actions</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickNav.map(({ to, label, icon: Icon, desc }) => (
            <button
              key={to}
              onClick={() => navigate(to)}
              className="group ascend-card rounded-2xl p-4 text-left hover:border-indigo-400/50 hover:-translate-y-0.5 transition-all flex items-center justify-between"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/25 text-sky-300 flex items-center justify-center group-hover:bg-gradient-to-br group-hover:from-indigo-600 group-hover:to-sky-500 group-hover:text-white transition-all">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold text-[#F8FAFC] text-sm">{label}</div>
                  <div className="text-xs text-slate-400">{desc}</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 group-hover:translate-x-0.5 transition-all" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
