import { useState, useEffect, useCallback } from "react";
import type { AuthUser } from "@workspace/api-client-react";

export type { AuthUser };

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: () => void;
  logout: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<{ error?: string; requiresOtp?: boolean; email?: string }>;
  register: (email: string, password: string, firstName?: string) => Promise<{ error?: string; requiresOtp?: boolean; email?: string }>;
  verifyOtp: (email: string, code: string) => Promise<{ error?: string }>;
  resendOtp: (email: string) => Promise<{ error?: string }>;
  refetch: () => Promise<void>;
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/user", { credentials: "include" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { user: AuthUser | null };
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const login = useCallback(() => {
    window.location.href = "/api/auth/google";
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    } catch {}
    setUser(null);
    window.location.href = "/";
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json() as { user?: AuthUser; error?: string; requiresOtp?: boolean; email?: string };
      if (!res.ok) return { error: data.error || "Login failed", requiresOtp: data.requiresOtp, email: data.email };
      setUser(data.user ?? null);
      return {};
    } catch {
      return { error: "Network error. Please try again." };
    }
  }, []);

  const register = useCallback(async (email: string, password: string, firstName?: string) => {
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, firstName }),
      });
      const data = await res.json() as { error?: string; requiresOtp?: boolean; email?: string };
      if (!res.ok) return { error: data.error || "Registration failed" };
      return { requiresOtp: data.requiresOtp, email: data.email };
    } catch {
      return { error: "Network error. Please try again." };
    }
  }, []);

  const verifyOtp = useCallback(async (email: string, code: string) => {
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json() as { user?: AuthUser; error?: string };
      if (!res.ok) return { error: data.error || "Verification failed" };
      setUser(data.user ?? null);
      return {};
    } catch {
      return { error: "Network error. Please try again." };
    }
  }, []);

  const resendOtp = useCallback(async (email: string) => {
    try {
      const res = await fetch("/api/auth/resend-otp", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json() as { error?: string };
      if (!res.ok) return { error: data.error || "Failed to resend" };
      return {};
    } catch {
      return { error: "Network error. Please try again." };
    }
  }, []);

  const refetch = useCallback(async () => {
    await fetchUser();
  }, [fetchUser]);

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    login,
    logout,
    loginWithEmail,
    register,
    verifyOtp,
    resendOtp,
    refetch,
  };
}
