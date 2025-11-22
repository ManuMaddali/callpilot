import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";

import { useAuth } from "../hooks/useAuth";
import { useGoogleStatus } from "../hooks/useGoogleStatus";

type NavLink = {
  href: string;
  label: string;
};

export function Layout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, isLoading, logout, user } = useAuth();
  const googleStatus = useGoogleStatus();
  const isAdmin = user?.role === "admin";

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

  const publicLinks: NavLink[] = [{ href: "/pricing", label: "Pricing" }];

  const activeLinks = isAuthenticated ? authedLinks : publicLinks;

  const handleLogout = () => {
    logout();
    void router.push("/");
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <Link href="/">Local AI Growth Suite</Link>
        </div>
        <nav>
          <ul>
            {activeLinks.map((link) => {
              const isActive =
                router.pathname === link.href || router.pathname.startsWith(`${link.href}/`);
              return (
                <li key={link.href} className={isActive ? "active" : ""}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {isAuthenticated && !googleStatus.loading && (
          <div className="google-status-indicator">
            {googleStatus.connected ? (
              <span className="text-green-400 font-medium">
                Google Connected ✓
                {googleStatus.account_name && (
                  <span className="muted" style={{ marginLeft: "0.25rem" }}>
                    {googleStatus.account_name}
                  </span>
                )}
              </span>
            ) : (
              <Link href="/onboarding/google" className="text-blue-400">
                Connect Google
              </Link>
            )}
          </div>
        )}
        {!isLoading && (
          <div>
            {isAuthenticated ? (
              <button type="button" onClick={handleLogout}>
                Log out
              </button>
            ) : (
              <Link href="/login">
                <button type="button">Log in</button>
              </Link>
            )}
          </div>
        )}
      </header>
      <main className="app-content">{children}</main>
    </div>
  );
}

