import { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Coins, Video, Image, Music, MessageSquare, ArrowRight, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ALL_MODELS = [
  {
    id: "text-to-video",
    category: "video",
    label: "Text to Video",
    href: "/video/text-to-video",
    cost: 20,
    icon: Video,
    badge: "Runway Gen4.5",
    color: "from-violet-500/20 to-purple-500/10",
    border: "border-violet-500/20",
    description: "Turn any text prompt into a cinematic video. Choose format, tone, and AI voice.",
    tags: ["Script AI", "Voiceover", "Cinematic"],
  },
  {
    id: "image-to-video",
    category: "video",
    label: "Image to Video",
    href: "/video/image-to-video",
    cost: 15,
    icon: Video,
    badge: "Runway Gen4 Turbo",
    color: "from-blue-500/20 to-cyan-500/10",
    border: "border-blue-500/20",
    description: "Animate any image into a smooth 5-second video with camera motion.",
    tags: ["Animate", "Camera Motion", "5s Video"],
  },
  {
    id: "video-to-video",
    category: "video",
    label: "Video to Video",
    href: "/video/video-to-video",
    cost: 10,
    icon: Video,
    badge: "Kie.ai",
    color: "from-indigo-500/20 to-blue-500/10",
    border: "border-indigo-500/20",
    description: "Transform an existing video by applying a new style or prompt.",
    tags: ["Style Transfer", "Restyle"],
  },
  {
    id: "speech-to-video",
    category: "video",
    label: "Speech to Video",
    href: "/video/speech-to-video",
    cost: 10,
    icon: Video,
    badge: "ElevenLabs + Runway",
    color: "from-pink-500/20 to-rose-500/10",
    border: "border-pink-500/20",
    description: "Record or upload speech, then auto-generate a matching video.",
    tags: ["Speech", "Auto-video", "Sync"],
  },
  {
    id: "lip-sync",
    category: "video",
    label: "Lip Sync",
    href: "/video/lip-sync",
    cost: 10,
    icon: Video,
    badge: "Kie.ai",
    color: "from-orange-500/20 to-amber-500/10",
    border: "border-orange-500/20",
    description: "Upload a video and audio to automatically sync lips to any voice.",
    tags: ["Lip Sync", "Dubbing", "Avatar"],
  },
  {
    id: "video-editing",
    category: "video",
    label: "Video Editing",
    href: "/video/video-editing",
    cost: 5,
    icon: Video,
    badge: "Kie.ai",
    color: "from-teal-500/20 to-green-500/10",
    border: "border-teal-500/20",
    description: "Edit, trim, and enhance videos with AI-powered tools.",
    tags: ["Trim", "Enhance", "Effects"],
  },
  {
    id: "text-to-image",
    category: "image",
    label: "Text to Image",
    href: "/image/text-to-image",
    cost: 5,
    icon: Image,
    badge: "FLUX-2 Flex",
    color: "from-emerald-500/20 to-green-500/10",
    border: "border-emerald-500/20",
    description: "Generate stunning images from text prompts using state-of-the-art diffusion.",
    tags: ["FLUX", "HD", "Photorealistic"],
  },
  {
    id: "image-to-image",
    category: "image",
    label: "Image to Image",
    href: "/image/image-to-image",
    cost: 5,
    icon: Image,
    badge: "Kie.ai",
    color: "from-lime-500/20 to-yellow-500/10",
    border: "border-lime-500/20",
    description: "Transform any image using a text prompt — style, scene, or content changes.",
    tags: ["Transform", "Style", "Img2Img"],
  },
  {
    id: "image-editing",
    category: "image",
    label: "Image Editing",
    href: "/image/image-editing",
    cost: 5,
    icon: Image,
    badge: "Kie.ai",
    color: "from-yellow-500/20 to-orange-500/10",
    border: "border-yellow-500/20",
    description: "Inpaint, remove backgrounds, or modify specific regions of any image.",
    tags: ["Inpaint", "Remove BG", "Edit"],
  },
  {
    id: "text-to-music",
    category: "music",
    label: "Text to Music",
    href: "/music/text-to-music",
    cost: 5,
    icon: Music,
    badge: "Kie.ai",
    color: "from-fuchsia-500/20 to-pink-500/10",
    border: "border-fuchsia-500/20",
    description: "Generate original music tracks from text descriptions of mood and style.",
    tags: ["Original", "Mood", "Instrumental"],
  },
  {
    id: "text-to-speech",
    category: "music",
    label: "Text to Speech",
    href: "/music/text-to-speech",
    cost: 3,
    icon: Music,
    badge: "ElevenLabs",
    color: "from-rose-500/20 to-red-500/10",
    border: "border-rose-500/20",
    description: "Convert text into natural-sounding speech using ElevenLabs premium voices.",
    tags: ["ElevenLabs", "Voices", "TTS"],
  },
  {
    id: "audio-effects",
    category: "music",
    label: "Audio to Audio",
    href: "/music/audio-to-audio",
    cost: 3,
    icon: Music,
    badge: "ElevenLabs",
    color: "from-red-500/20 to-orange-500/10",
    border: "border-red-500/20",
    description: "Transform audio with AI effects — voice changer, noise removal, and more.",
    tags: ["Effects", "Voice Change", "Enhance"],
  },
  {
    id: "speech-to-text",
    category: "music",
    label: "Speech to Text",
    href: "/music/speech-to-text",
    cost: 2,
    icon: Music,
    badge: "ElevenLabs",
    color: "from-orange-500/20 to-yellow-500/10",
    border: "border-orange-500/20",
    description: "Transcribe any audio file or recording with high accuracy.",
    tags: ["Transcribe", "Subtitles", "STT"],
  },
  {
    id: "ai-chat",
    category: "chat",
    label: "AI Chat",
    href: "/chat",
    cost: 0,
    icon: MessageSquare,
    badge: "Rari · Free",
    color: "from-sky-500/20 to-blue-500/10",
    border: "border-sky-500/20",
    description: "Chat with Rari, your AI studio assistant, for creative writing, scripts, ideas, and more — completely free.",
    tags: ["Rari", "Creative", "Free"],
  },
];

const CATEGORIES = [
  { id: "all", label: "All Tools" },
  { id: "video", label: "Video" },
  { id: "image", label: "Image" },
  { id: "music", label: "Music" },
  { id: "chat", label: "Chat" },
];

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  video: Video,
  image: Image,
  music: Music,
  chat: MessageSquare,
};

