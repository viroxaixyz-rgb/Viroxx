import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { PageShell } from "@/components/Sidebar";
import {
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
import { Users, Video, CreditCard, TrendingUp, Activity, DollarSign } from "lucide-react";

function MetricCard({
  label,
  value,
  icon: Icon,
  sub,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  sub?: string;
}) {
  return (
    <div className="admin-card p-5 flex items-start gap-4">
      <div
        style={{
          padding: "8px",
          borderRadius: "6px",
          background: "rgba(255,255,255,0.05)",
          flexShrink: 0,
        }}
      >
        <Icon style={{ width: "15px", height: "15px", color: "rgba(255,255,255,0.4)" }} />
      </div>
      <div className="min-w-0">
        <p style={{ fontSize: "11px", color: "rgba(255,255,255,0.38)", marginBottom: "3px", fontWeight: 500 }}>{label}</p>
        <p style={{ fontSize: "22px", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.2 }}>{value}</p>
        {sub && <p style={{ fontSize: "11px", color: "rgba(255,255,255,0.3)", marginTop: "3px" }}>{sub}</p>}
      </div>
    </div>
  );
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "#111",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "6px",
  color: "rgba(255,255,255,0.9)",
  fontSize: 12,
};

export default function DashboardPage() {
  const { data: dash, isLoading: dashLoading } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: api.dashboard,
  });
  const { data: analytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ["admin", "analytics"],
    queryFn: api.analytics,
  });

  return (
    <PageShell title="Dashboard">
      {dashLoading ? (
        <div className="text-sm text-muted-foreground">Loading...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
            <MetricCard label="Total Users" value={dash?.totalUsers ?? 0} icon={Users} />
            <MetricCard
              label="Active (24h)"
              value={dash?.activeUsers ?? 0}
              icon={Activity}
              sub="users updated in last 24h"
            />
            <MetricCard label="Total Videos" value={dash?.totalVideos ?? 0} icon={Video} />
            <MetricCard
              label="Pro Subscribers"
              value={dash?.activeSubscriptions ?? 0}
              icon={CreditCard}
            />
            <MetricCard
              label="Monthly Revenue"
              value={`$${dash?.estimatedMonthlyRevenue ?? 0}`}
              icon={DollarSign}
              sub="estimated (Pro × $29)"
            />
            <div className="admin-card p-5">
              <p className="text-xs text-muted-foreground mb-3">Videos by Status</p>
              <div className="space-y-1.5">
                {(dash?.videosByStatus ?? []).map((s) => (
                  <div key={s.status} className="flex justify-between text-sm">
                    <span className="text-muted-foreground capitalize">{s.status}</span>
                    <span className="font-medium">{s.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {!analyticsLoading && analytics && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <div className="admin-card p-5">
                <p className="text-sm font-medium mb-4">Daily Video Generations (30d)</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={analytics.dailyVideos}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 13%)" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }}
                      tickFormatter={(v) => v.slice(5)}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Bar dataKey="count" fill="hsl(0 0% 60%)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="admin-card p-5">
                <p className="text-sm font-medium mb-4">Daily Signups (30d)</p>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={analytics.dailySignups}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 13%)" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }}
                      tickFormatter={(v) => v.slice(5)}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(0 0% 48%)" }} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Line
                      type="monotone"
                      dataKey="count"
                      stroke="hsl(0 0% 80%)"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      )}
    </PageShell>
  );
}
