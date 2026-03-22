import { useState, useRef } from "react";
import { Sparkles, PenLine, ImageIcon, Wand2 } from "lucide-react";
import { motion } from "framer-motion";
import {
  SplitToolPage, PageHeader, SectionLabel, UploadZone, UploadPlaceholder,
  ToolTextarea, ErrorAlert, GradientButton, DownloadButton,
} from "@/components/ToolPageShell";
import { apiUrl } from "@/lib/api";

export default function ImageEditing() {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<{ url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setImageFile(file); setImagePreview(URL.createObjectURL(file)); setResult(null); setError(null);
  };

  const handleSubmit = async () => {
    if (!imageFile || !instruction.trim() || isProcessing) return;
    setIsProcessing(true); setError(null);
    try {
      const fd = new FormData(); fd.append("image", imageFile); fd.append("instruction", instruction.trim());
      const res = await fetch(apiUrl("/api/image-edit"), { method: "POST", credentials: "include", body: fd });
      if (!res.ok) { const d = await res.json() as { error?: string }; throw new Error(d.error || "Editing failed"); }
      const d = await res.json() as { imageUrl: string };
      setResult({ url: d.imageUrl });
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setIsProcessing(false); }
  };

  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={PenLine} title="Image Editing" subtitle="Upload · instruct · AI applies the edit precisely" accent="#c084fc" creditCost={5} />

      <div>
        <SectionLabel icon={ImageIcon} label="Source Image" accent="#c084fc" />
        <UploadZone onClick={() => fileRef.current?.click()} accept="image/*" inputRef={fileRef} onChange={handleFile} hasFile={!!imagePreview} accentColor="rgba(192,132,252,0.3)">
          {imagePreview
            ? <img src={imagePreview} alt="Source" className="max-h-48 rounded-xl object-contain" />
            : <UploadPlaceholder label="Click to upload image" hint="PNG, JPG, WebP up to 20 MB" />}
        </UploadZone>
        {imagePreview && <button onClick={() => fileRef.current?.click()} className="mt-2 text-xs text-white/30 hover:text-white/60 transition-colors">Change image</button>}
      </div>

      <div>
        <SectionLabel icon={Wand2} label="Editing instruction" accent="#a78bfa" />
        <ToolTextarea value={instruction} onChange={setInstruction} placeholder="e.g. 'Remove the background', 'Add snow falling', 'Change sky to sunset colors', 'Make it black and white'…" rows={5} disabled={isProcessing} />
      </div>

      {error && <ErrorAlert message={error} />}

    </div>
  );

  const ctaPanel = (
    <GradientButton onClick={handleSubmit} disabled={!imageFile || !instruction.trim() || isProcessing} loading={isProcessing} loadingLabel="Editing…" gradient="linear-gradient(135deg, #a855f7 0%, #8b5cf6 100%)" glowColor="rgba(168,85,247,0.5)" creditCost={5}>
      <Sparkles className="w-4 h-4" /> Apply Edit
    </GradientButton>
  );

  const rightPanel = (
    <div className="h-full flex flex-col">
      {result ? (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white/70">Edited output</p>
            <DownloadButton href={result.url} filename="edited-image.png" label="Download Image" />
          </div>
          <img src={result.url} alt="Edited" className="w-full rounded-2xl object-contain border border-white/8" style={{ background: "rgba(255,255,255,0.02)" }} />
          <button
            onClick={() => { setResult(null); setImageFile(null); setImagePreview(null); setInstruction(""); }}
            className="w-full h-10 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-all duration-200"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}
          >
            Edit another image
          </button>
        </motion.div>
      ) : isProcessing ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(168,85,247,0.2)", background: "rgba(168,85,247,0.03)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(168,85,247,0.12)", border: "1px solid rgba(168,85,247,0.25)" }}>
            <PenLine className="w-5 h-5 text-purple-400 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/70">Editing your image…</p>
            <p className="text-xs text-white/30 mt-1">This usually takes 15–30 seconds</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <ImageIcon className="w-5 h-5 text-white/15" />
          </div>
          <p className="text-sm text-white/20 text-center">Your edited image will appear here</p>
        </div>
      )}
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} cta={ctaPanel} />;
}