export default function ModelMarket() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [, navigate] = useLocation();

  const filtered = activeCategory === "all"
    ? ALL_MODELS
    : ALL_MODELS.filter((m) => m.category === activeCategory);

  return (
    <div className="px-8 py-8 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center gap-2.5 mb-2">
          <Sparkles className="w-5 h-5 text-white" />
          <h1 className="text-xl font-semibold">Models Market</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {ALL_MODELS.length} AI-powered tools across {CATEGORIES.length - 1} categories — all in one studio.
        </p>
      </div>

      <div className="flex items-center gap-2 mb-8 flex-wrap">
        {CATEGORIES.map((cat) => {
          const Icon = cat.id !== "all" ? CATEGORY_ICONS[cat.id] : null;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all",
                activeCategory === cat.id
                  ? "bg-white text-black border-white"
                  : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:border-white/30"
              )}
            >
              {Icon && <Icon className="w-3 h-3" />}
              {cat.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((model, i) => {
          const Icon = model.icon;
          return (
            <motion.div
              key={model.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className={cn(
                "group relative rounded-xl border p-5 flex flex-col gap-3 cursor-pointer transition-all hover:border-white/30 hover:bg-white/5",
                `bg-gradient-to-br ${model.color} ${model.border}`
              )}
              onClick={() => navigate(model.href)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{model.label}</p>
                    <p className="text-[10px] text-muted-foreground">{model.badge}</p>
                  </div>
                </div>
                {model.cost === 0 ? (
                  <div className="flex items-center gap-1 bg-green-400/10 border border-green-400/20 rounded-full px-2 py-1">
                    <Zap className="w-2.5 h-2.5 text-green-400" />
                    <span className="text-[10px] font-bold text-green-400">Free</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 bg-black/30 border border-white/10 rounded-full px-2 py-1">
                    <Coins className="w-2.5 h-2.5 text-yellow-400" />
                    <span className="text-[10px] font-bold text-yellow-400">{model.cost}</span>
                  </div>
                )}
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed">{model.description}</p>

              <div className="flex items-center gap-1.5 flex-wrap">
                {model.tags.map((tag) => (
                  <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/5 border border-white/10 text-muted-foreground">
                    {tag}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-end pt-1">
                <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors flex items-center gap-1">
                  Use Tool <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
