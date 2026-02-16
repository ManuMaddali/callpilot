import Link from "next/link";
import type { ReactElement } from "react";
import {
  Bot,
  CheckCircle2,
  Layers,
  LifeBuoy,
  MessageSquare,
  Milestone,
  PhoneCall,
  Radar,
  ServerCog,
  Shield,
  Waypoints,
} from "lucide-react";

const architecture = [
  {
    title: "Ingress and validation",
    body: "Twilio voice webhooks are validated before session creation. Realtime streams are authenticated before audio handling begins.",
    icon: PhoneCall,
  },
  {
    title: "Realtime conversation engine",
    body: "OpenAI Realtime handles low-latency conversational turns while the call orchestration layer governs state, intent, and required fields.",
    icon: Bot,
  },
  {
    title: "Structured intake and decisions",
    body: "Each call is transformed into structured payloads (name, phone, issue, address, urgency) with deterministic fallbacks when confidence is low.",
    icon: Waypoints,
  },
  {
    title: "Handoff and notification pipeline",
    body: "The system emits dispatch-ready summaries and sends SMS handoff details to both plumber and caller. No appointment booking assumptions.",
    icon: MessageSquare,
  },
  {
    title: "Operational control plane",
    body: "Activation gates, invite-only onboarding, runtime flags, and logs provide controlled rollout and safe iteration in staging and production.",
    icon: ServerCog,
  },
];

const productThesis = [
  {
    title: "High-intent capture is the wedge",
    body: "For service SMBs, missed calls are direct revenue leakage. Capturing and structuring those calls is the shortest path to measurable ROI.",
  },
  {
    title: "Latency + reliability over novelty",
    body: "The system prioritizes fast turn-taking, robust extraction, and safe handoff behavior over flashy but fragile autonomy.",
  },
  {
    title: "Vertical depth compounds",
    body: "Plumbing-specific intents, emergency language, and structured fields create a reusable foundation for better routing and conversion quality.",
  },
  {
    title: "Control stays with operators",
    body: "Human operators can gate activation, review outputs, and control rollout posture instead of handing business-critical calls to an opaque agent.",
  },
];

const stack = [
  { name: "Twilio Voice + Media Streams", note: "Telephony ingress + bidirectional audio stream transport" },
  { name: "OpenAI Realtime", note: "Low-latency turn handling and natural conversational response generation" },
  { name: "Call Graph Orchestration", note: "Intent classification, missing-field loops, fallbacks, and deterministic tool actions" },
  { name: "FastAPI Services", note: "Auth, activation controls, webhooks, websocket routing, and API surface" },
  { name: "Postgres + Redis", note: "Persistent state + runtime controls (rate limits and session-adjacent operations)" },
  { name: "Next.js Operator Surface", note: "Invite flow, setup, activation, and operational views" },
];

const reliability = [
  "Webhook signature validation at ingress",
  "Realtime websocket authentication for media sessions",
  "Deterministic fallback behavior for uncertain extraction",
  "Prompt hardening for injection/abuse handling",
  "Activation gates and allowlist posture controls",
  "Pre-deploy smoke checks and staged rollout discipline",
];

const operatingModel = [
  "Invite-only onboarding and activation controls",
  "No public self-serve setup dependency",
  "SMS handoff output instead of auto-booking promises",
  "Staging-first deployment workflow on Railway + Vercel",
  "Production rollout behind explicit guardrails",
];

export default function TechnologyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto w-full max-w-6xl px-5 py-10 lg:px-8 lg:py-14">
        <div className="space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
            <Radar className="h-3.5 w-3.5" />
            Architecture and reliability
          </span>
          <h1 className="text-balance text-3xl font-bold tracking-tight md:text-5xl">
            Plumber AI system architecture
          </h1>
          <p className="max-w-4xl text-base leading-relaxed text-muted-foreground md:text-lg">
            Plumber AI is built as a realtime intake and handoff system for high-intent service calls.
            The product focus is operational reliability: low-latency conversation, structured extraction,
            safe behavior, and deterministic handoff outputs.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/plumbers"
              className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-secondary"
            >
              Back to landing page
            </Link>
            <Link
              href="/phone"
              className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Hear the agent demo
            </Link>
          </div>
        </div>

        <section className="mt-12 space-y-5">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Architecture flow</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {architecture.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-border bg-card p-5 shadow-soft"
                >
                  <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                    <Icon className="h-4 w-4 text-primary" />
                  </div>
                  <h3 className="text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-12 space-y-5">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Product and strategy thesis</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {productThesis.map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-border bg-card p-5 shadow-soft"
              >
                <h3 className="text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-12 space-y-5">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Core stack</h2>
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <ul className="space-y-3">
              {stack.map((item) => (
                <li key={item.name} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-primary" />
                  <div>
                    <p className="text-sm font-semibold">{item.name}</p>
                    <p className="text-sm text-muted-foreground">{item.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-12 grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Shield className="h-4 w-4 text-primary" />
            </div>
            <h3 className="text-xl font-semibold">Reliability and safety posture</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {reliability.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Layers className="h-4 w-4 text-primary" />
            </div>
            <h3 className="text-xl font-semibold">Current operating model</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {operatingModel.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </article>
        </section>

        <section className="mt-12 rounded-2xl border border-primary/20 bg-primary/5 p-6 shadow-soft">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Next milestone focus</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Expand controlled production usage, tighten latency variance, and improve conversion quality on emergency call cohorts.
              </p>
            </div>
            <Milestone className="h-8 w-8 text-primary" />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/phone"
              className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Hear the call experience
            </Link>
            <Link
              href="/login?next=/plumbers/activate"
              className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-secondary"
            >
              I have an invite
            </Link>
            <Link
              href="/plumbers"
              className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-secondary"
            >
              Back to product overview
            </Link>
          </div>
        </section>

        <section className="mt-8">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <LifeBuoy className="h-4 w-4 text-primary" />
            </div>
            <h3 className="text-lg font-semibold">Scope note</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Current scope is realtime intake and handoff for inbound plumbing calls. It is intentionally not positioned
              as a full dispatch ERP replacement. This keeps implementation fast, integration risk low, and ROI measurable.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

TechnologyPage.getLayout = (page: ReactElement) => page;
