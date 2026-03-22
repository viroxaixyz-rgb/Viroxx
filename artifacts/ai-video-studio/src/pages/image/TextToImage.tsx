import { useState, useRef, useEffect } from "react";
import { useCreateImage, getListImagesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Sparkles, Loader2, Palette, ImageIcon, Shapes, Wand2, ZoomIn, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  SplitToolPage, PageHeader, SectionLabel, Pill, ToolTextarea, ErrorAlert, GradientButton, DownloadButton,
} from "@/components/ToolPageShell";
import { apiUrl } from "@/lib/api";

const STYLES = [
  { id: "photo-realistic", label: "📷 Realistic" }, { id: "illustration", label: "🎨 Illustration" },
  { id: "cinematic", label: "🎬 Cinematic" }, { id: "abstract", label: "🌀 Abstract" },
  { id: "anime", label: "✏️ Anime" }, { id: "oil_painting", label: "🖌️ Oil Paint" },
] as const;
type StyleId = (typeof STYLES)[number]["id"];

const RATIOS = [
  { id: "1:1", label: "1:1" }, { id: "16:9", label: "16:9" }, { id: "9:16", label: "9:16" }, { id: "4:3", label: "4:3" },
] as const;
type RatioId = (typeof RATIOS)[number]["id"];

export default function TextToImage() {
  const queryClient = useQueryClient();
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<StyleId>("photo-realistic");
  const [ratio, setRatio] = useState<RatioId>("1:1");
  const [generatedImage, setGeneratedImage] = useState<{ id: string; imageUrl: string | null; prompt: string } | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mutation = useCreateImage();

  useEffect(() => () => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
  }, []);

  const pollForImage = (imageId: string) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
    setIsPolling(true);
    pollIntervalRef.current = setInterval(async () => {
      try {
        const r = await fetch(apiUrl("/api/images"), { credentials: "include" });
        if (r.ok) {
          const d = await r.json() as { images: Array<{ id: string; imageUrl: string | null; prompt: string }> };
          const found = d.images.find((img) => img.id === imageId);
          if (found?.imageUrl) {
            setGeneratedImage(found);
            setIsPolling(false);
            clearInterval(pollIntervalRef.current!);
            clearTimeout(pollTimeoutRef.current!);
            queryClient.invalidateQueries({ queryKey: getListImagesQueryKey() });
          }
        }
      } catch { }
    }, 3000);
    pollTimeoutRef.current = setTimeout(() => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setIsPolling(false);
      setError("Image generation timed out. Please try again.");
    }, 210000);
  };

  const handleGenerate = () => {
    if (!prompt || prompt.length < 3 || mutation.isPending) return;
    setGeneratedImage(null); setError(null);
    mutation.mutate({ data: { prompt, style, aspectRatio: ratio } }, {
      onSuccess: (res) => {
        const img = { id: res.image.id, imageUrl: res.image.imageUrl ?? null, prompt: res.image.prompt };
        setGeneratedImage(img);
        if (!res.image.imageUrl) pollForImage(res.image.id);
        queryClient.invalidateQueries({ queryKey: getListImagesQueryKey() });
      },
      onError: (err) => setError(err instanceof Error ? err.message : "Generation failed"),
    });
  };

  const isPending = mutation.isPending || isPolling;

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={ImageIcon} title="Text to Image" subtitle="Describe anything · AI paints it in seconds" accent="#c084fc" creditCost={5} />

      <div>
        <SectionLabel icon={Wand2} label="Your prompt" accent="#c084fc" />
        <ToolTextarea value={prompt} onChange={setPrompt} placeholder="A futuristic city at night with neon lights reflecting on wet streets, dramatic cinematic lighting…" rows={5} disabled={isPending} />
        <p className="text-[11px] text-white/20 mt-2">Be descriptive — style, lighting, mood, and details produce better results.</p>
      </div>

      <div>
        <SectionLabel icon={Palette} label="Art Style" accent="#e879f9" />
        <div className="flex flex-wrap gap-2">
          {STYLES.map((s) => <Pill key={s.id} active={style === s.id} onClick={() => setStyle(s.id)} activeColor="rgba(168,85,247,0.18)" activeBorder="rgba(192,132,252,0.5)">{s.label}</Pill>)}
        </div>
      </div>

      <div>
        <SectionLabel icon={Shapes} label="Aspect Ratio" accent="#a78bfa" />
        <div className="flex gap-2">
          {RATIOS.map((r) => <Pill key={r.id} active={ratio === r.id} onClick={() => setRatio(r.id)} activeColor="rgba(139,92,246,0.18)" activeBorder="rgba(167,139,250,0.5)">{r.label}</Pill>)}
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

    </div>
  );

  const ctaPanel = (
    <GradientButton onClick={handleGenerate} disabled={!prompt || prompt.length < 3 || isPending} loading={isPending} loadingLabel={mutation.isPending ? "Queuing…" : "Generating image…"} gradient="linear-gradient(135deg, #a855f7 0%, #8b5cf6 100%)" glowColor="rgba(168,85,247,0.5)" creditCost={5}>
      <Sparkles className="w-4 h-4" /> Generate Image
    </GradientButton>
  );

  const rightPanel = (
    <>
      <div className="h-full flex flex-col">
        {generatedImage?.imageUrl ? (
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white/70">Generated image</p>
              <DownloadButton href={generatedImage.imageUrl} filename={`ai-image-${generatedImage.id}.png`} label="Download Image" />
            </div>
            {/* Zoomable image */}
            <div
              className="relative group cursor-zoom-in rounded-2xl overflow-hidden border border-white/8"
              onClick={() => setZoomed(true)}
            >
              <img src={generatedImage.imageUrl} alt={generatedImage.prompt} className="w-full object-contain" style={{ background: "rgba(255,255,255,0.02)" }} />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200" style={{ background: "rgba(0,0,0,0.2)" }}>
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.6)", border: "1px solid rgba(255,255,255,0.15)" }}>
                  <ZoomIn className="w-4 h-4 text-white" />
                </div>
              </div>
            </div>
            <button
              onClick={() => setGeneratedImage(null)}
              className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}
            >
              Generate another
            </button>
          </motion.div>
        ) : isPending ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(168,85,247,0.2)", background: "rgba(168,85,247,0.03)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(168,85,247,0.12)", border: "1px solid rgba(168,85,247,0.25)" }}>
            <Loader2 className="w-5 h-5 text-purple-400 animate-spin" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/70">{mutation.isPending ? "Queuing generation…" : "Generating your image…"}</p>
            <p className="text-xs text-white/30 mt-1">Takes 15–30 seconds</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(168,85,247,0.06)", border: "1px solid rgba(168,85,247,0.15)" }}>
            <ImageIcon className="w-5 h-5 text-purple-400/30" />
          </div>
          <div className="text-center">
            <p className="text-sm text-white/20">Your generated image will appear here</p>
            <p className="text-xs text-white/15 mt-1">Enter a prompt and click Generate</p>
          </div>
        </div>
        )}
      </div>
      {/* Lightbox */}
      <AnimatePresence>
        {zoomed && generatedImage?.imageUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 cursor-zoom-out"
            style={{ background: "rgba(0,0,0,0.92)" }}
            onClick={() => setZoomed(false)}
          >
            <button
              className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center"
              style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}
              onClick={() => setZoomed(false)}
            >
              <X className="w-4 h-4 text-white" />
            </button>
            <motion.img
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.92 }}
              src={generatedImage.imageUrl}
              alt={generatedImage.prompt}
              className="max-w-full max-h-[90vh] rounded-2xl object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
