import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { Phone } from "lucide-react";

import { useAuth } from "../../hooks/useAuth";

type NavLink = {
  href: string;
  label: string;
};

const plumberNav: NavLink[] = [
  { href: "/plumbers/app/overview", label: "Overview" },
  { href: "/plumbers/app/calls", label: "Calls" },
  { href: "/plumbers/app/leads", label: "Leads / Bookings" },
  { href: "/plumbers/app/after-hours", label: "After-hours" },
  { href: "/plumbers/app/settings", label: "Settings" },
];

export default function PlumberLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, isLoading, logout, user } = useAuth();

  const isRouteActive = (href: string) => router.pathname === href || router.pathname.startsWith(`${href}/`);
  const activeSection = plumberNav.find((link) => isRouteActive(link.href))?.label ?? "Plumber Workspace";
  const userInitial = (user?.name?.charAt(0) ?? user?.email?.charAt(0) ?? "?").toUpperCase();
  const emphasizedLabels = new Set(["Calls"]);

  const handleLogout = () => {
    logout();
    void router.push("/plumbers");
  };

  return (
    <div className="plumber-theme app-shell flex flex-col md:flex-row">
      <aside className="app-sidebar">
        <div className="space-y-2">
          <Link href="/plumbers" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Phone className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-lg font-semibold text-text">Plumber AI</span>
          </Link>
          <p className="text-sm text-muted">Workspace</p>
          <Link href="/plumbers" className="text-xs font-semibold text-accent-strong">
            Back to home →
          </Link>
        </div>
        <nav className="app-nav">
          {plumberNav.map((link) => {
            const isActive = isRouteActive(link.href);
            const isEmphasized = emphasizedLabels.has(link.label);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`app-nav-link ${isActive ? "app-nav-link--active" : ""} ${
                  !isActive && isEmphasized ? "text-text" : ""
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="app-main flex flex-1 flex-col">
        <header className="app-header">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Plumber dashboard</p>
            <h1 className="text-2xl font-semibold text-text">{activeSection}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <button type="button" className="app-avatar" aria-label={user?.email ?? "Account"}>
                  {userInitial}
                </button>
                <button type="button" className="app-logout" onClick={handleLogout}>
                  Log out
                </button>
              </div>
            ) : null}
            {isLoading ? <span className="text-xs text-muted">Checking access…</span> : null}
          </div>
        </header>
        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
