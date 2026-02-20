import Link from "next/link";
import type { ReactNode } from "react";
import { Moon, Phone, Sun } from "lucide-react";

import { usePlumberTheme } from "../../hooks/usePlumberTheme";
import { BRAND_NAME } from "../../lib/brand";

type AuthOnboardingLayoutProps = {
  children: ReactNode;
  title: string;
  subtitle?: string;
};

export default function AuthOnboardingLayout({ children, title, subtitle }: AuthOnboardingLayoutProps) {
  const { theme, toggleTheme } = usePlumberTheme();
  return (
    <div className="plumber-theme min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4 lg:px-8">
          <Link href="/plumbers" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Phone className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold tracking-tight text-foreground">{BRAND_NAME}</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <button
              type="button"
              className="secondary"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <Link href="/technology" className="text-muted-foreground transition hover:text-foreground">
              Technology
            </Link>
            <Link
              href="/privacy"
              className="text-muted-foreground transition hover:text-foreground"
            >
              Privacy
            </Link>
            <Link href="/terms" className="text-muted-foreground transition hover:text-foreground">
              Terms
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-5 py-8 lg:px-8 lg:py-12">
        <div className="mx-auto max-w-3xl space-y-2 text-center">
          <h1 className="text-balance text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
          {subtitle ? <p className="text-sm leading-relaxed text-muted-foreground md:text-base">{subtitle}</p> : null}
        </div>
        <div className="mt-8">{children}</div>
      </main>
    </div>
  );
}
