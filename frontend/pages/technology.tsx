import Head from "next/head";
import type { ReactElement } from "react";
import { Check, Phone, Shield, Sparkles, Timer, Waypoints, Zap } from "lucide-react";

import { AnimatedBackground } from "@/components/landing/animated-background";
import { Footer } from "@/components/landing/footer";
import { Header } from "@/components/landing/header";
import { CALENDLY_URL, LOGIN_HREF } from "@/components/landing/links";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePlumberTheme } from "@/hooks/usePlumberTheme";
import { BRAND_NAME } from "@/lib/brand";

const pipelineSteps = [
  {
    title: "Inbound call",
    description: "CallPilot answers immediately and greets the caller as your business.",
    icon: Phone,
  },
  {
    title: "Live transcription",
    description: "Speech is transcribed in real time so the agent can respond without delay.",
    icon: Zap,
  },
  {
    title: "AI conversation",
    description: "The assistant asks the right follow-ups and confirms the core details.",
    icon: Sparkles,
  },
  {
    title: "Structured extraction",
    description: "Key fields are normalized into a consistent, dispatch-ready format.",
    icon: Waypoints,
  },
  {
    title: "Dispatch handoff",
    description: "You receive a clean summary via SMS and your dashboard.",
    icon: Timer,
  },
];

const stackLayers = [
  {
    title: "Voice layer",
    description: "Fast call pickup + real-time transcription keep the conversation natural.",
    icon: Phone,
    items: [
      "Dedicated inbound routing for every business number",
      "Real-time speech-to-text with interruption handling",
      "Call state tracking (duration, status, urgency flags)",
    ],
  },
  {
    title: "Intelligence layer",
    description: "An AI dispatcher that understands plumbing context and intent.",
    icon: Sparkles,
    items: [
      "Conversational logic tuned for plumbing intake",
      "Urgency + intent classification during the call",
      "Field extraction with formatting + sanity checks",
    ],
  },
  {
    title: "Operations layer",
    description: "Structured handoff so your team can act immediately.",
    icon: Waypoints,
    items: [
      "Dispatch-ready SMS summary after every call",
      "Dashboard record with call context and metadata",
      "Clear next-step recommendations for your team",
    ],
  },
];

const extractedFields = [
  "Caller name + number",
  "Service address",
  "Issue / symptoms",
  "Urgency level",
  "Best callback window",
  "Access notes",
];

const reliabilityPrinciples = [
  {
    title: "Latency-first responses",
    description: "Real-time responses reduce drop-off and keep callers engaged.",
    icon: Timer,
  },
  {
    title: "Human-in-control",
    description: "CallPilot recommends urgency, but your team makes the final call.",
    icon: Shield,
  },
  {
    title: "Auditable summaries",
    description: "Every call produces a structured summary your dispatcher can trust.",
    icon: Waypoints,
  },
];

export default function TechnologyPage() {
  usePlumberTheme();
  const title = `${BRAND_NAME} Technology`;
  const description = `How ${BRAND_NAME} answers calls and delivers dispatch-ready summaries.`;

  return (
    <div className="callpilot-landing min-h-screen overflow-x-hidden bg-[#06080d] text-foreground relative">
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:site_name" content={BRAND_NAME} />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
      </Head>
      <AnimatedBackground />
      <Header />

      <main className="relative z-10 pt-28 pb-24">
        <section className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-medium">
              Technology
            </div>
            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.1]">
              The CallPilot stack, explained simply.
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              We combine real-time voice, AI reasoning, and structured handoff so plumbers get clear, dispatch-ready
              details—without a messy transcript.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-2 text-xs text-muted-foreground">
            {["Realtime voice", "Context-aware questions", "Structured extraction", "SMS + dashboard handoff"].map((item) => (
              <span key={item} className="px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02]">
                {item}
              </span>
            ))}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-8 mt-16">
          <div className="flex items-center justify-between gap-6 flex-wrap">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">System flow</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight">From ring to dispatch in minutes.</h2>
            </div>
            <a
              href={CALENDLY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ size: "sm" }),
                "bg-cyan-500 hover:bg-cyan-400 text-[#06080d] font-medium btn-glow"
              )}
            >
              See it live
            </a>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {pipelineSteps.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="glass-card rounded-2xl p-5">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
                    <span className="w-6 h-6 rounded-full border border-white/[0.08] flex items-center justify-center text-[10px]">
                      {index + 1}
                    </span>
                    Step
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-foreground">
                    <span className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                      <Icon className="w-4 h-4 text-cyan-300" />
                    </span>
                    <span className="font-medium">{step.title}</span>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">{step.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-8 mt-20">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Architecture</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Three layers working together.</h2>
            <p className="mt-3 text-muted-foreground">
              CallPilot separates voice handling, AI reasoning, and operational handoff so every call is handled
              consistently—even when urgency spikes.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {stackLayers.map((layer) => {
              const Icon = layer.icon;
              return (
                <div key={layer.title} className="glass-card rounded-2xl p-6">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-cyan-300" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-foreground">{layer.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{layer.description}</p>
                  <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                    {layer.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="mt-0.5 w-4 h-4 text-cyan-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-8 mt-20">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="glass-card rounded-2xl p-6">
              <h3 className="text-lg font-semibold text-foreground">What we extract</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Every call is normalized into the same set of dispatch fields so your team can act fast.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
                {extractedFields.map((field) => (
                  <span key={field} className="px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02]">
                    {field}
                  </span>
                ))}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6">
              <h3 className="text-lg font-semibold text-foreground">Dispatch-ready summary</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                A clean, human-readable summary sent right after the call ends.
              </p>
              <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 text-xs text-muted-foreground">
                <p className="text-foreground font-medium">Emergency: Water heater burst</p>
                <p>Caller: Sarah M • (555) 201-4482</p>
                <p>Address: 74 Meadow Ln, Aurora</p>
                <p>Urgency: Emergency • Active flooding</p>
                <p className="mt-2 text-muted-foreground/80">Next step: Dispatch immediately and confirm ETA.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-8 mt-20">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Reliability</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Built for real calls, not demos.</h2>
            <p className="mt-3 text-muted-foreground">
              Every part of the system is tuned for production: quick responses, clear summaries, and human oversight.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {reliabilityPrinciples.map((principle) => {
              const Icon = principle.icon;
              return (
                <div key={principle.title} className="glass-card rounded-2xl p-6">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-cyan-300" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-foreground">{principle.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{principle.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-8 mt-20">
          <div className="rounded-3xl border border-cyan-500/20 bg-cyan-500/5 p-8">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="space-y-2">
                <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">Want to see the system live?</h2>
                <p className="text-sm text-muted-foreground md:text-base">
                  We’ll walk you through a real call, the extraction, and the summary handoff.
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <a
                  href={CALENDLY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-11 rounded-full bg-cyan-500 hover:bg-cyan-400 text-[#06080d] font-medium btn-glow"
                  )}
                >
                  Book a demo
                </a>
                <a
                  href={LOGIN_HREF}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "h-11 rounded-full border-white/10 bg-white/[0.02] text-foreground hover:bg-white/[0.05]"
                  )}
                >
                  Login
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
TechnologyPage.getLayout = (page: ReactElement) => page;
