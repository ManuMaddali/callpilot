import { useMemo } from "react";
import { useRouter } from "next/router";

import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";
import PlumberSetupChecklist from "../../../components/plumbers/PlumberSetupChecklist";
import { useOnboardingStatus } from "../../../hooks/useOnboardingStatus";

function PlumberOverviewPage() {
  const router = useRouter();
  const { status } = useOnboardingStatus({ enabled: true });

  const serviceRequests = useMemo(
    () => [
      {
        id: "sr-104",
        issue: "Burst pipe under kitchen sink",
        customer: "Unknown",
        time: "8:12 AM",
        urgency: "emergency",
        status: "new",
      },
      {
        id: "sr-107",
        issue: "Water heater quote follow-up",
        customer: "Marie F.",
        time: "9:03 AM",
        urgency: "routine",
        status: "new",
      },
      {
        id: "sr-111",
        issue: "After-hours leak under sink",
        customer: "Luis P.",
        time: "9:48 PM",
        urgency: "after-hours",
        status: "scheduled",
      },
      {
        id: "sr-115",
        issue: "Toilet install reschedule",
        customer: "Sam R.",
        time: "Yesterday 4:18 PM",
        urgency: "routine",
        status: "dispatched",
      },
    ],
    []
  );

  const callsAnsweredToday = 18;
  const afterHoursCount = serviceRequests.filter((request) => request.urgency === "after-hours").length;
  const newJobsCount = serviceRequests.filter((request) => request.status === "new").length;
  const estimatedJobsCaptured = "$12.6k";

  const ownerActions = useMemo(() => {
    const actions: { id: string; label: string; cta: string }[] = [];

    serviceRequests.forEach((request) => {
      if (actions.length >= 4) {
        return;
      }

      if (request.status === "new" && request.urgency === "emergency") {
        actions.push({
          id: request.id,
          label: "🚨 Emergency leak needs dispatch",
          cta: "Dispatch",
        });
        return;
      }

      if (request.status === "new") {
        actions.push({
          id: request.id,
          label: `📞 Call back ${request.customer}`,
          cta: "Call back",
        });
        return;
      }

      if (request.status === "scheduled") {
        actions.push({
          id: request.id,
          label: "📅 Confirm tomorrow's install",
          cta: "Confirm",
        });
      }
    });

    return actions;
  }, [serviceRequests]);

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

  const urgencyTone: Record<string, string> = {
    emergency: "bg-warning/20 text-warning",
    "after-hours": "bg-info/15 text-info",
    routine: "bg-surface-alt text-muted border border-border",
  };

  const statusTone: Record<string, string> = {
    new: "app-pill--accent",
    dispatched: "bg-surface-alt text-muted border border-border",
    scheduled: "bg-success/15 text-success",
  };

  const statusLabel: Record<string, string> = {
    new: "New",
    dispatched: "Dispatched",
    scheduled: "Scheduled",
  };

  const ctaLabel: Record<string, string> = {
    new: "Dispatch / Call",
    dispatched: "View",
    scheduled: "Details",
  };

  return (
    <div className="space-y-8">
      {showChecklist ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-text">Calls answered today</p>
                <p className="text-3xl font-semibold text-text">{callsAnsweredToday}</p>
                <p className="text-xs text-muted">{afterHoursCount} after-hours</p>
              </div>
              <button type="button" className="secondary w-full">
                Review calls
              </button>
            </div>
            <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-text">Jobs waiting on you</p>
                  {newJobsCount > 0 ? <span className="app-pill app-pill--accent text-xs">Urgent</span> : null}
                </div>
                <p className="text-3xl font-semibold text-text">{newJobsCount}</p>
              </div>
              <button type="button" className="primary w-full">
                Review now
              </button>
            </div>
            <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-text">Estimated jobs captured</p>
                <p className="text-3xl font-semibold text-text">{estimatedJobsCaptured}</p>
                <p className="text-xs text-muted">Last 7 days</p>
              </div>
              <p className="text-xs text-muted">Based on captured calls</p>
            </div>
          </div>
          <div className="lg:sticky lg:top-8">
            <PlumberSetupChecklist items={checklistItems} />
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-text">Calls answered today</p>
              <p className="text-3xl font-semibold text-text">{callsAnsweredToday}</p>
              <p className="text-xs text-muted">{afterHoursCount} after-hours</p>
            </div>
            <button type="button" className="secondary w-full">
              Review calls
            </button>
          </div>
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-text">Jobs waiting on you</p>
                {newJobsCount > 0 ? <span className="app-pill app-pill--accent text-xs">Urgent</span> : null}
              </div>
              <p className="text-3xl font-semibold text-text">{newJobsCount}</p>
            </div>
            <button type="button" className="primary w-full">
              Review now
            </button>
          </div>
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-text">Estimated jobs captured</p>
              <p className="text-3xl font-semibold text-text">{estimatedJobsCaptured}</p>
              <p className="text-xs text-muted">Last 7 days</p>
            </div>
            <p className="text-xs text-muted">Based on captured calls</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] items-stretch">
        <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg flex flex-col space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-text">Jobs &amp; Calls</h2>
              <p className="text-sm text-muted">Dispatch and follow-ups that drive revenue.</p>
            </div>
            <span className="app-pill app-pill--accent text-xs">Today</span>
          </div>
          <div className="space-y-3">
            {serviceRequests.map((request) => (
              <div
                key={request.id}
                role="button"
                tabIndex={0}
                onClick={() => void router.push(`/service-requests/${request.id}`)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    void router.push(`/service-requests/${request.id}`);
                  }
                }}
                className="w-full rounded-2xl border border-border bg-surface p-4 text-left shadow-soft transition hover:bg-surface-alt"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                          urgencyTone[request.urgency]
                        }`}
                      >
                        {request.urgency === "after-hours"
                          ? "After-hours"
                          : request.urgency === "emergency"
                          ? "Emergency"
                          : "Routine"}
                      </span>
                      <span className="text-xs text-muted">{request.time}</span>
                      <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${statusTone[request.status]}`}>
                        {statusLabel[request.status]}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-text">{request.issue}</p>
                    <p className="text-xs text-muted">{request.customer}</p>
                  </div>
                  <button
                    type="button"
                    className="secondary text-xs"
                    onClick={(event) => {
                      event.stopPropagation();
                      void router.push(`/service-requests/${request.id}`);
                    }}
                  >
                    {ctaLabel[request.status]}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-surface-alt p-6 shadow-soft-lg space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-text">What needs attention</h2>
            <p className="text-sm text-muted">Owner actions that keep jobs moving.</p>
          </div>
          <div className="space-y-3">
            {ownerActions.map((item) => (
              <div key={item.id} className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted flex items-center justify-between gap-3">
                <span>{item.label}</span>
                <button
                  type="button"
                  className="secondary text-xs"
                  onClick={() => void router.push(`/service-requests/${item.id}`)}
                >
                  {item.cta}
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="secondary w-full">
            View all jobs
          </button>
        </section>
      </div>
    </div>
  );
}

PlumberOverviewPage.getLayout = (page) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberOverviewPage, { allowIncompleteOnboarding: true });
