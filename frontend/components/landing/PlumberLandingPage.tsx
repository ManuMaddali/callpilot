"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  MapPin,
  Menu,
  Moon,
  Phone,
  PhoneIncoming,
  PhoneOff,
  Settings,
  Shield,
  Sun,
  User,
  Wrench,
  X,
  Zap,
} from "lucide-react";

import { PrimaryCTA, SecondaryCTA } from "../marketing/CTA";
import { TrustRow } from "../marketing/TrustRow";
import { usePlumberTheme } from "../../hooks/usePlumberTheme";

type CallPhase = "ringing" | "greeting" | "issue" | "details" | "confirm" | "qa" | "complete";

const navLinks = [
  { href: "#how-it-works", label: "How It Works" },
  { href: "/technology", label: "Technology" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

const DEMO_HREF = "https://calendly.com/manumaddali1999/30min";

const INVITE_HREF = "/login?next=/plumbers/setup&message=invite_required";

const ownerSmsExamples = [
  {
    id: "emergency",
    label: "Emergency",
    badge: "Owner alert preview",
    subtitle: "Sent automatically after the call ends.",
    lines: [
      "🚨 EMERGENCY — Dispatch now",
      "Issue: Burst pipe under sink",
      "Address: 123 Peachtree St, Atlanta",
      "Caller: John S",
      "Callback: +1 (555) 000-2222",
    ],
  },
  {
    id: "missed",
    label: "Missed call",
    badge: "Owner alert preview",
    subtitle: "Sent automatically after the call ends.",
    lines: [
      "📞 MISSED CALL — Call back ASAP",
      "Issue: Drain backup",
      "Address: Not provided",
      "Caller: John S",
      "Callback: +1 (555) 000-2222",
    ],
  },
] as const;

const problems = [
  {
    icon: PhoneOff,
    title: "Missed after-hours calls",
    description:
      "62% of plumbing calls come outside business hours. Voicemail does not book jobs. Callers move to the next listing.",
    stat: "62%",
    statLabel: "of calls after hours",
  },
  {
    icon: AlertTriangle,
    title: "Lost emergency jobs",
    description:
      "Urgent leak and burst-pipe calls are high-value. If you cannot answer in seconds, that job goes to a competitor.",
    stat: "$800+",
    statLabel: "avg emergency job value",
  },
  {
    icon: ClipboardList,
    title: "Dispatch chaos",
    description:
      "Without proper intake (name, address, issue, urgency), your team wastes time on callbacks and missed details.",
    stat: "3x",
    statLabel: "more callbacks without intake",
  },
];

const setupSteps = [
  {
    icon: Phone,
    number: "01",
    title: "Connect your number",
    description:
      "Forward calls in minutes.",
  },
  {
    icon: Settings,
    number: "02",
    title: "Configure guardrails",
    description:
      "Hours, test mode, allowlist.",
  },
  {
    icon: Zap,
    number: "03",
    title: "Go live",
    description:
      "Every call gets captured and summarized.",
  },
];

const features = [
  "500 call minutes included per month",
  "Overage: $0.35 per additional minute",
  "24/7 AI phone receptionist",
  "Emergency call routing and dispatch",
  "Complete intake capture (name, phone, address, issue, urgency)",
  "Call summaries and full transcripts",
  "SMS follow-up to leads",
  "Dedicated plumber onboarding",
  "Custom service area and hours configuration",
  "Real-time dashboard and analytics",
];

const faqs = [
  {
    audience: "For plumbers",
    question: "Will this reliably cover after-hours, weekends, and holiday calls?",
    answer:
      "Yes. Plumber AI answers 24/7 and follows your schedule, service area, and escalation rules. Instead of sending callers to voicemail, it captures the job details immediately and routes urgent calls to your on-call flow.",
  },
  {
    audience: "For dispatch teams",
    question: "How does emergency routing work when someone has an active leak or burst pipe?",
    answer:
      "You define what counts as emergency and who gets paged. The system flags urgency in-call, can transfer live when required, and sends a structured handoff (issue, address, callback, urgency) so your technician is not calling blind.",
  },
  {
    audience: "For owners",
    question: "Do I get actionable summaries or just raw transcripts?",
    answer:
      "You get both. Every call includes transcript + extracted fields (name, number, address, issue, urgency) and a short dispatch-ready summary so your team can book or dispatch quickly without replaying the entire call.",
  },
  {
    audience: "For operators",
    question: "How quickly can a plumbing business go live?",
    answer:
      "Most teams can go live in under an hour. The core steps are forwarding your number, setting service windows and guardrails, and validating your emergency behavior in test mode before flipping to live.",
  },
  {
    audience: "For founders",
    question: "How do you prevent bad automation from creating operational risk?",
    answer:
      "The platform is built with production controls: staged activation (paused/test/active), authenticated ingress, and fail-closed behavior on critical paths. Teams can run approval-first workflows before enabling full autonomy.",
  },
  {
    audience: "For founders & VCs",
    question: "What business outcomes should we expect if this works?",
    answer:
      "The primary outcome is call capture and faster dispatch conversion, especially after hours. Teams typically evaluate impact using missed-call recovery, emergency response speed, and time-to-dispatch from first ring to technician handoff.",
  },
];

const phases: { id: CallPhase; label: string; duration: number }[] = [
  { id: "ringing", label: "Incoming call", duration: 1500 },
  { id: "greeting", label: "AI answers", duration: 2000 },
  { id: "issue", label: "Caller describes issue", duration: 2500 },
  { id: "details", label: "AI collects details", duration: 2500 },
  { id: "confirm", label: "AI confirms dispatch handoff", duration: 2000 },
  { id: "qa", label: "Caller asks follow-ups", duration: 3200 },
  { id: "complete", label: "Call complete", duration: 0 },
];

const transcript: { phase: CallPhase; speaker: "caller" | "ai"; text: string }[] = [
  {
    phase: "greeting",
    speaker: "ai",
    text: "Thank you for calling Mike's Plumbing. How can I help you today?",
  },
  {
    phase: "issue",
    speaker: "caller",
    text: "My basement is flooding and water is coming up through the floor drain.",
  },
  {
    phase: "details",
    speaker: "ai",
    text: "That sounds urgent. Can I get your name and the best address for the visit?",
  },
  {
    phase: "details",
    speaker: "caller",
    text: "Sarah Mitchell, 142 Oak Street, Apt 3B.",
  },
  {
    phase: "confirm",
    speaker: "ai",
    text: "Got it, Sarah. I am dispatching our on-call technician now.",
  },
  {
    phase: "qa",
    speaker: "caller",
    text: "Before I go, where is the main water shutoff usually located?",
  },
  {
    phase: "qa",
    speaker: "ai",
    text: "Usually where the water line enters the home, often by the front hose bib, garage wall, basement perimeter, or utility closet. If you can safely locate it, turn it clockwise to reduce flow.",
  },
  {
    phase: "qa",
    speaker: "caller",
    text: "Can you text me and the plumber what you captured?",
  },
  {
    phase: "qa",
    speaker: "ai",
    text: "Absolutely. I’m sending a summary to you and the on-call technician now.",
  },
  {
    phase: "complete",
    speaker: "caller",
    text: "Perfect. Thank you!",
  },
];

const extractedFields = [
  { icon: User, label: "Name", value: "Sarah Mitchell" },
  { icon: Phone, label: "Phone", value: "(555) 234-8901" },
  { icon: Wrench, label: "Issue", value: "Basement flooding, floor drain backup" },
  { icon: MapPin, label: "Address", value: "142 Oak Street, Apt 3B" },
  { icon: AlertTriangle, label: "Urgency", value: "Emergency" },
];

const smsPreviews = [
  {
    title: "SMS to plumber",
    recipient: "On-call tech",
    body: "Emergency lead: Sarah Mitchell, 142 Oak St Apt 3B. Basement flooding via floor drain backup. Callback: (555) 234-8901. Priority: urgent.",
  },
  {
    title: "SMS to caller",
    recipient: "Sarah Mitchell",
    body: "Thanks for calling Mike's Plumbing. We captured your emergency details and alerted our on-call technician. We'll call you shortly at (555) 234-8901.",
  },
];

function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = usePlumberTheme();

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
            <Phone className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold tracking-tight text-foreground">Plumber AI</span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {navLinks.map((link) => (
            link.href.startsWith("/") ? (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ) : (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </a>
            )
          ))}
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
          <PrimaryCTA href={DEMO_HREF} className="px-5 py-2.5 text-sm">
            Book a live demo
          </PrimaryCTA>
          <SecondaryCTA href={INVITE_HREF} className="px-5 py-2.5 text-sm">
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
              link.href.startsWith("/") ? (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-base font-medium text-foreground"
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </Link>
              ) : (
                <a
                  key={link.href}
                  href={link.href}
                  className="text-base font-medium text-foreground"
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </a>
              )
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
            <PrimaryCTA href={DEMO_HREF} className="w-full px-5 py-3">
              Book a live demo
            </PrimaryCTA>
            <SecondaryCTA href={INVITE_HREF} className="w-full px-5 py-3">
              I have an invite
            </SecondaryCTA>
          </div>
        </div>
      )}
    </header>
  );
}

