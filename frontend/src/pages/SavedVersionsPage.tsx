import { useState } from "react";
import {
  History,
  Save,
  Pencil,
  Trash2,
  FolderOpen,
  RotateCcw,
  FilePlus2,
  Clock,
  Check,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { extractApiError } from "../api/client";
import { resumeApi } from "../api/resumeApi";
import { useResume } from "../context/ResumeContext";
import { useToast } from "../context/ToastContext";

export function SavedVersionsPage() {
  const {
    resumes,
    activeResume,
    selectResume,
    createNewResume,
    refreshResumes,
    refreshActiveResume,
  } = useResume();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [savingSnapshot, setSavingSnapshot] = useState(false);

  const [renamingResumeId, setRenamingResumeId] = useState<number | null>(null);
  const [renameResumeText, setRenameResumeText] = useState("");

  const [renamingVersionId, setRenamingVersionId] = useState<number | null>(null);
  const [renameVersionText, setRenameVersionText] = useState("");

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeResume) return;
    const label =
      snapshotLabel.trim() || `Snapshot ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    setSavingSnapshot(true);
    try {
      await resumeApi.saveVersion(activeResume.id, label);
      setSnapshotLabel("");
      await refreshActiveResume();
      showToast(`Saved version "${label}" to database.`, "success");
    } catch (err) {
      showToast(extractApiError(err, "Failed to save version snapshot."), "error");
    } finally {
      setSavingSnapshot(false);
    }
  };

  const handleRenameResume = async (resumeId: number) => {
    if (!renameResumeText.trim()) return;
    try {
      await resumeApi.updateResume(resumeId, { label: renameResumeText.trim() });
      setRenamingResumeId(null);
      await refreshResumes();
      if (activeResume?.id === resumeId) await refreshActiveResume();
      showToast("Resume renamed.", "success");
    } catch (err) {
      showToast(extractApiError(err, "Could not rename resume."), "error");
    }
  };

  const handleDeleteResume = async (resumeId: number, label: string) => {
    try {
      await resumeApi.deleteResume(resumeId);
      const remaining = await refreshResumes();
      if (activeResume?.id === resumeId) {
        if (remaining.length > 0) {
          await selectResume(remaining[0].id);
        } else {
          window.location.reload();
        }
      }
      showToast(`Deleted "${label}" from database.`, "info");
    } catch (err) {
      showToast(extractApiError(err, "Failed to delete resume."), "error");
    }
  };

  const handleRenameVersion = async (versionId: number) => {
    if (!activeResume || !renameVersionText.trim()) return;
    try {
      await resumeApi.renameVersion(activeResume.id, versionId, renameVersionText.trim());
      setRenamingVersionId(null);
      await refreshActiveResume();
      showToast("Saved version renamed.", "success");
    } catch (err) {
      showToast(extractApiError(err, "Could not rename saved version."), "error");
    }
  };

  const handleRestoreVersion = async (versionId: number, label: string) => {
    if (!activeResume) return;
    try {
      await resumeApi.restoreVersion(activeResume.id, versionId);
      await refreshActiveResume();
      showToast(`Restored resume content from "${label}".`, "success");
    } catch (err) {
      showToast(extractApiError(err, "Could not restore version."), "error");
    }
  };

  const handleDeleteVersion = async (versionId: number) => {
    if (!activeResume) return;
    try {
      await resumeApi.deleteVersion(activeResume.id, versionId);
      await refreshActiveResume();
      showToast("Saved version snapshot deleted.", "info");
    } catch (err) {
      showToast(extractApiError(err, "Could not delete version."), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC] flex items-center gap-2.5">
            <History className="w-6 h-6 text-sky-400" /> Saved Versions
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Save, rename, open, restore, and delete resume versions persisted in your SQLite database.
          </p>
        </div>
        <button
          onClick={async () => {
            const created = await createNewResume(`Resume Draft #${resumes.length + 1}`);
            if (created) navigate("/details");
          }}
          className="ascend-gradient-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
        >
          <FilePlus2 className="w-4 h-4" /> New Resume
        </button>
      </div>

      {/* Save Snapshot for Active Resume */}
      {activeResume && (
        <form
          onSubmit={handleSaveSnapshot}
          className="ascend-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="flex-1">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-400">
              Save Point-in-Time Version for Active Resume: {activeResume.label}
            </div>
            <input
              type="text"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              placeholder="e.g., v1.0 - Placement Submission Draft"
              className="ascend-input mt-2 w-full rounded-xl px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingSnapshot}
            className="ascend-gradient-btn inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60 sm:mt-5"
          >
            <Save className="w-4 h-4" />
            {savingSnapshot ? "Saving..." : "Save Version"}
          </button>
        </form>
      )}

      {/* All Saved Resumes */}
      <div className="ascend-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display font-bold text-[#F8FAFC] text-lg">Saved Resumes ({resumes.length})</h2>
        {resumes.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No resumes saved in database yet.</p>
        ) : (
          <div className="space-y-3">
            {resumes.map((r) => {
              const isSelected = activeResume?.id === r.id;
              const isRenaming = renamingResumeId === r.id;
              return (
                <div
                  key={r.id}
                  className={`rounded-xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                    isSelected
                      ? "border-indigo-500/60 bg-indigo-500/10"
                      : "border-slate-700/60 bg-[#10182B]/70"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    {isRenaming ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={renameResumeText}
                          onChange={(e) => setRenameResumeText(e.target.value)}
                          className="ascend-input rounded-lg px-2.5 py-1 text-sm w-full max-w-sm"
                        />
                        <button
                          onClick={() => void handleRenameResume(r.id)}
                          className="p-1.5 rounded-lg bg-[#22C55E] text-[#080D1A]"
                          title="Save name"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setRenamingResumeId(null)}
                          className="p-1.5 rounded-lg bg-slate-700 text-slate-200"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-bold text-[#F8FAFC]">{r.label}</span>
                        {r.is_sample && (
                          <span className="rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 px-2 py-0.5 text-[10px] font-bold">
                            SAMPLE DEMO
                          </span>
                        )}
                        {isSelected && (
                          <span className="rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 px-2 py-0.5 text-[10px] font-bold">
                            OPEN
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 mt-1.5">
                      <span>Completion: {r.completion.percentage}%</span>
                      <span>Snapshots: {r.version_count}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Created: {new Date(r.created_at).toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Updated: {new Date(r.updated_at).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={async () => {
                        await selectResume(r.id);
                        navigate("/details");
                      }}
                      className="ascend-gradient-btn inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <FolderOpen className="w-3.5 h-3.5" /> Open / Edit
                    </button>
                    <button
                      onClick={() => {
                        setRenamingResumeId(r.id);
                        setRenameResumeText(r.label);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141F35] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400/50"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Rename
                    </button>
                    <button
                      onClick={() => void handleDeleteResume(r.id, r.label)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Point-in-Time Snapshots for Active Resume */}
      {activeResume && (
        <div className="ascend-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display font-bold text-[#F8FAFC] text-lg">
            Version Snapshots for &ldquo;{activeResume.label}&rdquo; ({activeResume.versions.length})
          </h2>
          {activeResume.versions.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">
              No snapshots saved yet for this resume. Use the &ldquo;Save Version&rdquo; form above to store a snapshot.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeResume.versions.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl border border-slate-700/60 bg-[#10182B]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    {renamingVersionId === v.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={renameVersionText}
                          onChange={(e) => setRenameVersionText(e.target.value)}
                          className="ascend-input rounded-lg px-2.5 py-1 text-sm"
                        />
                        <button
                          onClick={() => void handleRenameVersion(v.id)}
                          className="p-1.5 rounded-lg bg-[#22C55E] text-[#080D1A]"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setRenamingVersionId(null)}
                          className="p-1.5 rounded-lg bg-slate-700 text-slate-200"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="font-semibold text-[#F8FAFC]">{v.version_label}</div>
                    )}
                    <div className="text-xs text-slate-400 mt-1">
                      Created: {new Date(v.created_at).toLocaleString()} • Updated:{" "}
                      {new Date(v.updated_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => void handleRestoreVersion(v.id, v.version_label)}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-indigo-500/25"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore
                    </button>
                    <button
                      onClick={() => {
                        setRenamingVersionId(v.id);
                        setRenameVersionText(v.version_label);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141F35] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400/50"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Rename
                    </button>
                    <button
                      onClick={() => void handleDeleteVersion(v.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
