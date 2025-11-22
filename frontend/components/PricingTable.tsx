import { PlanBadge } from "./PlanBadge";

const PLAN_TIER_ORDER: Record<string, number> = {
  basic: 1,
  social: 2,
  phone: 3,
  suite: 4,
};

export type PricingPlan = {
  key: string;
  name: string;
  description: string;
  priceMonthly: number;
  features: string[];
  planId?: number;
  stripePriceId?: string;
};

type PricingTableProps = {
  plans: PricingPlan[];
  currentPlanId?: number | null;
  loadingPlanKey?: string | null;
  onSelectPlan: (plan: PricingPlan) => Promise<void> | void;
  requirePlanIdForSelection?: boolean;
};

export function PricingTable({
  plans,
  currentPlanId,
  loadingPlanKey,
  onSelectPlan,
  requirePlanIdForSelection = true,
}: PricingTableProps) {
  const currentPlan = currentPlanId ? plans.find((plan) => plan.planId === currentPlanId) : null;
  const currentTier = currentPlan ? PLAN_TIER_ORDER[currentPlan.key] ?? null : null;

  const getButtonLabel = (plan: PricingPlan, isActive: boolean, isLoading: boolean) => {
    if (isActive) return "Current plan";
    if (isLoading) return "Redirecting...";
    if (currentTier) {
      const targetTier = PLAN_TIER_ORDER[plan.key] ?? null;
      if (targetTier && currentTier !== targetTier) {
        return targetTier > currentTier ? "Upgrade plan" : "Downgrade plan";
      }
    }
    return "Choose plan";
  };

  return (
    <div className="pricing-grid">
      {plans.map((plan) => {
        const isActive = plan.planId && currentPlanId === plan.planId;
        const isLoading = loadingPlanKey === plan.key;
        const isPlanMissing = requirePlanIdForSelection && !plan.planId;
        return (
          <div key={plan.key} className={`pricing-card ${isActive ? "active" : ""}`}>
            <div className="pricing-card__header">
              <div className="title-row">
                <h3>{plan.name}</h3>
                {isActive && <PlanBadge label="Current plan" />}
              </div>
              <p>{plan.description}</p>
              <div className="price">
                <span className="amount">${plan.priceMonthly}</span>
                <span className="period">/mo</span>
              </div>
            </div>
            <ul className="feature-list">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <button
              type="button"
              disabled={isActive || isLoading || isPlanMissing}
              onClick={() => onSelectPlan(plan)}
            >
              {getButtonLabel(plan, Boolean(isActive), Boolean(isLoading))}
            </button>
            {plan.stripePriceId && (
              <p className="price-id">Stripe Price ID: {plan.stripePriceId}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

