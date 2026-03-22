/**
 * Shared design-system primitives used by every tool page.
 * Premium SaaS design — Runway/Vercel/Linear inspired.
 */
import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Loader2, Upload, Download } from "lucide-react";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

/* ── Page wrapper ── */
export function ToolPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen" style={{ background: "hsl(0 0% 4%)" }}>
      <div className="max-w-2xl px-8 py-12">{children}</div>
    </div>
  );
}

/* ── Split panel page wrapper (left ~55%: form, right ~45%: output) ── */
export function SplitToolPage({
  left,
  right,
  cta,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  cta?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen" style={{ background: "hsl(0 0% 4%)" }}>
      <div className="flex min-h-screen max-w-[1200px] mx-auto">
        {/* Left panel — inputs (55%), relative for sticky CTA */}
        <div
          className="w-[55%] min-h-screen shrink-0 flex flex-col relative"
          style={{ borderRight: "1px solid rgba(255,255,255,0.06)" }}
        >
          <div className="overflow-y-auto flex-1">
            <div className={`px-8 pt-10 ${cta ? "pb-28" : "pb-32"} flex-1`}>{left}</div>
          </div>
          {/* Sticky bottom CTA bar */}
          {cta && (
            <div
              className="sticky bottom-0 left-0 right-0 px-8 py-4"
              style={{
                background: "linear-gradient(to top, hsl(0 0% 4%) 60%, transparent)",
                borderTop: "1px solid rgba(255,255,255,0.05)",
              }}
            >
              {cta}
            </div>
          )}
        </div>
        {/* Right panel — preview / output (45%) */}
        <div className="w-[45%] min-h-screen overflow-y-auto">
          <div className="px-8 pt-10 pb-10 h-full min-h-[calc(100vh-80px)] flex flex-col">{right}</div>
        </div>
      </div>
    </div>
  );
}

/* ── Page header ── */
export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  accent,
  creditCost,
}: {
  icon: React.ElementType;
  title: string;
  subtitle: string;
  accent: string;
  creditCost?: number | "free";
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease }}
      className="flex items-start justify-between mb-10"
    >
      <div className="flex items-center gap-3.5">
        <div
          className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            background: `${accent}14`,
            border: `1px solid ${accent}28`,
            boxShadow: `0 0 20px ${accent}10`,
          }}
        >
          <Icon className="w-4.5 h-4.5" style={{ color: accent }} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white leading-tight">{title}</h1>
          <p className="text-xs text-white/30 mt-0.5 leading-none">{subtitle}</p>
        </div>
      </div>
      {creditCost !== undefined && (
        <div
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0"
          style={{
            background: creditCost === "free" ? "rgba(16,185,129,0.08)" : "rgba(255,255,255,0.05)",
            border: `1px solid ${creditCost === "free" ? "rgba(52,211,153,0.2)" : "rgba(255,255,255,0.09)"}`,
            color: creditCost === "free" ? "#6ee7b7" : "rgba(255,255,255,0.5)",
          }}
        >
          {creditCost === "free" ? "Free" : `${creditCost} credits`}
        </div>
      )}
    </motion.div>
  );
}

/* ── Section label ── */
export function SectionLabel({
  icon: Icon,
  label,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className="w-3 h-3" style={{ color: `${accent}90` }} />
      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/30">{label}</span>
    </div>
  );
}

