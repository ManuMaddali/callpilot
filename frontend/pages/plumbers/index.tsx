import Link from "next/link";
import type { ReactElement } from "react";

import MarketingLayout from "../../components/plumbers/MarketingLayout";
import PlumberAudioDemo from "../../components/plumbers/PlumberAudioDemo";
import PlumberFAQ from "../../components/plumbers/PlumberFAQ";
import PlumberPricingCard from "../../components/plumbers/PlumberPricingCard";

const stats = [
  { label: "Calls answered", value: "517", helper: "past 30 days" },
  { label: "Revenue captured", value: "$12,400", helper: "this month" },
  { label: "Jobs booked", value: "136", helper: "via AI follow-ups" },
  { label: "Avg response time", value: "42s", helper: "to new callers" },
];

const summaries = [
  {
    title: "After-hours leak",
    detail: "Caller in 78704, emergency dispatch created.",
    time: "8 min ago",
  },
  {
    title: "Water heater replacement",
    detail: "Estimate scheduled for Thursday at 1 PM.",
    time: "37 min ago",
  },
  {
    title: "Sewer backup",
    detail: "Captured address + urgency, routed to on-call.",
    time: "1 hr ago",
  },
];

const problemCards = [
  {
    title: "Customers don’t leave voicemails",
    problem: "When water is leaking, they call the next plumber.",
    solution: "If you don’t answer, you lose the job.",
  },
  {
    title: "After-hours is when emergencies happen",
    problem: "Nights and weekends drive high-value calls.",
    solution: "The AI answers, collects the details, and texts you instantly.",
  },
  {
    title: "Dispatch shouldn’t live in your memory",
    problem: "Get a clean job summary with urgency, address, and callback number",
    solution: "ready to dispatch.",
  },
];

const steps = [
  {
    title: "1. Tell us your service area",
    body: "Zip codes, hours, and emergency rules — captured in 5 minutes.",
    microcopy: "Takes 5 minutes",
  },
  {
    title: "2. Connect your phone number",
    body: "Forward or port your plumbing line in one afternoon.",
    microcopy: "Same-day launch",
  },
  {
    title: "3. Start booking jobs",
    body: "Calls get answered, summarized, and routed automatically.",
    microcopy: "Jobs captured instantly",
  },
];

