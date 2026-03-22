const TOKEN_KEY = "admin_jwt";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(`/api${path}`, { ...options, headers });
  if (res.status === 401) {
    clearToken();
    window.location.href = import.meta.env.BASE_URL + "login";
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; email: string }>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  dashboard: () =>
    request<{
      totalUsers: number;
      activeUsers: number;
      totalVideos: number;
      activeSubscriptions: number;
      estimatedMonthlyRevenue: number;
      videosByStatus: { status: string; count: number }[];
    }>("/admin/dashboard"),

  analytics: () =>
    request<{
      dailySignups: { date: string; count: number }[];
      dailyVideos: { date: string; count: number }[];
      topUsers: { userId: string; videoCount: number }[];
      dailyActiveUsers: { date: string; count: number }[];
    }>("/admin/analytics"),

  users: (params: { page?: number; limit?: number; search?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.page) q.set("page", String(params.page));
    if (params.limit) q.set("limit", String(params.limit));
    if (params.search) q.set("search", params.search);
    return request<{
      users: User[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/users?${q}`);
  },

  banUser: (id: string) =>
    request<{ success: boolean }>(`/admin/users/${id}/ban`, { method: "PATCH" }),

  unbanUser: (id: string) =>
    request<{ success: boolean }>(`/admin/users/${id}/unban`, { method: "PATCH" }),

  deleteUser: (id: string) =>
    request<{ success: boolean }>(`/admin/users/${id}`, { method: "DELETE" }),

  setPlan: (id: string, plan: "pro" | "free") =>
    request<{ success: boolean; plan: string }>(`/admin/users/${id}/set-plan`, {
      method: "PATCH",
      body: JSON.stringify({ plan }),
    }),

  giveCredits: (id: string, amount: number) =>
    request<{ success: boolean; amount: number; newBalance: number }>(`/admin/users/${id}/add-credits`, {
      method: "POST",
      body: JSON.stringify({ amount }),
    }),

  videos: (params: { page?: number; limit?: number; status?: string; userId?: string; from?: string; to?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.page) q.set("page", String(params.page));
    if (params.limit) q.set("limit", String(params.limit));
    if (params.status) q.set("status", params.status);
    if (params.userId) q.set("userId", params.userId);
    if (params.from) q.set("from", params.from);
    if (params.to) q.set("to", params.to);
    return request<{
      videos: Video[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/videos?${q}`);
  },

  deleteVideo: (id: string) =>
    request<{ success: boolean }>(`/admin/videos/${id}`, { method: "DELETE" }),

  subscriptions: () =>
    request<{
      subscriptions: Subscription[];
      summary: { total: number; proCount: number; estimatedMonthlyRevenue: number };
    }>("/admin/subscriptions"),

  settings: () =>
    request<{
      settings: {
        free_daily_limit: number;
        watermark_enabled: boolean;
        maintenance_mode: boolean;
        video_generation_enabled: boolean;
      };
    }>("/admin/settings"),

  updateSettings: (settings: Record<string, unknown>) =>
    request<{ success: boolean }>("/admin/settings", {
      method: "PATCH",
      body: JSON.stringify(settings),
    }),

  logs: (params: { page?: number; limit?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.page) q.set("page", String(params.page));
    if (params.limit) q.set("limit", String(params.limit));
    return request<{
      logs: AdminLog[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/logs?${q}`);
  },

  apiStatus: () =>
    request<{
      apis: Record<string, { configured: boolean; name: string }>;
    }>("/admin/api-status"),
};

export interface User {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  subscriptionPlan: string;
  banned: boolean;
  createdAt: string;
  videoCount: number;
  credits: number;
}

export interface Video {
  id: string;
  userId: string;
  topic: string;
  format: string;
  tone: string;
  status: string;
  durationSeconds: number | null;
  errorMessage: string | null;
  script: string | null;
  hasWatermark: boolean;
  customScript: string | null;
  visualStyle: string | null;
  language: string | null;
  createdAt: string;
}

export interface Subscription {
  id: string;
  userId: string;
  plan: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
  userEmail: string | null;
}

export interface AdminLog {
  id: string;
  adminEmail: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}
