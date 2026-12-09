import { api } from "./client";
import type {
  AuthMeResponse,
  AuthTokenResponse,
  GoogleAuthStatusResponse,
  GoogleAuthUrlResponse,
} from "../types/resume";

export const GOOGLE_OAUTH_STATE_KEY = "ascend_google_oauth_state";
export const GOOGLE_OAUTH_VERIFIER_KEY = "ascend_google_oauth_verifier";
export const GOOGLE_OAUTH_REDIRECT_KEY = "ascend_google_oauth_redirect";

export function clearGoogleOAuthTransientState(): void {
  sessionStorage.removeItem(GOOGLE_OAUTH_STATE_KEY);
  sessionStorage.removeItem(GOOGLE_OAUTH_VERIFIER_KEY);
  sessionStorage.removeItem(GOOGLE_OAUTH_REDIRECT_KEY);
}

export const authApi = {
  register: async (payload: {
    full_name: string;
    email: string;
    password: string;
  }): Promise<AuthTokenResponse> => {
    const res = await api.post<AuthTokenResponse>("/api/auth/register", payload);
    return res.data;
  },

  login: async (payload: { email: string; password: string }): Promise<AuthTokenResponse> => {
    const res = await api.post<AuthTokenResponse>("/api/auth/login", payload);
    return res.data;
  },

  getGoogleStatus: async (): Promise<GoogleAuthStatusResponse> => {
    const res = await api.get<GoogleAuthStatusResponse>("/api/auth/google/status");
    return res.data;
  },

  getGoogleAuthUrl: async (redirectUri: string): Promise<GoogleAuthUrlResponse> => {
    const res = await api.get<GoogleAuthUrlResponse>("/api/auth/google/url", {
      params: { redirect_uri: redirectUri },
    });
    return res.data;
  },

  exchangeGoogleCode: async (payload: {
    code: string;
    state: string;
    redirect_uri: string;
    code_verifier: string;
  }): Promise<AuthTokenResponse> => {
    const res = await api.post<AuthTokenResponse>("/api/auth/google/callback", payload);
    return res.data;
  },

  getMe: async (): Promise<AuthMeResponse> => {
    const res = await api.get<AuthMeResponse>("/api/auth/me");
    return res.data;
  },
};
