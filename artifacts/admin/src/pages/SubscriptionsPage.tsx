import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { PageShell } from "@/components/Sidebar";
import { DollarSign, CreditCard, Users } from "lucide-react";

export default function SubscriptionsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "subscriptions"],
    queryFn: api.subscriptions,
  });

  return (
    <PageShell title="Subscriptions">
      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading...</div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="admin-card p-5 flex items-start gap-4">
              <div className="p-2 rounded-lg bg-accent">
                <Users className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Total Subscriptions</p>
                <p className="text-2xl font-semibold">{data?.summary.total ?? 0}</p>
              </div>
            </div>
            <div className="admin-card p-5 flex items-start gap-4">
              <div className="p-2 rounded-lg bg-accent">
                <CreditCard className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Pro Subscribers</p>
                <p className="text-2xl font-semibold">{data?.summary.proCount ?? 0}</p>
              </div>
            </div>
            <div className="admin-card p-5 flex items-start gap-4">
              <div className="p-2 rounded-lg bg-accent">
                <DollarSign className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Est. Monthly Revenue</p>
                <p className="text-2xl font-semibold">
                  ${data?.summary.estimatedMonthlyRevenue ?? 0}
                </p>
              </div>
            </div>
          </div>

          <div className="admin-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="text-left px-4 py-3 font-medium">User</th>
                  <th className="text-left px-4 py-3 font-medium">Plan</th>
                  <th className="text-left px-4 py-3 font-medium">Period End</th>
                  <th className="text-left px-4 py-3 font-medium">Cancel Status</th>
                  <th className="text-left px-4 py-3 font-medium">Since</th>
                </tr>
              </thead>
              <tbody>
                {(data?.subscriptions ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                      No subscriptions.
                    </td>
                  </tr>
                ) : (
                  (data?.subscriptions ?? []).map((s) => (
                    <tr
                      key={s.id}
                      className="border-b border-border/50 last:border-0 hover:bg-accent/40 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs">{s.userEmail ?? s.userId}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${
                            s.plan === "pro"
                              ? "bg-primary/20 text-primary"
                              : "bg-secondary text-secondary-foreground"
                          }`}
                        >
                          {s.plan}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {s.currentPeriodEnd
                          ? new Date(s.currentPeriodEnd).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {s.cancelAtPeriodEnd ? (
                          <span className="px-2 py-0.5 rounded text-xs bg-yellow-500/20 text-yellow-400">
                            Cancels at period end
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-xs bg-accent text-muted-foreground">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {new Date(s.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </PageShell>
  );
}
