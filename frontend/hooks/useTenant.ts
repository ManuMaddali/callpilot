import { useCallback, useEffect, useState } from "react";

import { ApiError, useApi } from "./useApi";
import { useAuth } from "./useAuth";

type FeatureFlags = {
  has_reviews: boolean;
  has_social: boolean;
  has_phone: boolean;
};

export type SubscriptionSummary = {
  plan_id?: number;
  plan_name?: string;
  stripe_status?: string | null;
  is_active: boolean;
  current_period_end?: string | null;
  feature_flags: FeatureFlags;
};

export function useTenant() {
  const api = useApi();
  const { isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setSubscription(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await api.get<SubscriptionSummary>("/billing/subscription");
      setSubscription(response);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        setSubscription(null);
        setError(null);
        return;
      }
      setError(err instanceof Error ? err.message : "Unable to load subscription.");
    } finally {
      setLoading(false);
    }
  }, [api, isAuthenticated, logout]);

  useEffect(() => {
    if (authLoading) {
      setLoading(true);
      return;
    }
    void refresh();
  }, [authLoading, refresh]);

  return { subscription, loading, error, refresh };
}

