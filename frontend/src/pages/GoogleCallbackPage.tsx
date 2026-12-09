import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import {
  authApi,
  clearGoogleOAuthTransientState,
  GOOGLE_OAUTH_REDIRECT_KEY,
  GOOGLE_OAUTH_STATE_KEY,
  GOOGLE_OAUTH_VERIFIER_KEY,
} from "../api/authApi";
import { extractApiError } from "../api/client";
import { resumeApi } from "../api/resumeApi";
import { BrandLogo } from "../components/BrandLogo";
import { useResume } from "../context/ResumeContext";
import { useToast } from "../context/ToastContext";

export function GoogleCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { completeAuthSession } = useResume();
  const { showToast } = useToast();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const oauthError = searchParams.get("error");
    const code = searchParams.get("code");
    const state = searchParams.get("state");

    const runExchange = async () => {
      if (oauthError) {
        clearGoogleOAuthTransientState();
        setErrorMsg(
          oauthError === "access_denied"
            ? "Google sign-in was cancelled. You can retry whenever you are ready."
            : `Google sign-in returned an error (${oauthError}).`
        );
        return;
      }

      if (!code || !state) {
        clearGoogleOAuthTransientState();
        setErrorMsg("Missing Google OAuth authorization parameters. Please restart sign-in.");
        return;
      }

      const expectedState = sessionStorage.getItem(GOOGLE_OAUTH_STATE_KEY);
      const codeVerifier = sessionStorage.getItem(GOOGLE_OAUTH_VERIFIER_KEY);
      const storedRedirect =
        sessionStorage.getItem(GOOGLE_OAUTH_REDIRECT_KEY) ||
        `${window.location.origin}/auth/google/callback`;

      if (!expectedState || expectedState !== state || !codeVerifier) {
        clearGoogleOAuthTransientState();
        setErrorMsg("Google OAuth state check failed or expired. Please click Continue with Google again.");
        return;
      }

      try {
        await resumeApi.warmBackend().catch(() => undefined);
        const auth = await authApi.exchangeGoogleCode({
          code,
          state,
          redirect_uri: storedRedirect,
          code_verifier: codeVerifier,
        });
        clearGoogleOAuthTransientState();
        await completeAuthSession(auth);
        showToast(
          auth.linked_existing_account
            ? `Linked Google Sign-In to your existing account (${auth.user.email}).`
            : `Signed in as ${auth.user.full_name || auth.user.email}.`,
          "success"
        );
        navigate("/dashboard", { replace: true });
      } catch (err) {
        clearGoogleOAuthTransientState();
        setErrorMsg(extractApiError(err, "Google Sign-In verification failed on the backend."));
      }
    };

    void runExchange();
  }, [completeAuthSession, navigate, searchParams, showToast]);

  return (
    <div className="min-h-screen bg-[#080D1A] text-[#F8FAFC] flex flex-col justify-center items-center px-4">
      <div className="ascend-card max-w-md w-full rounded-2xl p-8 text-center space-y-5 shadow-2xl">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>

        {errorMsg ? (
          <>
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200 flex items-start gap-2.5 text-left">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            <Link
              to="/login"
              className="ascend-gradient-btn inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold w-full"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Sign In
            </Link>
          </>
        ) : (
          <div className="space-y-3 py-2">
            <Loader2 className="w-8 h-8 text-sky-400 animate-spin mx-auto" />
            <h1 className="font-display text-lg font-bold text-[#F8FAFC]">
              Verifying Google Sign-In...
            </h1>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Validating OAuth state, verifying your Google ID token on the backend, and issuing your
              ASCEND AI session token.
            </p>
            <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E]" /> Secure Backend Token Verification
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
