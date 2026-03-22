import { useState } from "react";
import { Music2, Play, Pause, CheckCircle2, Sliders } from "lucide-react";
import { motion } from "framer-motion";
import {
  SplitToolPage, PageHeader, SectionLabel, Pill, ToolTextarea, ErrorAlert, GradientButton, DownloadButton,
} from "@/components/ToolPageShell";
import { apiUrl } from "@/lib/api";

const GENRES = ["Ambient", "Electronic", "Lo-fi", "Cinematic", "Jazz", "Classical", "Hip-hop", "Folk"];
const MOODS = ["Relaxing", "Epic", "Melancholic", "Uplifting", "Dark", "Romantic", "Energetic", "Mysterious"];
const DURATIONS = [{ label: "10s", value: 10 }, { label: "15s", value: 15 }, { label: "20s", value: 20 }, { label: "30s", value: 30 }];

export default function TextToMusic() {
  const [prompt, setPrompt] = useState("");
  const [genre, setGenre] = useState<string | null>(null);
  const [mood, setMood] = useState<string | null>(null);
  const [duration, setDuration] = useState(15);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [savedToProjects, setSavedToProjects] = useState(false);

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true); setError(null); setAudioUrl(null); setSavedToProjects(false);
    if (audioElement) { audioElement.pause(); setIsPlaying(false); setAudioElement(null); }
    try {
      const res = await fetch(apiUrl("/api/text-to-music"), {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim(), duration, genre: genre ?? "", mood: mood ?? "" }),
      });
      if (!res.ok) { const d = await res.json() as { error?: string }; throw new Error(d.error || "Generation failed"); }
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const d = await res.json() as { audioUrl?: string; projectId?: string };
        if (d.audioUrl) { setAudioUrl(d.audioUrl); setSavedToProjects(!!d.projectId); }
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
      <PageHeader icon={Music2} title="Text to Music" subtitle="Describe a scene · AI composes original music" accent="#10b981" creditCost={5} />

      <div>
        <SectionLabel icon={Music2} label="Describe your music" accent="#10b981" />
        <ToolTextarea value={prompt} onChange={setPrompt} placeholder="e.g. 'peaceful acoustic guitar by a campfire at night' or 'epic orchestral battle music with brass and percussion'…" rows={5} disabled={isGenerating} />
      </div>

      <div>
        <SectionLabel icon={Sliders} label="Genre" accent="#6ee7b7" />
        <div className="flex flex-wrap gap-2">
          <Pill active={!genre} onClick={() => setGenre(null)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">Any</Pill>
          {GENRES.map((g) => <Pill key={g} active={genre === g} onClick={() => setGenre(g === genre ? null : g)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">{g}</Pill>)}
        </div>
      </div>

      <div>
        <SectionLabel icon={Sliders} label="Mood" accent="#6ee7b7" />
        <div className="flex flex-wrap gap-2">
          <Pill active={!mood} onClick={() => setMood(null)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">Any</Pill>
          {MOODS.map((m) => <Pill key={m} active={mood === m} onClick={() => setMood(m === mood ? null : m)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">{m}</Pill>)}
        </div>
      </div>

      <div>
        <SectionLabel icon={Sliders} label="Duration" accent="#6ee7b7" />
        <div className="flex gap-2">
          {DURATIONS.map((d) => <Pill key={d.value} active={duration === d.value} onClick={() => setDuration(d.value)} activeColor="rgba(16,185,129,0.15)" activeBorder="rgba(52,211,153,0.45)">{d.label}</Pill>)}
        </div>
      </div>

      {error && <ErrorAlert message={error} />}
    </div>
  );

  const ctaPanel = (
    <GradientButton onClick={handleGenerate} disabled={!prompt.trim() || isGenerating} loading={isGenerating} loadingLabel="Composing music… (~30s)" gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)" glowColor="rgba(16,185,129,0.5)" creditCost={5}>
      <Music2 className="w-4 h-4" /> Generate Music
    </GradientButton>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {audioUrl ? (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white/70">Generated music</p>
            <DownloadButton href={audioUrl} filename="generated-music.mp3" label="Download" />
          </div>
          <div className="rounded-2xl p-5" style={{ border: "1px solid rgba(52,211,153,0.3)", background: "rgba(16,185,129,0.06)" }}>
            <div className="flex items-center gap-3 mb-4">
              <button onClick={handlePlayPause} className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}>
                {isPlaying ? <Pause className="w-4 h-4 text-white" /> : <Play className="w-4 h-4 text-white ml-0.5" />}
              </button>
              <div className="flex-1">
                <p className="text-xs font-bold text-white">Music generated</p>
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
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(16,185,129,0.2)", background: "rgba(16,185,129,0.03)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.25)" }}>
            <Music2 className="w-5 h-5 text-emerald-400 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/70">Composing your music…</p>
            <p className="text-xs text-white/30 mt-1">Takes about 20–30 seconds</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.15)" }}>
            <Music2 className="w-5 h-5 text-emerald-400/30" />
          </div>
          <div className="text-center">
            <p className="text-sm text-white/20">Your generated music will appear here</p>
            <p className="text-xs text-white/15 mt-1">Enter a description and click Generate</p>
          </div>
        </div>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
