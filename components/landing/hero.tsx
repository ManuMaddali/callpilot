import Link from "next/link";
import { ArrowRight, PhoneIncoming, Clock, CalendarCheck } from "lucide-react";

export default function Hero() {
  return (
    <section className="relative overflow-hidden pb-16 pt-12 md:pb-24 md:pt-20">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="flex flex-col items-start gap-12 lg:flex-row lg:items-center lg:gap-16">
          {/* Left content */}
          <div className="flex-1 space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse-soft" />
              Built for plumbing businesses
            </div>

            <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-foreground md:text-5xl lg:text-6xl text-balance">
              Every missed call is a job lost.{" "}
              <span className="text-primary">Stop losing them.</span>
            </h1>

            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
              Your AI phone receptionist answers every plumbing call 24/7, captures complete
              job details, and books appointments while you focus on the work.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-7 py-3.5 text-base font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-90 active:scale-[0.98]"
              >
                Start free trial
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-7 py-3.5 text-base font-semibold text-foreground shadow-sm transition-all hover:bg-secondary active:scale-[0.98]"
              >
                Book a live demo
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                No credit card required
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                Live in under 1 hour
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                Cancel anytime
              </span>
            </div>
          </div>

          {/* Right preview card */}
          <div className="w-full max-w-md lg:max-w-sm xl:max-w-md">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-lg space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Live outcomes
                </h3>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse-soft" />
                  Real-time
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  icon={<PhoneIncoming className="h-4 w-4 text-primary" />}
                  label="Calls answered"
                  value="98%"
                  helper="within 3 rings"
                />
                <MetricCard
                  icon={<Clock className="h-4 w-4 text-primary" />}
                  label="Avg response"
                  value="< 4 sec"
                  helper="after-hours included"
                />
                <MetricCard
                  icon={<CalendarCheck className="h-4 w-4 text-primary" />}
                  label="Jobs booked"
                  value="24"
                  helper="past 7 days"
                />
                <MetricCard
                  icon={
                    <svg className="h-4 w-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
                  }
                  label="Revenue captured"
                  value="$18.2K"
                  helper="this month"
                />
              </div>

              <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Latest activity
                </p>
                <div className="space-y-2.5">
                  <ActivityRow
                    color="bg-primary"
                    text="Emergency leak call dispatched"
                    time="2 min ago"
                  />
                  <ActivityRow
                    color="bg-emerald-500"
                    text="Appointment booked for Thursday"
                    time="18 min ago"
                  />
                  <ActivityRow
                    color="bg-amber-500"
                    text="Follow-up SMS sent to lead"
                    time="1 hr ago"
                  />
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
    <div className="rounded-xl border border-border bg-background p-3.5 space-y-1.5">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
      </div>
      <p className="font-display text-2xl font-bold text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{helper}</p>
    </div>
  );
}

function ActivityRow({
  color,
  text,
  time,
}: {
  color: string;
  text: string;
  time: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className={`h-2 w-2 flex-shrink-0 rounded-full ${color}`} />
      <p className="flex-1 text-sm text-foreground">{text}</p>
      <span className="text-xs text-muted-foreground">{time}</span>
    </div>
  );
}
