import Link from "next/link";
import type { ReactNode } from "react";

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
  return (
    <div className="min-h-screen bg-bg text-text">
      {showHeader ? (
        <header className="border-b border-border bg-surface/70 backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-5 md:px-6">
            <Link href="/plumbers" className="flex items-center gap-3">
              <span className="text-lg font-semibold text-text">Local AI Growth Suite</span>
              <span className="hidden rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent md:inline-flex">
                For Plumbers
              </span>
            </Link>
            <div className="flex items-center gap-4">
              {navLinks.length ? (
                <nav className="hidden items-center gap-4 text-sm text-muted md:flex">
                  {navLinks.map((link) => (
                    <a key={link.href} href={link.href} className="transition hover:text-text">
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
      <main className="mx-auto w-full max-w-6xl px-4 py-8 md:px-6 md:py-10">{children}</main>
    </div>
  );
}
