import { useState, useRef } from "react";
import { Film, Video, Palette, Wand2 } from "lucide-react";
import { motion } from "framer-motion";
import { SplitToolPage, PageHeader, SectionLabel, UploadZone, UploadPlaceholder, ToolTextarea, ErrorAlert, GradientButton, DownloadButton } from "@/components/ToolPageShell";
import { apiUrl } from "@/lib/api";

const STYLES = [
  { key: "cinematic", label: "🎬 Cinematic", desc: "Warm tones, film grade" },
  { key: "vintage", label: "📷 Vintage", desc: "Warm hues, slight fade" },
  { key: "dramatic", label: "⚡ Dramatic", desc: "High contrast, bold shadows" },
  { key: "noir", label: "🎞 Noir", desc: "Black & white, deep shadows" },
  { key: "vibrant", label: "🌈 Vibrant", desc: "Saturated, punchy colors" },
  { key: "dreamy", label: "✨ Dreamy", desc: "Soft blur, warm glow" },
];

export default function VideoToVideo() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [style, setStyle] = useState("cinematic");
  const [prompt, setPrompt] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<{ url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (file.size > 100 * 1024 * 1024) { setError("Video too large. Max 100 MB."); return; }
    setVideoFile(file); setVideoPreview(URL.createObjectURL(file)); setResult(null); setError(null);
  };

  const handleSubmit = async () => {
    if (!videoFile || isProcessing) return;
    setIsProcessing(true); setError(null);
    try {
      const fd = new FormData();
      fd.append("video", videoFile);
      fd.append("style", style);
      fd.append("prompt", prompt.trim() || style);
      const res = await fetch(apiUrl("/api/video-to-video"), { method: "POST", credentials: "include", body: fd });
      if (!res.ok) { const d = await res.json() as { error?: string }; throw new Error(d.error || "Processing failed"); }
      const d = await res.json() as { videoUrl: string | null };
      setResult({ url: d.videoUrl || "" });
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setIsProcessing(false); }
  };

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={Film} title="Video to Video" subtitle="Apply cinematic styles to your footage instantly" accent="#60a5fa" creditCost={10} />

      <div>
        <SectionLabel icon={Video} label="Source Video" accent="#60a5fa" />
        <UploadZone onClick={() => fileRef.current?.click()} accept="video/*" inputRef={fileRef} onChange={handleFile} hasFile={!!videoPreview} accentColor="rgba(96,165,250,0.3)">
          {videoPreview
            ? <video src={videoPreview} className="max-h-40 rounded-xl" muted controls />
            : <UploadPlaceholder label="Click to upload video" hint="MP4, MOV, WebM · max 100 MB" />}
        </UploadZone>
        {videoPreview && <button onClick={() => fileRef.current?.click()} className="mt-2 text-xs text-white/30 hover:text-white/60 transition-colors">Change video</button>}
      </div>

      <div>
        <SectionLabel icon={Palette} label="Visual Style" accent="#818cf8" />
        <div className="grid grid-cols-2 gap-2">
          {STYLES.map((s) => (
            <button
              key={s.key}
              onClick={() => setStyle(s.key)}
              disabled={isProcessing}
              className="p-3 rounded-xl border text-left transition-all duration-200"
              style={{
                background: style === s.key ? "rgba(59,130,246,0.12)" : "rgba(255,255,255,0.03)",
                borderColor: style === s.key ? "rgba(96,165,250,0.5)" : "rgba(255,255,255,0.08)",
                color: style === s.key ? "#fff" : "rgba(255,255,255,0.5)",
              }}
            >
              <div className="text-sm font-medium mb-0.5">{s.label}</div>
              <div className="text-xs opacity-60">{s.desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel icon={Wand2} label="Extra instructions (optional)" accent="#a78bfa" />
        <ToolTextarea value={prompt} onChange={setPrompt} placeholder="Any extra style direction, leave blank to use preset…" rows={2} disabled={isProcessing} />
      </div>

      {error && <ErrorAlert message={error} />}

    </div>
  );

  const ctaPanel = (
    <GradientButton onClick={handleSubmit} disabled={!videoFile || isProcessing} loading={isProcessing} loadingLabel="Applying style…" creditCost={10}>
      <Film className="w-4 h-4" /> Apply Style
    </GradientButton>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {result?.url ? (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white/70">Styled video</p>
            <DownloadButton href={result.url} filename="styled-video.mp4" label="Download Video" />
          </div>
          <video src={result.url} controls className="w-full rounded-2xl max-h-80 bg-black object-contain border border-white/8" />
          <button
            onClick={() => { setResult(null); setVideoFile(null); setVideoPreview(null); }}
            className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}
          >
            Style another video
          </button>
        </motion.div>
      ) : isProcessing ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(96,165,250,0.2)", background: "rgba(59,130,246,0.03)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.25)" }}>
            <Film className="w-5 h-5 text-blue-400 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/70">Applying style…</p>
            <p className="text-xs text-white/30 mt-1">This usually takes 20–60 seconds</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <Video className="w-5 h-5 text-white/15" />
          </div>
          <p className="text-sm text-white/20 text-center">Your styled video will appear here</p>
        </div>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
