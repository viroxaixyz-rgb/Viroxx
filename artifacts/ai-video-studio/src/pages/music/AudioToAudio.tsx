import { useState, useRef } from "react";
import { AudioWaveform, Zap } from "lucide-react";
import { motion } from "framer-motion";
import {
  SplitToolPage, PageHeader, SectionLabel, UploadZone, UploadPlaceholder,
  ErrorAlert, GradientButton, DownloadButton,
} from "@/components/ToolPageShell";
import { apiUrl } from "@/lib/api";

const EFFECTS = [
  { id: "pitch_up", label: "↑ Pitch Up", desc: "+2 semitones" },
  { id: "pitch_down", label: "↓ Pitch Down", desc: "-2 semitones" },
  { id: "speed_up", label: "⚡ Speed Up", desc: "1.5× faster" },
  { id: "slow_down", label: "🐢 Slow Down", desc: "0.75× slower" },
  { id: "reverb", label: "🌊 Add Reverb", desc: "Room ambience" },
  { id: "normalize", label: "⚖️ Normalize", desc: "Balance volume" },
] as const;
type EffectId = (typeof EFFECTS)[number]["id"];

export default function AudioToAudio() {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [selectedEffect, setSelectedEffect] = useState<EffectId>("normalize");
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<{ url: string; saved?: boolean } | null>(null);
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
      const fd = new FormData(); fd.append("audio", audioFile); fd.append("effect", selectedEffect);
      const res = await fetch(apiUrl("/api/audio-effects"), { method: "POST", credentials: "include", body: fd });
      if (!res.ok) { const d = await res.json() as { error?: string }; throw new Error(d.error || "Processing failed"); }
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const d = await res.json() as { fileUrl?: string; projectId?: string };
        setResult({ url: d.fileUrl ?? "", saved: !!d.projectId });
      } else { const blob = await res.blob(); setResult({ url: URL.createObjectURL(blob) }); }
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setIsProcessing(false); }
  };

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={AudioWaveform} title="Audio to Audio" subtitle="Upload audio · apply AI effects · download" accent="#34d399" creditCost={3} />

      <div>
        <SectionLabel icon={AudioWaveform} label="Audio File" accent="#34d399" />
        <UploadZone onClick={() => fileRef.current?.click()} accept="audio/*" inputRef={fileRef} onChange={handleFile} hasFile={!!audioFile} accentColor="rgba(52,211,153,0.3)">
          {audioFile ? (
            <>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(52,211,153,0.12)", border: "1px solid rgba(52,211,153,0.25)" }}>
                <AudioWaveform className="w-5 h-5 text-emerald-400" />
              </div>
              <p className="text-sm font-medium text-white/70">{audioFile.name}</p>
              <p className="text-xs text-white/30">{(audioFile.size / 1024 / 1024).toFixed(2)} MB</p>
            </>
          ) : <UploadPlaceholder label="Click to upload audio" hint="MP3, WAV, M4A up to 50 MB" />}
        </UploadZone>
        {audioFile && <button onClick={() => fileRef.current?.click()} className="mt-2 text-xs text-white/30 hover:text-white/60 transition-colors">Change file</button>}
      </div>

      <div>
        <SectionLabel icon={Zap} label="Audio Effect" accent="#6ee7b7" />
        <div className="grid grid-cols-2 gap-2">
          {EFFECTS.map((eff) => (
            <button
              key={eff.id}
              onClick={() => setSelectedEffect(eff.id)}
              className="flex flex-col items-start gap-1 px-3 py-2.5 rounded-xl text-left transition-all duration-200"
              style={{
                background: selectedEffect === eff.id ? "rgba(16,185,129,0.14)" : "rgba(255,255,255,0.03)",
                border: `1px solid ${selectedEffect === eff.id ? "rgba(52,211,153,0.4)" : "rgba(255,255,255,0.07)"}`,
              }}
            >
              <span className="text-xs font-bold" style={{ color: selectedEffect === eff.id ? "#6ee7b7" : "rgba(255,255,255,0.5)" }}>{eff.label}</span>
              <span className="text-[10px] text-white/20">{eff.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorAlert message={error} />}
    </div>
  );

  const ctaPanel = (
    <GradientButton onClick={handleSubmit} disabled={!audioFile || isProcessing} loading={isProcessing} loadingLabel="Applying effect…" gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)" glowColor="rgba(16,185,129,0.5)" creditCost={3}>
      <AudioWaveform className="w-4 h-4" /> Apply Effect
    </GradientButton>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {result?.url ? (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white/70">Processed audio</p>
            <DownloadButton href={result.url} filename="processed-audio.mp3" label="Download Audio" />
          </div>
          <div className="rounded-2xl p-5" style={{ border: "1px solid rgba(52,211,153,0.3)", background: "rgba(16,185,129,0.06)" }}>
            <audio src={result.url} controls className="w-full" />
          </div>
          <button
            onClick={() => { setResult(null); setAudioFile(null); }}
            className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}
          >
            Process another
          </button>
        </motion.div>
      ) : isProcessing ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(52,211,153,0.2)", background: "rgba(16,185,129,0.03)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.25)" }}>
            <AudioWaveform className="w-5 h-5 text-emerald-400 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/70">Applying effect…</p>
            <p className="text-xs text-white/30 mt-1">This usually takes 5–20 seconds</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.15)" }}>
            <AudioWaveform className="w-5 h-5 text-emerald-400/30" />
          </div>
          <div className="text-center">
            <p className="text-sm text-white/20">Your processed audio will appear here</p>
            <p className="text-xs text-white/15 mt-1">Upload a file and choose an effect</p>
          </div>
        </div>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
