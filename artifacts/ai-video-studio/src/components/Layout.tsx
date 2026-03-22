import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@workspace/replit-auth-web";
import { AuthModal } from "@/components/AuthModal";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useGetSubscription } from "@workspace/api-client-react";
import { useLanguage, LANGUAGES, type Language } from "@/context/LanguageContext";
import {
  Video,
  Image,
  Music,
  MessageSquare,
  LogOut,
  Loader2,
  ChevronDown,
  Layers,
  Scissors,
  Mic,
  Smile,
  Type,
  PenLine,
  Volume2,
  Wand2,
  AudioWaveform,
  RefreshCw,
  MessageCircle,
  FolderOpen,
  Coins,
  Sparkles,
  Tag,
  CreditCard,
  BarChart2,
  Settings,
  Globe,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const NAV_CATEGORIES = [
  {
    id: "video",
    label: "Video",
    icon: Video,
    color: "#3b82f6",
    glow: "rgba(59,130,246,0.12)",
    tools: [
      { href: "/video/text-to-video", label: "Text to Video", icon: Type, costKey: "text-to-video" },
      { href: "/video/image-to-video", label: "Image to Video", icon: Image, costKey: "image-to-video" },
      { href: "/video/video-to-video", label: "Video to Video", icon: RefreshCw, costKey: "video-to-video" },
      { href: "/video/video-editing", label: "Video Editing", icon: Scissors, costKey: "video-editing" },
      { href: "/video/speech-to-video", label: "Speech to Video", icon: Mic, costKey: "speech-to-video" },
      { href: "/video/lip-sync", label: "Lip Sync", icon: Smile, costKey: "lip-sync" },
    ],
  },
  {
    id: "image",
    label: "Image",
    icon: Image,
    color: "#a855f7",
    glow: "rgba(168,85,247,0.12)",
    tools: [
      { href: "/image/text-to-image", label: "Text to Image", icon: Wand2, costKey: "text-to-image" },
      { href: "/image/image-to-image", label: "Image to Image", icon: Layers, costKey: "image-to-image" },
      { href: "/image/image-editing", label: "Image Editing", icon: PenLine, costKey: "image-editing" },
    ],
  },
  {
    id: "music",
    label: "Music & Audio",
    icon: Music,
    color: "#10b981",
    glow: "rgba(16,185,129,0.12)",
    tools: [
      { href: "/music/text-to-music", label: "Text to Music", icon: Music, costKey: "text-to-music" },
      { href: "/music/speech-to-text", label: "Speech to Text", icon: Mic, costKey: "speech-to-text" },
      { href: "/music/text-to-speech", label: "Text to Speech", icon: Volume2, costKey: "text-to-speech" },
      { href: "/music/audio-to-audio", label: "Audio to Audio", icon: AudioWaveform, costKey: "audio-effects" },
    ],
  },
  {
    id: "chat",
    label: "Chat",
    icon: MessageSquare,
    color: "#f59e0b",
    glow: "rgba(245,158,11,0.12)",
    tools: [
      { href: "/chat", label: "Rari AI Chat", icon: MessageCircle, costKey: "ai-chat" },
    ],
  },
];

const EXPLORE_LINKS = [
  { href: "/models", label: "nav.models", icon: Sparkles, defaultLabel: "Models Market" },
  { href: "/pricing", label: "nav.pricing", icon: Tag, defaultLabel: "Pricing" },
  { href: "/billing", label: "nav.billing", icon: CreditCard, defaultLabel: "Billing" },
  { href: "/usage", label: "nav.usage", icon: BarChart2, defaultLabel: "Usage" },
  { href: "/settings", label: "nav.settings", icon: Settings, defaultLabel: "Settings" },
];

function NavSidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { data: subData } = useGetSubscription();
  const { language, setLanguage, t } = useLanguage();
  const credits = subData?.credits ?? null;
  const isPro = subData?.isPro ?? false;
  const toolCosts = subData?.toolCosts ?? {};

  const [openCats, setOpenCats] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    NAV_CATEGORIES.forEach((cat) => {
      init[cat.id] = cat.tools.some((t) => location.startsWith(t.href)) || cat.id === "video";
    });
    return init;
  });
  const [langOpen, setLangOpen] = useState(false);
  const toggle = (id: string) => setOpenCats((prev) => ({ ...prev, [id]: !prev[id] }));
  const selectedLang = LANGUAGES.find((l) => l.code === language);

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 bottom-0 w-60 flex flex-col z-40 overflow-y-auto transition-transform duration-300 ease-in-out",
        collapsed ? "-translate-x-full" : "translate-x-0"
      )}
      style={{
        background: "hsl(0 0% 5%)",
        borderRight: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      {/* Logo */}
      <div className="h-14 flex items-center justify-between px-4 shrink-0">
        <Link href="/studio" className="flex items-center gap-2.5">
          <div
            className="w-7 h-7 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", boxShadow: "0 4px 12px rgba(99,102,241,0.4)" }}
          >
            <img src="/favicon.png" alt="Virox AI" className="w-4 h-4 rounded-lg" />
          </div>
          <span className="font-bold text-sm tracking-tight text-white">Virox AI</span>
        </Link>
        <button
          onClick={onToggle}
          className="text-white/25 hover:text-white/60 transition-colors p-1.5 rounded-lg hover:bg-white/5"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-2">
        {NAV_CATEGORIES.map((cat) => {
          const isCatActive = cat.tools.some((t) => location.startsWith(t.href));
          const isOpen = openCats[cat.id];

          return (
            <div key={cat.id} className="mb-0.5">
              <button
                onClick={() => toggle(cat.id)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200"
                style={{
                  color: isCatActive ? "#fff" : "rgba(255,255,255,0.4)",
                  background: isCatActive ? `${cat.glow}` : "transparent",
                }}
                onMouseEnter={(e) => {
                  if (!isCatActive) {
                    (e.currentTarget as HTMLElement).style.background = cat.glow;
                    (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.75)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isCatActive) {
                    (e.currentTarget as HTMLElement).style.background = "transparent";
                    (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.4)";
                  }
                }}
              >
                <div className="flex items-center gap-2">
                  <cat.icon
                    className="w-3.5 h-3.5 shrink-0 transition-colors"
                    style={{ color: isCatActive ? cat.color : undefined }}
                  />
                  <span>{cat.label}</span>
                </div>
                <ChevronDown
                  className={cn(
                    "w-3 h-3 transition-transform text-white/25",
                    isOpen ? "rotate-180" : ""
                  )}
                />
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="ml-1 mt-0.5 mb-1 space-y-px">
                      {cat.tools.map((tool) => {
                        const isActive = location === tool.href;
                        const cost = !isPro && toolCosts[tool.costKey] !== undefined ? toolCosts[tool.costKey] : null;
                        return (
                          <Link key={tool.href} href={tool.href}>
                            <span
                              className="flex items-center gap-2 py-1.5 rounded-lg text-xs transition-all duration-150 cursor-pointer relative overflow-hidden"
                              style={{
                                paddingLeft: isActive ? "10px" : "10px",
                                paddingRight: "10px",
                                background: isActive ? `${cat.color}10` : "transparent",
                                borderLeft: isActive ? `2px solid ${cat.color}` : "2px solid transparent",
                                color: isActive ? "#fff" : "rgba(255,255,255,0.38)",
                                fontWeight: isActive ? 600 : 400,
                              }}
                              onMouseEnter={(e) => {
                                if (!isActive) {
                                  (e.currentTarget as HTMLElement).style.background = cat.glow;
                                  (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.75)";
                                  (e.currentTarget as HTMLElement).style.borderLeftColor = `${cat.color}50`;
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!isActive) {
                                  (e.currentTarget as HTMLElement).style.background = "transparent";
                                  (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.38)";
                                  (e.currentTarget as HTMLElement).style.borderLeftColor = "transparent";
                                }
                              }}
                            >
                              <tool.icon
                                className="w-3 h-3 shrink-0"
                                style={{ color: isActive ? cat.color : undefined }}
                              />
                              <span className="flex-1 truncate">{tool.label}</span>
                              {cost !== null && (
                                <span className="flex items-center gap-0.5 shrink-0">
                                  <Coins className="w-2 h-2 text-yellow-400/60" />
                                  <span className="text-[9px] font-semibold text-yellow-400/60">{cost}</span>
                                </span>
                              )}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        {/* Explore */}
        <div className="pt-3 mt-2" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-white/22">
            Explore
          </p>
          {EXPLORE_LINKS.map((link) => {
            const Icon = link.icon;
            const isActive = location === link.href;
            return (
              <Link key={link.href} href={link.href}>
                <span
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-all duration-150 cursor-pointer mb-px"
                  style={{
                    background: isActive ? "rgba(255,255,255,0.08)" : "transparent",
                    border: isActive ? "1px solid rgba(255,255,255,0.1)" : "1px solid transparent",
                    color: isActive ? "#fff" : "rgba(255,255,255,0.38)",
                    fontWeight: isActive ? 600 : 400,
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)";
                      (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.7)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLElement).style.background = "transparent";
                      (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.38)";
                    }
                  }}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  {t(link.label) || link.defaultLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Credits / Pro */}
      <div className="px-2 py-2 shrink-0">
        {!isPro && credits !== null && (
          <Link href="/billing">
            <div
              className="mx-1 mb-1 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-200"
              style={{ background: "rgba(234,179,8,0.06)", border: "1px solid rgba(234,179,8,0.15)" }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = "rgba(234,179,8,0.1)";
                (e.currentTarget as HTMLElement).style.borderColor = "rgba(234,179,8,0.25)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = "rgba(234,179,8,0.06)";
                (e.currentTarget as HTMLElement).style.borderColor = "rgba(234,179,8,0.15)";
              }}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Coins className="w-3 h-3 text-yellow-400" />
                  <span className="text-[10px] font-semibold text-yellow-400">{t("credits.label") || "Credits"}</span>
                </div>
                <span className="text-[10px] font-bold text-white">{credits.toLocaleString()}</span>
              </div>
              <div className="w-full h-0.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, (credits / 100) * 100)}%`, background: "linear-gradient(90deg, #f59e0b, #fbbf24)" }}
                />
              </div>
              <p className="text-[9px] text-white/30 mt-1.5">{t("credits.getMore") || "Get more credits →"}</p>
            </div>
          </Link>
        )}
        {isPro && (
          <div
            className="mx-1 mb-1 px-3 py-2 rounded-xl"
            style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)" }}
          >
            <div className="flex items-center gap-1.5">
              <Zap className="w-3 h-3 text-indigo-400" />
              <span className="text-[10px] font-semibold text-indigo-300">{t("credits.unlimited") || "Pro — Unlimited"}</span>
            </div>
          </div>
        )}
        <Link href="/projects">
          <span
            className={cn(
              "flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-all duration-150 cursor-pointer",
              location === "/projects" ? "bg-white/8 text-white font-semibold" : "text-white/38 hover:text-white/70 hover:bg-white/5"
            )}
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0" />
            {t("nav.projects") || "My Projects"}
          </span>
        </Link>
        <Link href="/upgrade">
          <span
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-all duration-150"
            style={{
              color: location === "/upgrade" ? "#fff" : "rgba(168,85,247,0.7)",
              background: location === "/upgrade" ? "rgba(168,85,247,0.12)" : "transparent",
              fontWeight: location === "/upgrade" ? 600 : 400,
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = "rgba(168,85,247,0.1)";
              (e.currentTarget as HTMLElement).style.color = "rgba(168,85,247,1)";
            }}
            onMouseLeave={(e) => {
              if (location !== "/upgrade") {
                (e.currentTarget as HTMLElement).style.background = "transparent";
                (e.currentTarget as HTMLElement).style.color = "rgba(168,85,247,0.7)";
              }
            }}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            {isPro ? (t("nav.manage") || "Manage Plan") : (t("nav.upgrade") || "Get Credits & Pro")}
          </span>
        </Link>
      </div>

      {/* User */}
      <div className="px-3 py-3 shrink-0" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-2.5 px-1 py-1 mb-2">
          <Avatar className="w-7 h-7 shrink-0">
            <AvatarImage src={user?.profileImageUrl || undefined} />
            <AvatarFallback
              className="text-xs font-semibold text-white"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
            >
              {user?.firstName?.charAt(0) || "U"}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold truncate text-white/80">
              {user?.firstName || "Creator"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => logout()}
            className="w-6 h-6 text-white/25 hover:text-white/60 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </Button>
        </div>

        {/* Language */}
        <div className="relative">
          <button
            onClick={() => setLangOpen(!langOpen)}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-white/30 hover:text-white/55 hover:bg-white/5 transition-colors"
          >
            <Globe className="w-3 h-3 shrink-0" />
            <span className="flex-1 text-left">{selectedLang?.flag} {selectedLang?.label}</span>
            <ChevronDown className={cn("w-3 h-3 transition-transform", langOpen && "rotate-180")} />
          </button>

          <AnimatePresence>
            {langOpen && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.15 }}
                className="absolute bottom-full left-0 right-0 mb-1 rounded-xl overflow-hidden z-50"
                style={{ border: "1px solid rgba(255,255,255,0.1)", background: "hsl(0 0% 8%)", boxShadow: "0 16px 48px rgba(0,0,0,0.5)" }}
              >
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => { setLanguage(lang.code as Language); setLangOpen(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-white/5 transition-colors text-left"
                  >
                    <span className="text-sm">{lang.flag}</span>
                    <span className="flex-1 text-white/70">{lang.label}</span>
                    {lang.code === language && <Check className="w-3 h-3 text-white/50" />}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="px-4 py-2.5 shrink-0">
        <p className="text-[9px] text-white/12 text-center tracking-wide">Made by Gantavya &amp; Team</p>
      </div>
    </aside>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { isAuthenticated, isLoading } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const isLanding = location === "/";

  if (isLanding && !isAuthenticated) {
    return (
      <>
        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
        <div
          className="min-h-screen flex flex-col relative"
          style={{ background: "hsl(0 0% 4%)" }}
        >
          {/* Landing navbar */}
          <div
            className="fixed top-0 left-0 right-0 z-50 h-14 flex items-center justify-between px-6"
            style={{
              background: "rgba(10,10,10,0.8)",
              borderBottom: "1px solid rgba(255,255,255,0.06)",
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
            }}
          >
            <Link href="/" className="flex items-center gap-2.5">
              <div
                className="w-7 h-7 rounded-xl flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", boxShadow: "0 4px 12px rgba(99,102,241,0.4)" }}
              >
                <img src="/favicon.png" alt="Virox AI" className="w-4 h-4 rounded-lg" />
              </div>
              <span className="font-bold text-sm tracking-tight text-white">Virox AI</span>
            </Link>
            <div className="flex items-center gap-2">
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-white/30" />
              ) : (
                <>
                  <button
                    onClick={() => setAuthOpen(true)}
                    className="h-8 px-4 text-sm rounded-full text-white/50 hover:text-white font-medium transition-colors"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => setAuthOpen(true)}
                    className="h-8 px-5 text-sm rounded-full font-semibold transition-all"
                    style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff", boxShadow: "0 4px 16px rgba(99,102,241,0.35)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 6px 24px rgba(99,102,241,0.5)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 16px rgba(99,102,241,0.35)"; }}
                  >
                    Get Started
                  </button>
                </>
              )}
            </div>
          </div>
          <main className="flex-1 pt-14">{children}</main>
        </div>
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
        <div className="min-h-screen flex flex-col" style={{ background: "hsl(0 0% 4%)" }}>
          <main className="flex-1">{children}</main>
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen flex" style={{ background: "hsl(0 0% 4%)" }}>
      <NavSidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((v) => !v)}
      />

      {sidebarCollapsed && (
        <button
          onClick={() => setSidebarCollapsed(false)}
          className="fixed left-0 top-1/2 -translate-y-1/2 z-50 flex items-center justify-center w-5 h-12 rounded-r-xl text-white/25 hover:text-white/60 hover:bg-white/4 transition-colors"
          style={{ background: "hsl(0 0% 5%)", border: "1px solid rgba(255,255,255,0.08)", borderLeft: "none" }}
          title="Open sidebar"
        >
          <PanelLeftOpen className="w-3 h-3" />
        </button>
      )}

      <main
        className={cn(
          "flex-1 min-h-screen transition-all duration-300 ease-in-out",
          sidebarCollapsed ? "ml-0" : "ml-60"
        )}
      >
        {children}
      </main>
    </div>
  );
}
