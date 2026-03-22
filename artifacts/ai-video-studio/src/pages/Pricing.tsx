import { motion } from "framer-motion";
import { Coins, Video, Image, Music, MessageSquare, Zap, Check } from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const PRICING_CATEGORIES = [
  {
    id: "video",
    label: "Video Generation",
    icon: Video,
    color: "#3b82f6",
    tools: [
      { label: "Text to Video", cost: 20, note: "Runway Gen4.5, full script + voice" },
      { label: "Image to Video", cost: 15, note: "Runway Gen4 Turbo, 5s clip" },
      { label: "Video to Video", cost: 10, note: "Style transfer with AI filters" },
      { label: "Speech to Video", cost: 10, note: "Auto-match video to speech" },
      { label: "Lip Sync", cost: 10, note: "Sync any audio to video" },
      { label: "Video Editing", cost: 5, note: "AI trim & effects" },
    ],
  },
  {
    id: "image",
    label: "Image Generation",
    icon: Image,
    color: "#a855f7",
    tools: [
      { label: "Text to Image", cost: 5, note: "FLUX-2 Flex, photorealistic" },
      { label: "Image to Image", cost: 5, note: "Transform with prompt" },
      { label: "Image Editing", cost: 5, note: "Inpaint, remove BG" },
    ],
  },
  {
    id: "music",
    label: "Music & Audio",
    icon: Music,
    color: "#10b981",
    tools: [
      { label: "Text to Music", cost: 5, note: "Original tracks from prompts" },
      { label: "Text to Speech", cost: 3, note: "ElevenLabs premium voices" },
      { label: "Audio to Audio", cost: 3, note: "Voice change & enhancement" },
      { label: "Speech to Text", cost: 2, note: "High-accuracy transcription" },
    ],
  },
  {
    id: "chat",
    label: "AI Chat",
    icon: MessageSquare,
    color: "#f59e0b",
    tools: [
      { label: "AI Chat (Rari)", cost: null, note: "Your AI studio assistant — completely free" },
    ],
  },
];

const FREE_PERKS = [
  "100 free welcome credits",
  "All 13 tools accessible",
  "Credits never expire",
  "Buy more credits anytime",
];

const PRO_PERKS = [
  "Unlimited usage — all 13 tools",
  "No credit deductions ever",
  "Priority rendering queue",
  "No watermark on videos",
  "Premium ElevenLabs voices",
];

export default function Pricing() {
  return (
    <div className="min-h-screen px-8 py-12 max-w-4xl" style={{ background: "hsl(0 0% 4%)" }}>
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease }}
        className="mb-12"
      >
        <h1 className="text-4xl font-black text-white tracking-[-0.03em] mb-3">Pricing</h1>
        <p className="text-white/40 text-sm font-light leading-relaxed">
          Pay-as-you-go with credits, or go Pro for unlimited access to everything.
        </p>
      </motion.div>

      {/* Plans */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-14">
        {/* Free */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.06, ease }}
          className="rounded-2xl border border-white/8 p-7 flex flex-col"
          style={{ background: "rgba(255,255,255,0.02)" }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/30 mb-5">Free with Credits</p>
          <div className="flex items-baseline gap-1.5 mb-7">
            <span className="text-5xl font-black text-white tracking-tight">$0</span>
            <span className="text-sm text-white/30 mb-1">to start</span>
          </div>
          <ul className="space-y-3 flex-1 mb-7">
            {FREE_PERKS.map((f) => (
              <li key={f} className="flex items-center gap-2.5 text-sm text-white/50">
                <Check className="w-3.5 h-3.5 text-white/25 shrink-0" />
                {f}
              </li>
            ))}
          </ul>
          <div className="pt-5 border-t border-white/8">
            <div className="flex items-center gap-2">
              <Coins className="w-3.5 h-3.5 text-yellow-400/70" />
              <span className="text-xs text-white/30">Credit packs from <span className="text-white/70 font-semibold">$4</span></span>
            </div>
          </div>
        </motion.div>

        {/* Pro */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.12, ease }}
          className="rounded-2xl p-7 flex flex-col bg-white"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-black/40 mb-5">Pro — Unlimited</p>
          <div className="flex items-baseline gap-1.5 mb-7">
            <span className="text-5xl font-black text-black tracking-tight">$29</span>
            <span className="text-sm text-black/40 mb-1">/ month</span>
          </div>
          <ul className="space-y-3 flex-1 mb-7">
            {PRO_PERKS.map((f) => (
              <li key={f} className="flex items-center gap-2.5 text-sm text-black/70">
                <Zap className="w-3.5 h-3.5 text-black/40 shrink-0" />
                {f}
              </li>
            ))}
          </ul>
          <div className="pt-5 border-t border-black/10">
            <p className="text-xs text-black/35 text-center">Best for teams and heavy users</p>
          </div>
        </motion.div>
      </div>

      {/* Credit Costs */}
      <div>
        <h2 className="text-base font-bold text-white mb-6">Credit cost per tool</h2>
        <div className="space-y-8">
          {PRICING_CATEGORIES.map((cat, ci) => {
            const Icon = cat.icon;
            return (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: ci * 0.07, ease }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <Icon className="w-3.5 h-3.5" style={{ color: cat.color }} />
                  <span className="text-xs font-semibold text-white/50">{cat.label}</span>
                </div>
                <div className="rounded-2xl border border-white/7 overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-white/6">
                        <th className="text-left text-[10px] text-white/25 font-semibold uppercase tracking-wider px-5 py-3">Tool</th>
                        <th className="text-left text-[10px] text-white/25 font-semibold uppercase tracking-wider px-5 py-3">Description</th>
                        <th className="text-right text-[10px] text-white/25 font-semibold uppercase tracking-wider px-5 py-3">Credits</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cat.tools.map((tool, ti) => (
                        <tr
                          key={tool.label}
                          className="border-b border-white/5 last:border-0"
                          style={{ background: ti % 2 === 1 ? "rgba(255,255,255,0.01)" : "transparent" }}
                        >
                          <td className="px-5 py-3.5 text-sm font-medium text-white/80">{tool.label}</td>
                          <td className="px-5 py-3.5 text-xs text-white/30">{tool.note}</td>
                          <td className="px-5 py-3.5 text-right">
                            {tool.cost === null ? (
                              <span className="inline-flex items-center gap-1">
                                <span className="text-xs font-semibold text-emerald-400/80">Free</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Coins className="w-3 h-3 text-yellow-400/60" />
                                <span className="text-sm font-bold text-white/70">{tool.cost}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-16 pt-8 border-t border-white/5 text-center">
        <p className="text-[10px] text-white/15 tracking-wide">Made by Gantavya &amp; Team</p>
      </div>
    </div>
  );
}
