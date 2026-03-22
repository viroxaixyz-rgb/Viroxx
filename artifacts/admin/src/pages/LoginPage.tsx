import { useState } from "react";
import { useLocation } from "wouter";
import { api, setToken } from "@/lib/api";

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { token } = await api.login(email, password);
      setToken(token);
      setLocation("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="grid-bg min-h-screen flex items-center justify-center px-4"
    >
      <div style={{ width: "100%", maxWidth: "360px" }}>
        {/* Logo */}
        <div className="flex flex-col items-center justify-center mb-8 gap-2">
          <img src="/favicon.png" alt="Virox AI" style={{ width: "52px", height: "52px", borderRadius: "12px" }} />
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "15px", fontWeight: 700, color: "rgba(255,255,255,0.92)", letterSpacing: "-0.02em" }}>
              Virox AI
            </div>
            <div style={{ fontSize: "11px", fontWeight: 600, color: "rgba(255,255,255,0.35)", letterSpacing: "0.1em", textTransform: "uppercase", marginTop: "2px" }}>
              Admin Panel
            </div>
          </div>
        </div>

        {/* Card */}
        <div
          style={{
            background: "#0f0f0f",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "12px",
            padding: "32px",
          }}
        >
          <h1
            style={{
              fontSize: "20px",
              fontWeight: 700,
              color: "rgba(255,255,255,0.95)",
              letterSpacing: "-0.02em",
              marginBottom: "4px",
            }}
          >
            Sign in
          </h1>
          <p
            style={{
              fontSize: "13px",
              color: "rgba(255,255,255,0.38)",
              marginBottom: "28px",
            }}
          >
            Enter your admin credentials to continue.
          </p>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 500,
                  color: "rgba(255,255,255,0.5)",
                  marginBottom: "6px",
                  letterSpacing: "0.01em",
                }}
              >
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="admin@example.com"
                style={{
                  width: "100%",
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.09)",
                  borderRadius: "6px",
                  padding: "9px 12px",
                  fontSize: "13px",
                  color: "rgba(255,255,255,0.9)",
                  outline: "none",
                  transition: "border-color 0.15s",
                }}
                onFocus={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.22)")}
                onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.09)")}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 500,
                  color: "rgba(255,255,255,0.5)",
                  marginBottom: "6px",
                  letterSpacing: "0.01em",
                }}
              >
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                style={{
                  width: "100%",
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.09)",
                  borderRadius: "6px",
                  padding: "9px 12px",
                  fontSize: "13px",
                  color: "rgba(255,255,255,0.9)",
                  outline: "none",
                  transition: "border-color 0.15s",
                }}
                onFocus={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.22)")}
                onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.09)")}
              />
            </div>

            {error && (
              <p style={{ fontSize: "12px", color: "#f87171", margin: 0 }}>{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                background: loading ? "rgba(255,255,255,0.7)" : "#fff",
                color: "#0a0a0a",
                fontSize: "13px",
                fontWeight: 600,
                padding: "10px",
                borderRadius: "6px",
                border: "none",
                cursor: loading ? "not-allowed" : "pointer",
                transition: "opacity 0.15s",
                marginTop: "4px",
                letterSpacing: "-0.01em",
              }}
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
