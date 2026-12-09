import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileCheck2,
  History,
  LayoutTemplate,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";

const FEATURES = [
  {
    icon: Sparkles,
    title: "AI-Powered Writing",
    desc: "Craft crisp summaries and strong action-verb bullets with Google Gemini—grounded strictly in your verified facts.",
  },
  {
    icon: ShieldCheck,
    title: "Evidence-Based Skills",
    desc: "Every technical skill is backed by concrete project, lab, or internship evidence. Zero inflated or unsupported claims.",
  },
  {
    icon: LayoutTemplate,
    title: "Professional Templates",
    desc: "Switch instantly between Classic Executive, Modern Navy SaaS, and Minimal Clean single-page A4 designs.",
  },
  {
    icon: Download,
    title: "Instant PDF Export",
    desc: "Download pixel-sharp, recruiter-ready one-page A4 PDFs with automated page-overflow detection.",
  },
  {
    icon: MessageSquareText,
    title: "Smart Resume Feedback",
    desc: "Audit grammar, spot missing details via targeted questions, and verify consistency across education and projects.",
  },
  {
    icon: History,
    title: "Saved Resume Versions",
    desc: "Store named snapshots in SQLite, rename drafts, restore earlier revisions, and track every timestamp.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Capture Verified Foundations",
    desc: "Enter your personal details, education timeline, academic projects, and evidence-backed skills with real-time validation.",
  },
  {
    step: "02",
    title: "Elevate With Gemini AI",
    desc: "Generate tailored summaries, convert rough project notes into executive bullets, and resolve consistency gaps.",
  },
  {
    step: "03",
    title: "Preview, Version & Export",
    desc: "Select an A4 template, save a version snapshot to your workspace, and export a clean one-page PDF.",
  },
];