/* ── Option pill ── */
export function Pill({
  active,
  onClick,
  children,
  activeColor = "rgba(255,255,255,0.1)",
  activeBorder = "rgba(255,255,255,0.22)",
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  activeColor?: string;
  activeBorder?: string;
}) {
  return (
    <button
      onClick={onClick}
      className="text-xs font-semibold px-3.5 py-1.5 rounded-full transition-all duration-200 cursor-pointer"
      style={{
        background: active ? activeColor : "rgba(255,255,255,0.04)",
        border: `1px solid ${active ? activeBorder : "rgba(255,255,255,0.07)"}`,
        color: active ? "#fff" : "rgba(255,255,255,0.35)",
      }}
      onMouseEnter={(e) => {
        if (!active) {
          (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.07)";
          (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.65)";
        }
      }}
      onMouseLeave={(e) => {
        if (!active) {
          (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
          (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.35)";
        }
      }}
    >
      {children}
    </button>
  );
}

/* ── Upload zone with drag&drop support ── */
export function UploadZone({
  onClick,
  accept,
  inputRef,
  onChange,
  children,
  hasFile,
  accentColor = "rgba(99,102,241,0.3)",
}: {
  onClick: () => void;
  accept: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  children: React.ReactNode;
  hasFile: boolean;
  accentColor?: string;
}) {
  const [isDragging, setIsDragging] = React.useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && inputRef.current) {
      const dt = new DataTransfer();
      dt.items.add(file);
      inputRef.current.files = dt.files;
      const event = new Event("change", { bubbles: true });
      inputRef.current.dispatchEvent(event);
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragging(false);
    }
  };

  return (
    <div>
      <input ref={inputRef} type="file" accept={accept} onChange={onChange} className="hidden" />
      <button
        onClick={onClick}
        onDragOver={(e) => e.preventDefault()}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="w-full rounded-2xl border-dashed border-2 flex flex-col items-center justify-center gap-3 p-8 transition-all duration-200"
        style={{
          borderColor: isDragging ? accentColor : hasFile ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.07)",
          background: isDragging ? `${accentColor.replace("0.3", "0.07")}` : hasFile ? "rgba(255,255,255,0.025)" : "rgba(255,255,255,0.015)",
          boxShadow: isDragging ? `0 0 0 3px ${accentColor.replace("0.3", "0.15")}, inset 0 0 30px ${accentColor.replace("0.3", "0.05")}` : "none",
          transform: isDragging ? "scale(1.01)" : "none",
        }}
        onMouseEnter={(e) => {
          if (!isDragging) {
            (e.currentTarget as HTMLElement).style.borderColor = hasFile ? "rgba(255,255,255,0.2)" : accentColor;
            (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)";
          }
        }}
        onMouseLeave={(e) => {
          if (!isDragging) {
            (e.currentTarget as HTMLElement).style.borderColor = hasFile ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.07)";
            (e.currentTarget as HTMLElement).style.background = hasFile ? "rgba(255,255,255,0.025)" : "rgba(255,255,255,0.015)";
          }
        }}
      >
        {children}
      </button>
    </div>
  );
}

/* ── Upload placeholder (no file) ── */
export function UploadPlaceholder({ label, hint }: { label: string; hint: string }) {
  return (
    <>
      <div
        className="w-11 h-11 rounded-2xl flex items-center justify-center"
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
      >
        <Upload className="w-4.5 h-4.5 text-white/25" />
      </div>
      <p className="text-sm font-medium text-white/40">{label}</p>
      <p className="text-xs text-white/18">{hint}</p>
      <p className="text-[10px] text-white/20">or drag & drop</p>
    </>
  );
}

/* ── Textarea ── */
export function ToolTextarea({
  value,
  onChange,
  placeholder,
  rows = 4,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  rows?: number;
  disabled?: boolean;
}) {
  return (
    <div
      className="relative rounded-2xl transition-all duration-200"
      style={{
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.025)",
      }}
      onFocusCapture={(e) => {
        (e.currentTarget as HTMLElement).style.border = "1px solid rgba(255,255,255,0.16)";
        (e.currentTarget as HTMLElement).style.boxShadow = "0 0 0 3px rgba(99,102,241,0.1)";
      }}
      onBlurCapture={(e) => {
        (e.currentTarget as HTMLElement).style.border = "1px solid rgba(255,255,255,0.08)";
        (e.currentTarget as HTMLElement).style.boxShadow = "none";
      }}
    >
      <textarea
        rows={rows}
        placeholder={placeholder}
        className="w-full bg-transparent text-sm text-white placeholder:text-white/18 p-4 resize-none outline-none rounded-2xl leading-relaxed"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />
    </div>
  );
}

