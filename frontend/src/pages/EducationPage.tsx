import { useState } from "react";
import { GraduationCap, Plus, Pencil, Trash2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { EmptyResumeGuard } from "../components/EmptyResumeGuard";
import { extractApiError } from "../api/client";
import { resumeApi } from "../api/resumeApi";
import { useResume } from "../context/ResumeContext";
import { useToast } from "../context/ToastContext";
import type { Education } from "../types/resume";

export function EducationPage() {
  const { activeResume, refreshActiveResume } = useResume();
  const { showToast } = useToast();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [institution, setInstitution] = useState("");
  const [degree, setDegree] = useState("");
  const [fieldOfStudy, setFieldOfStudy] = useState("");
  const [startYear, setStartYear] = useState<string>(String(new Date().getFullYear()));
  const [endYear, setEndYear] = useState<string>(String(new Date().getFullYear() + 4));
  const [isCurrent, setIsCurrent] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setInstitution("");
    setDegree("");
    setFieldOfStudy("");
    setStartYear(String(new Date().getFullYear()));
    setEndYear(String(new Date().getFullYear() + 4));
    setIsCurrent(false);
    setValidationError(null);
  };

  const startEdit = (edu: Education) => {
    setEditingId(edu.id);
    setInstitution(edu.institution);
    setDegree(edu.degree);
    setFieldOfStudy(edu.field_of_study);
    setStartYear(String(edu.start_year));
    setEndYear(edu.end_year !== null ? String(edu.end_year) : "");
    setIsCurrent(edu.is_current);
    setValidationError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeResume) return;

    const sYear = Number(startYear);
    const eYear = endYear.trim() ? Number(endYear) : null;

    if (institution.trim().length < 2) {
      setValidationError("Institution name must be at least 2 characters.");
      return;
    }
    if (degree.trim().length < 2) {
      setValidationError("Degree must be at least 2 characters.");
      return;
    }
    if (!Number.isInteger(sYear) || sYear < 1950 || sYear > 2100) {
      setValidationError("Start year must be a valid 4-digit year between 1950 and 2100.");
      return;
    }
    if (!isCurrent && eYear === null) {
      setValidationError("End year is required unless you check 'Currently studying here'.");
      return;
    }
    if (eYear !== null) {
      if (!Number.isInteger(eYear) || eYear < 1950 || eYear > 2100) {
        setValidationError("End year must be a valid 4-digit year between 1950 and 2100.");
        return;
      }
      if (eYear < sYear) {
        const msg = `End year (${eYear}) cannot be earlier than start year (${sYear}).`;
        setValidationError(msg);
        showToast(msg, "error");
        return;
      }
    }

    setValidationError(null);
    setSubmitting(true);
    try {
      const payload = {
        institution: institution.trim(),
        degree: degree.trim(),
        field_of_study: fieldOfStudy.trim(),
        start_year: sYear,
        end_year: eYear,
        is_current: isCurrent,
      };
      if (editingId) {
        await resumeApi.updateEducation(activeResume.id, editingId, payload);
        showToast("Education record updated.", "success");
      } else {
        await resumeApi.addEducation(activeResume.id, payload);
        showToast("Education record added.", "success");
      }
      await refreshActiveResume();
      resetForm();
    } catch (err) {
      const msg = extractApiError(err, "Failed to save education record.");
      setValidationError(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (eduId: number) => {
    if (!activeResume) return;
    try {
      await resumeApi.deleteEducation(activeResume.id, eduId);
      await refreshActiveResume();
      if (editingId === eduId) resetForm();
      showToast("Education record deleted.", "info");
    } catch (err) {
      showToast(extractApiError(err, "Failed to delete education record."), "error");
    }
  };

  return (
    <EmptyResumeGuard>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC] flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-sky-400" /> Education Timeline
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Add your university, college, and school qualifications. End year can never be earlier than start year.
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-6">
          {/* Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-2 ascend-card rounded-2xl p-6 space-y-4 h-fit">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              {editingId ? "Edit Education Record" : "Add Education"}
            </h2>

            {validationError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{validationError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Institution *
              </label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="e.g., National Institute of Technology"
                className="ascend-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Degree *
              </label>
              <input
                type="text"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                placeholder="e.g., B.Tech / Class XII"
                className="ascend-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Field of Study
              </label>
              <input
                type="text"
                value={fieldOfStudy}
                onChange={(e) => setFieldOfStudy(e.target.value)}
                placeholder="e.g., Computer Science & Engineering"
                className="ascend-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Start Year *
                </label>
                <input
                  type="number"
                  min={1950}
                  max={2100}
                  value={startYear}
                  onChange={(e) => setStartYear(e.target.value)}
                  className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  End Year {isCurrent ? "(Expected)" : "*"}
                </label>
                <input
                  type="number"
                  min={1950}
                  max={2100}
                  value={endYear}
                  onChange={(e) => setEndYear(e.target.value)}
                  placeholder={isCurrent ? "Optional" : "2029"}
                  className="ascend-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isCurrent}
                onChange={(e) => setIsCurrent(e.target.checked)}
                className="rounded border-slate-600 bg-[#080D1A] text-indigo-500 focus:ring-indigo-500"
              />
              Currently studying here (Current education)
            </label>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="ascend-gradient-btn flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {submitting ? "Saving..." : editingId ? "Update Education" : "Add Education"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-700 bg-[#10182B] px-3.5 py-2.5 text-sm font-medium text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Timeline Cards */}
          <div className="lg:col-span-3">
            {activeResume?.education.length === 0 ? (
              <div className="ascend-card rounded-2xl border-dashed border-slate-700 p-10 text-center text-sm text-slate-400">
                No education records added yet. Use the form on the left to add your first qualification.
              </div>
            ) : (
              <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-gradient-to-b before:from-indigo-500 before:via-sky-400 before:to-violet-500/40">
                {activeResume?.education.map((edu) => (
                  <div
                    key={edu.id}
                    className="relative ascend-card rounded-2xl p-5 hover:border-indigo-400/50 transition-colors flex items-start justify-between gap-4"
                  >
                    <span className="absolute -left-[22px] top-6 w-3.5 h-3.5 rounded-full bg-[#080D1A] border-2 border-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.5)]" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded-md bg-indigo-500/15 border border-indigo-400/30 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                          {edu.start_year} – {edu.is_current && !edu.end_year ? "Present" : edu.end_year}
                        </span>
                        {edu.is_current && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-semibold text-[#22C55E]">
                            <CheckCircle2 className="w-3 h-3" /> Current
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-bold text-[#F8FAFC] text-base mt-2">
                        {edu.institution}
                      </h3>
                      <p className="text-sm text-slate-300 mt-0.5">
                        {edu.degree}
                        {edu.field_of_study ? ` — ${edu.field_of_study}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => startEdit(edu)}
                        className="p-2 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-sky-500/10 transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => void handleDelete(edu.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </EmptyResumeGuard>
  );
}
