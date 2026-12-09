import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Loader2, Lock, Mail, ShieldCheck, User } from "lucide-react";
import { authApi } from "../api/authApi";
import { extractApiError } from "../api/client";
import { BrandLogo } from "../components/BrandLogo";
import { GoogleAuthButton } from "../components/GoogleAuthButton";
import { useResume } from "../context/ResumeContext";
import { useToast } from "../context/ToastContext";

export function SignupPage() {
  const navigate = useNavigate();
  const { completeAuthSession } = useResume();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (fullName.trim().length < 2) {
      setErrorMsg("Full name must contain at least 2 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (password.trim().length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      const auth = await authApi.register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      await completeAuthSession(auth);
      showToast("Account created! Your isolated resume workspace is ready.", "success");
      navigate("/dashboard");
    } catch (err) {
      setErrorMsg(extractApiError(err, "Unable to create account. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080D1A] text-[#F8FAFC] flex flex-col justify-center px-4 py-12 relative overflow-hidden">
      <div className="absolute -top-40 right-1/4 w-[480px] h-[480px] rounded-full bg-indigo-600/15 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-[380px] h-[380px] rounded-full bg-sky-500/10 blur-[120px] pointer-events-none" />

      <div className="relative max-w-md w-full mx-auto space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <Link to="/" aria-label="ASCEND AI Home">
            <BrandLogo size="lg" showTagline />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">Create your ASCEND AI account</h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Build truthful, evidence-backed resumes stored safely in your private workspace.
            </p>
          </div>
        </div>

        <div className="ascend-card rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl">
          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <GoogleAuthButton onError={(msg) => setErrorMsg(msg)} disabled={submitting} />

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-700/80" />
            <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              or register with email
            </span>
            <div className="flex-grow border-t border-slate-700/80" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="ascend-input w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="ascend-input w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Password (min 8 chars)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="ascend-input w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="ascend-gradient-btn w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Creating account...
                </>
              ) : (
                <>
                  Create Account <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-sky-400 hover:text-sky-300">
                Sign in
              </Link>
            </span>
            <Link to="/dashboard" className="text-slate-400 hover:text-slate-200 underline underline-offset-4">
              Continue as guest
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-sky-400" />
          <span>Backend ID token verification with Google OAuth 2.0</span>
        </div>
      </div>
    </div>
  );
}
