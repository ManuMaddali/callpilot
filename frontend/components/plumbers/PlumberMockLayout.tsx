import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { Moon, Phone, Sun } from "lucide-react";

import { usePlumberTheme } from "../../hooks/usePlumberTheme";
import { BRAND_NAME } from "../../lib/brand";

type NavLink = {
  href: string;
  label: string;
};

const mockNav: NavLink[] = [
  { href: "/plumbers/mock/overview", label: "Overview" },
  { href: "/plumbers/mock/calls", label: "Calls" },
  { href: "/plumbers/mock/leads", label: "Leads / Bookings" },
  { href: "/plumbers/mock/after-hours", label: "After-hours" },
  { href: "/plumbers/mock/settings", label: "Settings" },
  { href: "/plumbers/mock/owner", label: "Owner" },
];

export default function PlumberMockLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { theme, toggleTheme } = usePlumberTheme();

  const isRouteActive = (href: string) => router.pathname === href || router.pathname.startsWith(`${href}/`);
  const activeSection = mockNav.find((link) => isRouteActive(link.href))?.label ?? "Workspace";
  const isOverview = router.pathname === "/plumbers/mock/overview";

  return (
    <div className="plumber-theme app-shell flex flex-col md:flex-row">
      <aside className="app-sidebar">
        <div className="space-y-2">
          <Link href="/plumbers/mock/overview" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Phone className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-lg font-semibold text-text">{BRAND_NAME}</span>
          </Link>
          <p className="text-sm text-muted">Workspace</p>
          {!isOverview ? (
            <Link href="/plumbers/mock/overview" className="text-xs font-semibold text-accent-strong">
              Back to overview →
            </Link>
          ) : null}
        </div>
        <nav className="app-nav">
          {mockNav.map((link) => {
            const isActive = isRouteActive(link.href);
            return (
              <Link key={link.href} href={link.href} className={`app-nav-link ${isActive ? "app-nav-link--active" : ""}`}>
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
            <div className="flex items-center gap-2">
              <button type="button" className="app-avatar" aria-label="Showcase account">
                M
              </button>
              <button type="button" className="app-logout">
                Log out
              </button>
            </div>
          </div>
        </header>
        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
