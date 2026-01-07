import Link from "next/link";

const stats = [
  { label: "Calls answered after-hours", value: "98%", helper: "kept within 3 rings" },
  { label: "Median review reply time", value: "11 min", helper: "across locations" },
  { label: "Posts scheduled this week", value: "14", helper: "Instagram + TikTok" },
  { label: "Bookings captured", value: "24", helper: "past 7 days" },
];

const pillars = [
  {
    title: "Social content that fits your calendar",
    points: [
      "Promo-aware scripts for Reels, Shorts, TikTok",
      "Brand-safe messaging and CTAs already written",
      "Export shot lists and captions instantly",
    ],
    link: { href: "/social", label: "Open Social Studio →" },
  },
  {
    title: "Review replies that sound like you",
    points: [
      "One-click replies that mirror your tone",
      "Escalate sensitive reviews to a human automatically",
      "Track sentiment and response SLAs",
    ],
    link: { href: "/reviews", label: "See Review Copilot →" },
  },
  {
    title: "An AI receptionist that never misses",
    points: [
      "Answers FAQs, books, and routes to staff",
      "Summaries + transcripts after every call",
      "Programmable business hours and menus",
    ],
    link: { href: "/phone", label: "Try Phone Agent →" },
  },
];

const outcomes = [
  {
    title: "Restaurants & cafes",
    bullets: ["Menu-aware phone agent", "Promo-driven short-form ideas", "Reply to every Google review"],
  },
  {
    title: "Salons, barbers, spas",
    bullets: ["Book appointments automatically", "Upsell add-ons in scripts", "Polished replies in your tone"],
  },
  {
    title: "Service pros",
    bullets: ["Capture after-hours calls", "Automated follow-ups", "Share-ready social templates"],
  },
];

const steps = [
  {
    title: "1. Train once",
    body: "Import your brand voice, hours, services, and offers. We keep it updated for every workflow.",
  },
  {
    title: "2. Connect channels",
    body: "Google for reviews, phone for bookings, and socials for publishing. No engineering required.",
  },
  {
    title: "3. Launch automations",
    body: "Schedule posts, reply to reviews, and triage calls from one control center with clear status.",
  },
];

const integrations = ["Google", "Instagram", "TikTok", "Meta", "Twilio", "Stripe", "Zapier"];