export default function PlumbersLandingPage() {
  return (
    <MarketingLayout
      navLinks={[
        { href: "#how-it-works", label: "How it works" },
        { href: "#pricing", label: "Pricing" },
        { href: "#faq", label: "FAQ" },
      ]}
      ctaSlot={
        <div className="flex flex-col items-start gap-2 md:flex-row md:items-center">
          <Link href="/login" className="app-login hidden md:inline-flex">
            Log in
          </Link>
          <Link href="/plumbers/setup">
            <button type="button" className="primary">
              Start setup
            </button>
          </Link>
          <span className="text-xs text-muted md:ml-2">Invite required to create an account.</span>
        </div>
      }
    >
      <div className="space-y-24">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent-soft via-surface to-surface-alt p-8 shadow-soft-lg md:p-14">
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_20%_20%,rgba(99,102,241,0.15),transparent_45%),radial-gradient(circle_at_80%_0%,rgba(99,102,241,0.12),transparent_35%)]" />
          <div className="relative grid gap-10 lg:grid-cols-[1.2fr_1fr] items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent">
                Built for Plumbers
              </div>
              <div className="space-y-3">
                <h1 className="text-3xl font-semibold leading-tight tracking-tight text-text md:text-5xl">
                  <span className="block">Missed calls are missed jobs.</span>
                  <span className="block">We answer every plumbing call for you — 24/7.</span>
                </h1>
                <p className="text-base text-muted md:text-lg max-w-2xl">
                  While you&apos;re under a sink or on another job, our AI answers every call, captures the details, and
                  texts you the job — so you don&apos;t lose revenue.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a href="#audio-demo" className="primary">
                  Hear a real call
                </a>
                <Link href="/plumbers/setup">
                  <button type="button" className="secondary border-accent text-accent bg-transparent hover:bg-accent-soft">
                    Start setup (5 minutes)
                  </button>
                </Link>
              </div>
              <div className="flex flex-wrap gap-3 text-sm text-muted">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-2">
                  ✓ Built for owner-operators
                </span>
                <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-2">
                  ✓ Emergency plumbing workflows
                </span>
                <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-2">
                  ✓ After-hours capture
                </span>
              </div>
            </div>
            <div className="relative rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-text">Live outcomes</p>
                <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-strong">
                  Updated live
                </span>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {stats.map((item) => (
                  <div key={item.label} className="rounded-2xl border border-border/60 bg-surface-alt p-4 shadow-soft">
                    <p className="text-xs uppercase tracking-wide text-muted">{item.label}</p>
                    <p className="mt-2 text-2xl font-semibold text-text">{item.value}</p>
                    <p className="text-xs text-muted">{item.helper}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-surface-alt to-[#0b1429] p-4 space-y-3">
                <p className="text-sm font-semibold text-text">Latest call summaries</p>
                <div className="space-y-3 text-sm text-muted">
                  {summaries.map((item) => (
                    <div key={item.title} className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-text">{item.title}</p>
                        <p className="text-xs text-muted">{item.detail}</p>
                      </div>
                      <span className="text-xs text-muted whitespace-nowrap">{item.time}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted">Example from a real plumbing business.</p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className="font-semibold text-text">Trusted by plumbing teams</span>
            {["Owner-operated", "Emergency plumbing", "After-hours coverage"].map((name) => (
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
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">Built for plumbers</p>
            <h2 className="text-2xl font-semibold text-text">Every missed call is money you don’t get back</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {problemCards.map((card) => (
              <div key={card.title} className="rounded-2xl border border-border bg-surface p-5 shadow-soft space-y-3">
                <h3 className="text-lg font-semibold text-text">{card.title}</h3>
                <p className="text-sm text-muted">{card.problem}</p>
                <p className="text-sm text-text">{card.solution}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="audio-demo">
          <PlumberAudioDemo />
        </section>

        <section id="how-it-works" className="space-y-6">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">How it works</p>
            <h2 className="text-2xl font-semibold text-text">From setup to live calls in one afternoon</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <div key={step.title} className="rounded-2xl border border-border bg-surface p-5 shadow-soft space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{step.title}</p>
                <p className="text-sm text-muted">{step.body}</p>
                <p className="text-xs text-muted">{step.microcopy}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted">No new apps for your techs. No dashboards required.</p>
        </section>

        <section id="pricing" className="space-y-6">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">Pricing</p>
            <h2 className="text-2xl font-semibold text-text">One plan that pays for itself in jobs</h2>
          </div>
          <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr] items-start">
            <PlumberPricingCard />
            <div className="rounded-2xl border border-border bg-surface-alt p-6 shadow-soft space-y-4">
              <h3 className="text-lg font-semibold text-text">What you get</h3>
              <ul className="space-y-2 text-sm text-muted">
                <li>Dedicated plumber onboarding + script tuning</li>
                <li>Lead qualification fields for emergency calls</li>
                <li>SMS follow-up automation for missed calls</li>
                <li>After-hours capture and dispatch workflow</li>
              </ul>
              <Link href="/plumbers/setup">
                <button type="button" className="secondary w-full">
                  Start the plumber setup
                </button>
              </Link>
            </div>
          </div>
        </section>

        <section id="faq" className="space-y-6">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">FAQ</p>
            <h2 className="text-2xl font-semibold text-text">Questions from plumbing teams</h2>
          </div>
          <PlumberFAQ />
        </section>

        <section className="rounded-3xl border border-border bg-gradient-to-br from-surface-alt via-surface to-[#0f162e] p-10 shadow-soft-lg text-center space-y-4">
          <h2 className="text-3xl font-semibold text-text">Stop missing plumbing jobs tonight.</h2>
          <p className="text-sm text-muted max-w-2xl mx-auto">
            Setup takes 5 minutes. Cancel anytime.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/plumbers/setup">
              <button type="button" className="primary">
                Start setup
              </button>
            </Link>
            <Link href="/login?next=/plumbers/activate">
              <button type="button" className="secondary border-accent text-accent bg-transparent hover:bg-accent-soft">
                I already have an account
              </button>
            </Link>
          </div>
          <p className="text-xs text-muted">Got an invite? Use the link we sent you.</p>
        </section>
      </div>
    </MarketingLayout>
  );
}

PlumbersLandingPage.getLayout = (page: ReactElement) => page;
