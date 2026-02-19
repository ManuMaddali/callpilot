import Link from "next/link";
import type { ReactNode } from "react";

type CTAProps = {
  href: string;
  children: ReactNode;
  className?: string;
};

export function PrimaryCTA({ href, children, className = "" }: CTAProps) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 active:scale-[0.98] ${className}`}
    >
      {children}
    </Link>
  );
}

export function SecondaryCTA({ href, children, className = "" }: CTAProps) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground shadow-soft transition hover:bg-secondary ${className}`}
    >
      {children}
    </Link>
  );
}

