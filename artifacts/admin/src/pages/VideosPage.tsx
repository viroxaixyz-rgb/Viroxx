import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type Video } from "@/lib/api";
import { PageShell } from "@/components/Sidebar";
import { Trash2, ChevronLeft, ChevronRight, X } from "lucide-react";

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    completed: "bg-green-500/20 text-green-400",
    processing: "bg-yellow-500/20 text-yellow-400",
    failed: "bg-destructive/20 text-destructive",
    pending: "bg-secondary text-muted-foreground",
  };
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${colors[status] ?? "bg-secondary text-muted-foreground"}`}>
      {status}
    </span>
  );
}

function VideoDrawer({ video, onClose }: { video: Video; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/60" onClick={onClose} />
      <div className="w-96 bg-card border-l border-border flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="font-semibold text-sm">Video Details</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-accent transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Topic</p>
            <p className="font-medium">{video.topic}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Format</p>
              <p>{video.format}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Tone</p>
              <p>{video.tone}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Status</p>
              <StatusBadge status={video.status} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Duration</p>
              <p>{video.durationSeconds ? `${video.durationSeconds}s` : "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Visual Style</p>
              <p className="capitalize">{video.visualStyle ?? "cinematic"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Language</p>
              <p className="uppercase">{video.language ?? "en"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Watermark</p>
              <p>{video.hasWatermark ? "Yes" : "No"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Created</p>
              <p>{new Date(video.createdAt).toLocaleDateString()}</p>
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">User ID</p>
            <p className="font-mono text-xs text-muted-foreground">{video.userId}</p>
          </div>
          {video.errorMessage && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">Error</p>
              <p className="text-destructive text-xs font-mono bg-destructive/10 rounded p-2 whitespace-pre-wrap">
                {video.errorMessage}
              </p>
            </div>
          )}
          {video.customScript && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">Custom Script</p>
              <p className="text-xs text-muted-foreground bg-muted rounded p-3 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                {video.customScript}
              </p>
            </div>
          )}
          {video.script && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">Generated Script</p>
              <p className="text-xs text-muted-foreground bg-muted rounded p-3 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                {video.script}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VideosPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [userIdFilter, setUserIdFilter] = useState("");
  const [fromFilter, setFromFilter] = useState("");
  const [toFilter, setToFilter] = useState("");
  const [selected, setSelected] = useState<Video | null>(null);
  const [toDelete, setToDelete] = useState<Video | null>(null);
  const LIMIT = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "videos", page, statusFilter, userIdFilter, fromFilter, toFilter],
    queryFn: () =>
      api.videos({
        page,
        limit: LIMIT,
        status: statusFilter || undefined,
        userId: userIdFilter || undefined,
        from: fromFilter || undefined,
        to: toFilter || undefined,
      }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteVideo(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "videos"] });
      setToDelete(null);
    },
  });

  function handleFilterChange() {
    setPage(1);
  }

  const totalPages = Math.ceil((data?.total ?? 0) / LIMIT);

  return (
    <PageShell title="Videos">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); handleFilterChange(); }}
          className="bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>

        <input
          type="text"
          value={userIdFilter}
          onChange={(e) => { setUserIdFilter(e.target.value); handleFilterChange(); }}
          placeholder="Filter by user ID..."
          className="bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring w-56"
        />

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={fromFilter}
            onChange={(e) => { setFromFilter(e.target.value); handleFilterChange(); }}
            className="bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <span className="text-muted-foreground text-sm">to</span>
          <input
            type="date"
            value={toFilter}
            onChange={(e) => { setToFilter(e.target.value); handleFilterChange(); }}
            className="bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        {(statusFilter || userIdFilter || fromFilter || toFilter) && (
          <button
            onClick={() => {
              setStatusFilter(""); setUserIdFilter(""); setFromFilter(""); setToFilter("");
              setPage(1);
            }}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors underline"
          >
            Clear filters
          </button>
        )}

        {data && <span className="text-xs text-muted-foreground ml-auto">{data.total} videos</span>}
      </div>

      <div className="admin-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th className="text-left px-4 py-3 font-medium">Topic</th>
              <th className="text-left px-4 py-3 font-medium">Format</th>
              <th className="text-left px-4 py-3 font-medium">Style</th>
              <th className="text-left px-4 py-3 font-medium">Lang</th>
              <th className="text-left px-4 py-3 font-medium">Script</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="text-right px-4 py-3 font-medium">Duration</th>
              <th className="text-left px-4 py-3 font-medium">Created</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                  Loading...
                </td>
              </tr>
            ) : (data?.videos ?? []).length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                  No videos found.
                </td>
              </tr>
            ) : (
              (data?.videos ?? []).map((v) => (
                <tr
                  key={v.id}
                  className="border-b border-border/50 last:border-0 hover:bg-accent/40 transition-colors cursor-pointer"
                  onClick={() => setSelected(v)}
                >
                  <td className="px-4 py-3 max-w-[180px] truncate">{v.topic}</td>
                  <td className="px-4 py-3 text-muted-foreground capitalize">{v.format}</td>
                  <td className="px-4 py-3 text-muted-foreground capitalize">{v.visualStyle ?? "cinematic"}</td>
                  <td className="px-4 py-3 text-muted-foreground uppercase">{v.language ?? "en"}</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {v.customScript
                      ? <span className="px-1.5 py-0.5 bg-white/10 rounded text-[10px]" title={v.customScript}>Custom</span>
                      : <span className="text-muted-foreground/40">AI</span>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={v.status} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                    {v.durationSeconds ? `${v.durationSeconds}s` : "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {new Date(v.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      title="Delete"
                      onClick={(e) => { e.stopPropagation(); setToDelete(v); }}
                      className="p-1.5 rounded hover:bg-destructive/20 transition-colors text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="text-muted-foreground">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-1.5 rounded border border-border hover:bg-accent disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded border border-border hover:bg-accent disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {selected && <VideoDrawer video={selected} onClose={() => setSelected(null)} />}

      {toDelete && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
          <div className="admin-card p-6 w-full max-w-sm">
            <h2 className="font-semibold mb-2">Delete video?</h2>
            <p className="text-sm text-muted-foreground mb-6">
              This will permanently delete "{toDelete.topic}".
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setToDelete(null)}
                className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-accent transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteMut.mutate(toDelete.id)}
                disabled={deleteMut.isPending}
                className="px-4 py-2 text-sm rounded-lg font-medium bg-destructive text-destructive-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
