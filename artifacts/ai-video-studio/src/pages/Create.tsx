import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import {
  useCreateVideo,
  useListVoices,
  useListTemplates,
  useGetVideoStatus,
  getGetVideoStatusQueryKey,
  useGetSubscription,
  useCreateImage,
  useListImages,
  useCreateVideoFromImage,
  getListImagesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Smartphone,
  MonitorPlay,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Type,
  Volume2,
  Clapperboard,
  ChevronRight,
  ChevronDown,
  Globe,
  Palette,
  PenLine,
  Image,
  Film,
  Download,
  Upload,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { apiUrl } from "@/lib/api";

const TONES = [
  { id: "motivational", label: "Motivational" },
  { id: "storytelling", label: "Storytelling" },
  { id: "educational", label: "Educational" },
  { id: "funny", label: "Funny" },
  { id: "hinglish", label: "Hinglish" },
] as const;

type ToneId = (typeof TONES)[number]["id"];

const VISUAL_STYLES = [
  { id: "cinematic", label: "Cinematic" },
  { id: "minimal", label: "Minimal" },
  { id: "documentary", label: "Documentary" },
  { id: "vibrant", label: "Vibrant" },
  { id: "commercial", label: "Commercial" },
] as const;

type VisualStyleId = (typeof VISUAL_STYLES)[number]["id"];

const IMAGE_STYLES = [
  { id: "photo-realistic", label: "Photo Realistic" },
  { id: "illustration", label: "Illustration" },
  { id: "cinematic", label: "Cinematic" },
  { id: "abstract", label: "Abstract" },
] as const;

type ImageStyleId = (typeof IMAGE_STYLES)[number]["id"];

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "hi", label: "Hindi" },
  { code: "pt", label: "Portuguese" },
  { code: "de", label: "German" },
  { code: "ja", label: "Japanese" },
  { code: "ar", label: "Arabic" },
] as const;

type LanguageCode = (typeof LANGUAGES)[number]["code"];

const STEPS = [
  { id: "generating_script", label: "Writing script", icon: Type },
  { id: "generating_voice", label: "Recording voiceover", icon: Volume2 },
  { id: "fetching_clips", label: "Sourcing B-roll footage", icon: Clapperboard },
  { id: "rendering", label: "Rendering final video", icon: MonitorPlay },
] as const;

type Mode = "video" | "image" | "image-to-video";

