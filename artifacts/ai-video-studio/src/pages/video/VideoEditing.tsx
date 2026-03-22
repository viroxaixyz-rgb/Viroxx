import { useState, useRef } from "react";
import { Scissors, Video } from "lucide-react";
import { motion } from "framer-motion";
import { SplitToolPage, PageHeader, SectionLabel, Pill, UploadZone, UploadPlaceholder, ErrorAlert, GradientButton, DownloadButton } from "@/components/ToolPageShell";
import { apiUrl } from "@/lib/api";

const OPERATIONS = [
  { id: "trim", label: "✂️ Trim" }, { id: "crop", label: "📐 Crop" }, { id: "resize", label: "🔲 Resize" },
] as const;
type OperationId = (typeof OPERATIONS)[number]["id"];

const CROP_OPTIONS = [
  { id: "16:9", label: "16:9 Landscape" }, { id: "9:16", label: "9:16 Portrait" },
  { id: "1:1", label: "1:1 Square" }, { id: "4:3", label: "4:3 Classic" },
] as const;

const RESIZE_OPTIONS = [
  { id: "1920x1080", label: "1080p (1920×1080)" }, { id: "1280x720", label: "720p (1280×720)" },
  { id: "1080x1920", label: "1080p Portrait" }, { id: "720x1280", label: "720p Portrait" },
] as const;

function NumberInput({ label, value, onChange, min }: { label: string; value: string; onChange: (v: string) => void; min: string }) {
  return (
    <div>
      <label className="text-xs text-white/40 mb-2 block font-medium">{label}</label>
      <input type="number" min={min} value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full h-11 px-3 rounded-xl text-sm text-white outline-none transition-all"
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }} />
    </div>
  );
}

export default function VideoEditing() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [operation, setOperation] = useState<OperationId>("trim");
  const [trimStart, setTrimStart] = useState("0");
  const [trimEnd, setTrimEnd] = useState("30");
  const [cropRatio, setCropRatio] = useState("16:9");
  const [resizeSize, setResizeSize] = useState("1280x720");
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<{ url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (file.size > 100 * 1024 * 1024) { setError("Video file is too large. Maximum size is 100 MB."); return; }
    setVideoFile(file); setVideoPreview(URL.createObjectURL(file)); setResult(null); setError(null);
  };

  const handleSubmit = async () => {
    if (!videoFile || isProcessing) return;
    setIsProcessing(true); setError(null);
    try {
      const fd = new FormData(); fd.append("video", videoFile); fd.append("operation", operation);
      if (operation === "trim") { fd.append("start", trimStart); fd.append("end", trimEnd); }
      if (operation === "crop") fd.append("ratio", cropRatio);
      if (operation === "resize") fd.append("size", resizeSize);
      const res = await fetch(apiUrl("/api/video-edit"), { method: "POST", credentials: "include", body: fd });
      if (!res.ok) { const d = await res.json() as { error?: string }; throw new Error(d.error || "Editing failed"); }
      const data = await res.json() as { videoUrl: string };
      setResult({ url: data.videoUrl });
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setIsProcessing(false); }
  };

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={Scissors} title="Video Editing" subtitle="Trim · crop · resize with AI precision" accent="#60a5fa" creditCost={5} />

      <div>
        <SectionLabel icon={Video} label="Source Video" accent="#60a5fa" />
        <UploadZone onClick={() => fileRef.current?.click()} accept="video/*" inputRef={fileRef} onChange={handleFile} hasFile={!!videoPreview} accentColor="rgba(96,165,250,0.3)">
          {videoPreview
            ? <video src={videoPreview} className="max-h-48 rounded-xl" muted controls />
            : <UploadPlaceholder label="Click to upload video" hint="MP4, MOV, WebM · max 100 MB" />}
        </UploadZone>
      </div>

      <div>
        <SectionLabel icon={Scissors} label="Operation" accent="#34d399" />
        <div className="flex gap-2">
          {OPERATIONS.map((op) => <Pill key={op.id} active={operation === op.id} onClick={() => setOperation(op.id)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">{op.label}</Pill>)}
        </div>
      </div>

      {operation === "trim" && (
        <div className="grid grid-cols-2 gap-4">
          <NumberInput label="Start (seconds)" value={trimStart} onChange={setTrimStart} min="0" />
          <NumberInput label="End (seconds)" value={trimEnd} onChange={setTrimEnd} min="1" />
        </div>
      )}
      {operation === "crop" && (
        <div>
          <SectionLabel icon={Scissors} label="Aspect Ratio" accent="#a78bfa" />
          <div className="flex flex-wrap gap-2">
            {CROP_OPTIONS.map((o) => <Pill key={o.id} active={cropRatio === o.id} onClick={() => setCropRatio(o.id)} activeColor="rgba(139,92,246,0.15)" activeBorder="rgba(167,139,250,0.45)">{o.label}</Pill>)}
          </div>
        </div>
      )}
      {operation === "resize" && (
        <div>
          <SectionLabel icon={Scissors} label="Resolution" accent="#a78bfa" />
          <div className="flex flex-wrap gap-2">
            {RESIZE_OPTIONS.map((o) => <Pill key={o.id} active={resizeSize === o.id} onClick={() => setResizeSize(o.id)} activeColor="rgba(139,92,246,0.15)" activeBorder="rgba(167,139,250,0.45)">{o.label}</Pill>)}
          </div>
        </div>
      )}

      {error && <ErrorAlert message={error} />}

    </div>
  );

  const ctaPanel = (
    <GradientButton onClick={handleSubmit} disabled={!videoFile || isProcessing} loading={isProcessing} loadingLabel="Processing…" creditCost={5}>
      <Scissors className="w-4 h-4" /> Apply Edit
    </GradientButton>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {result ? (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white/70">Edited video</p>
            <DownloadButton href={result.url} filename="edited-video.mp4" label="Download Video" />
          </div>
          <video src={result.url} controls className="w-full rounded-2xl max-h-80 bg-black object-contain border border-white/8" />
          <button
            onClick={() => setResult(null)}
            className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}
          >
            Edit another video
          </button>
        </motion.div>
      ) : isProcessing ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(96,165,250,0.2)", background: "rgba(59,130,246,0.03)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.25)" }}>
            <Scissors className="w-5 h-5 text-blue-400 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/70">Editing your video…</p>
            <p className="text-xs text-white/30 mt-1">This usually takes 15–60 seconds</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <Video className="w-5 h-5 text-white/15" />
          </div>
          <p className="text-sm text-white/20 text-center">Your edited video will appear here</p>
        </div>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
