import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, type ReactNode } from "react";

import { useAuth } from "../hooks/useAuth";
import { useGoogleStatus } from "../hooks/useGoogleStatus";

type NavLink = {
  href: string;
  label: string;
};

const OWNER_EMAIL = "manumaddali1999@gmail.com";

export function Layout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, isLoading, logout, user, business } = useAuth();
  const googleStatus = useGoogleStatus();
  const isAdmin = user?.role === "admin";
  const isPlumberAccount = business?.category === "plumber";
  const isPlatformOwner = (user?.email || "").toLowerCase() === OWNER_EMAIL;

  useEffect(() => {
    if (!isAuthenticated || isLoading || !isPlumberAccount) {
      return;
    }

    // Plumber accounts use /plumbers/* routes + the public investor pages.
    const path = router.pathname;
    const isAllowed =
      path === "/" ||
      path.startsWith("/plumbers") ||
      (isPlatformOwner && path.startsWith("/owner")) ||
      path === "/technology" ||
      path === "/privacy" ||
      path === "/terms" ||
      path === "/sms-consent";

    if (isAllowed) {
      return;
    }

    const destination = business?.onboarding_complete ? "/plumbers/app/overview" : "/plumbers/setup";
    void router.replace(destination);
  }, [business?.onboarding_complete, isAuthenticated, isLoading, isPlatformOwner, isPlumberAccount, router]);

  const authedLinks: NavLink[] = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/pricing", label: "Pricing" },
    { href: "/reviews", label: "Reviews" },
    { href: "/social", label: "Social" },
    { href: "/phone", label: "Phone" },
    { href: "/content/start", label: "Create Content" },
    { href: "/billing/manage", label: "Billing Portal" },
    { href: "/business/users", label: "Team" },
  ];
  if (isAdmin) {
    authedLinks.push({ href: "/admin", label: "Admin" });
  }

  const publicLinks: NavLink[] = [
    { href: "/pricing", label: "Pricing" },
    { href: "/signup", label: "Sign up" },
  ];

  const activeLinks = isAuthenticated && !isPlumberAccount ? authedLinks : publicLinks;

  const isRouteActive = (href: string) =>
    router.pathname === href || router.pathname.startsWith(`${href}/`);

  const deemphasizedLabels = new Set(["Create Content", "Social", "Reviews", "Billing Portal"]);
  const emphasizedLabels = new Set(["Phone"]);

  const activeSection =
    activeLinks.find((link) => isRouteActive(link.href))?.label ?? "Local AI Growth Suite";

  const userInitial = (user?.name?.charAt(0) ?? user?.email?.charAt(0) ?? "?").toUpperCase();

  const handleLogout = () => {
    logout();
    void router.push("/");
  };

  const renderGoogleStatus = () => {
    if (!isAuthenticated || googleStatus.loading) {
      return null;
    }

    if (googleStatus.connected) {
      return (
        <span className="app-pill app-pill--success">
          Google Connected ✓
          {googleStatus.account_name && (
            <span className="text-muted">{googleStatus.account_name}</span>
          )}
        </span>
      );
    }

    return (
      <Link href="/onboarding/google" className="app-pill app-pill--accent">
        Connect Google
      </Link>
    );
  };

  const renderAuthActions = () => {
    if (isAuthenticated) {
      return (
        <div className="flex items-center gap-2">
          <button type="button" className="app-avatar" aria-label={user?.email ?? "Account"}>
            {userInitial}
          </button>
          <button type="button" className="app-logout" onClick={handleLogout}>
            Log out
          </button>
        </div>
      );
    }

    return (
      <Link href="/login" className="app-login">
        Log in
      </Link>
    );
  };

  return (
    <div className="app-shell flex flex-col md:flex-row">
      <aside className="app-sidebar">
        <div>
          <Link href="/" className="text-lg font-semibold text-text">
            Local AI Growth Suite
          </Link>
          <p className="mt-1 text-sm text-muted">AI growth copilot for local businesses</p>
        </div>
        <nav className="app-nav">
          {activeLinks.map((link) => {
            const isActive = isRouteActive(link.href);
            const isDeemphasized = deemphasizedLabels.has(link.label);
            const isEmphasized = emphasizedLabels.has(link.label);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`app-nav-link ${isActive ? "app-nav-link--active" : ""} ${
                  !isActive && isDeemphasized ? "opacity-60" : ""
                } ${!isActive && isEmphasized ? "text-text" : ""}`}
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
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Current section</p>
            <h1 className="text-2xl font-semibold text-text">{activeSection}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {renderGoogleStatus()}
            {!isLoading && renderAuthActions()}
          </div>
        </header>
        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}

