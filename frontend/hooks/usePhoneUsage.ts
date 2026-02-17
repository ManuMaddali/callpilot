import { useEffect, useState } from "react";

import { ApiError, useApi } from "./useApi";

export type PhoneUsage = {
  period_start: string;
  period_end: string;
  included_minutes: number;
  used_minutes: number;
  remaining_included_minutes: number;
  overage_minutes: number;
  projected_overage_cost: number;
  percent_included_used: number;
};

export function usePhoneUsage({ enabled }: { enabled: boolean }) {
  const api = useApi();
  const [usage, setUsage] = useState<PhoneUsage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true);
    setError(null);
    api
      .get<PhoneUsage>("/phone/usage")
      .then((payload) => {
        if (!active) return;
        setUsage(payload);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          setUsage(null);
          return;
        }
        setError(err instanceof Error ? err.message : "Unable to load usage.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, enabled]);

  return { usage, loading, error };
}

