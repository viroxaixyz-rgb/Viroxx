import { useState } from "react";
import { useLocation } from "wouter";
import {
  useCreateVideo,
  useListVoices,
  useGetVideoStatus,
  getGetVideoStatusQueryKey,
  useGetSubscription,
} from "@workspace/api-client-react";
import { Switch } from "@/components/ui/switch";
import {
  Smartphone, MonitorPlay, Sparkles, AlertCircle, CheckCircle2, Loader2,
  Type, Volume2, Clapperboard, Globe, Palette, Wand2, Coins, Video,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import {
  SplitToolPage, PageHeader, SectionLabel, Pill, ToolTextarea, ErrorAlert, GradientButton,
} from "@/components/ToolPageShell";

const TONES = [
  { id: "motivational", label: "Motivational", emoji: "🔥" },
  { id: "storytelling", label: "Storytelling", emoji: "📖" },
  { id: "educational", label: "Educational", emoji: "🎓" },
  { id: "funny", label: "Funny", emoji: "😄" },
  { id: "hinglish", label: "Hinglish", emoji: "🇮🇳" },
] as const;
type ToneId = (typeof TONES)[number]["id"];

const VISUAL_STYLES = [
  { id: "cinematic", label: "Cinematic", emoji: "🎬" },
  { id: "minimal", label: "Minimal", emoji: "⬜" },
  { id: "documentary", label: "Documentary", emoji: "🎥" },
  { id: "vibrant", label: "Vibrant", emoji: "🌈" },
  { id: "commercial", label: "Commercial", emoji: "📺" },
] as const;
type VisualStyleId = (typeof VISUAL_STYLES)[number]["id"];

const LANGUAGES = [
  { code: "en", label: "English", flag: "🇬🇧" }, { code: "es", label: "Spanish", flag: "🇪🇸" },
  { code: "fr", label: "French", flag: "🇫🇷" }, { code: "hi", label: "Hindi", flag: "🇮🇳" },
  { code: "pt", label: "Portuguese", flag: "🇧🇷" }, { code: "de", label: "German", flag: "🇩🇪" },
  { code: "ja", label: "Japanese", flag: "🇯🇵" }, { code: "ar", label: "Arabic", flag: "🇸🇦" },
] as const;
type LanguageCode = (typeof LANGUAGES)[number]["code"];

const STEPS = [
  { id: "generating_script", label: "Writing script", icon: Type },
  { id: "generating_voice", label: "Recording voiceover", icon: Volume2 },
  { id: "fetching_clips", label: "Generating clips", icon: Clapperboard },
  { id: "rendering", label: "Rendering final video", icon: MonitorPlay },
] as const;

function GenerationStatus({ videoId, onDone }: { videoId: string; onDone: () => void }) {
  const { data } = useGetVideoStatus(videoId, { query: { queryKey: getGetVideoStatusQueryKey(videoId), refetchInterval: 2000 } });
  const status = data?.status ?? "pending";
  const percent = data?.progressPercent ?? 0;
  const isDone = status === "completed";
  const isFailed = status === "failed";
  const displayPercent = isDone ? 100 : percent;
  const currentStepIndex = STEPS.findIndex((s) => s.id === status);

  if (isDone) return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: "rgba(52,211,153,0.15)", border: "1px solid rgba(52,211,153,0.3)" }}>
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
        </div>
        <p className="text-sm font-bold text-emerald-300">Video ready!</p>
      </div>
      {data?.videoUrl && <video src={data.videoUrl} controls className="w-full rounded-2xl max-h-80 object-contain bg-black border border-white/8" />}
      <button onClick={onDone} className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}>
        Create another video
      </button>
    </motion.div>
  );

  if (isFailed) return (
    <div className="rounded-2xl p-5" style={{ border: "1px solid rgba(248,113,113,0.3)", background: "rgba(239,68,68,0.06)" }}>
      <div className="flex items-center gap-2.5 mb-2"><AlertCircle className="w-4 h-4 text-red-400" /><p className="text-sm font-bold text-red-300">Generation failed</p></div>
      <p className="text-xs text-white/40 mb-4">{data?.errorMessage || "Something went wrong. Please try again."}</p>
      <button onClick={onDone} className="w-full h-9 rounded-xl text-sm font-medium text-white/70" style={{ border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)" }}>Try again</button>
    </div>
  );

  return (
    <div className="rounded-2xl p-5" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)" }}>
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.25)" }}>
          <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
        </div>
        <div>
          <p className="text-sm font-bold">Generating your video</p>
          <p className="text-xs text-white/35">This usually takes 2–5 minutes</p>
        </div>
      </div>
      <div className="space-y-2.5 mb-5">
        {STEPS.map((step, index) => {
          const isPast = currentStepIndex > index;
          const isCurrent = currentStepIndex === index;
          return (
            <div key={step.id} className={cn("flex items-center gap-3 transition-all duration-300", !isPast && !isCurrent ? "opacity-20" : "opacity-100")}>
              <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all duration-300" style={{ background: isPast ? "rgba(52,211,153,0.15)" : isCurrent ? "rgba(59,130,246,0.2)" : "rgba(255,255,255,0.05)", border: `1px solid ${isPast ? "rgba(52,211,153,0.3)" : isCurrent ? "rgba(96,165,250,0.4)" : "rgba(255,255,255,0.08)"}` }}>
                {isPast ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <step.icon className={cn("w-3 h-3", isCurrent ? "text-blue-400 animate-pulse" : "text-white/25")} />}
              </div>
              <span className={cn("text-xs font-medium", isCurrent ? "text-white" : isPast ? "text-white/30 line-through" : "text-white/25")}>{step.label}</span>
              {isCurrent && <span className="ml-auto text-[10px] text-blue-400/60 animate-pulse">In progress</span>}
            </div>
          );
        })}
      </div>
      <div>
        <div className="flex justify-between text-[10px] text-white/30 mb-2">
          <span>{data?.progressStep?.replace(/_/g, " ") || "Starting up..."}</span>
          <span className="font-bold text-white/50">{displayPercent}%</span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${displayPercent}%`, background: "linear-gradient(90deg, #3b82f6, #8b5cf6)" }} />
        </div>
      </div>
    </div>
  );
}

export default function TextToVideo() {
  const [, setLocation] = useLocation();
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState<ToneId>("motivational");
  const [videoFormat, setVideoFormat] = useState<"shorts" | "long">("shorts");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [visualStyle, setVisualStyle] = useState<VisualStyleId>("cinematic");
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [viralHook, setViralHook] = useState(true);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const createVideoMutation = useCreateVideo();
  const { data: voicesData, isLoading: voicesLoading } = useListVoices();
  const { data: subData } = useGetSubscription();
  const plan = subData?.plan || "free";
  const limitReached = plan === "free" && (subData?.videosToday || 0) >= (subData?.dailyLimit || 2);
  const credits = subData?.credits ?? null;

  const handleSubmit = () => {
    if (!topic.trim() || generatingId || limitReached) return;
    createVideoMutation.mutate(
      { data: { topic: topic.trim(), format: videoFormat, tone, voiceId: voiceId || null, viralHook, visualStyle, language } },
      { onSuccess: (res) => setGeneratingId(res.video.id) }
    );
  };

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={Video} title="Text to Video" subtitle="AI writes, records & renders your video" accent="#60a5fa" creditCost={20} />

      {limitReached && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(251,191,36,0.2)" }}>
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-amber-300">Daily limit reached</p>
            <p className="text-xs text-white/40 mt-0.5">You've used your 2 free videos today. <button onClick={() => setLocation("/upgrade")} className="text-amber-400 underline">Upgrade to Pro</button></p>
          </div>
        </motion.div>
      )}

      <div>
        <SectionLabel icon={Wand2} label="Your topic" accent="#818cf8" />
        <div className="relative rounded-2xl transition-all duration-300 focus-within:shadow-[0_0_0_2px_rgba(99,102,241,0.35)]" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)" }}>
          <textarea rows={4} placeholder="e.g. The rise of artificial intelligence and what it means for humanity..." className="w-full bg-transparent text-sm text-white placeholder:text-white/20 p-4 resize-none outline-none rounded-2xl leading-relaxed"
            value={topic} onChange={(e) => setTopic(e.target.value)} disabled={createVideoMutation.isPending} />
          <div className="absolute bottom-3 right-3 text-[10px] font-medium px-2 py-0.5 rounded-lg" style={{ color: topic.length > 20 ? "rgba(99,102,241,0.7)" : "rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.05)" }}>
            {topic.length} / 500
          </div>
        </div>
      </div>

      <div>
        <SectionLabel icon={Smartphone} label="Format" accent="#60a5fa" />
        <div className="grid grid-cols-2 gap-3">
          {([{ id: "shorts", label: "Shorts", sub: "9:16 · Up to 60s", icon: Smartphone }, { id: "long", label: "Long Form", sub: "16:9 · Up to 5 min", icon: MonitorPlay }] as const).map((f) => (
            <button key={f.id} onClick={() => setVideoFormat(f.id)} className="flex flex-col items-start gap-2 p-4 rounded-2xl transition-all duration-200 text-left"
              style={{ background: videoFormat === f.id ? "rgba(59,130,246,0.14)" : "rgba(255,255,255,0.03)", border: `1px solid ${videoFormat === f.id ? "rgba(96,165,250,0.4)" : "rgba(255,255,255,0.07)"}` }}>
              <f.icon className="w-4 h-4" style={{ color: videoFormat === f.id ? "#93c5fd" : "rgba(255,255,255,0.3)" }} />
              <div>
                <p className="text-sm font-bold" style={{ color: videoFormat === f.id ? "#fff" : "rgba(255,255,255,0.5)" }}>{f.label}</p>
                <p className="text-[11px] text-white/25">{f.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel icon={Palette} label="Tone" accent="#a78bfa" />
        <div className="flex flex-wrap gap-2">
          {TONES.map((t) => <Pill key={t.id} active={tone === t.id} onClick={() => setTone(t.id)} activeColor="rgba(139,92,246,0.18)" activeBorder="rgba(167,139,250,0.45)">{t.emoji} {t.label}</Pill>)}
        </div>
      </div>

      <div>
        <SectionLabel icon={Clapperboard} label="Visual Style" accent="#34d399" />
        <div className="flex flex-wrap gap-2">
          {VISUAL_STYLES.map((s) => <Pill key={s.id} active={visualStyle === s.id} onClick={() => setVisualStyle(s.id)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">{s.emoji} {s.label}</Pill>)}
        </div>
      </div>

      <div>
        <SectionLabel icon={Globe} label="Language" accent="#f59e0b" />
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((l) => <Pill key={l.code} active={language === l.code} onClick={() => setLanguage(l.code)} activeColor="rgba(245,158,11,0.15)" activeBorder="rgba(251,191,36,0.45)">{l.flag} {l.label}</Pill>)}
        </div>
      </div>

      {!voicesLoading && (voicesData?.voices?.length ?? 0) > 0 && (
        <div>
          <SectionLabel icon={Volume2} label="Voice" accent="#f472b6" />
          <div className="flex flex-wrap gap-2">
            <Pill active={!voiceId} onClick={() => setVoiceId(null)} activeColor="rgba(244,114,182,0.15)" activeBorder="rgba(244,114,182,0.45)">✨ Auto</Pill>
            {voicesData?.voices?.map((v) => <Pill key={v.id} active={voiceId === v.id} onClick={() => setVoiceId(v.id)} activeColor="rgba(244,114,182,0.15)" activeBorder="rgba(244,114,182,0.45)">{v.name}</Pill>)}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between px-4 py-3.5 rounded-2xl" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
        <div>
          <p className="text-sm font-semibold text-white">Viral hook</p>
          <p className="text-xs text-white/30 mt-0.5">Start with an attention-grabbing opener</p>
        </div>
        <Switch id="viral-hook" checked={viralHook} onCheckedChange={setViralHook} />
      </div>

    </div>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {generatingId ? (
        <GenerationStatus videoId={generatingId} onDone={() => setGeneratingId(null)} />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.15)" }}>
            <Video className="w-5 h-5 text-blue-400/30" />
          </div>
          <div className="text-center">
            <p className="text-sm text-white/20">Your generated video will appear here</p>
            <p className="text-xs text-white/15 mt-1">Enter a topic and click Generate</p>
          </div>
        </div>
      )}
    </div>
  );

  const ctaPanel = (
    <div>
      <button
        onClick={handleSubmit}
        disabled={!topic.trim() || topic.length < 3 || createVideoMutation.isPending || limitReached}
        className="w-full h-12 rounded-2xl text-sm font-bold flex items-center justify-center gap-2.5 transition-all duration-300 disabled:opacity-35 disabled:cursor-not-allowed text-white"
        style={{ background: "linear-gradient(135deg, #3b82f6 0%, #6366f1 50%, #8b5cf6 100%)", boxShadow: topic.trim() && !limitReached ? "0 0 40px -8px rgba(99,102,241,0.5)" : "none" }}
      >
        {createVideoMutation.isPending ? (
          <><Loader2 className="w-4 h-4 animate-spin" />Creating your video…</>
        ) : (
          <><Sparkles className="w-4 h-4" />Generate Video<span className="ml-1 text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: "rgba(255,255,255,0.2)", color: "rgba(255,255,255,0.8)" }}>20 credits</span></>
        )}
      </button>
      {credits !== null && credits < 20 && !limitReached && (
        <p className="text-center text-xs text-red-400/60 mt-2">You need 20 credits. You have {credits}. <button onClick={() => setLocation("/upgrade")} className="underline text-red-400">Get more</button></p>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
