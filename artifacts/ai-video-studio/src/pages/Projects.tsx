import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderOpen,
  Trash2,
  Download,
  Image,
  Video,
  Music,
  Loader2,
  Play,
  X,
  Pencil,
  Check,
  Volume2,
  FileText,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { apiUrl } from "@/lib/api";

type ProjectType = "video" | "image" | "audio";

interface Project {
  id: string;
  title: string;
  type: ProjectType;
  toolName: string;
  fileUrl: string | null;
  metadata?: string | null;
  createdAt: string;
}

function parseProjectMetadata(metadata?: string | null): Record<string, unknown> {
  if (!metadata) return {};
  try { return JSON.parse(metadata) as Record<string, unknown>; } catch { return {}; }
}

interface VideoItem {
  id: string;
  prompt: string;
  status: string;
  videoUrl: string | null;
  createdAt: string;
  title?: string;
}

interface GeneratedImage {
  id: string;
  prompt: string;
  imageUrl: string;
  createdAt: string;
}

type Tab = "all" | "video" | "image" | "audio";

type PreviewItem =
  | { kind: "project"; data: Project }
  | { kind: "video"; data: VideoItem }
  | { kind: "image"; data: GeneratedImage };

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "all", label: "All", icon: FolderOpen },
  { id: "video", label: "Videos", icon: Video },
  { id: "image", label: "Images", icon: Image },
  { id: "audio", label: "Audio", icon: Music },
];

const TYPE_COLORS: Record<ProjectType, string> = {
  video: "bg-blue-400/10 text-blue-400 border-blue-400/20",
  image: "bg-violet-400/10 text-violet-400 border-violet-400/20",
  audio: "bg-green-400/10 text-green-400 border-green-400/20",
};

