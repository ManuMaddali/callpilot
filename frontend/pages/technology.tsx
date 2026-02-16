import Link from "next/link";
import type { ReactElement } from "react";
import {
  Activity,
  Bot,
  CheckCircle2,
  Lock,
  MessageSquare,
  PhoneCall,
  Shield,
  Workflow,
  Wrench,
} from "lucide-react";

const flow = [
  {
    title: "1) Inbound call arrives",
    body: "A customer calls your Twilio number. The system validates the webhook and opens a realtime voice session.",
    icon: PhoneCall,
  },
  {
    title: "2) Realtime conversation",
    body: "The AI receptionist handles the call in natural language, asks follow-up questions, and keeps the conversation moving.",
    icon: Bot,
  },
  {
    title: "3) Structured intake extraction",
    body: "Key fields are captured into structure: caller name, callback phone, issue, service address, and urgency.",
    icon: Workflow,
  },
  {
    title: "4) Handoff + notifications",
    body: "The system generates a concise summary and sends SMS handoff details to the plumber and caller.",
    icon: MessageSquare,
  },
  {
    title: "5) Operational visibility",
    body: "Calls, transcripts, and extracted details appear in your dashboard for follow-up and quality checks.",
    icon: Activity,
  },
];

const principles = [
  {
    title: "Deterministic where it matters",
    body: "Critical intake and handoff logic use explicit state and rules, so important steps are predictable and repeatable.",
  },
  {
    title: "LLM flexibility where it helps",
    body: "Language models are used for natural conversation, clarifications, and context-aware replies when callers speak freely.",
  },
  {
    title: "Safety by default",
    body: "Prompt hardening, abuse handling, and restricted behavior patterns reduce risky responses and keep calls on task.",
  },
  {
    title: "Production guardrails",
    body: "Signature validation, auth controls, allowlists, and staged rollout checks protect operations from common failure modes.",
  },
];

const stack = [
  { name: "Twilio Voice + Media Streams", note: "Telephony ingress and realtime audio transport" },
  { name: "OpenAI Realtime", note: "Low-latency speech understanding + response generation" },
  { name: "Call Graph / Orchestration Layer", note: "State-driven flow control and deterministic business logic" },
  { name: "FastAPI Backend", note: "APIs, auth, routing, notifications, and operational controls" },
  { name: "Postgres + Redis", note: "Durable data + low-latency controls (rate limits, runtime support)" },
  { name: "Next.js Frontend", note: "Activation, settings, and operations dashboard" },
];

const safeguards = [
  "Invite-only onboarding and activation controls",
  "Twilio webhook signature validation",
  "Realtime websocket auth checks",
  "Prompt hardening and abuse handling paths",
  "Structured fallback responses when uncertain",
  "Smoke checks before promotion to production",
];

export default function TechnologyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto w-full max-w-6xl px-5 py-10 lg:px-8 lg:py-14">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
            <Wrench className="h-3.5 w-3.5" />
            Technical overview
          </span>
          <h1 className="text-balance text-3xl font-bold tracking-tight md:text-5xl">
            How the Plumber AI call pipeline works
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground md:text-lg">
            This page explains the system in plain language for operators, founders, and investors.
            The goal is simple: never miss a high-intent plumbing call, and convert each call into a
            clean, dispatch-ready handoff.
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
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">End-to-end call flow</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {flow.map((item) => {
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
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">System design principles</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {principles.map((item) => (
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
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Technology stack</h2>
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
            <h3 className="text-xl font-semibold">Safety and reliability</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {safeguards.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Lock className="h-4 w-4 text-primary" />
            </div>
            <h3 className="text-xl font-semibold">What this is and is not</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                <span>It is a realtime intake + handoff system for plumbing calls.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                <span>It is not a replacement for your dispatch workflow or field operations software.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                <span>Current focus is reliable capture, qualification, and SMS handoff speed.</span>
              </li>
            </ul>
          </article>
        </section>

        <section className="mt-12 rounded-2xl border border-primary/20 bg-primary/5 p-6 text-center shadow-soft">
          <h2 className="text-2xl font-semibold tracking-tight">Want the deeper technical walkthrough?</h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            We can walk through call orchestration, guardrails, observability, and rollout strategy in a live demo.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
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
          </div>
        </section>
      </main>
    </div>
  );
}

TechnologyPage.getLayout = (page: ReactElement) => page;
