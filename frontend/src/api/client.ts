import axios, { AxiosError } from "axios";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
const parsedAiTimeout = Number(import.meta.env.VITE_AI_TIMEOUT_MS || "150000");
export const AI_TIMEOUT_MS = Number.isFinite(parsedAiTimeout) && parsedAiTimeout >= 30000 ? parsedAiTimeout : 150000;

const TOKEN_STORAGE_KEY = "arb_session_token";
const OWNER_STORAGE_KEY = "arb_owner_id";

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 65000,
});

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredOwnerId(): string | null {
  return localStorage.getItem(OWNER_STORAGE_KEY);
}

export function setStoredSession(token: string, ownerId: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(OWNER_STORAGE_KEY, ownerId);
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(OWNER_STORAGE_KEY);
}

const PUBLIC_AUTH_PATHS = [
  "/api/auth/session",
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/google/status",
  "/api/auth/google/url",
  "/api/auth/google/callback",
];

function isPublicAuthRequest(url?: string): boolean {
  if (!url) return false;
  return PUBLIC_AUTH_PATHS.some((p) => url.includes(p));
}

let inFlightSessionPromise: Promise<{ token: string; owner_id: string }> | null = null;

export async function ensureSession(workspaceKey?: string): Promise<{ token: string; owner_id: string }> {
  const existingToken = getStoredToken();
  const existingOwner = getStoredOwnerId();
  if (existingToken && existingOwner && !workspaceKey) {
    return { token: existingToken, owner_id: existingOwner };
  }

  if (!workspaceKey && inFlightSessionPromise) {
    return inFlightSessionPromise;
  }

  const req = api
    .post<{ token: string; owner_id: string }>("/api/auth/session", {
      workspace_key: workspaceKey || null,
    })
    .then((resp) => {
      localStorage.setItem(TOKEN_STORAGE_KEY, resp.data.token);
      localStorage.setItem(OWNER_STORAGE_KEY, resp.data.owner_id);
      return resp.data;
    })
    .finally(() => {
      if (!workspaceKey) {
        inFlightSessionPromise = null;
      }
    });

  if (!workspaceKey) {
    inFlightSessionPromise = req;
  }
  return req;
}

api.interceptors.request.use(async (config) => {
  if (isPublicAuthRequest(config.url)) {
    return config;
  }
  let token = getStoredToken();
  if (!token) {
    const session = await ensureSession();
    token = session.token;
  }
  config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
    if (error.response?.status === 401 && original && !original._retry && !isPublicAuthRequest(original.url)) {
      original._retry = true;
      clearSession();
      const session = await ensureSession();
      original.headers.Authorization = `Bearer ${session.token}`;
      return api.request(original);
    }
    return Promise.reject(error);
  }
);

export function extractApiError(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { detail?: string; errors?: { message: string }[] } | undefined;
    if (data?.detail) return data.detail;
    if (data?.errors && data.errors.length > 0) return data.errors[0].message;
    if (err.code === "ECONNABORTED" || err.message.toLowerCase().includes("timeout")) {
      return "The request timed out while waiting for Google Gemini or the backend server. Please click Retry.";
    }
    if (err.code === "ERR_NETWORK" || err.message === "Network Error") {
      return "Network connection to the backend was interrupted (the server may have been waking up or timed out). Please click Retry.";
    }
    if (err.message) return err.message;
  } else if (err instanceof Error) {
    return err.message;
  }
  return fallback;
}
