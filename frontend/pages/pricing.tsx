import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";

import { PricingTable, type PricingPlan } from "../components/PricingTable";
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

  if (loading) {
    return <p className="muted">Loading plans…</p>;
  }

  if (error) {
    return (
      <div className="card">
        <p className="muted">{error}</p>
        <p>Please try again later.</p>
      </div>
    );
  }

  return (
    <div>
      <h1>Choose the right plan</h1>
      <p className="muted">Upgrade or downgrade anytime. All plans include unlimited team members.</p>
      {isAuthenticated && subscription?.plan_name && (
        <div className="warning" style={{ margin: "1rem 0", padding: "0.75rem", border: "1px solid #f59e0b" }}>
          <strong>Heads up:</strong> Changing plans takes effect immediately. We’ll start the new subscription and
          cancel the previous one right away.
        </div>
      )}
      {!isAuthenticated && (
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <h2>Browsing without logging in?</h2>
          <p className="muted">
            You can review every plan below. When you&apos;re ready to subscribe we&apos;ll ask you to log in so we
            can route the subscription to your business.
          </p>
          <button type="button" onClick={() => void router.push("/login")}>
            Log in
          </button>
        </div>
      )}
      {isAuthenticated && subscription?.is_active && subscription.plan_name && (
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <h2>Current subscription</h2>
          <p className="muted">
            You&apos;re on the <strong>{subscription.plan_name}</strong> plan. You can switch plans anytime below.
          </p>
        </div>
      )}
      <PricingTable
        plans={plans}
        currentPlanId={currentPlanId}
        onSelectPlan={handleSelectPlan}
        loadingPlanKey={loadingPlanKey}
        requirePlanIdForSelection={isAuthenticated}
      />
    </div>
  );
}

