import { useState } from "react";
import { useAuth } from "@workspace/replit-auth-web";
import { useGetSubscription, useListVideos, useListImages, useDeleteImage, getListImagesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { VideoCard } from "@/components/VideoCard";
import { Plus, Film, AlertCircle, Image, Trash2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type DashboardTab = "videos" | "images";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: subData } = useGetSubscription();
  const { data: videoData, isLoading: videosLoading, refetch: refetchVideos } = useListVideos();
  const { data: imagesData, isLoading: imagesLoading } = useListImages({
    query: { queryKey: getListImagesQueryKey(), refetchInterval: 5000 },
  });
  const deleteImageMutation = useDeleteImage();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<DashboardTab>("videos");
  const [confirmDeleteImageId, setConfirmDeleteImageId] = useState<string | null>(null);

  const recentVideos = videoData?.videos.slice(0, 8) || [];
  const totalVideos = videoData?.videos.length || 0;
  const allImages = imagesData?.images || [];
  const plan = subData?.plan === "pro" ? "Pro" : "Free";
  const usedToday = subData?.videosToday || 0;
  const limit = subData?.dailyLimit || 2;
  const isLimitReached = plan === "Free" && usedToday >= limit;

  const handleDeleteImage = () => {
    if (!confirmDeleteImageId) return;
    deleteImageMutation.mutate(
      { id: confirmDeleteImageId },
      {
        onSuccess: () => {
          setConfirmDeleteImageId(null);
          queryClient.invalidateQueries({ queryKey: getListImagesQueryKey() });
        },
      }
    );
  };

  return (
    <div className="px-8 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-xl font-semibold">
            {user?.firstName ? `Hey, ${user.firstName}` : "Studio"}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {plan === "Free"
              ? `${usedToday} of ${limit} videos used today`
              : "Unlimited plan · No daily limit"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isLimitReached && (
            <div className="flex items-center gap-2 text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 px-3 py-1.5 rounded-lg">
              <AlertCircle className="w-3.5 h-3.5" />
              Daily limit reached —{" "}
              <Link href="/upgrade">
                <span className="underline cursor-pointer">Upgrade</span>
              </Link>
            </div>
          )}
          <Link href="/create">
            <Button className="h-9 px-4 rounded-lg bg-white text-black hover:bg-white/90 text-sm font-medium gap-1.5">
              <Plus className="w-4 h-4" />
              Create
            </Button>
          </Link>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex items-center gap-1 mb-6 border-b border-border pb-4">
        <button
          onClick={() => setTab("videos")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
            tab === "videos"
              ? "bg-white/10 text-foreground border border-white/15"
              : "text-muted-foreground hover:text-foreground hover:bg-white/5"
          )}
        >
          <Film className="w-3.5 h-3.5" />
          Videos
          {totalVideos > 0 && (
            <span className="ml-1 text-[10px] text-muted-foreground">({totalVideos})</span>
          )}
        </button>
        <button
          onClick={() => setTab("images")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
            tab === "images"
              ? "bg-white/10 text-foreground border border-white/15"
              : "text-muted-foreground hover:text-foreground hover:bg-white/5"
          )}
        >
          <Image className="w-3.5 h-3.5" />
          Images
          {allImages.length > 0 && (
            <span className="ml-1 text-[10px] text-muted-foreground">({allImages.length})</span>
          )}
        </button>
      </div>

      {tab === "videos" && (
        <div>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Recent
            </h2>
            {totalVideos > 8 && (
              <Link href="/videos">
                <span className="text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer">
                  View all {totalVideos}
                </span>
              </Link>
            )}
          </div>

          {videosLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-[9/16] bg-card border border-border rounded-xl animate-pulse" />
              ))}
            </div>
          ) : recentVideos.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-32 border border-dashed border-border rounded-xl text-center">
              <Film className="w-10 h-10 text-muted-foreground/30 mb-4" />
              <h3 className="text-sm font-medium mb-1">No videos yet</h3>
              <p className="text-xs text-muted-foreground mb-6 max-w-xs">
                Create your first AI video. It takes less than a minute.
              </p>
              <Link href="/create">
                <Button className="h-9 px-4 text-sm rounded-lg bg-white text-black hover:bg-white/90 font-medium">
                  Create first video
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
              {recentVideos.map((video) => (
                <VideoCard key={video.id} video={video} onDeleted={() => refetchVideos()} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "images" && (
        <div>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Generated Images
            </h2>
            <Link href="/create?mode=image">
              <Button
                variant="outline"
                className="h-7 px-3 rounded-lg border-border text-xs font-medium gap-1"
              >
                <Plus className="w-3 h-3" />
                New Image
              </Button>
            </Link>
          </div>

          {imagesLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-video bg-card border border-border rounded-xl animate-pulse" />
              ))}
            </div>
          ) : allImages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-32 border border-dashed border-border rounded-xl text-center">
              <Image className="w-10 h-10 text-muted-foreground/30 mb-4" />
              <h3 className="text-sm font-medium mb-1">No images yet</h3>
              <p className="text-xs text-muted-foreground mb-6 max-w-xs">
                Generate your first AI image from the Create page.
              </p>
              <Link href="/create?mode=image">
                <Button className="h-9 px-4 text-sm rounded-lg bg-white text-black hover:bg-white/90 font-medium">
                  Generate first image
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
              {allImages.map((img) => (
                <div
                  key={img.id}
                  className="group relative aspect-video bg-card border border-border rounded-xl overflow-hidden"
                >
                  {img.imageUrl ? (
                    <img
                      src={img.imageUrl}
                      alt={img.prompt}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                      <p className="text-[10px] text-muted-foreground">Generating...</p>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => setConfirmDeleteImageId(img.id)}
                        className="w-7 h-7 rounded-lg bg-black/60 flex items-center justify-center text-red-400 hover:bg-black/80 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div>
                      <p className="text-[10px] text-white/80 leading-tight line-clamp-2 mb-2">
                        {img.prompt}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-white/60 capitalize">
                          {img.style}
                        </span>
                        {img.imageUrl && (
                          <Link href={`/create?mode=image-to-video&imageUrl=${encodeURIComponent(img.imageUrl)}`}>
                            <span className="text-[10px] text-white bg-white/20 px-1.5 py-0.5 rounded hover:bg-white/30 transition-colors cursor-pointer">
                              → Video
                            </span>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Dialog open={!!confirmDeleteImageId} onOpenChange={(open) => !open && setConfirmDeleteImageId(null)}>
        <DialogContent className="sm:max-w-md border-border bg-card">
          <DialogHeader>
            <DialogTitle>Delete image</DialogTitle>
            <DialogDescription>
              This action cannot be undone. The image will be permanently removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              className="border-border"
              onClick={() => setConfirmDeleteImageId(null)}
              disabled={deleteImageMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteImage}
              disabled={deleteImageMutation.isPending}
            >
              {deleteImageMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
