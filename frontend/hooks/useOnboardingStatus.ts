import { useCallback, useEffect, useState } from "react";

import { ApiError, useApi } from "./useApi";
import { useAuth } from "./useAuth";

export type OnboardingStatus = {
  onboarding_complete: boolean;
  vertical_type?: string | null;
  city?: string | null;
  has_profile: boolean;
};

type Options = {
  enabled?: boolean;
};

export function useOnboardingStatus(options: Options = {}) {
  const { enabled = true } = options;
  const api = useApi();
  const { isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled || !isAuthenticated) {
      setStatus(null);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<OnboardingStatus>("/onboarding/status");
      setStatus(response);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        setStatus(null);
        return;
      }
      setError(err instanceof Error ? err.message : "Unable to load onboarding status.");
    } finally {
      setLoading(false);
    }
  }, [api, enabled, isAuthenticated, logout]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    if (authLoading) {
      setLoading(true);
      return;
    }
    void refresh();
  }, [authLoading, enabled, refresh]);

  return { status, loading, error, refresh };
}