export default function Home() {
  return (
    <div className="app-content space-y-24">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent-soft via-surface to-surface-alt p-10 md:p-16 shadow-soft-lg">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_20%_20%,rgba(99,102,241,0.15),transparent_45%),radial-gradient(circle_at_80%_0%,rgba(99,102,241,0.12),transparent_35%)]" />
        <div className="relative grid gap-10 lg:grid-cols-[1.3fr_1fr] items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent">
              Built for local, service-first brands
            </div>
            <div className="space-y-3">
              <h1 className="text-3xl font-semibold leading-tight tracking-tight text-text md:text-5xl">
                The AI growth desk for modern local businesses.
              </h1>
              <p className="text-base text-muted md:text-lg max-w-2xl">
                Never miss a call, reply to every review, and keep your socials active — all from one AI platform that
                runs your front desk and growth calendar together.
              </p>
              <p className="text-sm text-muted">Built for restaurants, salons, and service pros.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/signup">
                <button type="button" className="primary">
                  Start free
                </button>
              </Link>
              <Link href="/phone">
                <button type="button" className="secondary border-accent text-accent bg-transparent hover:bg-accent-soft">
                  Talk to the AI phone agent
                </button>
              </Link>
              <Link href="/pricing" className="text-sm font-semibold text-muted underline-offset-4 hover:text-text hover:underline">
                View pricing
              </Link>
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-muted">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-2">
                ✓ No credit card • launch in minutes
              </span>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-2">
                ✓ Purpose-built for restaurants, salons, and service pros
              </span>
            </div>
          </div>
          <div className="relative rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-text">Live outcomes</p>
              <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-strong">
                Real-time AI updates
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2">
              {stats.map((item) => (
                <div key={item.label} className="rounded-2xl border border-border/60 bg-surface-alt p-4 shadow-soft">
                  <p className="text-xs uppercase tracking-wide text-muted">{item.label}</p>
                  <p className="mt-2 text-2xl font-semibold text-text">{item.value}</p>
                  <p className="text-xs text-muted">{item.helper}</p>
                </div>
              ))}
            </div>
            <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-surface-alt to-[#0b1429] p-4 space-y-2">
              <p className="text-sm font-semibold text-text">Today&apos;s automation queue</p>
              <ul className="space-y-2 text-sm text-muted">
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-success" /> Review replies waiting approval (7)
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-accent" /> Calls routed to staff with summaries (6)
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-warning" /> Posts scheduled for this week (5)
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-info" /> Bookings captured and logged (4)
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className="font-semibold text-text">Trusted by local operators</span>
          {["Restaurants", "Salons", "Clinics", "Service pros"].map((name) => (
            <span
              key={name}
              className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-muted"
            >
              {name}
            </span>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">What&apos;s included</p>
          <h2 className="text-2xl font-semibold text-text">Everything in one growth + front desk system</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Social Studio",
              body: "Campaign scripts, shot lists, and scheduled posts that match your promos.",
              bullets: ["Ready-to-film scripts", "Auto captions + export"],
            },
            {
              title: "Review Copilot",
              body: "Tone-matched replies with human escalation when needed.",
              bullets: ["Brand-voice replies", "Escalate sensitive reviews"],
            },
            {
              title: "AI Receptionist",
              body: "Answers FAQs, books appointments, and routes calls instantly.",
              bullets: ["Bookings + routing", "Summaries after every call"],
            },
            {
              title: "Unified Queue",
              body: "One inbox for approvals, summaries, and transcripts across channels.",
              bullets: ["Approval-first mode", "Transcripts + status"],
            },
          ].map((item) => (
            <div key={item.title} className="card space-y-3">
              <h3 className="text-lg font-semibold text-text">{item.title}</h3>
              <p className="text-sm text-muted">{item.body}</p>
              <ul className="space-y-1 text-sm text-muted">
                {item.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2">
                    <span className="mt-1 h-2 w-2 rounded-full bg-accent"></span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-3">
        {pillars.map((pillar) => (
          <div key={pillar.title} className="card space-y-4">
            <h3 className="text-xl font-semibold text-text">{pillar.title}</h3>
            <ul className="space-y-2 text-sm text-muted">
              {pillar.points.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 rounded-full bg-accent"></span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <Link href={pillar.link.href} className="text-sm font-semibold text-accent">
              {pillar.link.label}
            </Link>
          </div>
        ))}
      </section>

      <section className="rounded-3xl border border-border bg-surface p-10 shadow-soft-lg space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">Operational outcomes</p>
            <h2 className="text-2xl font-semibold text-text">Tailored playbooks by business type</h2>
            <p className="text-sm text-muted max-w-2xl">
              We bring channel best-practices and ready-to-launch templates so you can move faster without extra hires.
            </p>
          </div>
          <Link href="/signup">
            <button type="button" className="primary">
              Get my playbook
            </button>
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {outcomes.map((item) => (
            <div key={item.title} className="rounded-2xl border border-border bg-surface-alt p-6 shadow-soft space-y-3">
              <h3 className="text-lg font-semibold text-text">{item.title}</h3>
              <ul className="space-y-2 text-sm text-muted">
                {item.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2">
                    <span className="mt-1 h-2 w-2 rounded-full bg-success"></span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">How it works</p>
          <h2 className="text-2xl font-semibold text-text">From zero to live in one afternoon</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <div key={step.title} className="rounded-2xl border border-border bg-surface p-5 shadow-soft space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{step.title}</p>
              <p className="text-sm text-muted">{step.body}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted">Start in approval mode. Switch to autopilot when you&apos;re confident.</p>
      </section>

      <section className="rounded-3xl bg-surface-alt p-10 shadow-soft-lg space-y-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">Proof it works</p>
          <h2 className="text-2xl font-semibold text-text">Built with operators, not just AI enthusiasts</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft space-y-3">
            <p className="text-base leading-relaxed text-muted">
              “Weekly promos go out without agencies. The AI receptionist paid for itself in month one.”
            </p>
            <p className="text-xs font-semibold text-text">Owner, multi-location restaurant</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft space-y-3">
            <p className="text-base leading-relaxed text-muted">
              “Replies dropped from days to minutes, and every message finally sounds like us.”
            </p>
            <p className="text-xs font-semibold text-text">GM, hospitality group</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft space-y-3">
            <p className="text-base leading-relaxed text-muted">
              “After-hours calls get answered, summarized, and routed. The team opens with a to-do list.”
            </p>
            <p className="text-xs font-semibold text-text">Founder, salon & spa</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {integrations.map((name) => (
            <span
              key={name}
              className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-muted"
            >
              {name}
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-gradient-to-br from-surface-alt via-surface to-[#0f162e] p-10 shadow-soft-lg space-y-4 text-center">
        <h2 className="text-3xl font-semibold text-text">Ready to see it live?</h2>
        <p className="text-sm text-muted max-w-2xl mx-auto">
          Start free, invite your team, and ship your first AI-powered campaign today. No credit card required.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/signup">
            <button type="button" className="primary">
              Start free
            </button>
          </Link>
          <Link href="/phone">
            <button type="button" className="secondary border-accent text-accent bg-transparent hover:bg-accent-soft">
              Talk to the AI phone agent
            </button>
          </Link>
          <Link href="/pricing" className="text-sm font-semibold text-muted underline-offset-4 hover:text-text hover:underline">
            View pricing
          </Link>
        </div>
      </section>
    </div>
  );
}

