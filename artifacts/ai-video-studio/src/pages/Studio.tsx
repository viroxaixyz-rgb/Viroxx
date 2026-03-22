import { Link } from "wouter";
import { useAuth } from "@workspace/replit-auth-web";
import { useGetSubscription } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import {
  Video,
  Image,
  Music,
  MessageSquare,
  ArrowUpRight,
  Coins,
  Zap,
  Bot,
  Sparkles,
  Film,
  Palette,
  AudioWaveform,
  ChevronRight,
} from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const CATEGORY_TOOLS: Record<string, Array<{ label: string; href: string }>> = {
  video: [
    { label: "Text to Video", href: "/video/text-to-video" },
    { label: "Image to Video", href: "/video/image-to-video" },
    { label: "Video to Video", href: "/video/video-to-video" },
    { label: "Video Editing", href: "/video/video-editing" },
    { label: "Speech to Video", href: "/video/speech-to-video" },
    { label: "Lip Sync", href: "/video/lip-sync" },
  ],
  image: [
    { label: "Text to Image", href: "/image/text-to-image" },
    { label: "Image to Image", href: "/image/image-to-image" },
    { label: "Image Editing", href: "/image/image-editing" },
  ],
  music: [
    { label: "Text to Music", href: "/music/text-to-music" },
    { label: "Speech to Text", href: "/music/speech-to-text" },
    { label: "Text to Speech", href: "/music/text-to-speech" },
    { label: "Audio to Audio", href: "/music/audio-to-audio" },
  ],
};

interface CategoryCardProps {
  icon: React.ElementType;
  title: string;
  subtitle: string;
  tools: Array<{ label: string; href: string }>;
  accentColor: string;
  glowColor: string;
  primaryHref: string;
  delay?: number;
  large?: boolean;
}

