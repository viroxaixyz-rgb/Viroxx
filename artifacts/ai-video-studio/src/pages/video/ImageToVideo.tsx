import { useState, useRef } from "react";
import {
  useCreateVideoFromImage,
  useListVoices,
  useGetVideoStatus,
  getGetVideoStatusQueryKey,
} from "@workspace/api-client-react";
import {
  Loader2, Sparkles, Image, Volume2, Type, Clapperboard, MonitorPlay, Smartphone, Globe, CheckCircle2, AlertCircle,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  SplitToolPage, PageHeader, SectionLabel, Pill, UploadZone, UploadPlaceholder,
  ToolTextarea, ErrorAlert, GradientButton, StepTracker,
} from "@/components/ToolPageShell";
import { cn } from "@/lib/utils";
import { apiUrl } from "@/lib/api";

const LANGUAGES = [
  { code: "en", label: "🇬🇧 English" }, { code: "es", label: "🇪🇸 Spanish" },
  { code: "fr", label: "🇫🇷 French" }, { code: "hi", label: "🇮🇳 Hindi" },
  { code: "pt", label: "🇧🇷 Portuguese" }, { code: "de", label: "🇩🇪 German" },
  { code: "ja", label: "🇯🇵 Japanese" }, { code: "ar", label: "🇸🇦 Arabic" },
] as const;
type LanguageCode = (typeof LANGUAGES)[number]["code"];

const STEPS = [
  { id: "generating_script", label: "Writing script", icon: Type },
  { id: "generating_voice", label: "Recording voiceover", icon: Volume2 },
  { id: "fetching_clips", label: "Processing image", icon: Clapperboard },
  { id: "rendering", label: "Rendering final video", icon: MonitorPlay },
] as const;

function GenStatus({ videoId, onDone }: { videoId: string; onDone: () => void }) {
  const { data } = useGetVideoStatus(videoId, { query: { queryKey: getGetVideoStatusQueryKey(videoId), refetchInterval: 2000 } });
  const status = data?.status ?? "pending";
  const isDone = status === "completed";
  const isFailed = status === "failed";
  const pct = isDone ? 100 : (data?.progressPercent ?? 0);

  if (isDone) return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: "rgba(52,211,153,0.15)", border: "1px solid rgba(52,211,153,0.3)" }}>
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
        </div>
        <p className="text-sm font-bold text-emerald-300">Video ready!</p>
      </div>
      {data?.videoUrl && <video src={data.videoUrl} controls className="w-full rounded-2xl max-h-80 bg-black object-contain border border-white/8" />}
      <button onClick={onDone} className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}>
        Create another
      </button>
    </motion.div>
  );

  if (isFailed) return (
    <div className="rounded-2xl p-5" style={{ border: "1px solid rgba(248,113,113,0.3)", background: "rgba(239,68,68,0.06)" }}>
      <div className="flex items-center gap-2.5 mb-2"><AlertCircle className="w-4 h-4 text-red-400" /><p className="text-sm font-bold text-red-300">Generation failed</p></div>
      <p className="text-xs text-white/40 mb-4">{data?.errorMessage || "Something went wrong."}</p>
      <button onClick={onDone} className="w-full h-9 rounded-xl text-sm text-white/60" style={{ border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)" }}>Try again</button>
    </div>
  );

  return <StepTracker steps={STEPS} currentStatus={status} progressPercent={pct} progressStep={data?.progressStep ?? undefined} />;
}

