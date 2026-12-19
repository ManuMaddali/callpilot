import { useCallback, useEffect, useState } from "react";

import { getApiBaseUrl } from "../lib/apiBase";

import { ApiError, useApi } from "./useApi";

export type CallTraceListItem = {
  id: string;
  call_sid?: string | null;
  external_call_id?: string | null;
  created_at: string;
  started_at: string;
  ended_at?: string | null;
  duration_seconds?: number | null;
  caller_phone?: string | null;
  caller_name?: string | null;
  business_id: number;
  business_name: string;
  status: string;
  outcome?: string | null;
  preview?: string | null;
  eval_score?: number | null;
  failure_tags?: string[];
};

export type CallTraceMetadata = {
  call_id: string;
  call_sid?: string | null;
  external_call_id?: string | null;
  created_at: string;
  started_at: string;
  ended_at?: string | null;
  duration_seconds?: number | null;
  status: string;
  outcome?: string | null;
  caller_phone?: string | null;
  caller_name?: string | null;
  business_id: number;
  business_name: string;
  direction: string;
  intent?: string | null;
  summary?: string | null;
  issue_summary?: string | null;
};

export type CallTraceTimelineEvent = {
  id: string;
  timestamp?: string | null;
  event_type: string;
  label: string;
  summary: string;
  payload?: Record<string, unknown> | null;
};

export type CallTraceTranscriptTurn = {
  id: string;
  role: string;
  text: string;
  timestamp?: string | null;
  source: string;
};

export type CallTraceDebug = {
  call_state?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  transcript_ref?: string | null;
  tool_event_count?: number;
  transcript_analysis?: Record<string, unknown> | null;
};

export type CallTraceStructuredExtraction = {
  caller_name?: string | null;
  callback_number?: string | null;
  caller_number?: string | null;
  issue_summary?: string | null;
  urgency?: string | null;
  service_address?: string | null;
  appointment_intent?: string | null;
  outcome?: string | null;
  disposition?: string | null;
  business_name?: string | null;
  language?: string | null;
  status?: string | null;
};

export type CallTraceEval = {
  overall_score: number;
  task_completed: boolean;
  required_data: {
    checklist: Record<string, boolean>;
    captured_count: number;
    total_required: number;
    all_captured: boolean;
    field_states?: Record<string, string>;
    expected_fields?: string[];
    short_call?: boolean;
    insufficient_data?: boolean;
  };
  tool_usage: {
    tool_invoked: boolean;
    success_count: number;
    failure_count: number;
    successful: boolean;
  };
  latency: {
    first_response_seconds?: number | null;
    slow_first_response: boolean;
    max_silence_seconds: number;
    long_silence: boolean;
  };
  context?: Record<string, unknown>;
  notes: string[];
  failure_tags: string[];
  top_failure_tags: string[];
};

export type CallTraceDetail = {
  call: CallTraceListItem;
  metadata: CallTraceMetadata;
  timeline: CallTraceTimelineEvent[];
  transcript_turns: CallTraceTranscriptTurn[];
  structured_extraction: CallTraceStructuredExtraction;
  eval: CallTraceEval;
  failure_tags: string[];
  debug?: CallTraceDebug | null;
};

type ListState = {
  calls: CallTraceListItem[];
  loading: boolean;
  error: string | null;
};

type DetailState = {
  detail: CallTraceDetail | null;
  loading: boolean;
  error: string | null;
};

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.status === 401) {
    return "Your session expired. Please log in again.";
  }
  if (err instanceof Error) {
    return err.message;
  }
  return fallback;
}

export function useCallTraceList({
  limit = 50,
  status,
  search,
}: {
  limit?: number;
  status?: string;
  search?: string;
} = {}) {
  const api = useApi();
  const [state, setState] = useState<ListState>({
    calls: [],
    loading: true,
    error: null,
  });

  const refresh = useCallback(async () => {
    const params = new URLSearchParams();
    params.set("limit", String(limit));
    if (status) {
      params.set("status", status);
    }
    if (search?.trim()) {
      params.set("search", search.trim());
    }
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await api.get<CallTraceListItem[]>(`/phone/calltrace/calls?${params.toString()}`);
      setState({ calls: Array.isArray(response) ? response : [], loading: false, error: null });
    } catch (err) {
      setState({ calls: [], loading: false, error: getErrorMessage(err, "Unable to load call trace calls.") });
    }
  }, [api, limit, search, status]);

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

export function useCallTraceDetail(callId?: string | null) {
  const api = useApi();
  const [state, setState] = useState<DetailState>({
    detail: null,
    loading: false,
    error: null,
  });

  const refresh = useCallback(async () => {
    if (!callId) {
      setState({ detail: null, loading: false, error: null });
      return;
    }
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await api.get<CallTraceDetail>(`/phone/calltrace/calls/${callId}`);
      setState({ detail: response ?? null, loading: false, error: null });
    } catch (err) {
      setState({
        detail: null,
        loading: false,
        error: getErrorMessage(err, "Unable to load call trace details."),
      });
    }
  }, [api, callId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    detail: state.detail,
    loading: state.loading,
    error: state.error,
    refresh,
  };
}


/** Fetch one call as readable debug text (phone numbers masked). */
export async function fetchCallTraceExportText(callId: string): Promise<string> {
  const token = typeof window === "undefined" ? null : window.localStorage.getItem("lag_token");
  const response = await fetch(
    `${getApiBaseUrl()}/phone/calltrace/calls/${encodeURIComponent(callId)}/export`,
    { headers: token ? { Authorization: `Bearer ${token}` } : {} },
  );
  const body = await response.text();
  if (!response.ok) {
    throw new ApiError(response.statusText || "Export failed", response.status, body);
  }
  return body;
}

/** Copy one call's debug text to the clipboard, ready to paste into a chat. */
export async function copyCallTraceExport(callId: string): Promise<void> {
  const text = await fetchCallTraceExportText(callId);
  await navigator.clipboard.writeText(text);
}

/** Download one call as a readable text file (phone numbers masked). */
export async function downloadCallTraceExport(callId: string): Promise<void> {
  const text = await fetchCallTraceExportText(callId);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `calltrace-${callId.slice(0, 8)}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
