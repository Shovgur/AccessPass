import type { PassDto, PublicUser } from "@accesspass/shared";
import { getItem } from "@/platform/session-store";
import { demoApi } from "./demo-api";
import { isDemoMode } from "./demo-mode";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://127.0.0.1:4310";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getItem("accesspass.token");
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status, data.error ?? "Не удалось выполнить запрос");
  }
  return data as T;
}

const remoteApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: PublicUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: (endpoint?: string | null) =>
    request<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify({ endpoint }),
    }),
  me: () => request<{ user: PublicUser }>("/api/auth/me"),
  residentPasses: (scope: "upcoming" | "history") =>
    request<{ passes: PassDto[] }>(`/api/passes?scope=${scope}`),
  residentPass: (id: string) => request<{ pass: PassDto }>(`/api/passes/${id}`),
  createPass: (body: unknown) =>
    request<{ pass: PassDto }>("/api/passes", { method: "POST", body: JSON.stringify(body) }),
  updatePass: (id: string, body: unknown) =>
    request<{ pass: PassDto }>(`/api/passes/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  cancelPass: (id: string) =>
    request<{ pass: PassDto }>(`/api/passes/${id}/cancel`, { method: "POST", body: "{}" }),
  securityPasses: (scope: "today" | "upcoming" | "history", q?: string) => {
    const params = new URLSearchParams({ scope });
    if (q) params.set("q", q);
    return request<{ passes: PassDto[] }>(`/api/security/passes?${params.toString()}`);
  },
  securityPass: (id: string) => request<{ pass: PassDto }>(`/api/security/passes/${id}`),
  admit: (id: string) =>
    request<{ pass: PassDto }>(`/api/security/passes/${id}/admit`, { method: "POST", body: "{}" }),
  reject: (id: string) =>
    request<{ pass: PassDto }>(`/api/security/passes/${id}/reject`, { method: "POST", body: "{}" }),
  vapidKey: () => request<{ publicKey: string | null; configured: boolean }>("/api/push/vapid-public-key"),
  subscribe: (subscription: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
    request<{ ok: boolean }>("/api/push/subscribe", {
      method: "POST",
      body: JSON.stringify(subscription),
    }),
  unsubscribe: (endpoint: string) =>
    request<{ ok: boolean }>("/api/push/subscribe", {
      method: "DELETE",
      body: JSON.stringify({ endpoint }),
    }),
};

export const api = isDemoMode
  ? {
      login: demoApi.login,
      logout: async (_endpoint?: string | null) => demoApi.logout(),
      me: demoApi.me,
      residentPasses: demoApi.residentPasses,
      residentPass: demoApi.residentPass,
      createPass: demoApi.createPass,
      updatePass: demoApi.updatePass,
      cancelPass: demoApi.cancelPass,
      securityPasses: demoApi.securityPasses,
      securityPass: demoApi.securityPass,
      admit: (id: string) => demoApi.decide(id, "USED"),
      reject: (id: string) => demoApi.decide(id, "REJECTED"),
      vapidKey: async () => ({ publicKey: null, configured: false }),
      subscribe: async () => ({ ok: true }),
      unsubscribe: async () => ({ ok: true }),
    }
  : remoteApi;
