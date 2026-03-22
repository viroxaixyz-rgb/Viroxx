import { useState, useRef } from "react";
import { Mic, Check, Copy, FileText } from "lucide-react";
import { motion } from "framer-motion";
import {
  SplitToolPage, PageHeader, SectionLabel, UploadZone, UploadPlaceholder,
  ErrorAlert, GradientButton,
} from "@/components/ToolPageShell";
import { apiUrl } from "@/lib/api";

export default function SpeechToText() {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setAudioFile(file); setTranscript(null); setError(null);
  };

  const handleSubmit = async () => {
    if (!audioFile || isProcessing) return;
    setIsProcessing(true); setError(null);
    try {
      const fd = new FormData(); fd.append("audio", audioFile);
      const res = await fetch(apiUrl("/api/transcribe"), { method: "POST", credentials: "include", body: fd });
      if (!res.ok) { const d = await res.json() as { error?: string }; throw new Error(d.error || "Transcription failed"); }
      const d = await res.json() as { transcript: string };
      setTranscript(d.transcript);
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setIsProcessing(false); }
  };

  const handleCopy = () => {
    if (!transcript) return;
    navigator.clipboard.writeText(transcript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={Mic} title="Speech to Text" subtitle="Upload audio · AI transcribes it accurately" accent="#34d399" creditCost={2} />

      <div>
        <SectionLabel icon={Mic} label="Audio File" accent="#34d399" />
        <UploadZone onClick={() => fileRef.current?.click()} accept="audio/*" inputRef={fileRef} onChange={handleFile} hasFile={!!audioFile} accentColor="rgba(52,211,153,0.3)">
          {audioFile ? (
            <>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(52,211,153,0.12)", border: "1px solid rgba(52,211,153,0.25)" }}>
                <Mic className="w-5 h-5 text-emerald-400" />
              </div>
              <p className="text-sm font-medium text-white/70">{audioFile.name}</p>
              <p className="text-xs text-white/30">{(audioFile.size / 1024 / 1024).toFixed(2)} MB</p>
            </>
          ) : <UploadPlaceholder label="Click to upload audio" hint="MP3, WAV, M4A, OGG up to 50 MB" />}
        </UploadZone>
        {audioFile && <button onClick={() => fileRef.current?.click()} className="mt-2 text-xs text-white/30 hover:text-white/60 transition-colors">Change file</button>}
      </div>

      {error && <ErrorAlert message={error} />}
    </div>
  );

  const ctaPanel = (
    <GradientButton onClick={handleSubmit} disabled={!audioFile || isProcessing} loading={isProcessing} loadingLabel="Transcribing…" gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)" glowColor="rgba(16,185,129,0.5)" creditCost={2}>
      <Mic className="w-4 h-4" /> Transcribe Audio
    </GradientButton>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {transcript ? (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white/70">Transcript</p>
            <button onClick={handleCopy} className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white transition-colors">
              {copied ? <><Check className="w-3.5 h-3.5 text-emerald-400" /><span className="text-emerald-400">Copied</span></> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
            </button>
          </div>
          <div className="rounded-2xl overflow-hidden flex-1" style={{ border: "1px solid rgba(52,211,153,0.25)", background: "rgba(16,185,129,0.04)" }}>
            <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-xs font-bold text-white/50">Transcription result</span>
            </div>
            <div className="p-4 max-h-[50vh] overflow-y-auto">
              <p className="text-sm leading-relaxed text-white/70 whitespace-pre-wrap">{transcript}</p>
            </div>
          </div>
          <button
            onClick={() => { setTranscript(null); setAudioFile(null); }}
            className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}
          >
            Transcribe another
          </button>
        </motion.div>
      ) : isProcessing ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(52,211,153,0.2)", background: "rgba(16,185,129,0.03)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.25)" }}>
            <Mic className="w-5 h-5 text-emerald-400 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/70">Transcribing…</p>
            <p className="text-xs text-white/30 mt-1">This usually takes 10–30 seconds</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.15)" }}>
            <FileText className="w-5 h-5 text-emerald-400/30" />
          </div>
          <div className="text-center">
            <p className="text-sm text-white/20">Your transcript will appear here</p>
            <p className="text-xs text-white/15 mt-1">Upload an audio file to get started</p>
          </div>
        </div>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
