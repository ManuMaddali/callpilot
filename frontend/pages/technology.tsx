import Link from "next/link";
import type { ReactElement } from "react";
import { ArrowRight, PhoneCall, ServerCog, Shield, Sparkles, Waypoints } from "lucide-react";

const pillars = [
  {
    title: "Realtime first",
    body: "Twilio voice streams + OpenAI Realtime keep turn latency low enough for natural live conversations.",
    icon: Sparkles,
  },
  {
    title: "Built with LangGraph",
    body: "LangGraph state orchestration drives missing-field loops, intent routing, and deterministic handoff actions.",
    icon: Waypoints,
  },
  {
    title: "Safety and controls",
    body: "Webhook auth, websocket auth, prompt hardening, and activation gates enforce production-safe behavior.",
    icon: Shield,
  },
];

const flow = [
  {
    step: "1",
    title: "Inbound call + validation",
    body: "Twilio webhook validation and authenticated realtime session setup.",
  },
  {
    step: "2",
    title: "Conversation + extraction",
    body: "Realtime turns plus structured field capture for issue, address, urgency, and callback details.",
  },
  {
    step: "3",
    title: "Decision + summary",
    body: "Orchestration evaluates intent and produces a dispatch-ready summary.",
  },
  {
    step: "4",
    title: "SMS handoff",
    body: "SMS details are sent to plumber and caller. Current scope is handoff, not calendar booking.",
  },
];

const stack = [
  "Twilio Voice + Media Streams",
  "OpenAI Realtime",
  "LangGraph orchestration",
  "FastAPI services",
  "Postgres + Redis",
  "Next.js operator surface",
];

const controls = [
  "Webhook signature validation at ingress",
  "Realtime websocket authentication for media sessions",
  "Deterministic fallback behavior for uncertain extraction",
  "Prompt hardening for abuse/injection attempts",
  "Activation gates and allowlist posture controls",
  "Staging smoke checks before production promotion",
];

export default function TechnologyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto w-full max-w-6xl px-5 py-10 lg:px-8 lg:py-14">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
            <ServerCog className="h-3.5 w-3.5" />
            Technology
          </span>
          <h1 className="text-balance text-3xl font-bold tracking-tight md:text-5xl">
            Plumber AI system architecture
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground md:text-lg">
            Built for one job: convert inbound plumbing calls into fast, structured, and safe dispatch handoffs.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/plumbers"
              className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-secondary"
            >
              Back to home
            </Link>
            <ComingSoonButton label="Hear the agent demo" />
          </div>
        </div>

        <section className="mt-10 grid gap-4 md:grid-cols-3">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.title} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
                <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <h2 className="text-base font-semibold">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </article>
            );
          })}
        </section>

        <section className="mt-10 space-y-4">
          <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Call pipeline</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {flow.map((item) => (
              <article key={item.title} className="rounded-xl border border-border bg-card p-4 shadow-soft">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Step {item.step}</p>
                <h3 className="mt-1 text-sm font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-10 grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Core stack</h2>
            <ul className="mt-3 space-y-2">
              {stack.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <ArrowRight className="mt-0.5 h-4 w-4 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Reliability controls</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {controls.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Shield className="mt-0.5 h-4 w-4 text-primary" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </article>
        </section>

        <section className="mt-10 rounded-2xl border border-primary/20 bg-primary/5 p-6 shadow-soft">
          <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Scope and positioning</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Current scope is realtime intake and SMS handoff for inbound plumbing calls. It is intentionally not
            positioned as a full dispatch ERP replacement. This keeps deployment fast, risk bounded, and ROI measurable.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <ComingSoonButton label="Hear the call experience" />
            <Link
              href="/login?next=/plumbers/activate"
              className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-secondary"
            >
              I have an invite
            </Link>
          </div>
        </section>

        <section className="mt-8 flex flex-wrap items-center justify-center gap-4 border-t border-border pt-4">
          <Link href="/privacy" className="text-xs text-muted-foreground hover:text-foreground hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="text-xs text-muted-foreground hover:text-foreground hover:underline">
            Terms
          </Link>
          <p className="text-xs text-muted-foreground">
            AI-assisted intake only. Final dispatch decisions remain with your team.
          </p>
        </section>

      </main>
    </div>
  );
}

function ComingSoonButton({ label }: { label: string }) {
  return (
    <div className="group relative inline-flex">
      <button
        type="button"
        disabled
        className="inline-flex cursor-not-allowed items-center justify-center rounded-lg border border-border bg-secondary px-5 py-2.5 text-sm font-semibold text-muted-foreground shadow-none"
        aria-label={`${label} (coming soon)`}
      >
        {label}
      </button>
      <span className="pointer-events-none absolute -top-10 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-card px-3 py-1.5 text-xs text-foreground shadow-soft group-hover:block">
        Live demo is coming soon.
      </span>
    </div>
  );
}

TechnologyPage.getLayout = (page: ReactElement) => page;