export function LandingPage() {
  const navigate = useNavigate();

  const scrollToFeatures = () => {
    document.getElementById("features")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#080D1A] text-[#F8FAFC] overflow-x-hidden">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-[#080D1A]/80 backdrop-blur-xl border-b border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button onClick={() => navigate("/")} aria-label="ASCEND AI Home">
            <BrandLogo size="md" />
          </button>
          <div className="flex items-center gap-3">
            <button
              onClick={scrollToFeatures}
              className="hidden md:inline-flex text-sm font-medium text-slate-300 hover:text-white px-3 py-2 transition-colors"
            >
              Features
            </button>
            <button
              onClick={() => navigate("/login")}
              className="inline-flex text-xs sm:text-sm font-medium text-slate-300 hover:text-white px-2.5 py-2 transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate("/signup")}
              className="hidden sm:inline-flex text-sm font-semibold text-sky-300 hover:text-sky-200 px-3 py-2 transition-colors"
            >
              Sign Up
            </button>
            <button
              onClick={() => navigate("/dashboard")}
              className="ascend-gradient-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Build My Resume <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-16 pb-20 sm:pt-24 sm:pb-28 overflow-hidden">
        {/* Subtle Animated Ambient Glows + Ascending Geometric Vectors */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="animate-pulse-glow absolute -top-24 left-1/4 w-[520px] h-[520px] rounded-full bg-indigo-600/18 blur-[130px]" />
          <div className="animate-pulse-glow absolute top-28 right-1/5 w-[420px] h-[420px] rounded-full bg-sky-500/14 blur-[130px]" />
          <svg
            className="absolute inset-x-0 top-0 w-full h-full opacity-[0.08]"
            viewBox="0 0 1440 700"
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 620L480 340L820 470L1440 90" stroke="#38BDF8" strokeWidth="1.5" />
            <path d="M0 680L560 410L940 530L1440 200" stroke="#6366F1" strokeWidth="1.2" />
            <path d="M220 700L760 220L1280 390" stroke="#A78BFA" strokeWidth="1" strokeDasharray="6 6" />
          </svg>
        </div>

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            {/* Hero Copy */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="lg:col-span-7 text-center lg:text-left"
            >
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/10 border border-indigo-400/30 px-3.5 py-1.5 text-[11px] font-bold tracking-widest uppercase text-sky-300 mb-6">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                AI-POWERED CAREER PLATFORM
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#F8FAFC] tracking-tight leading-[1.08]">
                Your Future Starts With a{" "}
                <span className="bg-gradient-to-r from-[#6366F1] via-[#38BDF8] to-[#A78BFA] bg-clip-text text-transparent">
                  Better Resume.
                </span>
              </h1>

              <p className="mt-5 text-base sm:text-lg text-[#94A3B8] max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                Turn your education, projects, and skills into a professional resume with the power
                of AI. Build your next opportunity with confidence.
              </p>

              <p className="mt-3 text-xs sm:text-sm font-medium text-indigo-300/90 tracking-wide">
                Your Career. Your Next Chapter.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-4">
                <button
                  onClick={() => navigate("/dashboard")}
                  className="ascend-gradient-btn inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-semibold"
                >
                  Build My Resume <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={scrollToFeatures}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#10182B] px-6 py-3.5 text-sm font-semibold text-slate-200 hover:border-sky-400/50 hover:text-white transition-colors"
                >
                  Explore Features
                </button>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E]" /> Zero Fabricated Claims
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E]" /> Google Gemini Powered
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E]" /> Instant 1-Page A4 PDF
                </span>
              </div>
            </motion.div>

            {/* Floating Resume Preview Mockup */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.1, ease: "easeOut" }}
              className="lg:col-span-5"
            >
              <div className="animate-float-slow relative rounded-2xl border border-indigo-400/25 bg-[#10182B]/90 p-3 shadow-2xl shadow-indigo-950/70 backdrop-blur-xl">
                <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800/80 mb-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400/70" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]/80" />
                  </div>
                  <span className="text-[11px] font-semibold text-sky-300 flex items-center gap-1">
                    <FileCheck2 className="w-3.5 h-3.5" /> A4 One-Page Verified
                  </span>
                </div>

                {/* Mini A4 Preview Card */}
                <div className="rounded-xl bg-white text-slate-900 p-5 shadow-inner space-y-3 text-left">
                  <div className="border-b border-slate-200 pb-2.5">
                    <div className="text-sm font-bold text-[#080D1A]">Aarav Sharma</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Bengaluru, India • B.Tech Computer Science • GitHub &amp; LinkedIn Verified
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold tracking-wider uppercase text-indigo-600 mb-1">
                      AI-Refined Summary
                    </div>
                    <p className="text-[10px] text-slate-700 leading-relaxed">
                      First-year Computer Science undergraduate building verified Python, TypeScript,
                      and full-stack web projects with automated testing.
                    </p>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold tracking-wider uppercase text-indigo-600 mb-1">
                      Evidence-Backed Skills
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {["Python", "TypeScript", "FastAPI", "React", "SQLite"].map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[9px] font-semibold text-slate-800"
                        >
                          {tag} ✓
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Floating Badge */}
                <div className="mt-3 flex items-center justify-between rounded-xl bg-[#141F35] border border-slate-700/60 px-3.5 py-2.5 text-xs">
                  <span className="text-slate-300 font-medium">Truthfulness Check</span>
                  <span className="inline-flex items-center gap-1 text-[#22C55E] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> 100% Grounded
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-[#10182B]/60 border-t border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-sky-400">
              Platform Capabilities
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F8FAFC] tracking-tight mt-2">
              Build Smarter Resumes. Rise Beyond Limits.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#94A3B8]">
              Engineered for precision, honesty, and effortless execution from first draft to final
              one-page PDF.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="ascend-card rounded-2xl p-6 hover:border-indigo-400/50 hover:-translate-y-1 transition-all duration-200"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500/20 to-sky-500/20 border border-indigo-400/30 text-sky-300 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#F8FAFC] mb-2">{title}</h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 bg-[#080D1A] border-t border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-violet-400">
              Workflow
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F8FAFC] tracking-tight mt-2">
              How ASCEND AI Works
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#94A3B8]">
              Three focused stages designed to showcase your authentic potential without guesswork.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="ascend-card rounded-2xl p-6 relative overflow-hidden hover:border-sky-400/40 transition-colors"
              >
                <div className="text-xs font-extrabold tracking-widest bg-gradient-to-r from-indigo-400 to-sky-400 bg-clip-text text-transparent mb-3">
                  STEP {item.step}
                </div>
                <h3 className="font-display text-lg font-bold text-[#F8FAFC] mb-2">{item.title}</h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA Banner */}
      <section className="py-20 bg-[#10182B]/70 border-t border-slate-800/80">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-indigo-400/30 bg-gradient-to-br from-[#141F35] via-[#10182B] to-[#17213B] p-8 sm:p-12 text-center shadow-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F8FAFC] tracking-tight">
              Ready to Take the Next Step?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#94A3B8] max-w-xl mx-auto">
              Build smarter resumes. Showcase your potential. Rise beyond limits.
            </p>
            <div className="mt-7">
              <button
                onClick={() => navigate("/dashboard")}
                className="ascend-gradient-btn inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-semibold"
              >
                Create Your Resume <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#080D1A] border-t border-slate-800/80 py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo showTagline size="sm" />
          <p className="text-xs text-slate-400 text-center">
            ASCEND AI • Truthful, Evidence-Backed Career Platform
          </p>
          <button
            onClick={() => navigate("/dashboard")}
            className="text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors"
          >
            Open Workspace →
          </button>
        </div>
      </footer>
    </div>
  );
}
