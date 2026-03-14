import { type ReactElement, useMemo } from "react";
import { useRouter } from "next/router";
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, Phone, PhoneOff, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { withProtectedPage } from "@/components/ProtectedRoute";
import PlumberLayout from "@/components/plumbers/PlumberLayout";
import PlumberSetupChecklist from "@/components/plumbers/PlumberSetupChecklist";
import { useOnboardingStatus } from "@/hooks/useOnboardingStatus";
import { usePlumberCallsList } from "@/hooks/usePlumberCalls";
import { usePhoneUsage } from "@/hooks/usePhoneUsage";
import { cn } from "@/lib/utils";

function formatDuration(seconds: number | null) {
  if (!seconds || seconds <= 0) {
    return "--";
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatTime(isoString: string) {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 1000 / 60);

  if (Number.isNaN(diffMins)) return "Unknown";
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} min ago`;
  if (diffMins < 1440) return `${Math.floor(diffMins / 60)} hr ago`;
  return date.toLocaleDateString();
}

function PlumberOverviewPage() {
  const router = useRouter();
  const { status } = useOnboardingStatus({ enabled: true });
  const { calls: recentCalls, loading, error } = usePlumberCallsList({ limit: 50 });
  const { usage, loading: usageLoading, error: usageError } = usePhoneUsage({ enabled: true });

  const totalCalls = recentCalls.length;
  const completedCalls = recentCalls.filter((call) => call.status === "completed").length;
  const missedCalls = recentCalls.filter((call) => call.status === "missed").length;
  const emergencyCalls = recentCalls.filter((call) => call.urgency === "emergency").length;
  const durations = recentCalls
    .map((call) => call.duration_seconds)
    .filter((value): value is number => typeof value === "number");
  const avgDurationSeconds = durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : null;

  const usagePercent = Math.max(0, Math.min(100, usage?.percent_included_used ?? 0));
  const usageWarning = (() => {
    if (!usage) return null;
    if (usagePercent >= 100) {
      return `You’ve used your included minutes for this month. Overage is now $0.35/min (projected: $${usage.projected_overage_cost.toFixed(
        2
      )}).`;
    }
    if (usagePercent >= 80) {
      return `Heads up: you’re at ${usagePercent.toFixed(0)}% of included minutes used (${Math.round(
        usage.used_minutes
      )}/${usage.included_minutes}).`;
    }
    return null;
  })();

  const metrics = [
    { label: "Total calls", value: totalCalls, icon: Phone, color: "text-primary" },
    { label: "Completed", value: completedCalls, icon: CheckCircle2, color: "text-emerald-500" },
    { label: "Missed", value: missedCalls, icon: PhoneOff, color: "text-amber-500" },
    { label: "Emergency", value: emergencyCalls, icon: AlertTriangle, color: "text-red-500" },
    { label: "Avg duration", value: formatDuration(avgDurationSeconds), icon: Clock, color: "text-blue-500" },
  ];

  const ownerActions = useMemo(() => {
    const actions: {
      id: string;
      type: "missed" | "emergency";
      caller: string;
      summary: string;
      time: string;
    }[] = [];

    recentCalls.forEach((call) => {
      if (actions.length >= 4) {
        return;
      }

      if (call.urgency === "emergency") {
        actions.push({
          id: call.id,
          type: "emergency",
          caller: call.caller_name || call.caller_phone || "Unknown",
          summary: call.issue_summary || call.summary || "Emergency call needs dispatch.",
          time: formatTime(call.started_at),
        });
        return;
      }

      if (call.status === "missed") {
        actions.push({
          id: call.id,
          type: "missed",
          caller: call.caller_name || call.caller_phone || "Unknown",
          summary: call.issue_summary || call.summary || "Missed call needs follow-up.",
          time: formatTime(call.started_at),
        });
      }
    });

    return actions;
  }, [recentCalls]);

  const checklistItems = useMemo(
    (): Array<{ id: string; label: string; description: string; status: "complete" | "in-progress" | "pending" }> => {
      const isComplete = Boolean(status?.onboarding_complete);
      return [
        {
          id: "profile",
          label: "Confirm service area",
          description: "Zip codes and primary neighborhoods.",
          status: "complete",
        },
        {
          id: "hours",
          label: "Set coverage hours",
          description: "Weekdays + after-hours routing.",
          status: "complete",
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
    },
    [status?.onboarding_complete]
  );

  const showChecklist = !status?.onboarding_complete;

  const statusTone: Record<string, string> = {
    pending: "bg-muted text-muted-foreground",
    queued: "bg-muted text-muted-foreground",
    in_progress: "bg-blue-500/10 text-blue-500",
    completed: "bg-emerald-500/10 text-emerald-500",
    failed: "bg-amber-500/10 text-amber-500",
    missed: "bg-amber-500/10 text-amber-500",
    cancelled: "bg-muted text-muted-foreground",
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
      recentCalls.map((call) => ({
        ...call,
        timeLabel: formatTime(call.started_at),
      })),
    [recentCalls]
  );

  return (
    <div className="space-y-6">
      {usageWarning ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-400">
          {usageWarning}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {typeof error === "string" ? error : "Unable to load calls."}
        </div>
      ) : null}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="group relative bg-card border border-border rounded-xl p-4 hover:border-primary/30 transition-colors"
          >
            <div className="flex items-start justify-between mb-3">
              <div className={cn("p-2 rounded-lg bg-secondary", metric.color)}>
                <metric.icon className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-foreground mb-1">{metric.value}</div>
            <div className="text-xs text-muted-foreground">{metric.label}</div>
          </div>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-semibold text-foreground">Usage this month</h3>
          <span className="text-xs text-muted-foreground">
            {usageLoading ? "Loading usage…" : usageError ? "Usage unavailable." : "Monthly totals"}
          </span>
        </div>

        <div className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <span className="text-3xl font-bold text-foreground">
                {usage ? Math.round(usage.used_minutes) : "—"}
              </span>
              <span className="text-muted-foreground ml-1">
                / {usage ? usage.included_minutes : "—"} mins
              </span>
            </div>
            <span className="text-sm text-muted-foreground">{usage ? `${usagePercent}% used` : "—"}</span>
          </div>

          <Progress
            value={usagePercent}
            className={cn("h-2", usagePercent >= 80 ? "[&>div]:bg-amber-500" : "[&>div]:bg-primary")}
          />

          <div className="pt-2 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Overage rate</span>
            <span className="text-foreground">$0.35/min</span>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-semibold text-foreground">Recent calls</h3>
              <p className="text-xs text-muted-foreground">Last 50 calls</p>
            </div>
            <Button variant="ghost" size="sm" className="text-primary hover:text-primary" onClick={() => void router.push("/plumbers/app/calls")}>
              View all
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="rounded-lg border border-border bg-secondary/30 p-4 text-sm text-muted-foreground">
                Loading calls…
              </div>
            ) : formattedRecentCalls.length > 0 ? (
              formattedRecentCalls.map((call) => (
                <div
                  key={call.id}
                  onClick={() => void router.push("/plumbers/app/calls")}
                  className="flex items-center gap-4 p-3 rounded-lg hover:bg-secondary/50 transition-colors group cursor-pointer"
                >
                  <div
                    className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center",
                      call.urgency === "emergency" ? "bg-red-500/10" : "bg-secondary"
                    )}
                  >
                    <Phone
                      className={cn(
                        "w-4 h-4",
                        call.urgency === "emergency" ? "text-red-500" : "text-muted-foreground"
                      )}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">
                        {call.caller_name || call.caller_phone || "Unknown"}
                      </span>
                      {call.urgency === "emergency" ? (
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-red-500/10 text-red-500 uppercase">
                          Emergency
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm text-muted-foreground truncate">
                      {call.issue_summary || call.summary || "No summary yet."}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "px-2 py-1 text-xs font-medium rounded-full capitalize",
                        statusTone[call.status] ?? "bg-muted text-muted-foreground"
                      )}
                    >
                      {statusLabel[call.status] ?? call.status}
                    </span>
                    <span className="text-xs text-muted-foreground hidden sm:inline">{call.timeLabel}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(event) => {
                        event.stopPropagation();
                        void router.push("/plumbers/app/calls");
                      }}
                    >
                      Review
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-border bg-secondary/30 p-4 text-sm text-muted-foreground">
                No calls yet in this range.
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-2 mb-6">
              <Zap className="w-4 h-4 text-primary" />
              <h3 className="font-semibold text-foreground">Action needed</h3>
            </div>

            <div className="space-y-3">
              {ownerActions.length > 0 ? (
                ownerActions.map((action) => (
                  <div
                    key={action.id}
                    className={cn(
                      "p-3 rounded-lg border cursor-pointer transition-colors",
                      action.type === "emergency"
                        ? "border-red-500/30 bg-red-500/5 hover:bg-red-500/10"
                        : "border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10"
                    )}
                    onClick={() => void router.push("/plumbers/app/calls")}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      {action.type === "emergency" ? (
                        <AlertTriangle className="w-4 h-4 text-red-500" />
                      ) : (
                        <PhoneOff className="w-4 h-4 text-amber-500" />
                      )}
                      <span
                        className={cn(
                          "text-xs font-medium uppercase",
                          action.type === "emergency" ? "text-red-500" : "text-amber-500"
                        )}
                      >
                        {action.type}
                      </span>
                      <span className="text-xs text-muted-foreground ml-auto">{action.time}</span>
                    </div>
                    <p className="text-sm font-medium text-foreground">{action.caller}</p>
                    <p className="text-xs text-muted-foreground">{action.summary}</p>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">All caught up!</p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-border">
              <Button variant="outline" size="sm" className="w-full" onClick={() => void router.push("/plumbers/app/calls")}>
                View all calls
              </Button>
            </div>
          </div>

          {showChecklist ? <PlumberSetupChecklist items={checklistItems} /> : null}
        </div>
      </div>
    </div>
  );
}

PlumberOverviewPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberOverviewPage, { allowIncompleteOnboarding: true });
