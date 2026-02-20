import Link from "next/link";
import { BRAND_PRODUCT } from "../../lib/brand";

type PlumberPricingCardProps = {
  title?: string;
  price?: string;
  period?: string;
  description?: string;
  features?: string[];
  ctaLabel?: string;
  ctaHref?: string;
};

const defaultFeatures = [
  "500 call minutes included / month",
  "Overage: $0.35 per additional minute",
  "24/7 AI receptionist for plumbing calls",
  "After-hours booking + emergency routing",
  "Call summaries + transcripts to your inbox",
  "Lead capture with SMS follow-up",
  "Dedicated onboarding for service pros",
];

export default function PlumberPricingCard({
  title = BRAND_PRODUCT,
  price = "$159",
  period = "per month",
  description = "Dispatch-focused call intake with included minutes and simple overage pricing.",
  features = defaultFeatures,
  ctaLabel = "Start plumber setup",
  ctaHref = "/plumbers/setup",
}: PlumberPricingCardProps) {
  return (
    <div className="pricing-card active">
      <div className="pricing-card__header space-y-3">
        <div className="title-row">
          <h3>{title}</h3>
          <span className="plan-badge">Most popular</span>
        </div>
        <p>{description}</p>
      </div>
      <p className="text-xs text-muted">Usually pays for itself with 1–2 jobs/month.</p>
      <div className="price">
        <span className="amount">{price}</span>
        <span className="period">{period}</span>
      </div>
      <ul className="feature-list">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2">
            <span className="mt-1 h-2 w-2 rounded-full bg-accent"></span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      <Link href={ctaHref} className="primary w-full text-center">
        {ctaLabel}
      </Link>
    </div>
  );
}
