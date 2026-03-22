import { useState } from "react";
import { Redirect } from "wouter";
import { useAuth } from "@workspace/replit-auth-web";
import { AuthModal } from "@/components/AuthModal";
import { motion } from "framer-motion";
import { ArrowRight, Video, Image, Music, MessageSquare, Zap, Shield, Globe, Sparkles, Film, Mic, Wand2, Palette } from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const SHOWCASE = [
  { icon: Film, label: "Text to Video", cat: "Video", color: "#3b82f6", desc: "20 credits" },
  { icon: Image, label: "Text to Image", cat: "Image", color: "#a855f7", desc: "5 credits" },
  { icon: Mic, label: "Text to Speech", cat: "Audio", color: "#10b981", desc: "3 credits" },
  { icon: Wand2, label: "Image Editing", cat: "Image", color: "#a855f7", desc: "5 credits" },
  { icon: Palette, label: "Image to Image", cat: "Image", color: "#a855f7", desc: "5 credits" },
  { icon: Video, label: "Speech to Video", cat: "Video", color: "#3b82f6", desc: "10 credits" },
  { icon: Music, label: "Text to Music", cat: "Audio", color: "#10b981", desc: "5 credits" },
  { icon: MessageSquare, label: "Rari AI Chat", cat: "Chat", color: "#f59e0b", desc: "Free" },
];

const CATEGORIES = [
  {
    icon: Video,
    label: "Video Generation",
    count: "6 tools",
    tools: ["Text to Video", "Image to Video", "Video to Video", "Video Editing", "Speech to Video", "Lip Sync"],
    color: "#3b82f6",
    glow: "rgba(59,130,246,0.12)",
  },
  {
    icon: Image,
    label: "Image Generation",
    count: "3 tools",
    tools: ["Text to Image", "Image to Image", "Image Editing"],
    color: "#a855f7",
    glow: "rgba(168,85,247,0.12)",
  },
  {
    icon: Music,
    label: "Music & Audio",
    count: "4 tools",
    tools: ["Text to Music", "Speech to Text", "Text to Speech", "Audio to Audio"],
    color: "#10b981",
    glow: "rgba(16,185,129,0.12)",
  },
  {
    icon: MessageSquare,
    label: "AI Chat",
    count: "Always free",
    tools: ["Rari — Your intelligent AI assistant, always free"],
    color: "#f59e0b",
    glow: "rgba(245,158,11,0.12)",
  },
];

const STATS = [
  { value: "13", label: "AI Tools" },
  { value: "4", label: "Categories" },
  { value: "100", label: "Free Credits" },
  { value: "$29", label: "Pro / month" },
];

