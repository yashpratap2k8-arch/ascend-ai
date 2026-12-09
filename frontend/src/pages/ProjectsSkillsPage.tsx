import { useState } from "react";
import { FolderGit2, Wrench, Briefcase, Plus, Pencil, Trash2, ShieldCheck, CheckCircle2 } from "lucide-react";
import { EmptyResumeGuard } from "../components/EmptyResumeGuard";
import { extractApiError } from "../api/client";
import { resumeApi } from "../api/resumeApi";
import { useResume } from "../context/ResumeContext";
import { useToast } from "../context/ToastContext";
import type { Experience, Project, Skill } from "../types/resume";

export function ProjectsSkillsPage() {
  const { activeResume, refreshActiveResume } = useResume();
  const { showToast } = useToast();

  // Project state
  const [projEditId, setProjEditId] = useState<number | null>(null);
  const [projTitle, setProjTitle] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projTools, setProjTools] = useState("");
  const [projContrib, setProjContrib] = useState("");
  const [projUrl, setProjUrl] = useState("");
  const [projSaving, setProjSaving] = useState(false);

  // Skill state
  const [skillEditId, setSkillEditId] = useState<number | null>(null);
  const [skillName, setSkillName] = useState("");
  const [skillEvidence, setSkillEvidence] = useState("");
  const [skillRelated, setSkillRelated] = useState("");
  const [skillSaving, setSkillSaving] = useState(false);

  // Optional Experience state
  const [expEditId, setExpEditId] = useState<number | null>(null);
  const [expOrg, setExpOrg] = useState("");
  const [expRole, setExpRole] = useState("");
  const [expStart, setExpStart] = useState("");
  const [expEnd, setExpEnd] = useState("");
  const [expCurrent, setExpCurrent] = useState(false);
  const [expDesc, setExpDesc] = useState("");
  const [expSaving, setExpSaving] = useState(false);

  const resetProjectForm = () => {
    setProjEditId(null);
    setProjTitle("");
    setProjDesc("");
    setProjTools("");
    setProjContrib("");
    setProjUrl("");
  };

  const editProject = (p: Project) => {
    setProjEditId(p.id);
    setProjTitle(p.title);
    setProjDesc(p.description);
    setProjTools(p.tools);
    setProjContrib(p.contribution);
    setProjUrl(p.project_url);
  };

  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeResume) return;
    if (projTitle.trim().length < 2) {
      showToast("Project title must be at least 2 characters.", "error");
      return;
    }
    if (projDesc.trim().length < 10) {
      showToast("Project description must be at least 10 characters.", "error");
      return;
    }
    setProjSaving(true);
    try {
      const payload = {
        title: projTitle.trim(),
        description: projDesc.trim(),
        tools: projTools.trim(),
        contribution: projContrib.trim(),
        project_url: projUrl.trim(),
      };
      if (projEditId) {
        await resumeApi.updateProject(activeResume.id, projEditId, payload);
        showToast("Project updated.", "success");
      } else {
        await resumeApi.addProject(activeResume.id, payload);
        showToast("Project added.", "success");
      }
      await refreshActiveResume();
      resetProjectForm();
    } catch (err) {
      showToast(extractApiError(err, "Failed to save project."), "error");
    } finally {
      setProjSaving(false);
    }
  };

  const resetSkillForm = () => {
    setSkillEditId(null);
    setSkillName("");
    setSkillEvidence("");
    setSkillRelated("");
  };

  const editSkill = (s: Skill) => {
    setSkillEditId(s.id);
    setSkillName(s.name);
    setSkillEvidence(s.evidence);
    setSkillRelated(s.related_item);
  };

  const handleSkillSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeResume) return;
    if (!skillName.trim()) {
      showToast("Skill name is required.", "error");
      return;
    }
    if (skillEvidence.trim().length < 5) {
      showToast("Truthfulness rule: Please provide concrete evidence supporting this skill.", "error");
      return;
    }
    setSkillSaving(true);
    try {
      const payload = {
        name: skillName.trim(),
        evidence: skillEvidence.trim(),
        related_item: skillRelated.trim(),
      };
      if (skillEditId) {
        await resumeApi.updateSkill(activeResume.id, skillEditId, payload);
        showToast("Evidence-backed skill updated.", "success");
      } else {
        await resumeApi.addSkill(activeResume.id, payload);
        showToast("Evidence-backed skill added.", "success");
      }
      await refreshActiveResume();
      resetSkillForm();
    } catch (err) {
      showToast(extractApiError(err, "Failed to save skill."), "error");
    } finally {
      setSkillSaving(false);
    }
  };

  const resetExpForm = () => {
    setExpEditId(null);
    setExpOrg("");
    setExpRole("");
    setExpStart("");
    setExpEnd("");
    setExpCurrent(false);
    setExpDesc("");
  };

  const editExp = (ex: Experience) => {
    setExpEditId(ex.id);
    setExpOrg(ex.organization);
    setExpRole(ex.role);
    setExpStart(ex.start_date);
    setExpEnd(ex.end_date);
    setExpCurrent(ex.is_current);
    setExpDesc(ex.description);
  };

  const handleExpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeResume) return;
    if (expOrg.trim().length < 2 || expRole.trim().length < 2) {
      showToast("Organization and role are required (min 2 chars).", "error");
      return;
    }
    setExpSaving(true);
    try {
      const payload = {
        organization: expOrg.trim(),
        role: expRole.trim(),
        start_date: expStart.trim(),
        end_date: expEnd.trim(),
        is_current: expCurrent,
        description: expDesc.trim(),
      };
      if (expEditId) {
        await resumeApi.updateExperience(activeResume.id, expEditId, payload);
        showToast("Experience updated.", "success");
      } else {
        await resumeApi.addExperience(activeResume.id, payload);
        showToast("Experience added.", "success");
      }
      await refreshActiveResume();
      resetExpForm();
    } catch (err) {
      showToast(extractApiError(err, "Failed to save experience."), "error");
    } finally {
      setExpSaving(false);
    }
  };

  return (
    <EmptyResumeGuard>
      <div className="space-y-8">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC] flex items-center gap-2.5">
            <FolderGit2 className="w-6 h-6 text-sky-400" /> Projects, Evidence-Backed Skills &amp; Experience
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Every skill must be backed by real evidence from your projects, coursework, or optional experience.
          </p>
        </div>

        {/* PROJECTS */}
        <section className="grid lg:grid-cols-5 gap-6">
          <form onSubmit={handleProjectSubmit} className="lg:col-span-2 ascend-card rounded-2xl p-6 space-y-3.5 h-fit">
            <h2 className="font-display font-bold text-[#F8FAFC] flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-sky-400" />
              {projEditId ? "Edit Project" : "Add Project"}
            </h2>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Project Title *
              </label>
              <input
                type="text"
                value={projTitle}
                onChange={(e) => setProjTitle(e.target.value)}
                placeholder="e.g., Campus Attendance CLI"
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Description *
              </label>
              <textarea
                rows={3}
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
                placeholder="What did you build and what problem did it solve?"
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Technologies Used
              </label>
              <input
                type="text"
                value={projTools}
                onChange={(e) => setProjTools(e.target.value)}
                placeholder="Python, FastAPI, React, SQLite"
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Personal Contribution
              </label>
              <textarea
                rows={2}
                value={projContrib}
                onChange={(e) => setProjContrib(e.target.value)}
                placeholder="Your specific individual role and implementation..."
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Project Link (GitHub / Live)
              </label>
              <input
                type="text"
                value={projUrl}
                onChange={(e) => setProjUrl(e.target.value)}
                placeholder="https://github.com/username/repo"
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={projSaving}
                className="ascend-gradient-btn flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {projSaving ? "Saving..." : projEditId ? "Update Project" : "Add Project"}
              </button>
              {projEditId && (
                <button
                  type="button"
                  onClick={resetProjectForm}
                  className="rounded-xl border border-slate-700 bg-[#10182B] px-3 py-2 text-sm text-slate-300"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Saved Projects ({activeResume?.projects.length ?? 0})
            </h3>
            {activeResume?.projects.length === 0 ? (
              <div className="ascend-card rounded-2xl border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
                No projects yet. Add academic, hackathon, or personal projects to support your skills.
              </div>
            ) : (
              activeResume?.projects.map((p) => {
                const techTags = p.tools
                  ? p.tools
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean)
                  : [];
                return (
                  <div
                    key={p.id}
                    className="ascend-card rounded-2xl p-5 hover:border-indigo-400/45 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h4 className="font-display font-bold text-[#F8FAFC] text-base">{p.title}</h4>
                        {techTags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {techTags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-md bg-indigo-500/15 border border-indigo-400/25 px-2 py-0.5 text-[11px] font-semibold text-sky-300"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => editProject(p)}
                          className="p-2 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-sky-500/10"
                          title="Edit project"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            if (!activeResume) return;
                            await resumeApi.deleteProject(activeResume.id, p.id);
                            await refreshActiveResume();
                            showToast("Project deleted.", "info");
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                          title="Delete project"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-300 mt-3 leading-relaxed">{p.description}</p>
                    {p.contribution && (
                      <p className="text-xs text-slate-400 mt-2">
                        <span className="font-semibold text-slate-200">Personal contribution:</span>{" "}
                        {p.contribution}
                      </p>
                    )}
                    {p.project_url && (
                      <a
                        href={p.project_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-xs text-sky-400 hover:underline mt-2 break-all"
                      >
                        {p.project_url}
                      </a>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* SKILLS */}
        <section className="grid lg:grid-cols-5 gap-6 pt-6 border-t border-slate-800/80">
          <form onSubmit={handleSkillSubmit} className="lg:col-span-2 ascend-card rounded-2xl p-6 space-y-3.5 h-fit">
            <h2 className="font-display font-bold text-[#F8FAFC] flex items-center gap-2">
              <Wrench className="w-4 h-4 text-sky-400" />
              {skillEditId ? "Edit Skill" : "Add Evidence-Backed Skill"}
            </h2>
            <div className="rounded-xl bg-indigo-500/10 border border-indigo-400/30 p-3 text-xs text-sky-200 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
              <span>Skills cannot be added without supporting evidence from a project, lab, or experience.</span>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Skill Name *
              </label>
              <input
                type="text"
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                placeholder="e.g., Python, SQL, React"
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Evidence Supporting Skill *
              </label>
              <textarea
                rows={3}
                value={skillEvidence}
                onChange={(e) => setSkillEvidence(e.target.value)}
                placeholder="Explain specifically how you used this skill (e.g., built REST API endpoints and SQLite models)."
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Related Project or Experience
              </label>
              <input
                type="text"
                value={skillRelated}
                onChange={(e) => setSkillRelated(e.target.value)}
                placeholder="e.g., Campus Attendance CLI"
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={skillSaving}
                className="ascend-gradient-btn flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {skillSaving ? "Saving..." : skillEditId ? "Update Skill" : "Add Skill"}
              </button>
              {skillEditId && (
                <button
                  type="button"
                  onClick={resetSkillForm}
                  className="rounded-xl border border-slate-700 bg-[#10182B] px-3 py-2 text-sm text-slate-300"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Verified Skills ({activeResume?.skills.length ?? 0})
            </h3>
            {activeResume?.skills.length === 0 ? (
              <div className="ascend-card rounded-2xl border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
                No skills added yet. Add skills with real project or coursework evidence.
              </div>
            ) : (
              activeResume?.skills.map((s) => (
                <div
                  key={s.id}
                  className="ascend-card rounded-2xl p-4 hover:border-emerald-500/35 transition-colors flex items-start justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 font-display font-bold text-[#F8FAFC]">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        {s.name}
                      </span>
                      {s.related_item && (
                        <span className="rounded-full bg-[#10182B] border border-slate-700 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                          {s.related_item}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-300 mt-1.5">{s.evidence}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => editSkill(s)}
                      className="p-2 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-sky-500/10"
                      title="Edit skill"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        if (!activeResume) return;
                        await resumeApi.deleteSkill(activeResume.id, s.id);
                        await refreshActiveResume();
                        showToast("Skill deleted.", "info");
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                      title="Delete skill"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* OPTIONAL EXPERIENCE */}
        <section className="grid lg:grid-cols-5 gap-6 pt-6 border-t border-slate-800/80">
          <form onSubmit={handleExpSubmit} className="lg:col-span-2 ascend-card rounded-2xl p-6 space-y-3.5 h-fit">
            <h2 className="font-display font-bold text-[#F8FAFC] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-violet-400" />
              {expEditId ? "Edit Experience" : "Experience (Optional)"}
            </h2>
            <p className="text-xs text-slate-400">
              Only add real internships, club leadership, or volunteer work. Leave blank if you are a fresher.
            </p>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Organization *
              </label>
              <input
                type="text"
                value={expOrg}
                onChange={(e) => setExpOrg(e.target.value)}
                placeholder="e.g., College Coding Club"
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Role *
              </label>
              <input
                type="text"
                value={expRole}
                onChange={(e) => setExpRole(e.target.value)}
                placeholder="e.g., Student Volunteer / Intern"
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={expStart}
                onChange={(e) => setExpStart(e.target.value)}
                placeholder="Start (e.g., Jun 2026)"
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={expEnd}
                onChange={(e) => setExpEnd(e.target.value)}
                placeholder={expCurrent ? "Present" : "End (e.g., Aug 2026)"}
                disabled={expCurrent}
                className="ascend-input w-full rounded-xl px-3 py-2 text-sm disabled:opacity-50"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={expCurrent}
                onChange={(e) => setExpCurrent(e.target.checked)}
              />
              Currently active here
            </label>
            <textarea
              rows={2}
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Brief factual description of responsibilities..."
              className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={expSaving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/40 bg-[#10182B] px-4 py-2 text-sm font-semibold text-sky-300 hover:bg-indigo-500/15"
              >
                <Plus className="w-4 h-4" />
                {expSaving ? "Saving..." : expEditId ? "Update Experience" : "Add Experience"}
              </button>
              {expEditId && (
                <button
                  type="button"
                  onClick={resetExpForm}
                  className="rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-300"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Optional Experience ({activeResume?.experiences.length ?? 0})
            </h3>
            {activeResume?.experiences.length === 0 ? (
              <div className="ascend-card rounded-2xl border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
                No experience entries added (optional for students).
              </div>
            ) : (
              activeResume?.experiences.map((ex) => (
                <div
                  key={ex.id}
                  className="ascend-card rounded-2xl p-4 flex items-start justify-between gap-4"
                >
                  <div>
                    <div className="font-display font-bold text-[#F8FAFC]">
                      {ex.role} — <span className="font-medium text-slate-300">{ex.organization}</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {[ex.start_date, ex.is_current ? "Present" : ex.end_date].filter(Boolean).join(" – ")}
                    </div>
                    {ex.description && <p className="text-sm text-slate-300 mt-1.5">{ex.description}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => editExp(ex)}
                      className="p-2 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-sky-500/10"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        if (!activeResume) return;
                        await resumeApi.deleteExperience(activeResume.id, ex.id);
                        await refreshActiveResume();
                        showToast("Experience deleted.", "info");
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </EmptyResumeGuard>
  );
}
