import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { PageShell } from "@/components/Sidebar";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

const TOOLTIP_STYLE = {
  backgroundColor: "#111",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "6px",
  color: "rgba(255,255,255,0.9)",
  fontSize: 12,
};

export default function AnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "analytics"],
    queryFn: api.analytics,
  });

  if (isLoading) {
    return (
      <PageShell title="Analytics">
        <div className="text-sm text-muted-foreground">Loading...</div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Analytics">
      <div className="space-y-6">
        <div className="admin-card p-5">
          <p className="text-sm font-medium mb-1">Daily Active Users (30 days)</p>
          <p className="text-xs text-muted-foreground mb-4">Unique users active per day (by last activity)</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data?.dailyActiveUsers ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 13%)" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }}
                tickFormatter={(v) => v.slice(5)}
              />
              <YAxis tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Line
                type="monotone"
                dataKey="count"
                stroke="hsl(0 0% 90%)"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="admin-card p-5">
          <p className="text-sm font-medium mb-1">Daily Signups (30 days)</p>
          <p className="text-xs text-muted-foreground mb-4">New user registrations per day</p>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={data?.dailySignups ?? []}>
              <defs>
                <linearGradient id="signupGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(0 0% 80%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(0 0% 80%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 13%)" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }}
                tickFormatter={(v) => v.slice(5)}
              />
              <YAxis tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Area
                type="monotone"
                dataKey="count"
                stroke="hsl(0 0% 80%)"
                strokeWidth={2}
                fill="url(#signupGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="admin-card p-5">
          <p className="text-sm font-medium mb-1">Video Generation Trend (30 days)</p>
          <p className="text-xs text-muted-foreground mb-4">Videos created per day</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data?.dailyVideos ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 13%)" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }}
                tickFormatter={(v) => v.slice(5)}
              />
              <YAxis tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="count" fill="hsl(0 0% 55%)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="admin-card p-5">
          <p className="text-sm font-medium mb-4">Top 10 Users by Video Count</p>
          {(data?.topUsers ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No data yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="text-left py-2 font-medium">#</th>
                  <th className="text-left py-2 font-medium">User ID</th>
                  <th className="text-right py-2 font-medium">Videos</th>
                </tr>
              </thead>
              <tbody>
                {(data?.topUsers ?? []).map((u, i) => (
                  <tr key={u.userId} className="border-b border-border/50 last:border-0">
                    <td className="py-2.5 text-muted-foreground">{i + 1}</td>
                    <td className="py-2.5 font-mono text-xs">{u.userId}</td>
                    <td className="py-2.5 text-right tabular-nums font-medium">{u.videoCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </PageShell>
  );
}
