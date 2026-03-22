import { useState } from "react";
import { useListVideos } from "@workspace/api-client-react";
import type { Video } from "@workspace/api-client-react";
import { VideoCard } from "@/components/VideoCard";
import { Button } from "@/components/ui/button";
import { Film } from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";

type FormatFilter = "all" | "shorts" | "long";
type SortKey = "newest" | "oldest";

export default function Videos() {
  const { data, isLoading, refetch } = useListVideos();
  const [formatFilter, setFormatFilter] = useState<FormatFilter>("all");
  const [sort, setSort] = useState<SortKey>("newest");

  const allVideos: Video[] = data?.videos || [];

  const filtered = allVideos
    .filter((v) => formatFilter === "all" || v.format === formatFilter)
    .sort((a, b) => {
      const da = new Date(a.createdAt).getTime();
      const db = new Date(b.createdAt).getTime();
      return sort === "newest" ? db - da : da - db;
    });

  return (
    <div className="px-8 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-xl font-semibold">My Videos</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {allVideos.length} video{allVideos.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Filter + Sort bar */}
        <div className="flex items-center gap-2">
          {/* Format filter */}
          <div className="flex items-center gap-1 p-1 bg-card border border-border rounded-lg">
            {(["all", "shorts", "long"] as FormatFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFormatFilter(f)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                  formatFilter === f
                    ? "bg-white text-black"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {f === "all" ? "All" : f === "shorts" ? "Shorts" : "Long Form"}
              </button>
            ))}
          </div>

          {/* Sort */}
          <div className="flex items-center gap-1 p-1 bg-card border border-border rounded-lg">
            {(["newest", "oldest"] as SortKey[]).map((s) => (
              <button
                key={s}
                onClick={() => setSort(s)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-colors capitalize",
                  sort === s
                    ? "bg-white text-black"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {s === "newest" ? "Newest" : "Oldest"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[9/16] bg-card border border-border rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-32 border border-dashed border-border rounded-xl text-center">
          <Film className="w-10 h-10 text-muted-foreground/30 mb-4" />
          <h3 className="text-sm font-medium mb-1">
            {allVideos.length === 0 ? "Your library is empty" : "No videos match this filter"}
          </h3>
          <p className="text-xs text-muted-foreground mb-6">
            {allVideos.length === 0
              ? "Generate your first AI video to see it here."
              : "Try a different format or sort."}
          </p>
          {allVideos.length === 0 && (
            <Link href="/create">
              <Button className="h-9 px-4 text-sm rounded-lg bg-white text-black hover:bg-white/90 font-medium">
                Create video
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
          <AnimatePresence mode="popLayout">
            {filtered.map((video) => (
              <motion.div
                key={video.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.15 }}
              >
                <VideoCard video={video} onDeleted={() => refetch()} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
