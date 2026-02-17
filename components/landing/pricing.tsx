import Link from "next/link";
import { Check } from "lucide-react";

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

export default function Pricing() {
  return (
    <section id="pricing" className="py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center space-y-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            Pricing
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl text-balance">
            One plan. Everything included.
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Includes 500 call minutes/month, then $0.35/min overage. Pays for itself with 1-2 booked jobs.
          </p>
        </div>

        <div className="mx-auto max-w-lg">
          <div className="relative rounded-2xl border-2 border-primary bg-card p-8 shadow-lg md:p-10">
            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-5 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground">
              Most popular
            </span>

            <div className="mb-6 text-center space-y-2">
              <h3 className="font-display text-2xl font-bold text-foreground">
                Plumber Pro
              </h3>
              <p className="text-sm text-muted-foreground">
                Everything you need to capture calls and book more jobs.
              </p>
            </div>

            <div className="mb-8 flex items-end justify-center gap-1">
              <span className="font-display text-5xl font-bold text-foreground">
                $159
              </span>
              <span className="mb-1 text-lg text-muted-foreground">/month</span>
            </div>

            <ul className="mb-8 space-y-3">
              {features.map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Check className="h-3 w-3 text-primary" strokeWidth={3} />
                  </div>
                  <span className="text-sm text-foreground">{feature}</span>
                </li>
              ))}
            </ul>

            <Link
              href="/signup"
              className="flex w-full items-center justify-center rounded-lg bg-primary py-3.5 text-base font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-90 active:scale-[0.98]"
            >
              Start free trial
            </Link>

            <p className="mt-4 text-center text-xs text-muted-foreground">
              No credit card required. Cancel anytime.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
