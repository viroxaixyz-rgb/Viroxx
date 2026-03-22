import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { PageShell } from "@/components/Sidebar";
import { CheckCircle2, XCircle, RefreshCw } from "lucide-react";

export default function ApiStatusPage() {
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin", "api-status"],
    queryFn: api.apiStatus,
  });

  return (
    <PageShell title="API Status">
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-muted-foreground">
          Shows whether each external API key is configured.
        </p>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-border hover:bg-accent transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Object.entries(data?.apis ?? {}).map(([key, info]) => (
            <div key={key} className="admin-card p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-medium text-sm">{info.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 uppercase tracking-wide">
                    {key}
                  </p>
                </div>
                {info.configured ? (
                  <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-destructive shrink-0" />
                )}
              </div>
              <div
                className={`text-xs font-medium px-2 py-1 rounded inline-block ${
                  info.configured
                    ? "bg-green-500/15 text-green-400"
                    : "bg-destructive/15 text-destructive"
                }`}
              >
                {info.configured ? "Configured" : "Not configured"}
              </div>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}
