import axios, { AxiosError } from "axios";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
const TOKEN_STORAGE_KEY = "arb_session_token";
const OWNER_STORAGE_KEY = "arb_owner_id";

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 120000,
});

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredOwnerId(): string | null {
  return localStorage.getItem(OWNER_STORAGE_KEY);
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(OWNER_STORAGE_KEY);
}

export async function ensureSession(workspaceKey?: string): Promise<{ token: string; owner_id: string }> {
  const existingToken = getStoredToken();
  const existingOwner = getStoredOwnerId();
  if (existingToken && existingOwner && !workspaceKey) {
    return { token: existingToken, owner_id: existingOwner };
  }
  const resp = await api.post<{ token: string; owner_id: string }>("/api/auth/session", {
    workspace_key: workspaceKey || null,
  });
  localStorage.setItem(TOKEN_STORAGE_KEY, resp.data.token);
  localStorage.setItem(OWNER_STORAGE_KEY, resp.data.owner_id);
  return resp.data;
}

api.interceptors.request.use(async (config) => {
  if (config.url?.includes("/api/auth/session")) {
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
    if (error.response?.status === 401 && original && !original._retry && !original.url?.includes("/api/auth/session")) {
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
    if (err.message) return err.message;
  } else if (err instanceof Error) {
    return err.message;
  }
  return fallback;
}
