import { useState, useRef, useEffect } from "react";
import { X, Eye, EyeOff, Loader2, Mail, ShieldCheck, RefreshCw, KeyRound } from "lucide-react";
import { useAuth } from "@workspace/replit-auth-web";
import { Button } from "@/components/ui/button";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

async function apiFetch(path: string, body: Record<string, string>) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { loginWithEmail, register, verifyOtp, resendOtp } = useAuth();

  type Step = "form" | "otp" | "forgot-email" | "forgot-reset";

  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [step, setStep] = useState<Step>("form");
  const [otpEmail, setOtpEmail] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [resendMsg, setResendMsg] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (!open) {
      setTimeout(() => {
        setStep("form");
        setEmail(""); setPassword(""); setFirstName(""); setNewPassword("");
        setOtp(["", "", "", "", "", ""]);
        setError(""); setResendMsg(""); setResendCooldown(0);
        setShowPass(false); setShowNewPass(false);
      }, 200);
    }
  }, [open]);

  useEffect(() => {
    if (resendCooldown > 0) {
      const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [resendCooldown]);

  if (!open) return null;

  const switchTab = (t: "signin" | "signup") => {
    setTab(t); setError("");
    setEmail(""); setPassword(""); setFirstName(""); setShowPass(false);
  };

  const handleOtpChange = (i: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const next = [...otp];
    next[i] = val.slice(-1);
    setOtp(next);
    setError("");
    if (val && i < 5) otpRefs.current[i + 1]?.focus();
  };

  const handleOtpKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) {
      otpRefs.current[i - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (text.length === 6) {
      setOtp(text.split(""));
      otpRefs.current[5]?.focus();
    }
  };

  const resetOtpInput = () => {
    setOtp(["", "", "", "", "", ""]);
    setTimeout(() => otpRefs.current[0]?.focus(), 50);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (tab === "signup") {
      const result = await register(email, password, firstName || undefined);
      setLoading(false);
      if (result.error) { setError(result.error); return; }
      setOtpEmail(result.email || email.toLowerCase().trim());
      setStep("otp");
    } else {
      const result = await loginWithEmail(email, password);
      setLoading(false);
      if (result.requiresOtp) {
        setOtpEmail(result.email || email.toLowerCase().trim());
        setStep("otp");
        return;
      }
      if (result.error) { setError(result.error); return; }
      onClose();
      window.location.href = "/studio";
    }
  };

  const handleVerifyOtp = async () => {
    const code = otp.join("");
    if (code.length !== 6) { setError("Enter the 6-digit code from your email"); return; }
    setError("");
    setLoading(true);
    const result = await verifyOtp(otpEmail, code);
    setLoading(false);
    if (result.error) { setError(result.error); return; }
    onClose();
    window.location.href = "/studio";
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setResending(true);
    setResendMsg("");
    setError("");
    const result = await resendOtp(otpEmail);
    setResending(false);
    if (result.error) { setError(result.error); return; }
    resetOtpInput();
    setResendMsg("New code sent!");
    setResendCooldown(60);
  };

  const handleForgotEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const { ok, data } = await apiFetch("/api/auth/forgot-password", { email });
    setLoading(false);
    if (!ok) { setError(data.error || "Failed to send reset email"); return; }
    setOtpEmail(data.email || email.toLowerCase().trim());
    resetOtpInput();
    setNewPassword("");
    setStep("forgot-reset");
  };

  const handleResetPassword = async () => {
    const code = otp.join("");
    if (code.length !== 6) { setError("Enter the 6-digit code from your email"); return; }
    if (newPassword.length < 8) { setError("Password must be at least 8 characters"); return; }
    setError("");
    setLoading(true);
    const { ok, data } = await apiFetch("/api/auth/reset-password", {
      email: otpEmail,
      code,
      newPassword,
    });
    setLoading(false);
    if (!ok) { setError(data.error || "Failed to reset password"); return; }
    onClose();
    window.location.href = "/studio";
  };

  const handleForgotResend = async () => {
    if (resendCooldown > 0) return;
    setResending(true);
    setResendMsg("");
    setError("");
    const { ok, data } = await apiFetch("/api/auth/forgot-password", { email: otpEmail });
    setResending(false);
    if (!ok) { setError(data.error || "Failed to resend"); return; }
    resetOtpInput();
    setResendMsg("New code sent!");
    setResendCooldown(60);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div
        className="relative w-full max-w-[400px] rounded-2xl border border-white/10 bg-[#0f0f0f] shadow-2xl"
        style={{ boxShadow: "0 0 80px rgba(0,0,0,0.8)" }}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-white/30 hover:text-white/60 transition-colors z-10"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-8">
          <div className="flex items-center gap-2.5 mb-7">
            <img src="/favicon.png" alt="Virox AI" className="w-7 h-7 rounded-lg" />
            <span className="font-semibold text-sm tracking-tight">Virox AI</span>
          </div>

          {step === "otp" && (
            <>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-white/60" />
                </div>
                <div>
                  <h2 className="text-lg font-bold leading-none mb-1">Check your email</h2>
                  <p className="text-xs text-muted-foreground">Code sent to <span className="text-white/70">{otpEmail}</span></p>
                </div>
              </div>

              <p className="text-sm text-muted-foreground mb-5">
                Enter the 6-digit verification code. It expires in 10 minutes.
              </p>

              <div className="flex gap-2 mb-5 justify-between" onPaste={handleOtpPaste}>
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => { otpRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    autoFocus={i === 0}
                    className="w-11 h-12 shrink-0 text-center text-xl font-bold rounded-lg bg-white/5 border border-white/10 text-foreground focus:outline-none focus:border-white/30 focus:bg-white/10 transition-colors caret-transparent"
                  />
                ))}
              </div>

              {error && (
                <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-4">
                  {error}
                </p>
              )}
              {resendMsg && (
                <p className="text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2 mb-4">
                  {resendMsg}
                </p>
              )}

              <Button
                onClick={handleVerifyOtp}
                disabled={loading || otp.join("").length !== 6}
                className="w-full h-10 bg-white text-black hover:bg-white/90 font-medium rounded-lg mb-4"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify & Continue"}
              </Button>

              <div className="flex items-center justify-between">
                <button
                  onClick={() => { setStep("form"); setOtp(["", "", "", "", "", ""]); setError(""); }}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  ← Back
                </button>
                <button
                  onClick={handleResend}
                  disabled={resendCooldown > 0 || resending}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
                >
                  {resending ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                </button>
              </div>
            </>
          )}

          {step === "forgot-email" && (
            <>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4 text-white/60" />
                </div>
                <div>
                  <h2 className="text-lg font-bold leading-none mb-1">Forgot password?</h2>
                  <p className="text-xs text-muted-foreground">We'll send a reset code to your email</p>
                </div>
              </div>

              <form onSubmit={handleForgotEmailSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1.5">Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setError(""); }}
                      placeholder="you@gmail.com"
                      required
                      autoFocus
                      autoComplete="email"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-white/5 border border-white/10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-white/25 transition-colors"
                    />
                  </div>
                </div>

                {error && (
                  <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 bg-white text-black hover:bg-white/90 font-medium rounded-lg mt-1"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send Reset Code"}
                </Button>
              </form>

              <button
                onClick={() => { setStep("form"); setError(""); }}
                className="block w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors mt-4"
              >
                ← Back to Sign In
              </button>
            </>
          )}

          {step === "forgot-reset" && (
            <>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4 text-white/60" />
                </div>
                <div>
                  <h2 className="text-lg font-bold leading-none mb-1">Reset password</h2>
                  <p className="text-xs text-muted-foreground">Code sent to <span className="text-white/70">{otpEmail}</span></p>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-xs text-muted-foreground mb-2">Verification code</label>
                <div className="flex gap-2 justify-between" onPaste={handleOtpPaste}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { otpRefs.current[i] = el; }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      autoFocus={i === 0}
                      className="w-11 h-12 shrink-0 text-center text-xl font-bold rounded-lg bg-white/5 border border-white/10 text-foreground focus:outline-none focus:border-white/30 focus:bg-white/10 transition-colors caret-transparent"
                    />
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-xs text-muted-foreground mb-1.5">New password</label>
                <div className="relative">
                  <input
                    type={showNewPass ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); setError(""); }}
                    placeholder="Min. 8 characters"
                    autoComplete="new-password"
                    className="w-full h-10 px-3 pr-10 rounded-lg bg-white/5 border border-white/10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-white/25 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-4">
                  {error}
                </p>
              )}
              {resendMsg && (
                <p className="text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2 mb-4">
                  {resendMsg}
                </p>
              )}

              <Button
                onClick={handleResetPassword}
                disabled={loading || otp.join("").length !== 6 || newPassword.length < 8}
                className="w-full h-10 bg-white text-black hover:bg-white/90 font-medium rounded-lg mb-4"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Reset Password"}
              </Button>

              <div className="flex items-center justify-between">
                <button
                  onClick={() => { setStep("forgot-email"); setError(""); setResendMsg(""); setResendCooldown(0); }}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  ← Change email
                </button>
                <button
                  onClick={handleForgotResend}
                  disabled={resendCooldown > 0 || resending}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
                >
                  {resending ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                </button>
              </div>
            </>
          )}

          {step === "form" && (
            <>
              <h2 className="text-xl font-bold mb-1">
                {tab === "signin" ? "Welcome back" : "Create your account"}
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                {tab === "signin" ? "Sign in to continue to Virox AI" : "Start creating with AI for free"}
              </p>

              <div className="flex gap-1 p-1 rounded-lg bg-white/5 mb-5">
                {(["signin", "signup"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => switchTab(t)}
                    className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-all ${
                      tab === t ? "bg-white text-black" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t === "signin" ? "Sign In" : "Sign Up"}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {tab === "signup" && (
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1.5">
                      Name <span className="text-white/20">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Your name"
                      className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-white/25 transition-colors"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs text-muted-foreground mb-1.5">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setError(""); }}
                      placeholder="you@gmail.com"
                      required
                      autoComplete="email"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-white/5 border border-white/10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-white/25 transition-colors"
                    />
                  </div>
                  {tab === "signup" && (
                    <p className="text-[10px] text-muted-foreground mt-1 ml-0.5">
                      Gmail, Outlook, iCloud, Yahoo and other major providers accepted
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs text-muted-foreground">Password</label>
                    {tab === "signin" && (
                      <button
                        type="button"
                        onClick={() => { setStep("forgot-email"); setError(""); }}
                        className="text-xs text-muted-foreground hover:text-white/70 transition-colors"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPass ? "text" : "password"}
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); setError(""); }}
                      placeholder={tab === "signup" ? "Min. 8 characters" : "Your password"}
                      required
                      autoComplete={tab === "signin" ? "current-password" : "new-password"}
                      className="w-full h-10 px-3 pr-10 rounded-lg bg-white/5 border border-white/10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-white/25 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 bg-white text-black hover:bg-white/90 font-medium rounded-lg mt-1"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : tab === "signin" ? (
                    "Sign In"
                  ) : (
                    "Create Account"
                  )}
                </Button>
              </form>

              <p className="text-center text-xs text-white/20 mt-5">
                By continuing, you agree to our Terms of Service and Privacy Policy
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