const HIGHLIGHTS = [
  {
    icon: Zap,
    title: "Instant results",
    desc: "State-of-the-art models deliver results in seconds, not minutes.",
    color: "#6366f1",
  },
  {
    icon: Shield,
    title: "Start for free",
    desc: "100 welcome credits, no credit card needed. Upgrade when ready.",
    color: "#10b981",
  },
  {
    icon: Globe,
    title: "All in one place",
    desc: "Video, image, audio, and chat — a complete creative studio.",
    color: "#a855f7",
  },
];

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  if (isAuthenticated) return <Redirect to="/studio" />;

  return (
    <div className="flex flex-col w-full min-h-screen" style={{ background: "hsl(0 0% 4%)" }}>

      {/* ── HERO ── */}
      <section className="relative flex flex-col items-center justify-center text-center px-6 pt-36 pb-20 overflow-hidden">
        <div
          className="pointer-events-none absolute top-0 left-1/4 w-[600px] h-[400px] opacity-20"
          style={{ background: "radial-gradient(ellipse at center, rgba(99,102,241,0.4) 0%, transparent 70%)", filter: "blur(60px)" }}
        />
        <div
          className="pointer-events-none absolute top-0 right-1/4 w-[500px] h-[400px] opacity-15"
          style={{ background: "radial-gradient(ellipse at center, rgba(168,85,247,0.4) 0%, transparent 70%)", filter: "blur(60px)" }}
        />

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs text-white/50 mb-10 font-medium tracking-wide"
          style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)" }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
          13 AI tools · 4 categories
          <Sparkles className="w-3 h-3 text-indigo-400/60" />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.06, ease }}
          className="text-5xl md:text-7xl font-black tracking-[-0.04em] leading-[1.08] text-white max-w-4xl mb-6"
        >
          Create videos, images &amp; content
          <br />
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #ec4899 100%)" }}
          >
            using AI — in seconds.
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12, ease }}
          className="text-base md:text-lg text-white/35 max-w-sm mb-2 leading-relaxed font-medium tracking-wide"
        >
          All-in-one AI creative studio.
        </motion.p>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease }}
          className="text-sm text-white/25 max-w-lg mb-12 leading-relaxed font-light"
        >
          13 powerful AI tools for video, images, music, and chat.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.18, ease }}
          className="flex flex-col sm:flex-row items-center gap-3"
        >
          <button
            onClick={() => setAuthOpen(true)}
            className="inline-flex items-center justify-center gap-2 h-11 px-7 rounded-full font-semibold text-sm text-white transition-all duration-200 cursor-pointer"
            style={{
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              boxShadow: "0 8px 24px rgba(99,102,241,0.4)",
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 12px 32px rgba(99,102,241,0.55)"; (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 8px 24px rgba(99,102,241,0.4)"; (e.currentTarget as HTMLElement).style.transform = "none"; }}
          >
            Start for free <ArrowRight className="w-4 h-4" />
          </button>
          <button onClick={() => setAuthOpen(true)} className="apple-btn-secondary">
            Sign in
          </button>
        </motion.div>
      </section>

      {/* ── BLURRED SHOWCASE GRID (visual-only placeholder cards) ── */}
      <section className="px-6 pb-20">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24, ease }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            {SHOWCASE.map((tool, i) => (
              <motion.div
                key={tool.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.26 + i * 0.04, ease }}
                onClick={() => setAuthOpen(true)}
                className="relative overflow-hidden rounded-2xl border cursor-pointer select-none"
                style={{
                  background: "rgba(255,255,255,0.02)",
                  borderColor: "rgba(255,255,255,0.07)",
                  height: 120,
                }}
              >
                {/* Gradient glow blob */}
                <div
                  className="absolute inset-0 opacity-30 pointer-events-none"
                  style={{
                    background: `radial-gradient(ellipse at 30% 40%, ${tool.color}55 0%, transparent 65%)`,
                    filter: "blur(16px)",
                  }}
                />
                {/* Blurred "content" lines */}
                <div className="absolute inset-0 flex flex-col justify-end p-4 gap-1.5">
                  <div className="h-2 rounded-full w-3/4 opacity-20" style={{ background: "rgba(255,255,255,0.6)", filter: "blur(2px)" }} />
                  <div className="h-1.5 rounded-full w-1/2 opacity-10" style={{ background: "rgba(255,255,255,0.5)", filter: "blur(2px)" }} />
                </div>
                {/* Label overlay */}
                <div className="absolute inset-0 flex flex-col justify-between p-4">
                  <div
                    className="w-7 h-7 rounded-xl flex items-center justify-center"
                    style={{ background: `${tool.color}18`, border: `1px solid ${tool.color}28` }}
                  >
                    <tool.icon className="w-3 h-3" style={{ color: tool.color }} />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold" style={{ color: "rgba(255,255,255,0.6)" }}>{tool.label}</p>
                    <p className="text-[9px] mt-0.5" style={{ color: "rgba(255,255,255,0.25)" }}>{tool.desc}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
          <p className="text-center text-[10px] text-white/15 mt-4">
            Sign up to access all 13 AI tools
          </p>
        </div>
      </section>

      {/* ── STATS ── */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3, ease }}
        className="px-6 pb-20"
      >
        <div
          className="max-w-3xl mx-auto grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 rounded-2xl overflow-hidden"
          style={{
            border: "1px solid rgba(255,255,255,0.08)",
            background: "rgba(255,255,255,0.02)",
          }}
        >
          {STATS.map((s) => (
            <div key={s.label} className="flex flex-col items-center py-7 px-4 text-center" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <span className="text-3xl font-black text-white tracking-tight">{s.value}</span>
              <span className="text-xs text-white/35 mt-1 font-medium">{s.label}</span>
            </div>
          ))}
        </div>
      </motion.section>

      {/* ── CATEGORIES ── */}
      <section className="px-6 pb-20">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.34, ease }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-black text-white mb-3">Everything you need.</h2>
            <p className="text-white/35 text-base font-light">All 13 tools, organized into 4 categories.</p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CATEGORIES.map((cat, i) => (
              <motion.div
                key={cat.label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.38 + i * 0.07, ease }}
                className="rounded-2xl p-6 border cursor-default transition-all duration-300"
                style={{ background: "rgba(255,255,255,0.025)", borderColor: "rgba(255,255,255,0.07)" }}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.background = cat.glow;
                  el.style.borderColor = `${cat.color}30`;
                  el.style.transform = "scale(1.015)";
                  el.style.boxShadow = `0 16px 40px rgba(0,0,0,0.3), 0 0 0 1px ${cat.color}15`;
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.background = "rgba(255,255,255,0.025)";
                  el.style.borderColor = "rgba(255,255,255,0.07)";
                  el.style.transform = "none";
                  el.style.boxShadow = "none";
                }}
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{ background: `${cat.color}15`, border: `1px solid ${cat.color}30` }}
                    >
                      <cat.icon className="w-4 h-4" style={{ color: cat.color }} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{cat.label}</h3>
                      <p className="text-[11px] text-white/35">{cat.count}</p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {cat.tools.map((tool) => (
                    <span
                      key={tool}
                      className="text-[11px] px-2.5 py-1 rounded-full font-medium"
                      style={{ background: `${cat.color}0e`, border: `1px solid ${cat.color}20`, color: `${cat.color}bb` }}
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HIGHLIGHTS ── */}
      <section className="px-6 pb-24">
        <div className="max-w-4xl mx-auto">
          <div
            className="grid grid-cols-1 sm:grid-cols-3 rounded-2xl overflow-hidden"
            style={{ border: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.02)" }}
          >
            {HIGHLIGHTS.map((h, i) => (
              <div
                key={h.title}
                className="px-8 py-8"
                style={{ borderRight: i < HIGHLIGHTS.length - 1 ? "1px solid rgba(255,255,255,0.06)" : "none" }}
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center mb-5"
                  style={{ background: `${h.color}14`, border: `1px solid ${h.color}28` }}
                >
                  <h.icon className="w-4 h-4" style={{ color: h.color }} />
                </div>
                <h3 className="text-sm font-semibold text-white mb-2">{h.title}</h3>
                <p className="text-xs text-white/35 leading-relaxed">{h.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="px-6 pb-28 text-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55, ease }}
        >
          <h2 className="text-4xl md:text-5xl font-black text-white tracking-[-0.04em] mb-5">
            Start creating today.
          </h2>
          <p className="text-white/35 mb-10 text-base font-light">
            100 free credits. No credit card required.
          </p>
          <button
            onClick={() => setAuthOpen(true)}
            className="inline-flex items-center justify-center gap-2 h-11 px-8 rounded-full font-semibold text-sm text-white transition-all duration-200 cursor-pointer"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", boxShadow: "0 8px 24px rgba(99,102,241,0.4)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 12px 32px rgba(99,102,241,0.55)"; (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 8px 24px rgba(99,102,241,0.4)"; (e.currentTarget as HTMLElement).style.transform = "none"; }}
          >
            Get started free <ArrowRight className="w-4 h-4" />
          </button>
        </motion.div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="px-6 py-8 text-center" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <p className="text-xs text-white/18">Made by Gantavya &amp; Team</p>
      </footer>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
