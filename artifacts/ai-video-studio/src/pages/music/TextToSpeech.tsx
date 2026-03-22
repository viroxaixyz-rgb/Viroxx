import { useState } from "react";
import { useListVoices } from "@workspace/api-client-react";
import { Volume2, Play, Pause, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import {
  SplitToolPage, PageHeader, SectionLabel, Pill, ToolTextarea, ErrorAlert, GradientButton, DownloadButton,
} from "@/components/ToolPageShell";
import { apiUrl } from "@/lib/api";

export default function TextToSpeech() {
  const [text, setText] = useState("");
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [savedToProjects, setSavedToProjects] = useState(false);
  const { data: voicesData } = useListVoices();
  const voices = voicesData?.voices ?? [];

  const handleGenerate = async () => {
    if (!text.trim() || isGenerating) return;
    setIsGenerating(true); setError(null); setAudioUrl(null); setSavedToProjects(false);
    if (audioElement) { audioElement.pause(); setIsPlaying(false); }
    try {
      const res = await fetch(apiUrl("/api/tts"), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text.trim(), voiceId: voiceId || null }) });
      if (!res.ok) { const d = await res.json() as { error?: string }; throw new Error(d.error || "Generation failed"); }
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const d = await res.json() as { fileUrl?: string; projectId?: string };
        if (d.fileUrl) { setAudioUrl(d.fileUrl); setSavedToProjects(!!d.projectId); }
      } else { const blob = await res.blob(); setAudioUrl(URL.createObjectURL(blob)); }
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setIsGenerating(false); }
  };

  const handlePlayPause = () => {
    if (!audioUrl) return;
    if (audioElement) {
      if (isPlaying) { audioElement.pause(); setIsPlaying(false); }
      else { audioElement.play(); setIsPlaying(true); }
    } else {
      const audio = new Audio(audioUrl);
      audio.onended = () => setIsPlaying(false);
      audio.play(); setAudioElement(audio); setIsPlaying(true);
    }
  };

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={Volume2} title="Text to Speech" subtitle="Enter text · pick a voice · AI narrates it" accent="#34d399" creditCost={3} />

      {voices.length > 0 && (
        <div>
          <SectionLabel icon={Volume2} label="Voice" accent="#34d399" />
          <div className="flex flex-wrap gap-2">
            <Pill active={!voiceId} onClick={() => setVoiceId(null)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">✨ Auto</Pill>
            {voices.map((v) => <Pill key={v.id} active={voiceId === v.id} onClick={() => setVoiceId(v.id)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">{v.name}</Pill>)}
          </div>
        </div>
      )}

      <div>
        <SectionLabel icon={Volume2} label="Text to narrate" accent="#6ee7b7" />
        <ToolTextarea value={text} onChange={setText} placeholder="Enter the text you want to convert to speech…" rows={8} disabled={isGenerating} />
        <div className="flex items-center justify-between mt-2">
          <p className="text-[11px] text-white/20">{text.length} characters</p>
          {text.length > 5000 && <p className="text-[11px] text-amber-400/70">Long texts may be truncated</p>}
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

    </div>
  );

  const ctaPanel = (
    <GradientButton onClick={handleGenerate} disabled={!text.trim() || isGenerating} loading={isGenerating} loadingLabel="Generating speech…" gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)" glowColor="rgba(16,185,129,0.5)" creditCost={3}>
      <Volume2 className="w-4 h-4" /> Generate Speech
    </GradientButton>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {audioUrl ? (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white/70">Generated audio</p>
            <DownloadButton href={audioUrl} filename="tts-audio.mp3" label="Download" />
          </div>
          <div className="rounded-2xl p-5" style={{ border: "1px solid rgba(52,211,153,0.3)", background: "rgba(16,185,129,0.06)" }}>
            <div className="flex items-center gap-3 mb-4">
              <button onClick={handlePlayPause} className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}>
                {isPlaying ? <Pause className="w-4 h-4 text-white" /> : <Play className="w-4 h-4 text-white ml-0.5" />}
              </button>
              <div className="flex-1">
                <p className="text-xs font-bold text-white">Audio generated</p>
                {savedToProjects
                  ? <p className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5"><CheckCircle2 className="w-3 h-3" />Saved to My Projects</p>
                  : <p className="text-[10px] text-white/30 mt-0.5">Click play to listen</p>}
              </div>
            </div>
            <audio src={audioUrl} controls className="w-full" style={{ height: 36 }} />
          </div>
          <button
            onClick={() => { setAudioUrl(null); if (audioElement) { audioElement.pause(); setAudioElement(null); } setIsPlaying(false); }}
            className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}
          >
            Generate another
          </button>
        </motion.div>
      ) : isGenerating ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(52,211,153,0.2)", background: "rgba(16,185,129,0.03)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.25)" }}>
            <Volume2 className="w-5 h-5 text-emerald-400 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/70">Generating speech…</p>
            <p className="text-xs text-white/30 mt-1">This usually takes 5–15 seconds</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.15)" }}>
            <Volume2 className="w-5 h-5 text-emerald-400/30" />
          </div>
          <div className="text-center">
            <p className="text-sm text-white/20">Your speech audio will appear here</p>
            <p className="text-xs text-white/15 mt-1">Enter text and click Generate</p>
          </div>
        </div>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
