import Link from "next/link";
import type { ReactNode } from "react";
import { Phone } from "lucide-react";

import { usePlumberTheme } from "../../hooks/usePlumberTheme";
import { BRAND_NAME } from "../../lib/brand";

type NavLink = {
  href: string;
  label: string;
};

type MarketingLayoutProps = {
  children: ReactNode;
  navLinks?: NavLink[];
  ctaSlot?: ReactNode;
  showHeader?: boolean;
};

export default function MarketingLayout({
  children,
  navLinks = [],
  ctaSlot,
  showHeader = true,
}: MarketingLayoutProps) {
  usePlumberTheme();
  const resolvedNavLinks =
    navLinks.length && !navLinks.some((link) => link.href === "/technology")
      ? [...navLinks, { href: "/technology", label: "Technology" }]
      : navLinks;
  return (
    <div className="plumber-theme min-h-screen bg-background text-foreground">
      {showHeader ? (
        <header className="border-b border-border bg-card/70 backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
            <Link href="/plumbers" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
                <Phone className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold tracking-tight text-foreground">{BRAND_NAME}</span>
            </Link>

            <div className="flex items-center gap-4">
              {resolvedNavLinks.length ? (
                <nav className="hidden items-center gap-4 text-sm text-muted-foreground md:flex">
                  {resolvedNavLinks.map((link) => (
                    <a key={link.href} href={link.href} className="transition hover:text-foreground">
                      {link.label}
                    </a>
                  ))}
                </nav>
              ) : null}
              {ctaSlot}
            </div>
          </div>
        </header>
      ) : null}
      <main className="mx-auto w-full max-w-6xl px-5 py-8 lg:px-8 lg:py-12">{children}</main>
    </div>
  );
}
