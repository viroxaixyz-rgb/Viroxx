import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type User } from "@/lib/api";
import { PageShell } from "@/components/Sidebar";
import {
  Search,
  Trash2,
  ShieldOff,
  Shield,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Crown,
  Coins,
  X,
} from "lucide-react";

type SortField = "email" | "createdAt" | "videoCount" | "subscriptionPlan" | "credits";
type SortDir = "asc" | "desc";

function ConfirmDialog({
  open,
  title,
  description,
  onConfirm,
  onCancel,
  danger,
}: {
  open: boolean;
  title: string;
  description: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
      <div className="admin-card p-6 w-full max-w-sm">
        <h2 className="font-semibold mb-2">{title}</h2>
        <p className="text-sm text-muted-foreground mb-6">{description}</p>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-accent transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 text-sm rounded-lg font-medium ${
              danger
                ? "bg-destructive text-destructive-foreground hover:opacity-90"
                : "bg-primary text-primary-foreground hover:opacity-90"
            } transition-opacity`}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

function CreditsModal({
  user,
  onClose,
  onGive,
  loading,
}: {
  user: User;
  onClose: () => void;
  onGive: (amount: number) => void;
  loading: boolean;
}) {
  const [amount, setAmount] = useState("");
  const parsed = parseInt(amount, 10);
  const valid = !isNaN(parsed) && parsed > 0 && parsed <= 100000;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
      <div className="admin-card p-6 w-full max-w-sm">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="font-semibold">Give Credits</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{user.email}</p>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-accent transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mb-2 text-sm text-muted-foreground">
          Current balance: <span className="font-medium text-foreground">{user.credits.toLocaleString()} credits</span>
        </div>
        <input
          type="number"
          min={1}
          max={100000}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount to add (e.g. 100)"
          className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring mb-4"
          autoFocus
          onKeyDown={(e) => e.key === "Enter" && valid && !loading && onGive(parsed)}
        />
        <div className="flex gap-3 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-accent transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => valid && onGive(parsed)}
            disabled={!valid || loading}
            className="px-4 py-2 text-sm rounded-lg font-medium bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-opacity"
          >
            {loading ? "Adding…" : `Add ${valid ? parsed.toLocaleString() : "—"} credits`}
          </button>
        </div>
      </div>
    </div>
  );
}

function SortIcon({ field, sortField, sortDir }: { field: string; sortField: string; sortDir: SortDir }) {
  if (field !== sortField) return <ChevronsUpDown className="w-3 h-3 ml-1 text-muted-foreground/50" />;
  return sortDir === "asc"
    ? <ChevronUp className="w-3 h-3 ml-1" />
    : <ChevronDown className="w-3 h-3 ml-1" />;
}

function sortUsers(users: User[], field: SortField, dir: SortDir): User[] {
  return [...users].sort((a, b) => {
    let cmp = 0;
    if (field === "email") cmp = a.email.localeCompare(b.email);
    else if (field === "createdAt") cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    else if (field === "videoCount") cmp = a.videoCount - b.videoCount;
    else if (field === "subscriptionPlan") cmp = a.subscriptionPlan.localeCompare(b.subscriptionPlan);
    else if (field === "credits") cmp = a.credits - b.credits;
    return dir === "asc" ? cmp : -cmp;
  });
}

export default function UsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const LIMIT = 20;

  const [confirm, setConfirm] = useState<{
    action: "ban" | "unban" | "delete" | "set-pro" | "set-free";
    user: User;
  } | null>(null);

  const [creditsModal, setCreditsModal] = useState<User | null>(null);

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "users", page, debouncedSearch],
    queryFn: () => api.users({ page, limit: LIMIT, search: debouncedSearch }),
  });

  const banMut = useMutation({
    mutationFn: (id: string) => api.banUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "users"] }),
  });
  const unbanMut = useMutation({
    mutationFn: (id: string) => api.unbanUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "users"] }),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "users"] }),
  });
  const setPlanMut = useMutation({
    mutationFn: ({ id, plan }: { id: string; plan: "pro" | "free" }) => api.setPlan(id, plan),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "users"] }),
  });
  const giveCredsMut = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) => api.giveCredits(id, amount),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      setCreditsModal(null);
    },
  });

  function handleSearchChange(v: string) {
    setSearch(v);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearch(v);
      setPage(1);
    }, 400);
  }

  function handleSort(field: SortField) {
    if (field === sortField) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  function handleConfirm() {
    if (!confirm) return;
    if (confirm.action === "ban") banMut.mutate(confirm.user.id);
    if (confirm.action === "unban") unbanMut.mutate(confirm.user.id);
    if (confirm.action === "delete") deleteMut.mutate(confirm.user.id);
    if (confirm.action === "set-pro") setPlanMut.mutate({ id: confirm.user.id, plan: "pro" });
    if (confirm.action === "set-free") setPlanMut.mutate({ id: confirm.user.id, plan: "free" });
    setConfirm(null);
  }

  const totalPages = Math.ceil((data?.total ?? 0) / LIMIT);
  const sortedUsers = sortUsers(data?.users ?? [], sortField, sortDir);

  function SortTh({ field, label, right }: { field: SortField; label: string; right?: boolean }) {
    return (
      <th
        className={`${right ? "text-right" : "text-left"} px-4 py-3 font-medium cursor-pointer select-none hover:text-foreground transition-colors`}
        onClick={() => handleSort(field)}
      >
        <span className={`flex items-center ${right ? "justify-end" : ""}`}>
          {label}
          <SortIcon field={field} sortField={sortField} sortDir={sortDir} />
        </span>
      </th>
    );
  }

  return (
    <PageShell title="Users">
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search by email..."
            className="w-full bg-input border border-border rounded-lg pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        {data && (
          <span className="text-xs text-muted-foreground">{data.total} users</span>
        )}
      </div>

      <div className="admin-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <SortTh field="email" label="Email" />
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <SortTh field="subscriptionPlan" label="Plan" />
              <SortTh field="credits" label="Credits" right />
              <th className="text-right px-4 py-3 font-medium cursor-pointer select-none hover:text-foreground" onClick={() => handleSort("videoCount")}>
                <span className="flex items-center justify-end">
                  Videos
                  <SortIcon field="videoCount" sortField={sortField} sortDir={sortDir} />
                </span>
              </th>
              <SortTh field="createdAt" label="Joined" />
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium text-xs">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  Loading...
                </td>
              </tr>
            ) : sortedUsers.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  No users found.
                </td>
              </tr>
            ) : (
              sortedUsers.map((u) => (
                <tr
                  key={u.id}
                  className="border-b border-border/50 last:border-0 hover:bg-accent/40 transition-colors"
                >
                  <td className="px-4 py-3 font-mono text-xs">{u.email}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {u.firstName || u.lastName
                      ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim()
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${
                        u.subscriptionPlan === "pro"
                          ? "bg-primary/20 text-primary"
                          : "bg-secondary text-secondary-foreground"
                      }`}
                    >
                      {u.subscriptionPlan}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-xs font-medium">
                    {u.credits.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{u.videoCount}</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    {u.banned ? (
                      <span className="px-2 py-0.5 rounded text-xs bg-destructive/20 text-destructive">
                        Banned
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-xs bg-accent text-muted-foreground">
                        Active
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      {u.subscriptionPlan === "pro" ? (
                        <button
                          title="Downgrade to Free"
                          onClick={() => setConfirm({ action: "set-free", user: u })}
                          className="p-1.5 rounded hover:bg-accent transition-colors text-primary hover:text-muted-foreground"
                        >
                          <Crown className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          title="Activate Pro"
                          onClick={() => setConfirm({ action: "set-pro", user: u })}
                          className="p-1.5 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-primary"
                        >
                          <Crown className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        title="Give Credits"
                        onClick={() => setCreditsModal(u)}
                        className="p-1.5 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-yellow-400"
                      >
                        <Coins className="w-4 h-4" />
                      </button>
                      {u.banned ? (
                        <button
                          title="Unban"
                          onClick={() => setConfirm({ action: "unban", user: u })}
                          className="p-1.5 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                        >
                          <Shield className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          title="Ban"
                          onClick={() => setConfirm({ action: "ban", user: u })}
                          className="p-1.5 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                        >
                          <ShieldOff className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        title="Delete"
                        onClick={() => setConfirm({ action: "delete", user: u })}
                        className="p-1.5 rounded hover:bg-destructive/20 transition-colors text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="text-muted-foreground">
            Page {page} of {totalPages}
          </span>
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

      <ConfirmDialog
        open={!!confirm}
        title={
          confirm?.action === "delete" ? "Delete user?" :
          confirm?.action === "ban" ? "Ban user?" :
          confirm?.action === "unban" ? "Unban user?" :
          confirm?.action === "set-pro" ? "Activate Pro?" :
          "Downgrade to Free?"
        }
        description={
          confirm?.action === "delete"
            ? `This will permanently delete ${confirm?.user.email} and all their videos.`
            : confirm?.action === "ban"
            ? `${confirm?.user.email} will be prevented from using the app.`
            : confirm?.action === "unban"
            ? `${confirm?.user.email} will regain access to the app.`
            : confirm?.action === "set-pro"
            ? `${confirm?.user.email} will be upgraded to Pro (30-day period). No payment required.`
            : `${confirm?.user.email} will be downgraded to the Free plan.`
        }
        onConfirm={handleConfirm}
        onCancel={() => setConfirm(null)}
        danger={confirm?.action === "delete" || confirm?.action === "ban" || confirm?.action === "set-free"}
      />

      {creditsModal && (
        <CreditsModal
          user={creditsModal}
          onClose={() => setCreditsModal(null)}
          onGive={(amount) => giveCredsMut.mutate({ id: creditsModal.id, amount })}
          loading={giveCredsMut.isPending}
        />
      )}
    </PageShell>
  );
}
