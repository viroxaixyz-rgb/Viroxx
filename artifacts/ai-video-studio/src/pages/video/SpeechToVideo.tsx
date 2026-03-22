import { useState, useRef } from "react";
import { Mic, Video } from "lucide-react";
import { motion } from "framer-motion";
import { SplitToolPage, PageHeader, SectionLabel, Pill, UploadZone, UploadPlaceholder, ErrorAlert, GradientButton, DownloadButton } from "@/components/ToolPageShell";
import { apiUrl } from "@/lib/api";

const BG_STYLES = [
  { id: "cinematic", label: "🎬 Cinematic" }, { id: "minimal", label: "⬜ Minimal" },
  { id: "vibrant", label: "🌈 Vibrant" }, { id: "dark", label: "🌑 Dark" },
] as const;
type BgStyleId = (typeof BG_STYLES)[number]["id"];

export default function SpeechToVideo() {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [bgStyle, setBgStyle] = useState<BgStyleId>("cinematic");
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<{ url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setAudioFile(file); setResult(null); setError(null);
  };

  const handleSubmit = async () => {
    if (!audioFile || isProcessing) return;
    setIsProcessing(true); setError(null);
    try {
      const fd = new FormData(); fd.append("audio", audioFile); fd.append("bgStyle", bgStyle);
      const res = await fetch(apiUrl("/api/speech-to-video"), { method: "POST", credentials: "include", body: fd });
      if (!res.ok) { const d = await res.json() as { error?: string }; throw new Error(d.error || "Processing failed"); }
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const d = await res.json() as { videoUrl?: string }; setResult({ url: d.videoUrl ?? "" });
      } else { const blob = await res.blob(); setResult({ url: URL.createObjectURL(blob) }); }
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setIsProcessing(false); }
  };

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={Mic} title="Speech to Video" subtitle="Upload audio · AI generates a matching background video" accent="#60a5fa" creditCost={10} />

      <div>
        <SectionLabel icon={Mic} label="Audio File" accent="#60a5fa" />
        <UploadZone onClick={() => fileRef.current?.click()} accept="audio/*" inputRef={fileRef} onChange={handleFile} hasFile={!!audioFile} accentColor="rgba(96,165,250,0.3)">
          {audioFile ? (
            <>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(96,165,250,0.15)", border: "1px solid rgba(96,165,250,0.3)" }}>
                <Mic className="w-5 h-5 text-blue-400" />
              </div>
              <p className="text-sm font-medium text-white/70">{audioFile.name}</p>
              <p className="text-xs text-white/30">{(audioFile.size / 1024 / 1024).toFixed(2)} MB</p>
            </>
          ) : <UploadPlaceholder label="Click to upload audio" hint="MP3, WAV, M4A up to 50 MB" />}
        </UploadZone>
        {audioFile && <button onClick={() => fileRef.current?.click()} className="mt-2 text-xs text-white/30 hover:text-white/60 transition-colors">Change file</button>}
      </div>

      <div>
        <SectionLabel icon={Video} label="Background Style" accent="#34d399" />
        <div className="flex flex-wrap gap-2">
          {BG_STYLES.map((s) => <Pill key={s.id} active={bgStyle === s.id} onClick={() => setBgStyle(s.id)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">{s.label}</Pill>)}
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

    </div>
  );

  const ctaPanel = (
    <GradientButton onClick={handleSubmit} disabled={!audioFile || isProcessing} loading={isProcessing} loadingLabel="Generating…" creditCost={10}>
      <Video className="w-4 h-4" /> Generate Video
    </GradientButton>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {result?.url ? (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white/70">Generated video</p>
            <DownloadButton href={result.url} filename="speech-video.mp4" label="Download Video" />
          </div>
          <video src={result.url} controls className="w-full rounded-2xl max-h-80 bg-black object-contain border border-white/8" />
          <button
            onClick={() => { setResult(null); setAudioFile(null); }}
            className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}
          >
            Generate another
          </button>
        </motion.div>
      ) : isProcessing ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(96,165,250,0.2)", background: "rgba(59,130,246,0.03)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.25)" }}>
            <Mic className="w-5 h-5 text-blue-400 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/70">Generating video…</p>
            <p className="text-xs text-white/30 mt-1">This usually takes 20–60 seconds</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <Video className="w-5 h-5 text-white/15" />
          </div>
          <p className="text-sm text-white/20 text-center">Your generated video will appear here</p>
        </div>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