function CategoryCard({
  icon: Icon,
  title,
  subtitle,
  tools,
  accentColor,
  glowColor,
  primaryHref,
  delay = 0,
  large = false,
}: CategoryCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease }}
      className={large ? "col-span-12 lg:col-span-5 row-span-2" : "col-span-12 lg:col-span-7"}
      style={large ? { gridRow: "span 2" } : {}}
    >
      <div
        className="group h-full rounded-3xl border transition-all duration-300 overflow-hidden cursor-pointer"
        style={{
          background: "hsl(0 0% 7%)",
          borderColor: "rgba(255,255,255,0.07)",
          minHeight: large ? "400px" : undefined,
        }}
        onMouseEnter={(e) => {
          const el = e.currentTarget as HTMLElement;
          el.style.background = glowColor;
          el.style.borderColor = `${accentColor}25`;
          el.style.transform = "scale(1.015)";
          el.style.boxShadow = `0 20px 60px rgba(0,0,0,0.4), 0 0 0 1px ${accentColor}12`;
        }}
        onMouseLeave={(e) => {
          const el = e.currentTarget as HTMLElement;
          el.style.background = "hsl(0 0% 7%)";
          el.style.borderColor = "rgba(255,255,255,0.07)";
          el.style.transform = "none";
          el.style.boxShadow = "none";
        }}
      >
        <div className={`relative p-7 flex flex-col ${large ? "h-full" : ""}`}>
          {/* Header row */}
          <div className="flex items-start justify-between mb-6">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center"
              style={{
                background: `${accentColor}14`,
                border: `1px solid ${accentColor}28`,
                boxShadow: `0 0 20px ${accentColor}10`,
              }}
            >
              <Icon className="w-5 h-5" style={{ color: accentColor }} />
            </div>
            <Link href={primaryHref}>
              <span
                className="flex items-center gap-1 text-xs text-white/25 group-hover:text-white/60 transition-colors cursor-pointer px-3 py-1.5 rounded-full"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                Open <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>

          {/* Content */}
          <div className={large ? "mt-auto" : ""}>
            <p
              className="text-[10px] font-semibold uppercase tracking-[0.22em] mb-2"
              style={{ color: `${accentColor}70` }}
            >
              {tools.length} tools available
            </p>
            <h2 className={`font-bold text-white mb-2 leading-tight ${large ? "text-2xl" : "text-xl"}`}>
              {title}
            </h2>
            <p className="text-xs text-white/30 mb-5 leading-relaxed">{subtitle}</p>

            <div className="flex flex-wrap gap-1.5">
              {tools.map((t) => (
                <Link key={t.href} href={t.href}>
                  <span
                    className="block text-[11px] px-3 py-1.5 rounded-full font-medium cursor-pointer transition-all duration-200"
                    style={{
                      background: `${accentColor}0e`,
                      border: `1px solid ${accentColor}20`,
                      color: `${accentColor}cc`,
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = `${accentColor}22`;
                      (e.currentTarget as HTMLElement).style.borderColor = `${accentColor}45`;
                      (e.currentTarget as HTMLElement).style.color = accentColor;
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = `${accentColor}0e`;
                      (e.currentTarget as HTMLElement).style.borderColor = `${accentColor}20`;
                      (e.currentTarget as HTMLElement).style.color = `${accentColor}cc`;
                    }}
                  >
                    {t.label}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function Studio() {
  const { user } = useAuth();
  const { data: subData } = useGetSubscription();
  const credits = subData?.credits ?? null;
  const isPro = subData?.isPro ?? false;
  const firstName = user?.firstName || user?.email?.split("@")[0];

  return (
    <div className="min-h-screen" style={{ background: "hsl(0 0% 4%)" }}>
      <div className="max-w-5xl mx-auto px-8 py-14">

        {/* ── HERO ── */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease }}
          className="mb-14"
        >
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center"
                  style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
                >
                  <Sparkles className="w-3 h-3 text-white" />
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white/30">
                  Virox AI Studio
                </p>
              </div>
              <h1 className="text-5xl md:text-6xl font-black tracking-[-0.04em] leading-[1.02] text-white">
                {firstName ? (
                  <>
                    Good to see you,
                    <br />
                    <span
                      className="bg-clip-text text-transparent"
                      style={{ backgroundImage: "linear-gradient(135deg, #fff 30%, rgba(255,255,255,0.5))" }}
                    >
                      {firstName}.
                    </span>
                  </>
                ) : (
                  "Let's create."
                )}
              </h1>
              <p className="text-sm text-white/25 mt-4 font-light">
                13 AI-powered tools · 4 categories · one studio
              </p>
            </div>

            {credits !== null && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.15, ease }}
              >
                {isPro ? (
                  <div
                    className="flex items-center gap-2.5 px-5 py-3 rounded-full"
                    style={{
                      background: "rgba(99,102,241,0.1)",
                      border: "1px solid rgba(99,102,241,0.25)",
                      boxShadow: "0 0 20px rgba(99,102,241,0.1)",
                    }}
                  >
                    <Zap className="w-4 h-4 text-indigo-400" />
                    <span className="text-sm font-semibold text-white/80">Pro Plan</span>
                    <span className="text-xs text-white/30">Unlimited</span>
                  </div>
                ) : (
                  <Link href="/billing">
                    <div
                      className="flex items-center gap-2.5 px-5 py-3 rounded-full cursor-pointer transition-all duration-200"
                      style={{
                        background: "rgba(234,179,8,0.06)",
                        border: "1px solid rgba(234,179,8,0.2)",
                      }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLElement).style.background = "rgba(234,179,8,0.1)";
                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(234,179,8,0.35)";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLElement).style.background = "rgba(234,179,8,0.06)";
                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(234,179,8,0.2)";
                      }}
                    >
                      <Coins className="w-4 h-4 text-yellow-400/70" />
                      <span className="text-2xl font-black text-white leading-none">{credits.toLocaleString()}</span>
                      <span className="text-xs text-white/30">credits</span>
                    </div>
                  </Link>
                )}
              </motion.div>
            )}
          </div>
        </motion.div>

        {/* ── QUICK ACCESS ROW ── */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease }}
          className="mb-10"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/20 mb-3">Jump right in</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { icon: Film, label: "Text to Video", href: "/video/text-to-video", color: "#3b82f6", cost: "20 credits" },
              { icon: Palette, label: "Text to Image", href: "/image/text-to-image", color: "#a855f7", cost: "5 credits" },
              { icon: AudioWaveform, label: "Text to Music", href: "/music/text-to-music", color: "#10b981", cost: "5 credits" },
              { icon: Bot, label: "Rari Chat", href: "/chat", color: "#f59e0b", cost: "Free" },
            ].map((item) => (
              <Link key={item.href} href={item.href}>
                <div
                  className="flex items-center gap-3 px-4 py-3 rounded-2xl cursor-pointer transition-all duration-200"
                  style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
                  onMouseEnter={(e) => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.background = `${item.color}10`;
                    el.style.borderColor = `${item.color}30`;
                    el.style.transform = "translateY(-1px)";
                  }}
                  onMouseLeave={(e) => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.background = "rgba(255,255,255,0.03)";
                    el.style.borderColor = "rgba(255,255,255,0.07)";
                    el.style.transform = "none";
                  }}
                >
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: `${item.color}14`, border: `1px solid ${item.color}25` }}
                  >
                    <item.icon className="w-3.5 h-3.5" style={{ color: item.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-white/70 truncate">{item.label}</p>
                    <p className="text-[10px] text-white/25">{item.cost}</p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-white/15 shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        </motion.div>

        {/* ── BENTO GRID ── */}
        <div className="grid grid-cols-12 gap-3">

          {/* Video — tall left */}
          <CategoryCard
            icon={Video}
            title="Video Generation"
            subtitle="Text to video, image to video, speech sync, editing and more."
            tools={CATEGORY_TOOLS.video}
            accentColor="#3b82f6"
            glowColor="rgba(59,130,246,0.06)"
            primaryHref="/video/text-to-video"
            delay={0.1}
            large
          />

          {/* Image — top right */}
          <CategoryCard
            icon={Image}
            title="Image Generation"
            subtitle="Generate, transform and edit images with AI."
            tools={CATEGORY_TOOLS.image}
            accentColor="#a855f7"
            glowColor="rgba(168,85,247,0.06)"
            primaryHref="/image/text-to-image"
            delay={0.18}
          />

          {/* Music — bottom right */}
          <CategoryCard
            icon={Music}
            title="Music & Audio"
            subtitle="Create music, transcribe audio and convert speech."
            tools={CATEGORY_TOOLS.music}
            accentColor="#10b981"
            glowColor="rgba(16,185,129,0.06)"
            primaryHref="/music/text-to-music"
            delay={0.26}
          />

          {/* Chat — full width strip */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.34, ease }}
            className="col-span-12"
          >
            <Link href="/chat">
              <div
                className="group rounded-3xl border transition-all duration-300 cursor-pointer"
                style={{
                  background: "hsl(0 0% 7%)",
                  borderColor: "rgba(255,255,255,0.07)",
                }}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.background = "rgba(245,158,11,0.05)";
                  el.style.borderColor = "rgba(245,158,11,0.2)";
                  el.style.transform = "scale(1.01)";
                  el.style.boxShadow = "0 12px 40px rgba(0,0,0,0.3)";
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.background = "hsl(0 0% 7%)";
                  el.style.borderColor = "rgba(255,255,255,0.07)";
                  el.style.transform = "none";
                  el.style.boxShadow = "none";
                }}
              >
                <div className="px-7 py-5 flex items-center gap-5">
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.25)" }}
                  >
                    <Bot className="w-5 h-5 text-amber-400/80" />
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <h2 className="text-base font-bold text-white">AI Chat — Rari</h2>
                      <span
                        className="text-[9px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-widest"
                        style={{
                          background: "rgba(16,185,129,0.08)",
                          border: "1px solid rgba(52,211,153,0.2)",
                          color: "#6ee7b7",
                        }}
                      >
                        Free
                      </span>
                    </div>
                    <p className="text-xs text-white/30">
                      Chat with Rari, your intelligent AI assistant. Always on, always free.
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white/40 group-hover:text-white/70 transition-all duration-200"
                    style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                  >
                    Chat now <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>
        </div>

        {/* Footer */}
        <div className="mt-16 pt-8 text-center" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
          <p className="text-[10px] text-white/15 tracking-wide">Made by Gantavya &amp; Team</p>
        </div>
      </div>
    </div>
  );
}
