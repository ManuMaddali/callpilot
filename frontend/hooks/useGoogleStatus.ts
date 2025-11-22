import { useEffect, useState } from "react";

import { ApiError, useApi } from "./useApi";
import { useAuth } from "./useAuth";

type GoogleStatusResponse = {
  connected: boolean;
  account_name: string | null;
  last_sync: string | null;
};

type GoogleStatusState = {
  loading: boolean;
} & GoogleStatusResponse;

const defaultState: GoogleStatusState = {
  loading: true,
  connected: false,
  account_name: null,
  last_sync: null,
};

export function useGoogleStatus(): GoogleStatusState {
  const api = useApi();
  const { isAuthenticated } = useAuth();
  const [status, setStatus] = useState<GoogleStatusState>(defaultState);

  useEffect(() => {
    let cancelled = false;

    if (!isAuthenticated) {
      setStatus({
        loading: false,
        connected: false,
        account_name: null,
        last_sync: null,
      });
      return () => {
        cancelled = true;
      };
    }

    setStatus((prev) => ({ ...prev, loading: true }));

    api
      .get<GoogleStatusResponse>("/google/status")
      .then((data) => {
        if (!cancelled) {
          setStatus({ loading: false, ...data });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          if (error instanceof ApiError && error.status === 401) {
            setStatus({
              loading: false,
              connected: false,
              account_name: null,
              last_sync: null,
            });
            return;
          }
          setStatus({
            loading: false,
            connected: false,
            account_name: null,
            last_sync: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [api, isAuthenticated]);

  return status;
}


