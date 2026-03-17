import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DEMO_HREF } from "@/components/landing/links";

const transcript = [
  {
    speaker: "Caller",
    tone: "caller",
    text: "My basement is flooding. Water is coming up fast.",
  },
  {
    speaker: "CallPilot",
    tone: "ai",
    text: "I can help. Is the water near electrical panels or outlets?",
  },
  {
    speaker: "Caller",
    tone: "caller",
    text: "No, but the water heater burst.",
  },
  {
    speaker: "CallPilot",
    tone: "ai",
    text: "Understood. I’m dispatching emergency service. What’s the address?",
  },
  {
    speaker: "Caller",
    tone: "caller",
    text: "74 Meadow Lane, Aurora.",
  },
  {
    speaker: "CallPilot",
    tone: "ai",
    text: "Got it. We’ll call you back in minutes with a technician on the way.",
  },
];

const trustItems = [
  "Built for plumbing businesses",
  "Answers after-hours calls",
  "Detects emergencies instantly",
  "Texts structured summaries",
];

const trustMarks = [
  "Emergency-ready",
  "24/7 coverage",
  "Plumber-first intake",
  "Instant SMS handoff",
];

const problems = [
  {
    title: "On-the-road missed calls",
    description: "Customers call the first plumber who answers, not the best one.",
  },
  {
    title: "Emergency calls lost to voicemail",
    description: "Burst pipes and flooding need a human-level response in seconds.",
  },
  {
    title: "Incomplete intake wastes time",
    description: "No address, no urgency, no job. Your team chases the details.",
  },
];

const capabilities = [
  {
    title: "Answers every call",
    description: "24/7 coverage that sounds like a real dispatcher.",
    detail: (
      <div className="mt-5 space-y-2 rounded-xl border border-border/60 bg-background/60 p-3 text-xs text-muted-foreground">
        <div className="flex items-center justify-between">
          <span>Incoming</span>
          <span className="text-foreground">9:42 PM</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Status</span>
          <span className="text-foreground">Answered in 2 rings</span>
        </div>
      </div>
    ),
  },
  {
    title: "Detects emergencies + qualifies leads",
    description: "Flags urgent jobs and captures the right details.",
    detail: (
      <div className="mt-5 grid grid-cols-2 gap-2 text-xs">
        {[
          { label: "Emergency", tone: "bg-emerald-500/15 text-emerald-300" },
          { label: "Same-day", tone: "bg-primary/15 text-primary" },
          { label: "Estimate", tone: "bg-background/60 text-muted-foreground" },
          { label: "Maintenance", tone: "bg-background/60 text-muted-foreground" },
        ].map((item) => (
          <span
            key={item.label}
            className={cn(
              "rounded-full border border-border/60 px-3 py-1 text-center",
              item.tone
            )}
          >
            {item.label}
          </span>
        ))}
      </div>
    ),
  },
  {
    title: "Sends instant SMS summaries",
    description: "Structured handoff so you can call back fast.",
    detail: (
      <div className="mt-5 rounded-xl border border-border/60 bg-background/60 p-3 text-xs text-muted-foreground">
        <p className="text-foreground">Emergency: basement flooding</p>
        <p>Caller: Sarah M • (555) 201-4482</p>
        <p>Address: 74 Meadow Ln, Aurora</p>
      </div>
    ),
  },
];

const workflowSteps = [
  {
    title: "Incoming call",
    description: "Calls route instantly to CallPilot.",
  },
  {
    title: "AI conversation",
    description: "Natural questions capture the job details.",
  },
  {
    title: "Urgency detected",
    description: "Emergency calls are flagged immediately.",
  },
  {
    title: "SMS summary sent",
    description: "You get the full intake in seconds.",
  },
];

