import Link from "next/link";
import Head from "next/head";
import { useState, type ReactElement } from "react";
import { Check, Menu, Moon, Shield, Sparkles, Sun, Timer, Waypoints, X, Zap } from "lucide-react";

import { PrimaryCTA, SecondaryCTA } from "../components/marketing/CTA";
import { PipelineDiagram } from "../components/marketing/PipelineDiagram";
import { TrustRow } from "../components/marketing/TrustRow";
import { usePlumberTheme } from "../hooks/usePlumberTheme";
import { BRAND_NAME } from "../lib/brand";

const DEMO_HREF = "https://calendly.com/manumaddali1999/30min";
const INVITE_HREF = "/login?next=/plumbers/setup&message=invite_required";
const navLinks = [
  { href: "/", label: "Home" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
  { href: "/technology", label: "Technology" },
];

export default function TechnologyPage() {
  const { theme, toggleTheme } = usePlumberTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const title = `${BRAND_NAME} Technology`;
  const description = `${BRAND_NAME} system architecture for realtime, reliable call intake and dispatch handoff.`;

  return (
    <div className="plumber-theme min-h-screen bg-background text-foreground">
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:site_name" content={BRAND_NAME} />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
      </Head>
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold tracking-tight text-foreground">{BRAND_NAME}</span>
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {navLinks.map((link) => {
              if (link.href === "/technology") {
                return (
                  <span key={link.href} className="text-sm font-semibold text-foreground">
                    {link.label}
                  </span>
                );
              }
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <button
              type="button"
              className="secondary"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <PrimaryCTA href={DEMO_HREF}>
              Book a live demo
            </PrimaryCTA>
            <SecondaryCTA href={INVITE_HREF}>
              I have an invite
            </SecondaryCTA>
          </div>

          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-border bg-background px-4 pb-6 pt-4 sm:px-6 md:hidden">
            <nav className="flex flex-col gap-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-base font-medium ${link.href === "/technology" ? "text-foreground" : "text-muted-foreground"}`}
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                className="secondary w-full"
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                onClick={() => {
                  toggleTheme();
                  setMobileOpen(false);
                }}
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {theme === "dark" ? "Light" : "Dark"}
              </button>
              <PrimaryCTA href={DEMO_HREF} className="w-full">
                Book a live demo
              </PrimaryCTA>
              <SecondaryCTA href={INVITE_HREF} className="w-full">
                I have an invite
              </SecondaryCTA>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
        <section className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">Technology</p>
            <h1 className="text-balance text-4xl font-bold tracking-tight md:text-5xl">
              {BRAND_NAME} system architecture
            </h1>
            <p className="max-w-3xl text-base leading-relaxed text-muted-foreground md:text-lg">
              Realtime voice, structured extraction, and production-grade controls — so plumbers get usable handoffs,
              not transcripts.
            </p>
          </div>

          <TrustRow
            items={[
              { label: "Realtime-first latency", icon: <Timer className="h-3.5 w-3.5 text-primary" /> },
              { label: "Authenticated webhooks + WS", icon: <Shield className="h-3.5 w-3.5 text-primary" /> },
              { label: "Staging smoke gates", icon: <Waypoints className="h-3.5 w-3.5 text-primary" /> },
            ]}
          />
        </section>

        <section className="mt-12 md:mt-16">
          <div className="mb-8 space-y-2">
            <h2 className="text-balance text-2xl font-bold tracking-tight md:text-3xl">Why realtime</h2>
            <p className="text-sm text-muted-foreground md:text-base">
              Dispatch calls are messy. Realtime makes the agent resilient when callers interrupt, ramble, or panic.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                title: "Latency + barge-in",
                body: "Low-latency turns so callers can interrupt naturally. Less dead air, less drop-off.",
                icon: <Zap className="h-4 w-4" />,
              },
              {
                title: "Emergency detection in-call",
                body: "Detect emergencies as they happen and prioritize a deterministic handoff path.",
                icon: <Shield className="h-4 w-4" />,
              },
              {
                title: "Deterministic handoff",
                body: "After hangup, you get a structured summary your dispatcher can act on immediately.",
                icon: <Waypoints className="h-4 w-4" />,
              },
            ].map((card) => (
              <div key={card.title} className="rounded-3xl border border-border bg-card p-6 shadow-soft-lg">
                <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  {card.icon}
                </div>
                <h3 className="text-base font-semibold text-foreground">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{card.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12 md:mt-16">
          <div className="mb-8 space-y-2">
            <h2 className="text-balance text-2xl font-bold tracking-tight md:text-3xl">Pipeline</h2>
            <p className="text-sm text-muted-foreground md:text-base">
              A simple, auditable pipeline from ring → handoff.
            </p>
          </div>
          <PipelineDiagram
            nodes={[
              { label: "Call", sublabel: "Twilio inbound", icon: <Sparkles className="h-4 w-4" /> },
              { label: "Realtime agent", sublabel: "Low-latency turns", icon: <Zap className="h-4 w-4" /> },
              { label: "Field extraction", sublabel: "Address, issue, urgency", icon: <Waypoints className="h-4 w-4" /> },
              { label: "Decision", sublabel: "Emergency vs routine", icon: <Shield className="h-4 w-4" /> },
              { label: "Dispatch-ready summary", sublabel: "Structured handoff", icon: <Timer className="h-4 w-4" /> },
              { label: "(SMS/Workspace)", sublabel: "Operator surface", icon: <Sparkles className="h-4 w-4" /> },
            ]}
          />
        </section>

        <section className="mt-12 md:mt-16">
          <div className="mb-8 space-y-2">
            <h2 className="text-balance text-2xl font-bold tracking-tight md:text-3xl">Safety controls</h2>
            <p className="text-sm text-muted-foreground md:text-base">
              Guardrails designed for production: fail-closed, gated activation, and authenticated ingress.
            </p>
          </div>
          <div className="rounded-3xl border border-border bg-card p-6 shadow-soft-lg">
            <ul className="grid gap-3 md:grid-cols-2">
              {[
                "Twilio webhook signature validation",
                "Realtime websocket token auth",
                "Activation gates: paused/test/active",
                "Allowlist posture for plumber-only",
                "Fail-closed behavior in production",
                "Smoke suite + endpoint inventory gate before deploy",
              ].map((line) => (
                <li key={line} className="flex items-start gap-3 text-sm text-muted-foreground">
                  <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary/10">
                    <Check className="h-3.5 w-3.5 text-primary" />
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-12 md:mt-16 rounded-3xl border border-primary/20 bg-primary/5 p-8 shadow-soft-lg">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-2">
              <h2 className="text-balance text-2xl font-bold tracking-tight md:text-3xl">Ready to hear it live?</h2>
              <p className="text-sm text-muted-foreground md:text-base">
                Invite-only beta. We onboard a few plumbing teams at a time.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <PrimaryCTA href={DEMO_HREF} className="w-full sm:w-auto">
                Hear the agent demo
              </PrimaryCTA>
              <SecondaryCTA href={INVITE_HREF} className="w-full sm:w-auto">
                I have an invite
              </SecondaryCTA>
            </div>
          </div>
        </section>

        <footer className="mt-12 flex flex-wrap items-center justify-center gap-4 border-t border-border pt-6 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground hover:underline">
            Home
          </Link>
          <Link href="/privacy" className="hover:text-foreground hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-foreground hover:underline">
            Terms
          </Link>
          <span>AI-assisted intake only. Final dispatch decisions remain with your team.</span>
        </footer>
      </main>
    </div>
  );
}
TechnologyPage.getLayout = (page: ReactElement) => page;
