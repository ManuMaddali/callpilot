import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";

import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";
import PlumberSetupChecklist from "../../../components/plumbers/PlumberSetupChecklist";
import { ApiError, useApi } from "../../../hooks/useApi";
import { useOnboardingStatus } from "../../../hooks/useOnboardingStatus";
import { type PlumberCallListItem } from "../../../hooks/usePlumberCalls";

type OverviewRange = "7d" | "30d";

type PhoneAnalyticsOverview = {
  range: OverviewRange;
  total_calls: number;
  missed_calls: number;
  completed_calls: number;
  emergency_calls: number;
  avg_duration_seconds: number | null;
  recent_calls: PlumberCallListItem[];
};

function PlumberOverviewPage() {
  const router = useRouter();
  const api = useApi();
  const { status } = useOnboardingStatus({ enabled: true });
  const [range, setRange] = useState<OverviewRange>("7d");
  const [overview, setOverview] = useState<PhoneAnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadOverview = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await api.get<PhoneAnalyticsOverview>(`/phone/analytics/overview?range=${range}`);
        if (!isActive) {
          return;
        }
        setOverview(response ?? null);
      } catch (err) {
        if (!isActive) {
          return;
        }
        const message =
          err instanceof ApiError && err.status === 401
            ? "Your session expired. Please log in again."
            : err instanceof Error
            ? err.message
            : "Unable to load overview.";
        setError(message);
        setOverview(null);
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    void loadOverview();

    return () => {
      isActive = false;
    };
  }, [api, range]);

  const totalCalls = overview?.total_calls ?? 0;
  const completedCalls = overview?.completed_calls ?? 0;
  const missedCalls = overview?.missed_calls ?? 0;
  const emergencyCalls = overview?.emergency_calls ?? 0;
  const avgDurationSeconds = overview?.avg_duration_seconds ?? null;
  const recentCalls = overview?.recent_calls ?? [];
  const rangeLabel = range === "7d" ? "Last 7 days" : "Last 30 days";

  const formatDuration = (seconds: number | null) => {
    if (!seconds || seconds <= 0) {
      return "—";
    }
    const minutes = Math.round(seconds / 60);
    if (minutes < 1) {
      return "<1 min";
    }
    return `${minutes} min`;
  };

  const ownerActions = useMemo(() => {
    const actions: { id: string; label: string; cta: string }[] = [];

    recentCalls.forEach((call) => {
      if (actions.length >= 4) {
        return;
      }

      if (call.urgency === "emergency") {
        actions.push({
          id: call.id,
          label: "🚨 Emergency call needs dispatch",
          cta: "Review",
        });
        return;
      }

      if (call.status === "missed") {
        actions.push({
          id: call.id,
          label: `📞 Missed call from ${call.caller_name || call.caller_phone || "Unknown"}`,
          cta: "Call back",
        });
        return;
      }
    });

    return actions;
  }, [recentCalls]);

  const checklistItems = useMemo(() => {
    const isComplete = Boolean(status?.onboarding_complete);
    return [
      {
        id: "profile",
        label: "Confirm service area",
        description: "Zip codes and primary neighborhoods.",
        status: isComplete ? "complete" : "complete",
      },
      {
        id: "hours",
        label: "Set coverage hours",
        description: "Weekdays + after-hours routing.",
        status: isComplete ? "complete" : "complete",
      },
      {
        id: "script",
        label: "Review intake script",
        description: "Confirm emergency & photo prompts.",
        status: isComplete ? "complete" : "in-progress",
      },
      {
        id: "phone",
        label: "Forward your main number",
        description: "Route calls into the dispatcher.",
        status: isComplete ? "complete" : "pending",
      },
    ];
  }, [status?.onboarding_complete]);

  const showChecklist = !status?.onboarding_complete;

  const statusTone: Record<string, string> = {
    pending: "bg-surface-alt text-muted border border-border",
    queued: "bg-surface-alt text-muted border border-border",
    in_progress: "app-pill--accent",
    completed: "bg-success/15 text-success",
    failed: "bg-warning/20 text-warning",
    missed: "bg-warning/20 text-warning",
    cancelled: "bg-surface-alt text-muted border border-border",
  };

  const statusLabel: Record<string, string> = {
    pending: "Pending",
    queued: "Queued",
    in_progress: "In progress",
    completed: "Completed",
    failed: "Failed",
    missed: "Missed",
    cancelled: "Cancelled",
  };

  const formattedRecentCalls = useMemo(
    () =>
      recentCalls.map((call) => {
        const startedAt = new Date(call.started_at);
        const timeLabel = Number.isNaN(startedAt.getTime())
          ? "Unknown"
          : startedAt.toLocaleString([], {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            });
        return {
          ...call,
          timeLabel,
        };
      }),
    [recentCalls]
  );

  const metricsGrid = (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-text">Total calls</p>
          <p className="text-3xl font-semibold text-text">{totalCalls}</p>
          <p className="text-xs text-muted">{emergencyCalls} emergency</p>
        </div>
        <button type="button" className="secondary w-full" onClick={() => void router.push("/plumbers/app/calls")}>
          Review calls
        </button>
      </div>
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-text">Completed calls</p>
            {missedCalls > 0 ? <span className="app-pill app-pill--accent text-xs">Attention</span> : null}
          </div>
          <p className="text-3xl font-semibold text-text">{completedCalls}</p>
        </div>
        <button type="button" className="primary w-full" onClick={() => void router.push("/plumbers/app/calls")}>
          Review now
        </button>
      </div>
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-text">Avg call duration</p>
          <p className="text-3xl font-semibold text-text">{formatDuration(avgDurationSeconds)}</p>
          <p className="text-xs text-muted">{rangeLabel}</p>
        </div>
        <p className="text-xs text-muted">{missedCalls} missed</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-border bg-surface-alt p-4 shadow-soft-lg flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-text">Overview metrics</p>
          <p className="text-xs text-muted">{rangeLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          {(["7d", "30d"] as OverviewRange[]).map((option) => (
            <button
              key={option}
              type="button"
              className={`app-pill text-xs ${
                range === option ? "app-pill--accent" : "bg-surface text-muted"
              }`}
              onClick={() => setRange(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">{error}</div>
      ) : null}

      {showChecklist ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
          {metricsGrid}
          <div className="lg:sticky lg:top-8">
            <PlumberSetupChecklist items={checklistItems} />
          </div>
        </div>
      ) : (
        metricsGrid
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] items-stretch">
        <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg flex flex-col space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-text">Jobs &amp; Calls</h2>
              <p className="text-sm text-muted">Dispatch and follow-ups that drive revenue.</p>
            </div>
            <span className="app-pill app-pill--accent text-xs">{range}</span>
          </div>
          <div className="space-y-3">
            {loading ? (
              <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">Loading calls…</div>
            ) : formattedRecentCalls.length > 0 ? (
              formattedRecentCalls.map((call) => (
                <div
                  key={call.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => void router.push("/plumbers/app/calls")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      void router.push("/plumbers/app/calls");
                    }
                  }}
                  className="w-full rounded-2xl border border-border bg-surface p-4 text-left shadow-soft transition hover:bg-surface-alt"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                            statusTone[call.status] ?? "bg-surface-alt text-muted border border-border"
                          }`}
                        >
                          {statusLabel[call.status] ?? call.status}
                        </span>
                        <span className="text-xs text-muted">{call.timeLabel}</span>
                      </div>
                      <p className="text-sm font-semibold text-text">
                        {call.issue_summary || call.summary || "No summary yet."}
                      </p>
                      <p className="text-xs text-muted">
                        {call.service_address ? `Address: ${call.service_address}` : "Address: Not provided"}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="secondary text-xs"
                      onClick={(event) => {
                        event.stopPropagation();
                        void router.push("/plumbers/app/calls");
                      }}
                    >
                      Review
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">
                No calls yet in this range.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-surface-alt p-6 shadow-soft-lg space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-text">What needs attention</h2>
            <p className="text-sm text-muted">Owner actions that keep jobs moving.</p>
          </div>
          <div className="space-y-3">
            {ownerActions.length > 0 ? (
              ownerActions.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted flex items-center justify-between gap-3"
                >
                  <span>{item.label}</span>
                  <button
                    type="button"
                    className="secondary text-xs"
                    onClick={() => void router.push("/plumbers/app/calls")}
                  >
                    {item.cta}
                  </button>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
                No urgent actions right now.
              </div>
            )}
          </div>
          <button type="button" className="secondary w-full" onClick={() => void router.push("/plumbers/app/calls")}>
            View all calls
          </button>
        </section>
      </div>
    </div>
  );
}

PlumberOverviewPage.getLayout = (page) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberOverviewPage, { allowIncompleteOnboarding: true });