function Hero() {
  const [ownerSmsExampleId, setOwnerSmsExampleId] = useState<(typeof ownerSmsExamples)[number]["id"]>("emergency");
  const activeOwnerSms = ownerSmsExamples.find((example) => example.id === ownerSmsExampleId) ?? ownerSmsExamples[0];

  return (
    <section className="relative overflow-hidden py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start gap-12 lg:flex-row lg:items-center lg:gap-16">
          <div className="flex-1 space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
              <span className="h-2 w-2 animate-pulse-soft rounded-full bg-primary" />
              Early access for plumbing teams
            </div>

            <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight text-foreground md:text-5xl lg:text-6xl">
              Every missed call is a job lost. <span className="text-primary">Stop losing them.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
              Plumber AI answers 24/7, qualifies the job, flags emergencies, and sends a dispatch-ready handoff in
              seconds — with a clean dashboard when you need it.
            </p>

            <TrustRow
              items={[
                { label: "< 5s dispatch handoff", icon: <Clock className="h-3.5 w-3.5 text-primary" /> },
                { label: "Barge-in + low latency realtime", icon: <Zap className="h-3.5 w-3.5 text-primary" /> },
                { label: "Kill switch + activation controls", icon: <Shield className="h-3.5 w-3.5 text-primary" /> },
              ]}
            />

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <PrimaryCTA href={DEMO_HREF} className="px-7 py-3.5 text-base">
                Book a live demo
                <ArrowRight className="h-4 w-4" />
              </PrimaryCTA>
              <SecondaryCTA href={INVITE_HREF} className="px-7 py-3.5 text-base">
                I have an invite
              </SecondaryCTA>
            </div>

            <p className="text-xs text-muted-foreground">
              Invite-only beta. We onboard a few teams at a time.
            </p>
          </div>

          <div className="w-full max-w-md lg:max-w-sm xl:max-w-md">
            <div className="space-y-4">
              <div className="rounded-3xl border border-border bg-card p-6 shadow-soft-lg">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Incoming call → Extracted fields</h3>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                    <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary" />
                    Live preview
                  </span>
                </div>
                <div className="mt-4 space-y-3 rounded-2xl border border-border bg-background p-4">
                  {[
                    { label: "Caller", value: "John S." },
                    { label: "Issue", value: "Burst pipe under sink" },
                    { label: "Address", value: "123 Peachtree St, Atlanta" },
                    { label: "Urgency", value: "Emergency" },
                    { label: "Callback", value: "+1 (555) 000-2222" },
                    { label: "Next step", value: "Dispatch on-call tech" },
                  ].map((row) => (
                    <div key={row.label} className="flex items-start justify-between gap-3">
                      <span className="text-xs font-semibold text-muted-foreground">{row.label}</span>
                      <span className="text-sm font-semibold text-foreground text-right">{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-border bg-card p-6 shadow-soft-lg">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Owner SMS (handoff preview)</h3>
                  <span className="inline-flex items-center rounded-full border border-border bg-secondary px-3 py-1 text-xs font-semibold text-muted-foreground">
                    {activeOwnerSms.badge}
                  </span>
                </div>

                <p className="mt-1 text-xs text-muted-foreground">{activeOwnerSms.subtitle}</p>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <div className="inline-flex rounded-full border border-border bg-card/70 p-1 shadow-soft backdrop-blur">
                    {ownerSmsExamples.map((example) => {
                      const isActive = example.id === ownerSmsExampleId;
                      return (
                        <button
                          key={example.id}
                          type="button"
                          onClick={() => setOwnerSmsExampleId(example.id)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                            isActive
                              ? "bg-primary text-primary-foreground shadow-soft ring-1 ring-primary/30"
                              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                          }`}
                        >
                          {example.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-border bg-background p-4 shadow-inset">
                  <p className="whitespace-pre-line text-[13px] leading-snug text-foreground">
                    <span className="font-semibold">{activeOwnerSms.lines[0]}</span>
                    {"\n"}
                    {activeOwnerSms.lines.slice(1).join("\n")}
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

function MetricCard({
  icon,
  label,
  value,
  helper,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  helper: string;
}) {
  return (
    <div className="space-y-1.5 rounded-xl border border-border bg-background p-3.5">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      </div>
      <p className="text-2xl font-bold text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{helper}</p>
    </div>
  );
}

function ActivityRow({ color, text, time }: { color: string; text: string; time: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`h-2 w-2 flex-shrink-0 rounded-full ${color}`} />
      <p className="flex-1 text-sm text-foreground">{text}</p>
      <span className="text-xs text-muted-foreground">{time}</span>
    </div>
  );
}

function ProblemCards() {
  return (
    <section className="py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl space-y-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">The problem</p>
          <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Your phone is your biggest revenue leak
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Plumbers lose thousands/month to unanswered calls + incomplete intake.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {problems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="group rounded-2xl border border-border bg-card p-7 shadow-sm transition-all hover:border-primary/30 hover:shadow-md"
              >
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                  <Icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mb-2 text-lg font-bold text-foreground">{item.title}</h3>
                <p className="mb-5 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                <div className="flex items-end gap-2 border-t border-border pt-5">
                  <span className="text-3xl font-bold text-primary">{item.stat}</span>
                  <span className="pb-1 text-sm text-muted-foreground">{item.statLabel}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function CallDemo() {
  const [currentPhaseIndex, setCurrentPhaseIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  const advancePhase = useCallback(() => {
    setCurrentPhaseIndex((prev) => {
      if (prev < phases.length - 1) {
        return prev + 1;
      }
      setIsPlaying(false);
      return prev;
    });
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    const phase = phases[currentPhaseIndex];
    if (phase.duration === 0) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(advancePhase, phase.duration);
    return () => window.clearTimeout(timer);
  }, [advancePhase, currentPhaseIndex, isPlaying]);

  const handlePlay = () => {
    if (currentPhaseIndex >= phases.length - 1) {
      setCurrentPhaseIndex(0);
    }
    setHasStarted(true);
    setIsPlaying(true);
  };

  const visibleTranscript = transcript.filter((msg) => {
    const msgPhaseIdx = phases.findIndex((phase) => phase.id === msg.phase);
    return msgPhaseIdx <= currentPhaseIndex;
  });

  const detailsStepIndex = phases.findIndex((phase) => phase.id === "details");
  const qaStepIndex = phases.findIndex((phase) => phase.id === "qa");
  const showFields = currentPhaseIndex >= detailsStepIndex;
  const showSmsPreview = currentPhaseIndex >= qaStepIndex;

  return (
    <section id="how-it-works" className="py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl space-y-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">See it in action</p>
          <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Simulate an inbound call
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Watch the agent qualify the job and produce a dispatch-ready handoff.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
          <div className="flex flex-col lg:flex-row">
            <div className="min-w-0 flex-1 border-b border-border p-6 md:p-8 lg:border-b-0 lg:border-r">
              <div className="mb-8 flex items-center gap-1.5 overflow-x-auto pb-2">
                {phases.map((phase, idx) => {
                  const isActive = idx === currentPhaseIndex;
                  const isDone = idx < currentPhaseIndex;
                  return (
                    <div key={phase.id} className="flex items-center gap-1.5">
                      <div
                        className={`flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                          isActive
                            ? "border-primary/30 bg-primary text-primary-foreground shadow-soft ring-1 ring-primary/25"
                            : isDone
                              ? "border-primary/20 bg-primary/15 text-primary"
                              : "border-border bg-card/60 text-muted-foreground"
                        }`}
                      >
                        {isDone && <CheckCircle2 className="h-3 w-3" />}
                        {isActive && <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary-foreground" />}
                        {phase.label}
                      </div>
                      {idx < phases.length - 1 && (
                        <div className={`h-px w-3 flex-shrink-0 ${isDone ? "bg-primary/40" : "bg-border"}`} />
                      )}
                    </div>
                  );
                })}
              </div>

              {!hasStarted && (
                <div className="mb-8 flex justify-center">
                  <button
                    type="button"
                    onClick={handlePlay}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-90 active:scale-[0.98]"
                  >
                    <PhoneIncoming className="h-4 w-4" />
                    Simulate an inbound call
                  </button>
                </div>
              )}

              {hasStarted && (
                <div className="space-y-4">
                  {currentPhaseIndex === 0 && isPlaying && (
                    <div className="flex items-center justify-center gap-3 rounded-xl bg-primary/5 px-5 py-6">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                        <PhoneIncoming className="h-5 w-5 animate-pulse-soft text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground">Incoming call...</p>
                        <p className="text-xs text-muted-foreground">(555) 234-8901</p>
                      </div>
                    </div>
                  )}

                  {visibleTranscript.map((msg, idx) => (
                    <div
                      key={`${msg.phase}-${idx}`}
                      className="animate-fade-in-up flex gap-3"
                      style={{ animationDelay: `${idx * 0.05}s` }}
                    >
                      <div
                        className={`mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${
                          msg.speaker === "ai" ? "bg-primary/10" : "bg-secondary"
                        }`}
                      >
                        {msg.speaker === "ai" ? (
                          <Bot className="h-4 w-4 text-primary" />
                        ) : (
                          <User className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {msg.speaker === "ai" ? "AI Receptionist" : "Caller"}
                        </p>
                        <p className="text-sm leading-relaxed text-foreground">{msg.text}</p>
                      </div>
                    </div>
                  ))}

                  {currentPhaseIndex >= phases.length - 1 && (
                    <div className="mt-6 flex justify-center">
                      <button
                        type="button"
                        onClick={handlePlay}
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-all hover:bg-secondary active:scale-[0.98]"
                      >
                        Replay demo
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="bg-background p-6 md:p-8 lg:w-[340px] lg:flex-shrink-0">
              <h4 className="mb-5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Extracted intake fields
              </h4>
              <div className="space-y-4">
                {extractedFields.map((field) => {
                  const Icon = field.icon;
                  return (
                    <div
                      key={field.label}
                      className={`flex items-start gap-3 transition-all duration-300 ${
                        showFields ? "translate-y-0 opacity-100" : "translate-y-1 opacity-30"
                      }`}
                    >
                      <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {field.label}
                        </p>
                        <p className="text-sm font-medium text-foreground">{showFields ? field.value : "---"}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {showFields && (
                <div className="animate-fade-in mt-8 rounded-xl border border-primary/20 bg-primary/5 p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <p className="text-sm font-semibold text-foreground">Auto-generated summary</p>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Emergency dispatch created for Sarah Mitchell at 142 Oak St. On-call technician
                    notified via SMS. Confirmation sent to caller.
                  </p>
                </div>
              )}

              {showSmsPreview && (
                <div className="animate-fade-in mt-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Outbound SMS previews
                  </p>
                  {smsPreviews.map((sms) => (
                    <div key={sms.title} className="rounded-xl border border-border bg-card p-3">
                      <p className="text-xs font-semibold text-foreground">{sms.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">To: {sms.recipient}</p>
                      <p className="mt-2 text-xs leading-relaxed text-foreground">{sms.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SetupSteps() {
  return (
    <section className="py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl space-y-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">How it works</p>
          <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            From setup to live calls in under an hour
          </h2>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {setupSteps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="relative flex flex-col items-center text-center">
                {index < setupSteps.length - 1 && (
                  <div className="absolute left-[calc(50%+36px)] top-9 hidden h-px w-[calc(100%-72px)] bg-border md:block" />
                )}
                <div className="relative mb-6 flex h-[72px] w-[72px] items-center justify-center rounded-2xl border border-border bg-card shadow-sm">
                  <Icon className="h-7 w-7 text-primary" />
                  <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {step.number}
                  </span>
                </div>
                <h3 className="mb-2 text-lg font-bold text-foreground">{step.title}</h3>
                <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{step.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl space-y-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">Pricing</p>
          <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            One plan. Everything included.
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            One recovered job pays for the month.
          </p>
        </div>

        <div className="mx-auto max-w-lg">
          <div className="relative rounded-2xl border-2 border-primary bg-card p-8 shadow-lg md:p-10">
            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-5 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground">
              Most popular
            </span>

            <div className="mb-6 space-y-2 text-center">
              <h3 className="text-2xl font-bold text-foreground">Plumber Pro</h3>
              <p className="text-sm text-muted-foreground">
                Everything you need to capture calls and dispatch faster.
              </p>
            </div>

            <div className="mb-8 flex items-end justify-center gap-1">
              <span className="text-5xl font-bold text-foreground">$159</span>
              <span className="mb-1 text-lg text-muted-foreground">/month</span>
            </div>

            <div className="mb-6 rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
              Includes <span className="font-semibold text-foreground">500 call minutes/month</span>, then{" "}
              <span className="font-semibold text-foreground">$0.35/min</span> overage.
            </div>

            <ul className="mb-8 space-y-3">
              {[
                "24/7 call answering",
                "Emergency detection",
                "Structured intake + summary",
                "Call review workspace",
                "Activation controls (paused/test/active)",
              ].map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Check className="h-3 w-3 text-primary" strokeWidth={3} />
                  </div>
                  <span className="text-sm text-foreground">{feature}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-3">
              <PrimaryCTA href={DEMO_HREF} className="w-full py-3.5 text-base">
                Book a live demo
              </PrimaryCTA>
              <SecondaryCTA href={INVITE_HREF} className="w-full py-3.5 text-base">
                I have an invite
              </SecondaryCTA>
            </div>

            <p className="mt-4 text-center text-xs text-muted-foreground">
              No credit card required. Cancel anytime.
            </p>
            <p className="mt-1 text-center text-xs text-muted-foreground">
              SMS handoff &amp; analytics rolling out next.
            </p>
            <p className="mt-1 text-center text-xs font-medium text-primary">
              Early partner pricing available for first 20 plumbing businesses.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl space-y-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">FAQ</p>
          <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Common questions
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
            Answers for plumbing operators, founders evaluating rollout risk, and investors reviewing whether this can
            become a repeatable revenue engine.
          </p>
        </div>

        <div className="mx-auto max-w-4xl space-y-4">
          {faqs.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={item.question}
                className={`rounded-2xl border bg-card/95 shadow-soft transition-all ${
                  isOpen ? "border-primary/30 ring-1 ring-primary/20" : "border-border hover:border-primary/20"
                }`}
              >
                <button
                  type="button"
                  className="flex w-full items-start justify-between gap-4 px-6 py-5 text-left md:px-7"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  aria-expanded={isOpen}
                >
                  <div className="space-y-2">
                    <span className="inline-flex rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {item.audience}
                    </span>
                    <p className="text-base font-semibold leading-snug text-foreground md:text-lg">{item.question}</p>
                  </div>
                  <ChevronDown
                    className={`h-5 w-5 flex-shrink-0 text-muted-foreground transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-200 ${
                    isOpen ? "max-h-96 pb-6" : "max-h-0"
                  }`}
                >
                  <p className="px-6 text-sm leading-relaxed text-muted-foreground md:px-7 md:text-base">{item.answer}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section className="py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-primary/20 bg-primary/5 px-6 py-12 text-center shadow-soft-lg sm:px-10 md:px-16 md:py-16">
          <h2 className="mx-auto max-w-2xl text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Stop losing jobs to missed calls. Go live today.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Join plumbing teams that never miss a call. Setup takes under an hour.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <PrimaryCTA href={DEMO_HREF} className="w-full sm:w-auto px-8 py-3.5 text-base">
              Book a live demo
              <ArrowRight className="h-4 w-4" />
            </PrimaryCTA>
            <SecondaryCTA href={INVITE_HREF} className="w-full sm:w-auto px-8 py-3.5 text-base">
              I have an invite
            </SecondaryCTA>
          </div>
        </div>
      </div>
    </section>
  );
}

function ComingSoonButton({ label }: { label: string }) {
  return (
    <div className="group relative inline-flex">
      <button
        type="button"
        disabled
        className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-border bg-secondary px-8 py-3.5 text-base font-semibold text-muted-foreground shadow-none"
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

function Footer() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row lg:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Phone className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold tracking-tight text-foreground">Plumber AI</span>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <Link href="#how-it-works" className="transition-colors hover:text-foreground">
            How It Works
          </Link>
          <Link href="/technology" className="transition-colors hover:text-foreground">
            Technology
          </Link>
          <Link href="#pricing" className="transition-colors hover:text-foreground">
            Pricing
          </Link>
          <Link href="#faq" className="transition-colors hover:text-foreground">
            FAQ
          </Link>
        </nav>

        <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} Plumber AI</p>
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-4 border-t border-border px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/technology" className="text-xs text-muted-foreground hover:text-foreground hover:underline">
          Security & reliability
        </Link>
        <Link href="/privacy" className="text-xs text-muted-foreground hover:text-foreground hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="text-xs text-muted-foreground hover:text-foreground hover:underline">
          Terms
        </Link>
        <p className="text-xs text-muted-foreground">
          AI-assisted intake only. Final dispatch decisions remain with your team.
        </p>
      </div>
    </footer>
  );
}

export default function PlumberLandingPage() {
  return (
    <div className="plumber-theme flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <hr className="border-border" />
        </div>
        <ProblemCards />
        <div className="bg-secondary/50">
          <CallDemo />
        </div>
        <SetupSteps />
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <hr className="border-border" />
        </div>
        <Pricing />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