function GenerationStatus({ videoId, onDone }: { videoId: string; onDone: () => void }) {
  const { data } = useGetVideoStatus(videoId, {
    query: {
      queryKey: getGetVideoStatusQueryKey(videoId),
      refetchInterval: 2000,
    },
  });

  const status = data?.status ?? "pending";
  const percent = data?.progressPercent ?? 0;
  const isDone = status === "completed";
  const isFailed = status === "failed";
  const displayPercent = isDone ? 100 : percent;
  const currentStepIndex = STEPS.findIndex((s) => s.id === status);

  if (isDone) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-6 p-5 rounded-xl border border-green-400/20 bg-green-400/5"
      >
        <div className="flex items-center gap-3 mb-4">
          <CheckCircle2 className="w-5 h-5 text-green-400 shrink-0" />
          <p className="text-sm font-medium text-green-400">Video ready</p>
        </div>
        <Button
          onClick={onDone}
          className="w-full h-9 rounded-lg bg-white text-black hover:bg-white/90 text-sm font-medium"
        >
          View in library
        </Button>
      </motion.div>
    );
  }

  if (isFailed) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-6 p-5 rounded-xl border border-red-400/20 bg-red-400/5"
      >
        <div className="flex items-center gap-3 mb-2">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <p className="text-sm font-medium text-red-400">Generation failed</p>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          {data?.errorMessage || "Something went wrong. Please try again."}
        </p>
        <Button
          onClick={onDone}
          variant="outline"
          className="w-full h-9 rounded-lg border-border text-sm"
        >
          Back to library
        </Button>
      </motion.div>
    );
  }

  return (
    <div className="mt-6 p-5 rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 mb-5">
        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
        <p className="text-sm font-medium">Generating video...</p>
      </div>

      <div className="space-y-3 mb-5">
        {STEPS.map((step, index) => {
          const isPast = currentStepIndex > index;
          const isCurrent = currentStepIndex === index;
          return (
            <div
              key={step.id}
              className={cn(
                "flex items-center gap-2.5 transition-opacity",
                !isPast && !isCurrent ? "opacity-25" : "opacity-100"
              )}
            >
              <div
                className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center border shrink-0",
                  isPast ? "bg-white/10 border-white/20" : isCurrent ? "border-white/30" : "border-border"
                )}
              >
                {isPast ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-white/60" />
                ) : (
                  <step.icon
                    className={cn(
                      "w-3 h-3",
                      isCurrent ? "text-white animate-pulse" : "text-muted-foreground"
                    )}
                  />
                )}
              </div>
              <span
                className={cn(
                  "text-xs",
                  isCurrent
                    ? "text-foreground font-medium"
                    : isPast
                    ? "text-muted-foreground line-through"
                    : "text-muted-foreground"
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      <div>
        <div className="flex justify-between text-[10px] text-muted-foreground mb-1.5">
          <span className="capitalize">
            {data?.progressStep?.replace(/_/g, " ") || "Starting..."}
          </span>
          <span>{displayPercent}%</span>
        </div>
        <Progress value={displayPercent} className="h-1 bg-white/5" indicatorClassName="bg-white/60" />
      </div>
    </div>
  );
}

function ImageTab({ onUseInVideo }: { onUseInVideo: (imageUrl: string) => void }) {
  const queryClient = useQueryClient();
  const [prompt, setPrompt] = useState("");
  const [imageStyle, setImageStyle] = useState<ImageStyleId>("photo-realistic");
  const [generatedImage, setGeneratedImage] = useState<{ id: string; imageUrl: string | null; prompt: string } | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const createImageMutation = useCreateImage();

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
    };
  }, []);

  const handleGenerate = () => {
    if (!prompt || prompt.length < 3 || createImageMutation.isPending) return;
    setGeneratedImage(null);
    createImageMutation.mutate(
      { data: { prompt, style: imageStyle } },
      {
        onSuccess: (res) => {
          setGeneratedImage({ id: res.image.id, imageUrl: res.image.imageUrl ?? null, prompt: res.image.prompt });
          if (!res.image.imageUrl) {
            setIsPolling(true);
            pollForImage(res.image.id);
          }
          queryClient.invalidateQueries({ queryKey: getListImagesQueryKey() });
        },
      }
    );
  };

  const pollForImage = (imageId: string) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);

    pollIntervalRef.current = setInterval(async () => {
      try {
        const response = await fetch(apiUrl(`/api/images`), {
          credentials: "include",
        });
        if (response.ok) {
          const data = await response.json() as { images: Array<{ id: string; imageUrl: string | null; prompt: string }> };
          const found = data.images.find((img) => img.id === imageId);
          if (found?.imageUrl) {
            setGeneratedImage({ id: found.id, imageUrl: found.imageUrl, prompt: found.prompt });
            setIsPolling(false);
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
            queryClient.invalidateQueries({ queryKey: getListImagesQueryKey() });
          }
        }
      } catch {
      }
    }, 3000);

    pollTimeoutRef.current = setTimeout(() => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setIsPolling(false);
    }, 120000);
  };

  const handleDownload = () => {
    if (!generatedImage?.imageUrl) return;
    const a = document.createElement("a");
    a.href = generatedImage.imageUrl;
    a.download = `ai-image-${generatedImage.id}.png`;
    a.click();
  };

  const handleUseInVideo = () => {
    if (!generatedImage?.imageUrl) return;
    onUseInVideo(generatedImage.imageUrl);
  };

  return (
    <div className="flex-1 flex flex-col px-8 py-8 overflow-y-auto">
      <h1 className="text-xl font-semibold mb-1">Generate Image</h1>
      <p className="text-sm text-muted-foreground mb-8">
        Describe your image and choose a visual style.
      </p>

      <div className="mb-6">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
          <Palette className="w-3 h-3" />
          Style
        </p>
        <div className="flex flex-wrap gap-2">
          {IMAGE_STYLES.map((s) => (
            <button
              key={s.id}
              onClick={() => setImageStyle(s.id)}
              className={cn(
                "px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors",
                imageStyle === s.id
                  ? "border-white/30 bg-white/10 text-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-white/15 hover:text-foreground"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <Textarea
        placeholder="e.g. A dramatic aerial view of a futuristic city at sunset with golden light reflecting off glass towers..."
        className="resize-none text-base p-4 bg-card border-border rounded-xl focus-visible:ring-1 focus-visible:ring-white/20 min-h-[160px] leading-relaxed placeholder:text-muted-foreground/40 mb-4"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        disabled={createImageMutation.isPending}
      />

      <div className="flex items-center gap-3 mb-8">
        <Button
          onClick={handleGenerate}
          disabled={!prompt || prompt.length < 3 || createImageMutation.isPending}
          className="h-10 px-6 rounded-lg bg-white text-black hover:bg-white/90 text-sm font-medium gap-2 disabled:opacity-40"
        >
          {createImageMutation.isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate Image
            </>
          )}
        </Button>
        {prompt.length > 0 && (
          <p className="text-xs text-muted-foreground">{prompt.length} chars</p>
        )}
      </div>

      {(createImageMutation.isPending || isPolling || generatedImage) && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {(createImageMutation.isPending || isPolling) && !generatedImage?.imageUrl ? (
            <div className="aspect-video flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {createImageMutation.isPending ? "Queuing generation..." : "Generating your image..."}
              </p>
              <p className="text-xs text-muted-foreground/60">This may take 15-30 seconds</p>
            </div>
          ) : generatedImage?.imageUrl ? (
            <div>
              <img
                src={generatedImage.imageUrl}
                alt={generatedImage.prompt}
                className="w-full object-cover rounded-t-xl"
              />
              <div className="p-4 flex items-center gap-3">
                <Button
                  onClick={handleDownload}
                  variant="outline"
                  className="h-8 px-4 rounded-lg border-border text-xs font-medium gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </Button>
                <Button
                  onClick={handleUseInVideo}
                  className="h-8 px-4 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-medium gap-1.5"
                >
                  <Film className="w-3.5 h-3.5" />
                  Use in Image to Video
                  <ArrowRight className="w-3 h-3" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function ImageToVideoTab({ prefillImageUrl, onModeChange: _onModeChange }: { prefillImageUrl?: string; onModeChange?: (mode: Mode) => void }) {
  const [, setLocation] = useLocation();
  const [storedImageUrl, setStoredImageUrl] = useState(prefillImageUrl || "");
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string | null>(null);
  const [useGeneratedImage, setUseGeneratedImage] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (prefillImageUrl) {
      setStoredImageUrl(prefillImageUrl);
      setUploadedImagePreview(null);
      setUseGeneratedImage(false);
    }
  }, [prefillImageUrl]);
  const [topic, setTopic] = useState("");
  const [videoFormat, setVideoFormat] = useState<"shorts" | "long">("shorts");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [selectedGeneratedImageUrl, setSelectedGeneratedImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createFromImageMutation = useCreateVideoFromImage();
  const { data: imagesData } = useListImages();
  const { data: voicesData, isLoading: voicesLoading } = useListVoices();
  const { data: subData } = useGetSubscription();

  const plan = subData?.plan || "free";
  const limitReached = plan === "free" && (subData?.videosToday || 0) >= (subData?.dailyLimit || 2);

  const effectiveImageUrl = useGeneratedImage ? (selectedGeneratedImageUrl || "") : storedImageUrl;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    setUploadedImagePreview(previewUrl);
    setStoredImageUrl("");
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(apiUrl("/api/images/upload"), {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (response.ok) {
        const data = await response.json() as { image: { imageUrl: string | null } };
        if (data.image.imageUrl) {
          setStoredImageUrl(data.image.imageUrl);
        }
      }
    } catch {
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = () => {
    if (!effectiveImageUrl || generatingId || limitReached) return;
    createFromImageMutation.mutate(
      {
        data: {
          imageUrl: effectiveImageUrl,
          topic: topic.trim() || null,
          format: videoFormat,
          language,
          voiceId: voiceId || null,
        },
      },
      {
        onSuccess: (res) => {
          setGeneratingId(res.video.id);
        },
      }
    );
  };

  return (
    <div className="flex-1 flex flex-col px-8 py-8 overflow-y-auto">
      <h1 className="text-xl font-semibold mb-1">Image to Video</h1>
      <p className="text-sm text-muted-foreground mb-8">
        Turn any image into a video with Ken Burns motion effects and AI voiceover.
      </p>

      {limitReached && !generatingId && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-400/5 border border-amber-400/20 mb-6">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-400">Daily limit reached</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              You've used your 2 free videos today.{" "}
              <button onClick={() => setLocation("/upgrade")} className="underline text-foreground">
                Upgrade to Pro
              </button>{" "}
              for unlimited videos.
            </p>
          </div>
        </div>
      )}

      {!generatingId && (
        <>
          {/* Image source toggle */}
          <div className="mb-6">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Image Source
            </p>
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                onClick={() => setUseGeneratedImage(false)}
                className={cn(
                  "py-2.5 px-3 rounded-lg border text-xs font-medium transition-colors text-center",
                  !useGeneratedImage
                    ? "border-white/30 bg-white/5 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-white/15"
                )}
              >
                <Upload className="w-3.5 h-3.5 mx-auto mb-1" />
                Upload Image
              </button>
              <button
                onClick={() => setUseGeneratedImage(true)}
                className={cn(
                  "py-2.5 px-3 rounded-lg border text-xs font-medium transition-colors text-center",
                  useGeneratedImage
                    ? "border-white/30 bg-white/5 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-white/15"
                )}
              >
                <Image className="w-3.5 h-3.5 mx-auto mb-1" />
                My Images
              </button>
            </div>

            {!useGeneratedImage ? (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <div
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  className={cn(
                    "border-2 border-dashed rounded-xl p-8 cursor-pointer flex flex-col items-center gap-2 transition-colors",
                    uploadedImagePreview
                      ? "border-white/20 bg-white/5"
                      : "border-border hover:border-white/20 hover:bg-white/5",
                    isUploading && "cursor-wait opacity-70"
                  )}
                >
                  {uploadedImagePreview ? (
                    <div className="relative w-full flex flex-col items-center gap-2">
                      <img src={uploadedImagePreview} alt="Selected" className="max-h-40 rounded-lg object-contain" />
                      {isUploading && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Uploading...
                        </div>
                      )}
                      {!isUploading && storedImageUrl && (
                        <div className="flex items-center gap-1.5 text-[10px] text-green-400">
                          <CheckCircle2 className="w-3 h-3" />
                          Uploaded
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-muted-foreground/40" />
                      <p className="text-xs text-muted-foreground">Click to upload an image</p>
                      <p className="text-[10px] text-muted-foreground/60">PNG, JPG, WebP — up to 20MB</p>
                    </>
                  )}
                </div>
                {uploadedImagePreview && !isUploading && (
                  <button
                    onClick={() => { setUploadedImagePreview(null); setStoredImageUrl(""); }}
                    className="mt-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Remove image
                  </button>
                )}
              </div>
            ) : (
              <div>
                {!imagesData || imagesData.images.length === 0 ? (
                  <div className="border border-dashed border-border rounded-xl p-8 flex flex-col items-center gap-2">
                    <Image className="w-8 h-8 text-muted-foreground/40" />
                    <p className="text-xs text-muted-foreground">No generated images yet</p>
                    <p className="text-[10px] text-muted-foreground/60">Use the Image tab to generate some first</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {imagesData.images.filter(img => img.imageUrl).map((img) => (
                      <button
                        key={img.id}
                        onClick={() => setSelectedGeneratedImageUrl(img.imageUrl ?? null)}
                        className={cn(
                          "relative aspect-square rounded-lg overflow-hidden border-2 transition-all",
                          selectedGeneratedImageUrl === img.imageUrl
                            ? "border-white/60 ring-1 ring-white/20"
                            : "border-transparent hover:border-white/20"
                        )}
                      >
                        <img src={img.imageUrl!} alt={img.prompt} className="w-full h-full object-cover" />
                        {selectedGeneratedImageUrl === img.imageUrl && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                            <CheckCircle2 className="w-5 h-5 text-white" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Topic */}
          <div className="mb-6">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Topic / Voiceover Script <span className="text-muted-foreground/50 normal-case font-normal">(optional)</span>
            </p>
            <Textarea
              placeholder="e.g. A breathtaking journey through tomorrow's cities — where innovation meets nature..."
              className="resize-none text-sm p-3 bg-card border-border rounded-xl focus-visible:ring-1 focus-visible:ring-white/20 min-h-[100px] leading-relaxed placeholder:text-muted-foreground/40"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>

          {/* Format */}
          <div className="mb-6">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Format
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(["shorts", "long"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setVideoFormat(f)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-colors",
                    videoFormat === f
                      ? "border-white/30 bg-white/5 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-white/15"
                  )}
                >
                  {f === "shorts" ? (
                    <Smartphone className="w-5 h-5" />
                  ) : (
                    <MonitorPlay className="w-5 h-5" />
                  )}
                  <div className="text-center">
                    <p className="text-xs font-medium leading-tight">
                      {f === "shorts" ? "Shorts" : "Long Form"}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {f === "shorts" ? "9:16" : "16:9"}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Language */}
          <div className="mb-6">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Globe className="w-3 h-3" />
              Language
            </p>
            <div className="relative">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className={cn(
                  "w-full h-9 px-3 pr-8 rounded-lg border border-border bg-card text-xs font-medium text-foreground",
                  "appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-white/20"
                )}
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </div>

          {/* Voice */}
          <div className="mb-8">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Voice
            </p>
            {voicesLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-10 bg-card border border-border rounded-lg animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-1.5">
                {voicesData?.voices.slice(0, 5).map((voice) => (
                  <button
                    key={voice.id}
                    onClick={() => setVoiceId(voiceId === voice.id ? null : voice.id)}
                    className={cn(
                      "w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-left transition-colors",
                      voiceId === voice.id
                        ? "border-white/30 bg-white/5"
                        : "border-border bg-card hover:border-white/15"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Volume2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <span className="text-xs font-medium truncate">{voice.name}</span>
                    </div>
                    <span className="text-[10px] text-muted-foreground capitalize shrink-0 ml-2">
                      {voice.gender}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button
            onClick={handleSubmit}
            disabled={!effectiveImageUrl || createFromImageMutation.isPending || limitReached}
            className="h-10 px-6 rounded-lg bg-white text-black hover:bg-white/90 text-sm font-medium gap-2 disabled:opacity-40 w-full"
          >
            {createFromImageMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Starting...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Create Video
              </>
            )}
          </Button>
        </>
      )}

      {generatingId && (
        <GenerationStatus
          videoId={generatingId}
          onDone={() => setLocation("/videos")}
        />
      )}
    </div>
  );
}

export default function Create() {
  const [, setLocation] = useLocation();
  const { data: subData } = useGetSubscription();
  const { data: voicesData, isLoading: voicesLoading } = useListVoices();
  const { data: templatesData } = useListTemplates();
  const createMutation = useCreateVideo();

  const getSearchParam = (key: string) =>
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get(key) : null;

  const [mode, setMode] = useState<Mode>((getSearchParam("mode") as Mode) || "video");
  const [imageToVideoUrl, setImageToVideoUrl] = useState<string>(getSearchParam("imageUrl") || "");

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const newMode = (params.get("mode") as Mode) || "video";
      setMode(newMode);
      if (newMode === "image-to-video") {
        const url = params.get("imageUrl");
        if (url) setImageToVideoUrl(decodeURIComponent(url));
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleUseInVideo = (imgUrl: string) => {
    setImageToVideoUrl(imgUrl);
    setMode("image-to-video");
  };
  const [topic, setTopic] = useState("");
  const [videoFormat, setVideoFormat] = useState<"shorts" | "long">("shorts");
  const [tone, setTone] = useState<ToneId>("motivational");
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [viralHook, setViralHook] = useState(true);
  const [visualStyle, setVisualStyle] = useState<VisualStyleId>("cinematic");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [showCustomScript, setShowCustomScript] = useState(false);
  const [customScript, setCustomScript] = useState("");
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [settingsCollapsed, setSettingsCollapsed] = useState(false);

  const plan = subData?.plan || "free";
  const limitReached = plan === "free" && (subData?.videosToday || 0) >= (subData?.dailyLimit || 2);

  const handleSubmit = () => {
    if (!topic || topic.length < 3 || generatingId) return;
    createMutation.mutate(
      {
        data: {
          topic,
          format: videoFormat,
          tone,
          voiceId: voiceId || undefined,
          templateId: templateId || undefined,
          viralHook,
          visualStyle,
          language,
          customScript: customScript.trim() || undefined,
        },
      },
      {
        onSuccess: (res) => {
          setGeneratingId(res.video.id);
        },
      }
    );
  };

  const MODE_TABS: { id: Mode; label: string; icon: React.ReactNode }[] = [
    { id: "video", label: "Video", icon: <Film className="w-3.5 h-3.5" /> },
    { id: "image", label: "Image", icon: <Image className="w-3.5 h-3.5" /> },
    { id: "image-to-video", label: "Image to Video", icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Mode switcher */}
      <div className="shrink-0 flex items-center gap-1 px-6 py-3 border-b border-border bg-background">
        {MODE_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setMode(tab.id)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
              mode === tab.id
                ? "bg-white/10 text-foreground border border-white/15"
                : "text-muted-foreground hover:text-foreground hover:bg-white/5"
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 flex overflow-hidden">
        {mode === "image" && <ImageTab onUseInVideo={handleUseInVideo} />}
        {mode === "image-to-video" && <ImageToVideoTab prefillImageUrl={imageToVideoUrl} onModeChange={setMode} />}

        {mode === "video" && (
          <>
            {/* Left panel: prompt + progress */}
            <div className="flex-1 flex flex-col px-8 py-8 border-r border-border overflow-y-auto">
              <h1 className="text-xl font-semibold mb-1">New video</h1>
              <p className="text-sm text-muted-foreground mb-8">
                Describe what your video should be about.
              </p>

              {limitReached && !generatingId && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-400/5 border border-amber-400/20 mb-6">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-amber-400">Daily limit reached</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      You've used your 2 free videos today.{" "}
                      <button
                        onClick={() => setLocation("/upgrade")}
                        className="underline text-foreground"
                      >
                        Upgrade to Pro
                      </button>{" "}
                      for unlimited videos.
                    </p>
                  </div>
                </div>
              )}

              <Textarea
                placeholder="e.g. 3 harsh truths about building a startup that nobody talks about..."
                className="resize-none text-base p-4 bg-card border-border rounded-xl focus-visible:ring-1 focus-visible:ring-white/20 min-h-[200px] leading-relaxed placeholder:text-muted-foreground/40"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                disabled={limitReached || !!generatingId}
              />

              {!generatingId && (
                <div className="mt-6 flex items-center gap-3">
                  <Button
                    onClick={handleSubmit}
                    disabled={!topic || topic.length < 3 || createMutation.isPending || limitReached}
                    className="h-10 px-6 rounded-lg bg-white text-black hover:bg-white/90 text-sm font-medium gap-2 disabled:opacity-40"
                  >
                    {createMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Starting...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate
                      </>
                    )}
                  </Button>
                  {topic.length > 0 && (
                    <p className="text-xs text-muted-foreground">{topic.length} chars</p>
                  )}
                </div>
              )}

              {generatingId && (
                <GenerationStatus
                  videoId={generatingId}
                  onDone={() => setLocation("/videos")}
                />
              )}
            </div>

            {/* Right panel: settings (collapsible) */}
            <div
              className={cn(
                "shrink-0 flex flex-col border-l border-border transition-all duration-200",
                settingsCollapsed ? "w-12" : "w-72 overflow-y-auto"
              )}
            >
              {/* Collapse toggle */}
              <div className="h-14 flex items-center justify-center border-b border-border shrink-0">
                <button
                  onClick={() => setSettingsCollapsed((v) => !v)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  title={settingsCollapsed ? "Expand settings" : "Collapse settings"}
                >
                  {settingsCollapsed ? (
                    <Sparkles className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              </div>

              {settingsCollapsed ? null : (
              <div className="px-6 py-8 space-y-8">
                {/* Format */}
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                    Format
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["shorts", "long"] as const).map((f) => (
                      <button
                        key={f}
                        onClick={() => !generatingId && setVideoFormat(f)}
                        disabled={!!generatingId}
                        className={cn(
                          "flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-colors disabled:opacity-50",
                          videoFormat === f
                            ? "border-white/30 bg-white/5 text-foreground"
                            : "border-border bg-card text-muted-foreground hover:border-white/15"
                        )}
                      >
                        {f === "shorts" ? (
                          <Smartphone className="w-5 h-5" />
                        ) : (
                          <MonitorPlay className="w-5 h-5" />
                        )}
                        <div className="text-center">
                          <p className="text-xs font-medium leading-tight">
                            {f === "shorts" ? "Shorts" : "Long Form"}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {f === "shorts" ? "9:16" : "16:9"}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Visual Style */}
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <Palette className="w-3 h-3" />
                    Visual Style
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {VISUAL_STYLES.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => !generatingId && setVisualStyle(s.id)}
                        disabled={!!generatingId}
                        className={cn(
                          "px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors disabled:opacity-50",
                          visualStyle === s.id
                            ? "border-white/30 bg-white/10 text-foreground"
                            : "border-border bg-card text-muted-foreground hover:border-white/15 hover:text-foreground"
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Language */}
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <Globe className="w-3 h-3" />
                    Language
                  </p>
                  <div className="relative">
                    <select
                      value={language}
                      onChange={(e) => !generatingId && setLanguage(e.target.value as LanguageCode)}
                      disabled={!!generatingId}
                      className={cn(
                        "w-full h-9 px-3 pr-8 rounded-lg border border-border bg-card text-xs font-medium text-foreground",
                        "appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-white/20",
                        "disabled:opacity-50"
                      )}
                    >
                      {LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  </div>
                </div>

                {/* Tone */}
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                    Tone
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {TONES.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => !generatingId && setTone(t.id)}
                        disabled={!!generatingId}
                        className={cn(
                          "px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors disabled:opacity-50",
                          tone === t.id
                            ? "border-white/30 bg-white/10 text-foreground"
                            : "border-border bg-card text-muted-foreground hover:border-white/15 hover:text-foreground"
                        )}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Voice */}
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                    Voice
                  </p>
                  {voicesLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="h-10 bg-card border border-border rounded-lg animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {voicesData?.voices.map((voice) => (
                        <button
                          key={voice.id}
                          onClick={() => !generatingId && setVoiceId(voiceId === voice.id ? null : voice.id)}
                          disabled={!!generatingId}
                          className={cn(
                            "w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-left transition-colors disabled:opacity-50",
                            voiceId === voice.id
                              ? "border-white/30 bg-white/5"
                              : "border-border bg-card hover:border-white/15"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Volume2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span className="text-xs font-medium truncate">{voice.name}</span>
                          </div>
                          <span className="text-[10px] text-muted-foreground capitalize shrink-0 ml-2">
                            {voice.gender}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Template */}
                {templatesData && templatesData.templates.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                      Template
                    </p>
                    <div className="space-y-1.5">
                      <button
                        onClick={() => !generatingId && setTemplateId(null)}
                        disabled={!!generatingId}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-colors disabled:opacity-50",
                          templateId === null
                            ? "border-white/30 bg-white/5"
                            : "border-border bg-card hover:border-white/15"
                        )}
                      >
                        <Clapperboard className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <span className="text-xs font-medium">No template</span>
                      </button>
                      {templatesData.templates.map((tmpl) => (
                        <button
                          key={tmpl.id}
                          onClick={() => {
                            if (generatingId) return;
                            setTemplateId(tmpl.id);
                            setVideoFormat(tmpl.format as "shorts" | "long");
                            setTone(tmpl.tone as ToneId);
                          }}
                          disabled={!!generatingId}
                          className={cn(
                            "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-colors disabled:opacity-50",
                            templateId === tmpl.id
                              ? "border-white/30 bg-white/5"
                              : "border-border bg-card hover:border-white/15"
                          )}
                        >
                          <Clapperboard className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">{tmpl.name}</p>
                            {tmpl.description && (
                              <p className="text-[10px] text-muted-foreground truncate">{tmpl.description}</p>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Viral hook toggle */}
                <div className="flex items-center justify-between py-3 border-t border-border">
                  <div>
                    <Label className="text-xs font-medium flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-muted-foreground" />
                      Viral hook
                    </Label>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Auto-generate a high-retention opener
                    </p>
                  </div>
                  <Switch
                    checked={viralHook}
                    onCheckedChange={setViralHook}
                    disabled={!!generatingId}
                  />
                </div>

                {/* Custom Script */}
                <div className="border-t border-border pt-6">
                  <button
                    onClick={() => setShowCustomScript((v) => !v)}
                    disabled={!!generatingId}
                    className="w-full flex items-center justify-between text-xs font-medium text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors disabled:opacity-40 mb-3"
                  >
                    <span className="flex items-center gap-1.5">
                      <PenLine className="w-3 h-3" />
                      Custom Script
                    </span>
                    <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", showCustomScript && "rotate-180")} />
                  </button>
                  {showCustomScript && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="overflow-hidden"
                    >
                      <Textarea
                        placeholder="Paste your script here. Skips AI generation and uses this text directly for the voiceover..."
                        className="resize-none text-xs p-3 bg-card border-border rounded-lg focus-visible:ring-1 focus-visible:ring-white/20 min-h-[120px] leading-relaxed placeholder:text-muted-foreground/40"
                        value={customScript}
                        onChange={(e) => setCustomScript(e.target.value.slice(0, 3000))}
                        disabled={limitReached || !!generatingId}
                      />
                      <p className="text-[10px] text-muted-foreground mt-1 text-right">
                        {customScript.length}/3000
                      </p>
                    </motion.div>
                  )}
                </div>
              </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
