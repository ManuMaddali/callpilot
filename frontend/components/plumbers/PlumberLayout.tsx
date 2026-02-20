import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { Moon, Phone, Sun } from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { usePlumberTheme } from "../../hooks/usePlumberTheme";
import { BRAND_NAME } from "../../lib/brand";

type NavLink = {
  href: string;
  label: string;
};

const OWNER_EMAIL = "manumaddali1999@gmail.com";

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
  const { theme, toggleTheme } = usePlumberTheme();

  const isRouteActive = (href: string) => router.pathname === href || router.pathname.startsWith(`${href}/`);
  const isOwner = (user?.email || "").toLowerCase() === OWNER_EMAIL;
  const navLinks: NavLink[] = isOwner
    ? [...plumberNav, { href: "/owner/plumbers", label: "Owner" }]
    : plumberNav;
  const activeSection = navLinks.find((link) => isRouteActive(link.href))?.label ?? "Plumber Workspace";
  const userInitial = (user?.name?.charAt(0) ?? user?.email?.charAt(0) ?? "?").toUpperCase();
  const emphasizedLabels = new Set(["Calls"]);
  const isOverview = router.pathname === "/plumbers/app/overview";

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
            <span className="text-lg font-semibold text-text">{BRAND_NAME}</span>
          </Link>
          <p className="text-sm text-muted">Workspace</p>
          {!isOverview ? (
            <Link href="/plumbers/app/overview" className="text-xs font-semibold text-accent-strong">
              Back to overview →
            </Link>
          ) : null}
        </div>
        <nav className="app-nav">
          {navLinks.map((link) => {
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
            <p className="text-xs font-medium uppercase tracking-wide text-muted">{BRAND_NAME} dashboard</p>
            <h1 className="text-2xl font-semibold text-text">{activeSection}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="secondary"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === "dark" ? "Light" : "Dark"}
            </button>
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
