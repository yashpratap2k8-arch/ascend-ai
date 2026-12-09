import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  UserCheck,
  GraduationCap,
  FolderGit2,
  Sparkles,
  FileText,
  History,
  Menu,
  X,
  ShieldCheck,
  Plus,
  ChevronRight,
  LogIn,
  LogOut,
} from "lucide-react";
import { useResume } from "../context/ResumeContext";
import { BrandLogo } from "./BrandLogo";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/details", label: "My Details", icon: UserCheck },
  { to: "/education", label: "Education", icon: GraduationCap },
  { to: "/projects-skills", label: "Projects & Skills", icon: FolderGit2 },
  { to: "/ai-assistant", label: "AI Assistant", icon: Sparkles },
  { to: "/preview", label: "Resume Preview", icon: FileText },
  { to: "/saved-versions", label: "Saved Versions", icon: History },
];

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { activeResume, resumes, selectResume, createNewResume, aiStatus, ownerId, user, logout } = useResume();
  const navigate = useNavigate();
  const location = useLocation();

  const handleQuickCreate = async () => {
    const created = await createNewResume(`Resume #${resumes.length + 1}`);
    if (created) {
      navigate("/details");
      setMobileOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080D1A] text-[#F8FAFC] flex flex-col lg:flex-row overflow-x-hidden">
      {/* Subtle Ambient Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden no-print">
        <div className="absolute -top-40 -right-40 w-[480px] h-[480px] rounded-full bg-indigo-600/10 blur-[120px]" />
        <div className="absolute bottom-0 left-64 w-[420px] h-[420px] rounded-full bg-sky-500/8 blur-[120px]" />
      </div>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#10182B]/90 backdrop-blur-md border-b border-slate-800/80 px-4 py-3 flex items-center justify-between no-print">
        <button onClick={() => navigate("/")} aria-label="ASCEND AI Home">
          <BrandLogo size="sm" />
        </button>
        <button
          onClick={() => setMobileOpen((o) => !o)}
          className="p-2 rounded-xl bg-[#141F35] border border-slate-700/70 text-slate-200 hover:border-indigo-400/50 transition-colors"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden no-print"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? "fixed inset-y-0 left-0 z-40 translate-x-0" : "hidden lg:flex"
        } lg:sticky lg:top-0 lg:h-screen w-72 shrink-0 bg-[#10182B]/95 backdrop-blur-xl border-r border-slate-800/80 flex flex-col justify-between no-print`}
      >
        <div className="p-5 flex flex-col h-full overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <button onClick={() => navigate("/")} className="text-left group">
              <BrandLogo showTagline size="md" />
            </button>
            <button
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-100"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Active Resume Selector */}
          <div className="mb-5 rounded-xl bg-[#141F35] border border-slate-700/60 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Active Resume
              </span>
              <button
                onClick={handleQuickCreate}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> New
              </button>
            </div>
            {resumes.length > 0 ? (
              <select
                value={activeResume?.id ?? ""}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (id) void selectResume(id);
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-2.5 py-2 text-xs font-medium text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label} ({r.completion.percentage}%)
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-slate-400">No resumes yet. Create one from Dashboard.</p>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1 flex-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive ? "text-white" : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.03]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="ascend-sidebar-active"
                        transition={{ type: "spring", stiffness: 360, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-600/90 to-sky-500/80 shadow-lg shadow-indigo-500/20"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-3">
                      <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-400"}`} />
                      {label}
                    </span>
                    <ChevronRight
                      className={`relative z-10 w-3.5 h-3.5 transition-opacity ${
                        isActive ? "opacity-90 text-white" : "opacity-0"
                      }`}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Status Footer */}
          <div className="mt-6 pt-4 border-t border-slate-800/80 space-y-2.5">
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                aiStatus?.mode === "gemini"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-200"
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                <Sparkles
                  className={`w-3.5 h-3.5 ${
                    aiStatus?.mode === "gemini" ? "text-[#22C55E]" : "text-amber-400"
                  }`}
                />
                {aiStatus?.mode === "gemini" ? "Gemini AI Online" : "DEMO MODE (No API Key)"}
              </div>
              <p className="text-[11px] mt-0.5 text-slate-300/80 leading-snug">
                {aiStatus?.mode === "gemini"
                  ? `Model: ${aiStatus.model}`
                  : "Deterministic truthful mode active until GEMINI_API_KEY is set."}
              </p>
            </div>
            {user ? (
              <div className="rounded-xl border border-slate-700/70 bg-[#141F35] p-3 space-y-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.full_name || user.email}
                      className="w-7 h-7 rounded-full object-cover border border-indigo-400/40 shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-xs font-bold text-sky-300 shrink-0">
                      {(user.full_name || user.email).slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#F8FAFC] truncate">
                      {user.full_name || user.email}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{user.email}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void logout();
                    navigate("/login");
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#080D1A]/70 hover:border-rose-400/40 hover:text-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[11px] text-slate-400 px-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="truncate" title={ownerId || ""}>
                    Workspace: {ownerId ? ownerId.slice(0, 14) : "Initializing..."}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/10 hover:bg-indigo-500/20 px-3 py-2 text-xs font-semibold text-sky-300 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign In / Google
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="relative z-10 flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
