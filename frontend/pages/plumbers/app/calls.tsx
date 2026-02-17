import type { ReactElement } from "react";
import { useMemo, useState } from "react";
import { useEffect } from "react";
import { useRouter } from "next/router";

import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberCallList, { type PlumberCall } from "../../../components/plumbers/PlumberCallList";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";
import { usePlumberCallDetail, usePlumberCallsList } from "../../../hooks/usePlumberCalls";

const filterOptions = [
  { value: "all", label: "All" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "missed", label: "Missed" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
] as const;

type FilterValue = (typeof filterOptions)[number]["value"];

function PlumberCallsPage() {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState<FilterValue>("all");
  const { calls, loading, error, refresh } = usePlumberCallsList({ limit: 50 });
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const { call: callDetail, loading: detailLoading, error: detailError, refresh: refreshDetail } =
    usePlumberCallDetail(selectedCallId);

  useEffect(() => {
    const queryValue = router.query.callId;
    if (typeof queryValue !== "string" || !queryValue) {
      return;
    }
    // Only set from query if we haven't picked something already.
    setSelectedCallId((prev) => prev ?? queryValue);
  }, [router.query.callId]);

  const filteredCalls = useMemo(() => {
    if (activeFilter === "all") {
      return calls;
    }
    return calls.filter((call) => call.status === activeFilter);
  }, [activeFilter, calls]);

  const formattedCalls: PlumberCall[] = useMemo(
    () =>
      filteredCalls.map((call) => {
        const startedAt = new Date(call.started_at);
        const timeLabel = Number.isNaN(startedAt.getTime())
          ? "Unknown"
          : startedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        return {
          id: call.id,
          summary: call.issue_summary || call.summary || call.notes || "No summary yet.",
          zip: "—",
          time: timeLabel,
          status: call.status,
          caller: call.caller_name || call.caller_phone || "Unknown",
        };
      }),
    [filteredCalls]
  );

  const detailStartedAt = callDetail?.started_at ? new Date(callDetail.started_at) : null;
  const detailTimeLabel =
    detailStartedAt && !Number.isNaN(detailStartedAt.getTime())
      ? detailStartedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : "Unknown";
  const summaryText = callDetail?.summary || callDetail?.transcript?.ai_summary || "No summary available.";
  const callerName = callDetail?.caller_name || "Unknown";
  const callerPhone = callDetail?.caller_phone || "Not provided";
  const transcriptLines = useMemo(() => {
    const segments = callDetail?.transcript?.segments;
    if (Array.isArray(segments) && segments.length > 0) {
      return segments.map((segment) => {
        if (typeof segment?.text === "string") {
          return segment.text as string;
        }
        if (typeof segment?.content === "string") {
          return segment.content as string;
        }
        return JSON.stringify(segment);
      });
    }
    const transcriptText = callDetail?.transcript?.transcript_text;
    if (transcriptText) {
      return transcriptText.split("\n").filter((line) => line.trim().length > 0);
    }
    return [];
  }, [callDetail?.transcript?.segments, callDetail?.transcript?.transcript_text]);

  const addressFromAnalysis = useMemo(() => {
    const analysis = callDetail?.transcript?.analysis;
    if (!analysis || typeof analysis !== "object") {
      return null;
    }
    const candidate =
      (analysis as Record<string, unknown>).service_address ||
      (analysis as Record<string, unknown>).address ||
      (analysis as Record<string, unknown>).location;
    return typeof candidate === "string" ? candidate : null;
  }, [callDetail?.transcript?.analysis]);
  const serviceAddress = callDetail?.service_address || addressFromAnalysis;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-text">Call inbox</h2>
            <p className="text-sm text-muted">Filter urgent calls and review transcripts.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {filterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`app-pill text-xs ${
                  activeFilter === option.value ? "app-pill--accent" : "bg-surface-alt text-muted"
                }`}
                onClick={() => setActiveFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
          <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">Loading calls…</div>
        ) : error ? (
          <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger space-y-2">
            <p>{error}</p>
            <button type="button" className="secondary text-xs" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : (
          <PlumberCallList calls={formattedCalls} selectedId={selectedCallId} onSelect={setSelectedCallId} />
        )}
      </div>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-text">Transcript drawer</h3>
            <p className="text-sm text-muted">Select a call to review the AI summary and transcript.</p>
          </div>
          {callDetail ? (
            <span className="app-pill app-pill--accent text-xs">{detailTimeLabel}</span>
          ) : null}
        </div>
        {selectedCallId ? (
          <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-semibold text-text">{summaryText}</h4>
                <p className="text-xs text-muted">
                  Caller: {callerName} · Phone {callerPhone}
                </p>
                <p className="text-xs text-muted">Address: {serviceAddress ?? "Not provided"}</p>
              </div>
              <button type="button" className="btn-ghost text-xs" onClick={() => setSelectedCallId(null)}>
                Close
              </button>
            </div>
            <div className="space-y-2">
              {detailLoading ? (
                <div className="rounded-2xl border border-border bg-surface p-3 text-sm text-muted">Loading details…</div>
              ) : detailError ? (
                <div className="rounded-2xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger space-y-2">
                  <p>Could not load details.</p>
                  <button type="button" className="secondary text-xs" onClick={() => void refreshDetail()}>
                    Retry
                  </button>
                </div>
              ) : transcriptLines.length > 0 ? (
                transcriptLines.map((line, index) => (
                  <div
                    key={`${callDetail?.id ?? "call"}-${index}`}
                    className="rounded-2xl border border-border bg-surface p-3 text-sm text-muted"
                  >
                    {line}
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-border bg-surface p-3 text-sm text-muted">
                  No transcript available.
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="secondary">
                Mark as booked
              </button>
              <button type="button" className="secondary">
                Send SMS follow-up
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">
            No call selected yet.
          </div>
        )}
      </section>
    </div>
  );
}

PlumberCallsPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberCallsPage, { allowIncompleteOnboarding: true });
