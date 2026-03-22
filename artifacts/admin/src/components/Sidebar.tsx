import { Link, useLocation } from "wouter";
import { clearToken } from "@/lib/api";
import {
  LayoutDashboard,
  Users,
  Video,
  CreditCard,
  BarChart2,
  Activity,
  Settings,
  FileText,
  LogOut,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/users", label: "Users", icon: Users },
  { href: "/videos", label: "Videos", icon: Video },
  { href: "/subscriptions", label: "Subscriptions", icon: CreditCard },
  { href: "/analytics", label: "Analytics", icon: BarChart2 },
  { href: "/api-status", label: "API Status", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/logs", label: "Logs", icon: FileText },
];

export function Sidebar() {
  const [location] = useLocation();

  function handleLogout() {
    clearToken();
    window.location.href = import.meta.env.BASE_URL + "login";
  }

  return (
    <aside
      className="fixed inset-y-0 left-0 z-20 flex flex-col"
      style={{
        width: "224px",
        background: "#0a0a0a",
        borderRight: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      {/* Logo */}
      <div
        className="flex items-center gap-2.5 px-5"
        style={{
          height: "56px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <img src="/favicon.png" alt="Virox AI" style={{ width: "28px", height: "28px", borderRadius: "6px" }} />
        <span style={{ fontSize: "13px", fontWeight: 600, color: "rgba(255,255,255,0.9)", letterSpacing: "-0.01em" }}>Virox AI</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-3" style={{ gap: "2px", display: "flex", flexDirection: "column" }}>
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive = href === "/" ? location === "/" : location.startsWith(href);
          return (
            <Link key={href} href={href}>
              <a className={isActive ? "sidebar-link-active" : "sidebar-link"}>
                <Icon className="shrink-0" style={{ width: "14px", height: "14px" }} />
                {label}
              </a>
            </Link>
          );
        })}
      </nav>

      {/* Sign out */}
      <div
        className="px-3 py-3"
        style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}
      >
        <button
          onClick={handleLogout}
          className="sidebar-link w-full text-left"
          style={{ cursor: "pointer" }}
        >
          <LogOut className="shrink-0" style={{ width: "14px", height: "14px" }} />
          Sign out
        </button>
      </div>
    </aside>
  );
}

export function PageShell({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen" style={{ background: "#0a0a0a" }}>
      <Sidebar />
      <div
        className="flex-1 flex flex-col min-w-0 grid-bg"
        style={{ marginLeft: "224px", minHeight: "100vh" }}
      >
        {/* Top bar */}
        <header
          className="flex items-center justify-between px-8"
          style={{
            height: "56px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            background: "rgba(10,10,10,0.85)",
            backdropFilter: "blur(12px)",
            position: "sticky",
            top: 0,
            zIndex: 10,
          }}
        >
          <h1
            style={{
              fontSize: "14px",
              fontWeight: 600,
              color: "rgba(255,255,255,0.88)",
              letterSpacing: "-0.01em",
            }}
          >
            {title}
          </h1>
          {action && <div>{action}</div>}
        </header>

        {/* Content */}
        <main className="flex-1 px-8 py-7">{children}</main>
      </div>
    </div>
  );
}