const comparisons = [
  {
    title: "CallPilot",
    highlight: "Best fit",
    items: [
      "Answers every call 24/7",
      "Understands plumbing emergencies",
      "Sends structured SMS summaries",
    ],
    tone: "border-primary/40 bg-primary/5 shadow-[0_0_40px_rgba(99,102,241,0.15)]",
  },
  {
    title: "Voicemail",
    items: ["No live response", "No urgency triage", "Customers move on quickly"],
    tone: "border-border/60 bg-card/40",
  },
  {
    title: "Missed calls",
    items: ["Revenue left on the table", "Emergency jobs lost", "No record of who called"],
    tone: "border-border/60 bg-card/40",
  },
  {
    title: "Answering service",
    items: ["Slow handoff", "Generic scripts", "Minimal job details"],
    tone: "border-border/60 bg-card/40",
  },
];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-28 pb-20 md:pt-32">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-36 left-1/2 h-[520px] w-[720px] -translate-x-1/2 rounded-full bg-primary/15 blur-[140px]" />
        <div className="absolute top-20 right-8 h-[360px] w-[360px] rounded-full bg-accent/15 blur-[120px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:64px_64px] opacity-[0.08]" />
      </div>

      <div className="relative mx-auto max-w-6xl px-4">
        <div className="grid items-center gap-14 lg:grid-cols-[0.95fr_1.05fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs uppercase tracking-[0.3em] text-muted-foreground">
              Built for plumbing businesses
            </div>
            <h1 className="mt-6 text-balance font-display text-4xl font-semibold leading-[1.05] text-foreground sm:text-5xl lg:text-6xl">
              Never miss another plumbing call.
            </h1>
            <p className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
              CallPilot answers calls, detects emergencies, qualifies leads, and texts you a
              summary instantly.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={DEMO_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "lg", className: "rounded-full px-7" })}
              >
                Try CallPilot
              </a>
              <a
                href={DEMO_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className:
                    "rounded-full border-border/60 bg-transparent px-7 text-foreground hover:bg-white/5",
                })}
              >
                Hear it live
              </a>
            </div>
            <div className="mt-6 flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span>24/7 coverage</span>
              <span>Emergency triage</span>
              <span>Instant SMS handoff</span>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 rounded-[32px] bg-primary/10 blur-3xl" />
            <div className="relative grid gap-4 md:grid-cols-[1.35fr_0.85fr]">
              <div className="rounded-2xl border border-border/60 bg-card/80 p-5 shadow-[0_30px_80px_rgba(0,0,0,0.35)] backdrop-blur">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(34,197,94,0.6)] animate-pulse" />
                    <span className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                      Live call
                    </span>
                  </div>
                  <div className="flex items-end gap-1">
                    {[10, 16, 12, 18, 9].map((height, index) => (
                      <span
                        key={height}
                        className="w-1 rounded-full bg-primary/70 animate-pulse"
                        style={{ height, animationDelay: `${index * 0.2}s` }}
                      />
                    ))}
                  </div>
                </div>
                <div className="mt-4 space-y-3">
                  {transcript.map((line, index) => (
                    <div
                      key={line.text}
                      className={cn(
                        "rounded-xl border border-border/60 px-3 py-2 text-sm leading-relaxed opacity-0 animate-fade-in",
                        line.tone === "ai"
                          ? "bg-primary/10 text-foreground"
                          : "bg-background/60 text-muted-foreground"
                      )}
                      style={{ animationDelay: `${0.2 + index * 0.12}s` }}
                    >
                      <span className="mb-1 block text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
                        {line.speaker}
                      </span>
                      {line.text}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-border/60 bg-card/80 p-5 shadow-[0_30px_80px_rgba(0,0,0,0.3)] backdrop-blur">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                    SMS summary
                  </span>
                  <span className="rounded-full border border-border/60 bg-background/60 px-2 py-1 text-[10px] uppercase text-muted-foreground">
                    Sent
                  </span>
                </div>
                <div className="mt-4 space-y-3 text-sm">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
                      Caller
                    </p>
                    <p className="text-foreground">Sarah M • (555) 201-4482</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
                      Issue
                    </p>
                    <p className="text-foreground">Water heater burst</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
                      Address
                    </p>
                    <p className="text-foreground">74 Meadow Ln, Aurora</p>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs">
                    <span className="text-muted-foreground">Urgency</span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-emerald-300">
                      Emergency
                    </span>
                  </div>
                  <p className="rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs text-muted-foreground">
                    Customer reports active flooding in basement. Dispatch ASAP.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function TrustStrip() {
  return (
    <section className="border-y border-border/60 py-6">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="text-center lg:text-left">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
              Trusted by independent plumbing teams
            </p>
            <div className="mt-3 grid gap-3 text-[11px] uppercase tracking-[0.3em] text-muted-foreground sm:grid-cols-2">
              {trustItems.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-2 text-[11px] uppercase tracking-[0.3em] text-muted-foreground lg:justify-end">
            {trustMarks.map((mark) => (
              <span
                key={mark}
                className="rounded-full border border-border/60 bg-card/50 px-3 py-1"
              >
                {mark}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProblemSection() {
  return (
    <section className="py-20" id="problem">
      <div className="mx-auto max-w-6xl px-4">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
            The problem
          </p>
          <h2 className="mt-3 text-balance font-display text-3xl font-semibold text-foreground sm:text-4xl">
            Plumbing calls are lost in the moments that matter most.
          </h2>
          <p className="mt-4 text-sm text-muted-foreground sm:text-base">
            Missed calls, slow handoffs, and thin intake data cost real jobs.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {problems.map((problem) => (
            <div
              key={problem.title}
              className="rounded-2xl border border-border/60 bg-card/40 p-6"
            >
              <h3 className="text-lg font-semibold text-foreground">{problem.title}</h3>
              <p className="mt-3 text-sm text-muted-foreground">
                {problem.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CapabilitiesSection() {
  return (
    <section className="py-20" id="product">
      <div className="mx-auto max-w-6xl px-4">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
            What CallPilot does
          </p>
          <h2 className="mt-3 text-balance font-display text-3xl font-semibold text-foreground sm:text-4xl">
            A real AI receptionist, built for plumbers.
          </h2>
          <p className="mt-4 text-sm text-muted-foreground sm:text-base">
            Product-first capabilities that show up on every call.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {capabilities.map((capability) => (
            <div
              key={capability.title}
              className="rounded-2xl border border-border/60 bg-card/50 p-6"
            >
              <h3 className="text-lg font-semibold text-foreground">
                {capability.title}
              </h3>
              <p className="mt-3 text-sm text-muted-foreground">
                {capability.description}
              </p>
              {capability.detail}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function WorkflowSection() {
  return (
    <section className="py-20" id="workflow">
      <div className="mx-auto max-w-6xl px-4">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
            Product workflow
          </p>
          <h2 className="mt-3 text-balance font-display text-3xl font-semibold text-foreground sm:text-4xl">
            From ring to SMS in seconds.
          </h2>
        </div>

        <div className="relative mt-10 grid gap-6 lg:grid-cols-4">
          <div className="absolute left-0 right-0 top-6 hidden h-px bg-border/60 lg:block" />
          {workflowSteps.map((step, index) => (
            <div
              key={step.title}
              className="relative rounded-2xl border border-border/60 bg-card/50 p-6"
            >
              <span className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                Step {index + 1}
              </span>
              <h3 className="mt-3 text-lg font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="mt-3 text-sm text-muted-foreground">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ComparisonSection() {
  return (
    <section className="py-20" id="compare">
      <div className="mx-auto max-w-6xl px-4">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
            Why it feels better
          </p>
          <h2 className="mt-3 text-balance font-display text-3xl font-semibold text-foreground sm:text-4xl">
            Built for plumbers, not generic answering services.
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {comparisons.map((item) => (
            <div key={item.title} className={cn("rounded-2xl border p-6", item.tone)}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
                {item.highlight ? (
                  <span className="rounded-full border border-primary/40 bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.3em] text-primary">
                    {item.highlight}
                  </span>
                ) : null}
              </div>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                {item.items.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCTASection() {
  return (
    <section className="py-24" id="cta">
      <div className="mx-auto max-w-6xl px-4">
        <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/60 px-8 py-16 text-center">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -top-16 left-1/2 h-[240px] w-[420px] -translate-x-1/2 rounded-full bg-primary/15 blur-[120px]" />
          </div>
          <div className="relative">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
              Ready when you are
            </p>
            <h2 className="mt-4 text-balance font-display text-3xl font-semibold text-foreground sm:text-4xl">
              Stop losing plumbing jobs to missed calls.
            </h2>
            <p className="mt-4 text-sm text-muted-foreground sm:text-base">
              Put a real AI receptionist on your phone line today.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <a
                href={DEMO_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "lg", className: "rounded-full px-7" })}
              >
                Try CallPilot
              </a>
              <a
                href={DEMO_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className:
                    "rounded-full border-border/60 bg-transparent px-7 text-foreground hover:bg-white/5",
                })}
              >
                Book a demo
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-border/60 py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted-foreground md:flex-row">
        <span className="text-sm font-semibold text-foreground">CallPilot</span>
        <span>AI receptionist for plumbing companies.</span>
        <span>© 2026 CallPilot. All rights reserved.</span>
      </div>
    </footer>
  );
}
