import type { ReactElement } from "react";

import PlumberMockLayout from "../../../components/plumbers/PlumberMockLayout";

const mockRecentCalls = [
  {
    id: "call_101",
    status: "in_progress",
    timeLabel: "Feb 19, 10:46 AM",
    summary: "No summary yet.",
    address: "Address: Not provided",
  },
  {
    id: "call_102",
    status: "completed",
    timeLabel: "Feb 19, 9:58 AM",
    summary: "Water heater leak in utility room. Tech ETA confirmed in 45 min.",
    address: "Address: 842 Glenwood Ave, Atlanta",
  },
  {
    id: "call_103",
    status: "missed",
    timeLabel: "Feb 19, 9:13 AM",
    summary: "Basement drain backup. Caller requested urgent callback.",
    address: "Address: 517 Ivy Ridge Ln, Decatur",
  },
];

const ownerActions = [
  { id: "a1", label: "🚨 Emergency call needs dispatch", cta: "Review" },
  { id: "a2", label: "📞 Missed call from Priya N. (678-555-0181)", cta: "Call back" },
];

const statusTone: Record<string, string> = {
  in_progress: "app-pill--accent",
  completed: "bg-success/15 text-success",
  missed: "bg-warning/20 text-warning",
};

const statusLabel: Record<string, string> = {
  in_progress: "In progress",
  completed: "Completed",
  missed: "Missed",
};

function MockOverviewPage() {
  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-border bg-surface-alt p-4 shadow-soft-lg flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-text">Overview metrics</p>
          <p className="text-xs text-muted">Recent calls (last 50)</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-text">Call minutes (this month)</p>
            <p className="text-3xl font-semibold text-text">438</p>
            <p className="text-xs text-muted">500 included · $21.70 projected overage</p>
          </div>
          <div className="h-2 w-full rounded-full bg-border/60 overflow-hidden">
            <div className="h-2 bg-accent" style={{ width: "87.6%" }} />
          </div>
          <p className="text-xs text-muted">88% of included minutes used</p>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-text">Total calls</p>
            <p className="text-3xl font-semibold text-text">47</p>
            <p className="text-xs text-muted">6 emergency</p>
          </div>
          <button type="button" className="secondary w-full">
            Review calls
          </button>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-text">Completed calls</p>
              <span className="app-pill app-pill--accent text-xs">Attention</span>
            </div>
            <p className="text-3xl font-semibold text-text">38</p>
          </div>
          <button type="button" className="primary w-full">
            Review now
          </button>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-text">Avg call duration</p>
            <p className="text-3xl font-semibold text-text">6 min</p>
            <p className="text-xs text-muted">Recent calls (last 50)</p>
          </div>
          <p className="text-xs text-muted">4 missed</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] items-stretch">
        <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg flex flex-col space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-text">Jobs &amp; Calls</h2>
              <p className="text-sm text-muted">Dispatch and follow-ups that drive revenue.</p>
            </div>
            <span className="app-pill app-pill--accent text-xs">Recent</span>
          </div>

          <div className="space-y-3">
            {mockRecentCalls.map((call) => (
              <div key={call.id} className="w-full rounded-2xl border border-border bg-surface p-4 text-left shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${statusTone[call.status]}`}>
                        {statusLabel[call.status]}
                      </span>
                      <span className="text-xs text-muted">{call.timeLabel}</span>
                    </div>
                    <p className="text-sm font-semibold text-text">{call.summary}</p>
                    <p className="text-xs text-muted">{call.address}</p>
                  </div>
                  <button type="button" className="secondary text-xs">
                    Review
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
              <div
                key={item.id}
                className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted flex items-center justify-between gap-3"
              >
                <span>{item.label}</span>
                <button type="button" className="secondary text-xs">
                  {item.cta}
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="secondary w-full">
            View all calls
          </button>
        </section>
      </div>
    </div>
  );
}

MockOverviewPage.getLayout = (page: ReactElement) => <PlumberMockLayout>{page}</PlumberMockLayout>;

export default MockOverviewPage;