const TYPE_ICONS: Record<ProjectType, React.ElementType> = {
  video: Video,
  image: Image,
  audio: Music,
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function TranscriptPreview({ metadata }: { metadata?: string | null }) {
  const [copied, setCopied] = useState(false);
  const parsed = parseProjectMetadata(metadata);
  const transcript = typeof parsed.transcript === "string" ? parsed.transcript : "";

  function handleCopy() {
    if (!transcript) return;
    navigator.clipboard.writeText(transcript).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="bg-black/30 rounded-xl p-5 flex flex-col gap-3 min-h-[180px] max-h-[60vh]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-amber-400">
          <FileText className="w-4 h-4" />
          <span className="text-xs font-medium">Transcription</span>
        </div>
        {transcript && (
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded hover:bg-white/5"
          >
            {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
        )}
      </div>
      {transcript ? (
        <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap overflow-y-auto flex-1">{transcript}</p>
      ) : (
        <p className="text-sm text-muted-foreground italic">No transcript available</p>
      )}
    </div>
  );
}

function PreviewModal({
  item,
  onClose,
  onDelete,
  onRename,
}: {
  item: PreviewItem;
  onClose: () => void;
  onDelete: () => void;
  onRename?: (title: string) => void;
}) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(() => {
    if (item.kind === "project") return item.data.title;
    if (item.kind === "video") return item.data.prompt || "Generated Video";
    return item.data.prompt;
  });
  const inputRef = useRef<HTMLInputElement>(null);

  const url =
    item.kind === "project"
      ? item.data.fileUrl
      : item.kind === "video"
        ? item.data.videoUrl
        : item.data.imageUrl;

  const mediaType: ProjectType =
    item.kind === "project"
      ? item.data.type
      : item.kind === "video"
        ? "video"
        : "image";

  const label =
    item.kind === "project"
      ? item.data.toolName.replace(/-/g, " ")
      : item.kind === "video"
        ? "text-to-video"
        : "text-to-image";

  const date =
    item.kind === "project"
      ? formatDate(item.data.createdAt)
      : item.kind === "video"
        ? formatDate(item.data.createdAt)
        : formatDate(item.data.createdAt);

  function commitRename() {
    const trimmed = titleValue.trim();
    if (!trimmed) return;
    setEditingTitle(false);
    if (item.kind === "project" && onRename && trimmed !== item.data.title) {
      onRename(trimmed);
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <motion.div
          className="bg-card border border-border rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl"
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium capitalize shrink-0", TYPE_COLORS[mediaType])}>
                {label}
              </span>
              {editingTitle ? (
                <div className="flex items-center gap-1 flex-1 min-w-0">
                  <input
                    ref={inputRef}
                    value={titleValue}
                    onChange={(e) => setTitleValue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") commitRename(); if (e.key === "Escape") setEditingTitle(false); }}
                    className="flex-1 bg-background border border-border rounded px-2 py-0.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-white/20 min-w-0"
                    autoFocus
                  />
                  <button onClick={commitRename} className="p-1 text-green-400 hover:text-green-300">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setEditingTitle(false)} className="p-1 text-muted-foreground hover:text-foreground">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{titleValue}</p>
                  {item.kind === "project" && onRename && (
                    <button
                      onClick={() => { setEditingTitle(true); setTimeout(() => inputRef.current?.select(), 10); }}
                      className="p-1 text-muted-foreground hover:text-foreground shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 ml-3 shrink-0">
              <span className="text-[10px] text-muted-foreground">{date}</span>
              <button onClick={onClose} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-white/5 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-5">
            {mediaType === "video" && url ? (
              <video
                src={url}
                controls
                autoPlay
                className="w-full rounded-xl bg-black aspect-video"
              />
            ) : mediaType === "image" && url ? (
              <img
                src={url}
                alt={titleValue}
                className="w-full rounded-xl object-contain max-h-[60vh]"
              />
            ) : mediaType === "audio" && url ? (
              <div className="bg-black/30 rounded-xl p-8 flex flex-col items-center gap-5">
                <div className="w-16 h-16 rounded-full bg-green-400/10 flex items-center justify-center">
                  <Volume2 className="w-8 h-8 text-green-400" />
                </div>
                <p className="text-sm text-muted-foreground text-center max-w-xs">{titleValue}</p>
                <audio controls src={url} className="w-full" />
              </div>
            ) : item.kind === "project" && item.data.toolName === "speech-to-text" ? (
              <TranscriptPreview metadata={item.data.metadata} />
            ) : (
              <div className="aspect-video bg-black/30 rounded-xl flex items-center justify-center">
                <p className="text-sm text-muted-foreground">No preview available</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between px-5 pb-5 gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="text-red-400 hover:text-red-300 hover:bg-red-400/10 gap-1.5"
              onClick={onDelete}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </Button>
            {url && (
              <a href={url} download target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Download className="w-3.5 h-3.5" />
                  Download
                </Button>
              </a>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function ProjectCard({
  project,
  onClick,
}: {
  project: Project;
  onClick: () => void;
}) {
  const Icon = TYPE_ICONS[project.type];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="bg-card border border-border rounded-xl overflow-hidden group cursor-pointer"
      onClick={onClick}
    >
      <div className="aspect-video bg-black/30 flex items-center justify-center relative overflow-hidden">
        {project.type === "image" && project.fileUrl ? (
          <img src={project.fileUrl} alt={project.title} className="w-full h-full object-cover" />
        ) : project.type === "video" && project.fileUrl ? (
          <video src={project.fileUrl} className="w-full h-full object-cover" muted />
        ) : project.type === "audio" && project.fileUrl ? (
          <div className="w-full h-full flex items-center justify-center bg-green-400/5">
            <Volume2 className="w-8 h-8 text-green-400/50" />
          </div>
        ) : project.toolName === "speech-to-text" ? (
          <div className="w-full h-full flex flex-col p-3 bg-amber-400/5">
            <div className="flex items-center gap-1.5 mb-2">
              <FileText className="w-3 h-3 text-amber-400/70" />
              <span className="text-[10px] text-amber-400/70 font-medium">Transcript</span>
            </div>
            <p className="text-[10px] text-muted-foreground/60 leading-relaxed line-clamp-5">
              {(parseProjectMetadata(project.metadata).transcript as string) || "No transcript"}
            </p>
          </div>
        ) : (
          <Icon className="w-10 h-10 text-muted-foreground/40" />
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
          {project.type === "audio" && project.toolName !== "speech-to-text" ? (
            <Play className="w-8 h-8 text-white" />
          ) : project.type === "video" ? (
            <Play className="w-8 h-8 text-white" />
          ) : (
            <div className="bg-black/60 rounded-lg px-3 py-1.5 text-xs text-white font-medium">View</div>
          )}
        </div>
      </div>
      <div className="p-3">
        <p className="text-xs font-medium text-foreground truncate mb-1">{project.title}</p>
        <div className="flex items-center justify-between gap-2">
          <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium capitalize", TYPE_COLORS[project.type])}>
            {project.toolName.replace(/-/g, " ")}
          </span>
          <span className="text-[10px] text-muted-foreground">{formatDate(project.createdAt)}</span>
        </div>
      </div>
    </motion.div>
  );
}

function VideoCard({ video, onClick }: { video: VideoItem; onClick: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border border-border rounded-xl overflow-hidden group cursor-pointer"
      onClick={onClick}
    >
      <div className="aspect-video bg-black/30 flex items-center justify-center relative">
        {video.videoUrl ? (
          <video src={video.videoUrl} className="w-full h-full object-cover" muted />
        ) : (
          <Video className="w-10 h-10 text-muted-foreground/40" />
        )}
        {video.videoUrl && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
            <Play className="w-8 h-8 text-white" />
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="text-xs font-medium text-foreground truncate mb-1">{video.prompt || "Generated Video"}</p>
        <div className="flex items-center justify-between gap-2">
          <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium", TYPE_COLORS.video)}>
            text-to-video
          </span>
          <span className="text-[10px] text-muted-foreground">{formatDate(video.createdAt)}</span>
        </div>
      </div>
    </motion.div>
  );
}

function ImageCard({ image, onClick }: { image: GeneratedImage; onClick: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border border-border rounded-xl overflow-hidden group cursor-pointer"
      onClick={onClick}
    >
      <div className="aspect-video bg-black/30 flex items-center justify-center relative overflow-hidden">
        <img src={image.imageUrl} alt={image.prompt} className="w-full h-full object-cover" />
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="bg-black/60 rounded-lg px-3 py-1.5 text-xs text-white font-medium">View</div>
        </div>
      </div>
      <div className="p-3">
        <p className="text-xs font-medium text-foreground truncate mb-1">{image.prompt}</p>
        <div className="flex items-center justify-between gap-2">
          <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium", TYPE_COLORS.image)}>
            text-to-image
          </span>
          <span className="text-[10px] text-muted-foreground">{formatDate(image.createdAt)}</span>
        </div>
      </div>
    </motion.div>
  );
}

export default function Projects() {
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [preview, setPreview] = useState<PreviewItem | null>(null);
  const queryClient = useQueryClient();

  const { data: projectsData, isLoading: projectsLoading } = useQuery<{ projects: Project[] }>({
    queryKey: ["projects"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/projects"), { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load projects");
      return res.json() as Promise<{ projects: Project[] }>;
    },
  });

  const { data: videosData, isLoading: videosLoading } = useQuery<{ videos: VideoItem[] }>({
    queryKey: ["videos"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/videos"), { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load videos");
      return res.json() as Promise<{ videos: VideoItem[] }>;
    },
  });

  const { data: imagesData, isLoading: imagesLoading } = useQuery<{ images: GeneratedImage[] }>({
    queryKey: ["images"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/images"), { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load images");
      return res.json() as Promise<{ images: GeneratedImage[] }>;
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(apiUrl(`/api/projects/${id}`), { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      setPreview(null);
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  const deleteVideoMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(apiUrl(`/api/videos/${id}`), { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      setPreview(null);
      void queryClient.invalidateQueries({ queryKey: ["videos"] });
    },
  });

  const deleteImageMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(apiUrl(`/api/images/${id}`), { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      setPreview(null);
      void queryClient.invalidateQueries({ queryKey: ["images"] });
    },
  });

  const renameProjectMutation = useMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => {
      const res = await fetch(apiUrl(`/api/projects/${id}`), {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) throw new Error("Rename failed");
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["projects"] }); },
  });

  function handleDelete() {
    if (!preview) return;
    if (preview.kind === "project") deleteProjectMutation.mutate(preview.data.id);
    else if (preview.kind === "video") deleteVideoMutation.mutate(preview.data.id);
    else if (preview.kind === "image") deleteImageMutation.mutate(preview.data.id);
  }

  function handleRename(title: string) {
    if (!preview || preview.kind !== "project") return;
    renameProjectMutation.mutate({ id: preview.data.id, title });
  }

  const projects = projectsData?.projects ?? [];
  const completedVideos = (videosData?.videos ?? []).filter((v) => v.status === "completed" && v.videoUrl);
  const generatedImages = imagesData?.images ?? [];

  const isLoading = projectsLoading || videosLoading || imagesLoading;

  const studioProjects = {
    video: projects.filter((p) => p.type === "video"),
    image: projects.filter((p) => p.type === "image"),
    audio: projects.filter((p) => p.type === "audio"),
  };

  const totalCount = {
    all: projects.length + completedVideos.length + generatedImages.length,
    video: studioProjects.video.length + completedVideos.length,
    image: studioProjects.image.length + generatedImages.length,
    audio: studioProjects.audio.length,
  };

  return (
    <div className="px-8 py-8 max-w-5xl">
      <div className="mb-8">
        <h1 className="text-xl font-semibold mb-1">My Projects</h1>
        <p className="text-sm text-muted-foreground">
          All your generated content — videos, images, and audio files. Click any item to preview, rename, or delete.
        </p>
      </div>

      <div className="flex items-center gap-1 mb-8 border-b border-border">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const count = totalCount[tab.id];
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium transition-colors border-b-2 -mb-px",
                activeTab === tab.id
                  ? "border-white text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
              {count > 0 && (
                <span className={cn(
                  "px-1.5 py-0.5 rounded-full text-[10px] font-semibold",
                  activeTab === tab.id ? "bg-white/10 text-foreground" : "bg-white/5 text-muted-foreground"
                )}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Loading projects...</span>
        </div>
      ) : totalCount[activeTab] === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
          <div className="w-14 h-14 rounded-xl bg-white/5 flex items-center justify-center">
            <FolderOpen className="w-7 h-7 text-muted-foreground/50" />
          </div>
          <div>
            <p className="text-sm font-medium mb-1">No projects yet</p>
            <p className="text-xs text-muted-foreground">
              Start generating content with any tool in the sidebar.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <AnimatePresence mode="popLayout">
            {(activeTab === "all" || activeTab === "video") && (
              <>
                {completedVideos.map((v) => (
                  <VideoCard key={`vid-${v.id}`} video={v} onClick={() => setPreview({ kind: "video", data: v })} />
                ))}
                {studioProjects.video.map((p) => (
                  <ProjectCard key={p.id} project={p} onClick={() => setPreview({ kind: "project", data: p })} />
                ))}
              </>
            )}

            {(activeTab === "all" || activeTab === "image") && (
              <>
                {generatedImages.map((img) => (
                  <ImageCard key={`img-${img.id}`} image={img} onClick={() => setPreview({ kind: "image", data: img })} />
                ))}
                {studioProjects.image.map((p) => (
                  <ProjectCard key={p.id} project={p} onClick={() => setPreview({ kind: "project", data: p })} />
                ))}
              </>
            )}

            {(activeTab === "all" || activeTab === "audio") &&
              studioProjects.audio.map((p) => (
                <ProjectCard key={p.id} project={p} onClick={() => setPreview({ kind: "project", data: p })} />
              ))
            }
          </AnimatePresence>
        </div>
      )}

      {preview && (
        <PreviewModal
          item={preview}
          onClose={() => setPreview(null)}
          onDelete={handleDelete}
          onRename={handleRename}
        />
      )}
    </div>
  );
}
