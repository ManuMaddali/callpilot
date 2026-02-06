import { useCallback, useEffect, useState } from "react";

import { ApiError, useApi } from "./useApi";

export type PlumberCallListItem = {
  id: string;
  status: string;
  direction: string;
  caller_name?: string | null;
  caller_phone?: string | null;
  intent?: string | null;
  outcome?: string | null;
  summary?: string | null;
  notes?: string | null;
  service_address?: string | null;
  issue_summary?: string | null;
  urgency?: string | null;
  after_hours?: boolean | null;
  recording_url?: string | null;
  started_at: string;
  ended_at?: string | null;
  duration_seconds?: number | null;
  created_at: string;
  updated_at?: string | null;
};

export type PlumberCallTranscript = {
  id: number;
  phone_call_id: string;
  transcript_text?: string | null;
  segments?: Array<Record<string, unknown>> | null;
  analysis?: Record<string, unknown> | null;
  ai_summary?: string | null;
  sentiment?: string | null;
  created_at: string;
  updated_at?: string | null;
};

export type PlumberCallDetail = PlumberCallListItem & {
  transcript?: PlumberCallTranscript | null;
  orders: Array<Record<string, unknown>>;
};

type ListState = {
  calls: PlumberCallListItem[];
  loading: boolean;
  error: string | null;
};

type DetailState = {
  call: PlumberCallDetail | null;
  loading: boolean;
  error: string | null;
};

export function usePlumberCallsList({ limit = 50 }: { limit?: number } = {}) {
  const api = useApi();
  const [state, setState] = useState<ListState>({
    calls: [],
    loading: true,
    error: null,
  });

  const refresh = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await api.get<PlumberCallListItem[]>(`/phone/calls?limit=${limit}`);
      setState({ calls: response ?? [], loading: false, error: null });
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 401
          ? "Your session expired. Please log in again."
          : err instanceof Error
          ? err.message
          : "Unable to load calls.";
      setState({ calls: [], loading: false, error: message });
    }
  }, [api, limit]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    calls: state.calls,
    loading: state.loading,
    error: state.error,
    refresh,
  };
}

export function usePlumberCallDetail(callId?: string | null) {
  const api = useApi();
  const [state, setState] = useState<DetailState>({
    call: null,
    loading: false,
    error: null,
  });

  const refresh = useCallback(async () => {
    if (!callId) {
      setState({ call: null, loading: false, error: null });
      return;
    }
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await api.get<PlumberCallDetail>(`/phone/calls/${callId}`);
      setState({ call: response ?? null, loading: false, error: null });
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 401
          ? "Your session expired. Please log in again."
          : err instanceof Error
          ? err.message
          : "Unable to load call details.";
      setState({ call: null, loading: false, error: message });
    }
  }, [api, callId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    call: state.call,
    loading: state.loading,
    error: state.error,
    refresh,
  };
}