export default function ImageToVideo() {
  const [storedImageUrl, setStoredImageUrl] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState<"shorts" | "long">("shorts");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [genId, setGenId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mutation = useCreateVideoFromImage();
  const { data: voicesData } = useListVoices();

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setPreview(URL.createObjectURL(file)); setStoredImageUrl(""); setIsUploading(true);
    try {
      const fd = new FormData(); fd.append("file", file);
      const r = await fetch(apiUrl("/api/images/upload"), { method: "POST", credentials: "include", body: fd });
      if (r.ok) { const d = await r.json() as { image: { imageUrl: string | null } }; if (d.image.imageUrl) setStoredImageUrl(d.image.imageUrl); }
    } catch { } finally { setIsUploading(false); }
  };

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={Image} title="Image to Video" subtitle="Upload an image · AI adds motion & voiceover" accent="#60a5fa" creditCost={15} />

      <div>
        <SectionLabel icon={Image} label="Source Image" accent="#60a5fa" />
        <UploadZone onClick={() => fileRef.current?.click()} accept="image/*" inputRef={fileRef} onChange={handleFile} hasFile={!!preview} accentColor="rgba(96,165,250,0.3)">
          {isUploading ? <><Loader2 className="w-6 h-6 animate-spin text-white/40" /><p className="text-sm text-white/40">Uploading…</p></>
            : preview ? <img src={preview} alt="Preview" className="max-h-48 rounded-xl object-contain" />
              : <UploadPlaceholder label="Click to upload image" hint="PNG, JPG, WebP up to 20 MB" />}
        </UploadZone>
        {preview && !isUploading && (
          <button onClick={() => fileRef.current?.click()} className="mt-2 text-xs text-white/30 hover:text-white/60 transition-colors">Change image</button>
        )}
      </div>

      <div>
        <SectionLabel icon={Smartphone} label="Format" accent="#60a5fa" />
        <div className="grid grid-cols-2 gap-3">
          {([{ id: "shorts", label: "Shorts", sub: "9:16 · Up to 60s", icon: Smartphone }, { id: "long", label: "Long Form", sub: "16:9 · Up to 5 min", icon: MonitorPlay }] as const).map((f) => (
            <button key={f.id} onClick={() => setFormat(f.id)} className="flex flex-col items-start gap-2 p-4 rounded-2xl transition-all duration-200 text-left"
              style={{ background: format === f.id ? "rgba(59,130,246,0.14)" : "rgba(255,255,255,0.03)", border: `1px solid ${format === f.id ? "rgba(96,165,250,0.4)" : "rgba(255,255,255,0.07)"}` }}>
              <f.icon className="w-4 h-4" style={{ color: format === f.id ? "#93c5fd" : "rgba(255,255,255,0.3)" }} />
              <div>
                <p className="text-sm font-bold" style={{ color: format === f.id ? "#fff" : "rgba(255,255,255,0.5)" }}>{f.label}</p>
                <p className="text-[11px] text-white/25">{f.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel icon={Globe} label="Language" accent="#f59e0b" />
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((l) => <Pill key={l.code} active={language === l.code} onClick={() => setLanguage(l.code)} activeColor="rgba(245,158,11,0.15)" activeBorder="rgba(251,191,36,0.45)">{l.label}</Pill>)}
        </div>
      </div>

      {(voicesData?.voices?.length ?? 0) > 0 && (
        <div>
          <SectionLabel icon={Volume2} label="Voice" accent="#f472b6" />
          <div className="flex flex-wrap gap-2">
            <Pill active={!voiceId} onClick={() => setVoiceId(null)} activeColor="rgba(244,114,182,0.15)" activeBorder="rgba(244,114,182,0.45)">✨ Auto</Pill>
            {voicesData?.voices?.map((v) => <Pill key={v.id} active={voiceId === v.id} onClick={() => setVoiceId(v.id)} activeColor="rgba(244,114,182,0.15)" activeBorder="rgba(244,114,182,0.45)">{v.name}</Pill>)}
          </div>
        </div>
      )}

      <div>
        <SectionLabel icon={Type} label="Topic (optional)" accent="#818cf8" />
        <ToolTextarea value={topic} onChange={setTopic} placeholder="Describe what you want the video to be about…" rows={3} disabled={mutation.isPending} />
      </div>

    </div>
  );

  const ctaPanel = (
    <GradientButton
      onClick={() => { if (!storedImageUrl || genId) return; mutation.mutate({ data: { imageUrl: storedImageUrl, topic: topic.trim() || null, format, language, voiceId: voiceId || null } }, { onSuccess: (r) => setGenId(r.video.id) }); }}
      disabled={!storedImageUrl || mutation.isPending || isUploading} loading={mutation.isPending} loadingLabel="Creating…" creditCost={15}
    >
      <Sparkles className="w-4 h-4" /> Generate Video
    </GradientButton>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {genId ? (
        <GenStatus videoId={genId} onDone={() => setGenId(null)} />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.15)" }}>
            <MonitorPlay className="w-5 h-5 text-blue-400/30" />
          </div>
          <div className="text-center">
            <p className="text-sm text-white/20">Your generated video will appear here</p>
            <p className="text-xs text-white/15 mt-1">Upload an image and click Generate</p>
          </div>
        </div>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
