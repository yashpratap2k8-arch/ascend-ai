import React from "react";
import { FilePlus2, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useResume } from "../context/ResumeContext";
import { BrandLogo, LogoMark } from "./BrandLogo";

export function EmptyResumeGuard({ children }: { children: React.ReactNode }) {
  const { activeResume, loading, createNewResume, loadSampleResume } = useResume();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="ascend-card rounded-2xl p-12 text-center">
        <div className="inline-flex flex-col items-center gap-4">
          <div className="relative">
            <LogoMark size={46} className="animate-pulse" />
          </div>
          <BrandLogo size="sm" />
          <div className="space-y-2 w-56">
            <div className="h-2 rounded-full bg-slate-700/60 overflow-hidden">
              <div className="h-full w-1/2 bg-gradient-to-r from-indigo-500 to-sky-400 rounded-full animate-pulse" />
            </div>
            <p className="text-xs font-medium text-slate-400">Loading your ASCEND AI workspace...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!activeResume) {
    return (
      <div className="ascend-card rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6">
        <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto mb-4">
          <FilePlus2 className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-50 mb-2">No Active Resume Selected</h2>
        <p className="text-sm text-slate-400 mb-6 leading-relaxed">
          Start a new truthful resume from scratch or load our clearly labelled sample B.Tech
          Computer Science demo resume to explore ASCEND AI.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={async () => {
              const r = await createNewResume("My Resume");
              if (r) navigate("/details");
            }}
            className="ascend-gradient-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
          >
            <FilePlus2 className="w-4 h-4" />
            Build My Resume
          </button>
          <button
            onClick={() => void loadSampleResume()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#10182B] px-5 py-2.5 text-sm font-semibold text-slate-200 hover:border-sky-400/50 hover:text-sky-300 transition-colors"
          >
            <Sparkles className="w-4 h-4 text-sky-400" />
            Load B.Tech Sample
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
