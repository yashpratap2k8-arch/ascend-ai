import { useEffect, useState } from "react";
import { Download, Printer, AlertTriangle, Edit3, LayoutTemplate, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { A4ResumeSheet } from "../components/A4ResumeSheet";
import { EmptyResumeGuard } from "../components/EmptyResumeGuard";
import { extractApiError } from "../api/client";
import { resumeApi } from "../api/resumeApi";
import { useResume } from "../context/ResumeContext";
import { useToast } from "../context/ToastContext";
import type { PreviewData, TemplateId } from "../types/resume";

const TEMPLATES: { id: TemplateId; name: string; desc: string }[] = [
  { id: "classic", name: "Classic Executive", desc: "Centered serif header, traditional rule" },
  { id: "modern", name: "Modern Navy SaaS", desc: "Navy header banner, crisp sans-serif" },
  { id: "minimal", name: "Minimal Clean", desc: "Ultra-clean monochrome whitespace" },
];

export function PreviewPage() {
  const { activeResume, refreshActiveResume } = useResume();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>("classic");
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!activeResume) return;
    setSelectedTemplate(activeResume.template_id || "classic");
    void (async () => {
      try {
        const data = await resumeApi.getPreview(activeResume.id, activeResume.template_id);
        setPreviewData(data);
      } catch {
        // Non-blocking; live sheet still renders from activeResume
      }
    })();
  }, [activeResume]);

  const handleTemplateChange = async (tpl: TemplateId) => {
    setSelectedTemplate(tpl);
    if (!activeResume) return;
    try {
      const data = await resumeApi.getPreview(activeResume.id, tpl);
      setPreviewData(data);
      await refreshActiveResume();
    } catch (err) {
      showToast(extractApiError(err, "Could not switch template."), "error");
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeResume) return;
    setDownloading(true);
    try {
      const { blob, filename, pageCount } = await resumeApi.downloadPdf(activeResume.id, selectedTemplate);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      if (pageCount > 1) {
        showToast(
          `Downloaded PDF, but it spans ${pageCount} pages. Trim text to fit cleanly on 1 A4 page.`,
          "error"
        );
      } else {
        showToast("Downloaded single-page A4 PDF successfully.", "success");
      }
    } catch (err) {
      showToast(extractApiError(err, "Failed to generate PDF."), "error");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <EmptyResumeGuard>
      <div className="space-y-6">
        {/* Toolbar */}
        <div className="no-print ascend-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-[#F8FAFC] flex items-center gap-2">
              <LayoutTemplate className="w-5 h-5 text-sky-400" /> One-Page A4 Resume Preview
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose a template, verify single-page fit, print, or export a crisp A4 PDF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => navigate("/details")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#10182B] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400/50"
            >
              <Edit3 className="w-4 h-4" /> Edit Resume
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#10182B] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400/50"
            >
              <Printer className="w-4 h-4" /> Print
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="ascend-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {downloading ? "Generating PDF..." : "Download A4 PDF"}
            </button>
          </div>
        </div>

        {/* Template Selector */}
        <div className="no-print grid sm:grid-cols-3 gap-3">
          {TEMPLATES.map((tpl) => {
            const active = selectedTemplate === tpl.id;
            return (
              <button
                key={tpl.id}
                onClick={() => void handleTemplateChange(tpl.id)}
                className={`rounded-xl border p-4 text-left transition-all flex items-start justify-between ${
                  active
                    ? "border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/60"
                    : "border-slate-700/70 bg-[#141F35] hover:border-slate-500"
                }`}
              >
                <div>
                  <div className="font-display font-bold text-sm text-[#F8FAFC]">{tpl.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{tpl.desc}</div>
                </div>
                {active && <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Overflow Warning */}
        {previewData?.overflow_warning && (
          <div className="no-print rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-400" />
            <div>
              <div className="font-bold">Single-Page Overflow Warning ({previewData.estimated_pages} A4 Pages)</div>
              <p className="text-xs mt-0.5">{previewData.overflow_message}</p>
            </div>
          </div>
        )}

        {/* Live A4 Sheet */}
        {activeResume && (
          <div className="pb-10">
            <A4ResumeSheet resume={activeResume} template={selectedTemplate} />
          </div>
        )}
      </div>
    </EmptyResumeGuard>
  );
}