/* ── Error alert ── */
export function ErrorAlert({ message }: { message: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-start gap-3 p-4 rounded-2xl mb-4"
      style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(248,113,113,0.2)" }}
    >
      <AlertCircle className="w-4 h-4 text-red-400/80 shrink-0 mt-0.5" />
      <p className="text-xs text-red-300/80">{message}</p>
    </motion.div>
  );
}

/* ── Generate / CTA button ── */
export function GradientButton({
  onClick,
  disabled,
  loading,
  loadingLabel = "Processing…",
  children,
  gradient = "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
  glowColor = "rgba(99,102,241,0.4)",
  creditCost,
}: {
  onClick: () => void;
  disabled: boolean;
  loading: boolean;
  loadingLabel?: string;
  children: React.ReactNode;
  gradient?: string;
  glowColor?: string;
  creditCost?: number;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full h-12 rounded-full text-sm font-semibold flex items-center justify-center gap-2.5 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed text-white"
      style={{
        background: disabled ? "rgba(255,255,255,0.08)" : gradient,
        boxShadow: !disabled ? `0 8px 32px -8px ${glowColor}` : "none",
      }}
      onMouseEnter={(e) => {
        if (!disabled) {
          (e.currentTarget as HTMLElement).style.boxShadow = `0 12px 40px -8px ${glowColor}, 0 0 0 1px ${glowColor}`;
          (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
        }
      }}
      onMouseLeave={(e) => {
        if (!disabled) {
          (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 32px -8px ${glowColor}`;
          (e.currentTarget as HTMLElement).style.transform = "none";
        }
      }}
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          {loadingLabel}
        </>
      ) : (
        <>
          {children}
          {creditCost !== undefined && (
            <span
              className="ml-1 text-[10px] px-2 py-0.5 rounded-full font-semibold"
              style={{ background: "rgba(255,255,255,0.18)", color: "rgba(255,255,255,0.85)" }}
            >
              {creditCost} credits
            </span>
          )}
        </>
      )}
    </button>
  );
}

/* ── Output preview panel (right side of split) ── */
export function OutputPanel({
  isEmpty,
  emptyMessage = "Your output will appear here",
  children,
}: {
  isEmpty: boolean;
  emptyMessage?: string;
  children?: React.ReactNode;
}) {
  if (isEmpty) {
    return (
      <div
        className="h-full min-h-[400px] rounded-3xl flex flex-col items-center justify-center gap-4 border-dashed border-2"
        style={{
          borderColor: "rgba(255,255,255,0.06)",
          background: "rgba(255,255,255,0.01)",
        }}
      >
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center"
          style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
        >
          <Loader2 className="w-5 h-5 text-white/15" />
        </div>
        <p className="text-sm text-white/20 text-center">{emptyMessage}</p>
      </div>
    );
  }
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease }}
      className="h-full"
    >
      {children}
    </motion.div>
  );
}

/* ── Success result card ── */
export function SuccessCard({
  onReset,
  resetLabel = "Try another",
  children,
}: {
  onReset: () => void;
  resetLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="rounded-2xl overflow-hidden mb-6"
      style={{ border: "1px solid rgba(52,211,153,0.2)", background: "rgba(16,185,129,0.03)" }}
    >
      <div className="p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center"
            style={{ background: "rgba(52,211,153,0.12)", border: "1px solid rgba(52,211,153,0.22)" }}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <p className="text-sm font-semibold text-emerald-300/80">Generated successfully</p>
        </div>
        {children}
        <button
          onClick={onReset}
          className="w-full h-10 rounded-full text-sm font-semibold text-white/60 hover:text-white mt-4 transition-all duration-200"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.09)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)";
          }}
        >
          {resetLabel}
        </button>
      </div>
    </motion.div>
  );
}

/* ── Generation step tracker ── */
export function StepTracker({
  steps,
  currentStatus,
  progressPercent,
  progressStep,
}: {
  steps: ReadonlyArray<{ id: string; label: string; icon: React.ElementType }>;
  currentStatus: string;
  progressPercent: number;
  progressStep?: string;
}) {
  const currentStepIndex = steps.findIndex((s) => s.id === currentStatus);

  return (
    <div
      className="rounded-2xl p-5"
      style={{ border: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.02)" }}
    >
      <div className="flex items-center gap-2.5 mb-5">
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center"
          style={{ background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.25)" }}
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Generating…</p>
          <p className="text-xs text-white/30">This usually takes a couple of minutes</p>
        </div>
      </div>

      <div className="space-y-2 mb-5">
        {steps.map((step, index) => {
          const isPast = currentStepIndex > index;
          const isCurrent = currentStepIndex === index;
          return (
            <div
              key={step.id}
              className={cn(
                "flex items-center gap-3 transition-all duration-300",
                !isPast && !isCurrent ? "opacity-20" : "opacity-100"
              )}
            >
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all duration-300"
                style={{
                  background: isPast
                    ? "rgba(52,211,153,0.12)"
                    : isCurrent
                    ? "rgba(99,102,241,0.15)"
                    : "rgba(255,255,255,0.04)",
                  border: `1px solid ${
                    isPast
                      ? "rgba(52,211,153,0.25)"
                      : isCurrent
                      ? "rgba(99,102,241,0.35)"
                      : "rgba(255,255,255,0.07)"
                  }`,
                }}
              >
                {isPast ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                ) : (
                  <step.icon
                    className={cn(
                      "w-3 h-3",
                      isCurrent ? "text-indigo-400 animate-pulse" : "text-white/20"
                    )}
                  />
                )}
              </div>
              <span
                className={cn(
                  "text-xs font-medium flex-1",
                  isCurrent
                    ? "text-white/80"
                    : isPast
                    ? "text-white/25 line-through"
                    : "text-white/20"
                )}
              >
                {step.label}
              </span>
              {isCurrent && (
                <span className="text-[10px] text-indigo-400/60 animate-pulse">In progress</span>
              )}
            </div>
          );
        })}
      </div>

      <div>
        <div className="flex justify-between text-[10px] text-white/25 mb-2">
          <span>{progressStep?.replace(/_/g, " ") || "Starting…"}</span>
          <span className="font-semibold text-white/40">{progressPercent}%</span>
        </div>
        <div
          className="h-1 rounded-full overflow-hidden"
          style={{ background: "rgba(255,255,255,0.05)" }}
        >
          <motion.div
            className="h-full rounded-full"
            style={{ background: "linear-gradient(90deg, #6366f1, #8b5cf6)" }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>
    </div>
  );
}

/* ── Download button ── */
export function DownloadButton({
  href,
  filename,
  label = "Download",
}: {
  href: string;
  filename: string;
  label?: string;
}) {
  return (
    <a href={href} download={filename}>
      <button
        className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all duration-200 text-white/50 hover:text-white"
        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.09)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)";
        }}
      >
        <Download className="w-3 h-3" /> {label}
      </button>
    </a>
  );
}

/* ── Coming soon placeholder ── */
export function ComingSoon({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center py-24 rounded-3xl text-center"
      style={{ border: "1px dashed rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.01)" }}
    >
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5"
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
      >
        <span className="text-2xl">🔧</span>
      </div>
      <h2 className="text-base font-bold text-white mb-2">Coming Soon</h2>
      <p className="text-sm text-white/30 max-w-xs leading-relaxed mb-5">{description}</p>
      <div
        className="text-[11px] px-4 py-1.5 rounded-full font-semibold"
        style={{
          background: "rgba(255,255,255,0.05)",
          border: "1px solid rgba(255,255,255,0.1)",
          color: "rgba(255,255,255,0.4)",
        }}
      >
        Expected in a future update
      </div>
    </div>
  );
}
