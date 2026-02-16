import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";

import type { PricingPlan } from "../components/PricingTable";
import { ApiError, useApi } from "../hooks/useApi";
import { useAuth } from "../hooks/useAuth";
import { useTenant } from "../hooks/useTenant";
import { planCatalog } from "../lib/stripePlans";

type BackendPlan = {
  id: number;
  name: string;
  description: string | null;
  price_monthly: number;
};

const PLAN_TIER_ORDER: Record<string, number> = {
  basic: 1,
  social: 2,
  phone: 3,
  suite: 4,
};

export default function PricingPage() {
  const api = useApi();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { subscription, refresh } = useTenant();
  const [plans, setPlans] = useState<PricingPlan[]>(planCatalog);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingPlanKey, setLoadingPlanKey] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api
      .get<BackendPlan[]>("/billing/plans")
      .then((fetchedPlans) => {
        if (!mounted) return;
        const merged = planCatalog.map((plan) => {
          const match = fetchedPlans.find((p) => p.name === plan.name);
          return {
            ...plan,
            description: plan.description || match?.description || "",
            planId: match?.id,
            priceMonthly: match?.price_monthly ?? plan.priceMonthly,
          };
        });
        setPlans(merged);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setError(null);
          return;
        }
        setError(err instanceof Error ? err.message : "Unable to load plans.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [api]);

  const currentPlanId = useMemo(() => subscription?.plan_id ?? null, [subscription]);

  const handleSelectPlan = async (plan: PricingPlan) => {
    if (!isAuthenticated) {
      void router.push({ pathname: "/login", query: { next: "/pricing" } });
      return;
    }
    if (!plan.planId) {
      alert("Plan is still being configured. Please try again shortly.");
      return;
    }
    setLoadingPlanKey(plan.key);
    try {
      const response = await api.post<{ checkout_url: string | null }>("/billing/checkout-session", {
        plan_id: plan.planId,
      });
      if (response.checkout_url) {
        window.location.href = response.checkout_url;
      } else {
        await refresh();
        alert("Plan updated! We'll apply the new pricing on your next invoice.");
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void router.push({ pathname: "/login", query: { next: "/pricing" } });
        return;
      }
      alert(err instanceof Error ? err.message : "Unable to create checkout session.");
    } finally {
      setLoadingPlanKey(null);
    }
  };

  const getButtonLabel = (plan: PricingPlan, isActive: boolean, isLoading: boolean) => {
    if (isActive) return "Current plan";
    if (isLoading) return "Redirecting…";
    if (currentPlanId) {
      const currentPlan = plans.find((p) => p.planId === currentPlanId);
      const currentTier = currentPlan ? PLAN_TIER_ORDER[currentPlan.key] ?? null : null;
      const targetTier = PLAN_TIER_ORDER[plan.key] ?? null;
      if (currentTier && targetTier && currentTier !== targetTier) {
        return targetTier > currentTier ? "Upgrade plan" : "Downgrade plan";
      }
    }
    return "Choose plan";
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Pricing</h1>
        <p className="muted">Simple plans for growing local businesses.</p>
      </div>

      {loading && (
        <div className="card">
          <p className="muted">Loading plans…</p>
        </div>
      )}

      {!loading && error && (
        <div className="card space-y-2">
          <p className="text-danger">{error}</p>
          <p className="muted">Please try again later.</p>
        </div>
      )}

      {!loading && !error && (
        <>
          {isAuthenticated && subscription?.plan_name && (
            <div className="rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
              <strong>Heads up:</strong> Changing plans takes effect immediately. We’ll start the new subscription and
              cancel the previous one right away.
            </div>
          )}

          {!isAuthenticated && (
            <div className="card space-y-2">
              <h2 className="text-lg font-semibold text-text">Browsing without logging in?</h2>
              <p className="muted">
                You can review every plan below. When you’re ready to subscribe we’ll ask you to log in so we can route
                the subscription to your business.
              </p>
              <button type="button" className="secondary w-full sm:w-auto" onClick={() => void router.push("/login")}>
                Log in
              </button>
            </div>
          )}

          {isAuthenticated && subscription?.is_active && subscription.plan_name && (
            <div className="card space-y-2">
              <h2 className="text-lg font-semibold text-text">Current subscription</h2>
              <p className="muted">
                You’re on the <strong>{subscription.plan_name}</strong> plan. You can switch plans anytime below.
              </p>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => {
              const isActive = Boolean(plan.planId && currentPlanId === plan.planId);
              const isLoadingPlan = loadingPlanKey === plan.key;
              const requirePlanId = isAuthenticated;
              const isPlanMissing = requirePlanId && !plan.planId;
              const disabled = isActive || isLoadingPlan || isPlanMissing;
              return (
                <div
                  key={plan.key}
                  className={`card space-y-3 ${isActive ? "border-accent shadow-soft-lg" : ""}`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-medium text-text">{plan.name}</h2>
                      {isActive && <span className="app-pill app-pill--accent">Current plan</span>}
                    </div>
                    <p className="muted text-sm">{plan.description}</p>
                  </div>
                  <p className="text-3xl font-semibold text-text">
                    ${plan.priceMonthly}
                    <span className="text-sm font-normal text-muted"> /mo</span>
                  </p>
                  <ul className="space-y-1 text-sm text-muted">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-accent"></span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="primary w-full mt-2"
                    disabled={disabled}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    {getButtonLabel(plan, isActive, isLoadingPlan)}
                  </button>
                  {isPlanMissing && (
                    <p className="text-xs text-warning">
                      This plan is still being configured. Check back soon.
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4 border-t border-border pt-4">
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
        </>
      )}
    </div>
  );
}

