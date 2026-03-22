import { useState } from "react";
import { useDeleteVideo } from "@workspace/api-client-react";
import type { Video } from "@workspace/api-client-react";
import { formatDuration, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Play, Download, Trash2, Clapperboard, Loader2 } from "lucide-react";
import { format } from "date-fns";

interface VideoCardProps {
  video: Video;
  onDeleted?: () => void;
}

export function VideoCard({ video, onDeleted }: VideoCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const deleteMutation = useDeleteVideo();

  const isShorts = video.format === "shorts";

  const statusStyle = (status: string) => {
    if (status === "completed") return "text-green-400 bg-green-400/10 border-green-400/20";
    if (status === "failed") return "text-red-400 bg-red-400/10 border-red-400/20";
    return "text-white/50 bg-white/5 border-white/10";
  };

  const handleDelete = () => {
    deleteMutation.mutate(
      { id: video.id },
      {
        onSuccess: () => {
          setConfirmDelete(false);
          onDeleted?.();
        },
      }
    );
  };

  return (
    <>
      <div className="group relative">
        <div
          className={cn(
            "relative overflow-hidden rounded-xl border border-border bg-card",
            isShorts ? "aspect-[9/16]" : "aspect-video"
          )}
        >
          {video.thumbnailUrl ? (
            <img
              src={video.thumbnailUrl}
              alt={video.topic}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Clapperboard className="w-8 h-8 text-muted-foreground/20" />
            </div>
          )}

          {/* Status badge */}
          <div className="absolute top-2 left-2">
            <span
              className={cn(
                "text-[10px] font-medium px-2 py-0.5 rounded-md border capitalize",
                statusStyle(video.status)
              )}
            >
              {video.status === "completed" ? "Ready" : video.status.replace(/_/g, " ")}
            </span>
          </div>

          {/* Duration */}
          {video.durationSeconds && (
            <div className="absolute bottom-2 right-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/70 text-white/80">
              {formatDuration(video.durationSeconds)}
            </div>
          )}

          {/* Hover overlay with actions */}
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            {video.status === "completed" && video.videoUrl && (
              <button
                onClick={() => setPlayingUrl(video.videoUrl ?? null)}
                className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
                title="Play"
              >
                <Play className="w-4 h-4 text-black ml-0.5" />
              </button>
            )}
            {video.status === "completed" && video.videoUrl && (
              <a
                href={`/api/videos/${video.id}/download`}
                download={`video-${video.id}.mp4`}
                onClick={(e) => e.stopPropagation()}
                className="w-10 h-10 rounded-full bg-white/20 border border-white/30 flex items-center justify-center hover:bg-white/30 transition-colors"
                title="Download"
              >
                <Download className="w-4 h-4 text-white" />
              </a>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); setConfirmDelete(true); }}
              className="w-10 h-10 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center hover:bg-red-500/30 transition-colors"
              title="Delete"
            >
              <Trash2 className="w-4 h-4 text-red-400" />
            </button>
          </div>
        </div>

        <div className="mt-2 px-0.5">
          <p className="text-xs font-medium line-clamp-1 text-foreground/80" title={video.topic}>
            {video.topic}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {format(new Date(video.createdAt), "MMM d, yyyy")}
          </p>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <Dialog open={confirmDelete} onOpenChange={(open) => !open && setConfirmDelete(false)}>
        <DialogContent className="sm:max-w-md border-border bg-card">
          <DialogHeader>
            <DialogTitle>Delete video</DialogTitle>
            <DialogDescription>
              This action cannot be undone. The video will be permanently removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              className="border-border"
              onClick={() => setConfirmDelete(false)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Video player dialog */}
      <Dialog open={!!playingUrl} onOpenChange={(open) => !open && setPlayingUrl(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden border-border bg-black">
          <DialogTitle className="sr-only">Video Player</DialogTitle>
          {playingUrl && (
            <video
              src={playingUrl}
              controls
              autoPlay
              className="w-full max-h-[85vh] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
