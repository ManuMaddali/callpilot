import type { ReactElement } from "react";

import PlumberMockLayout from "../../../components/plumbers/PlumberMockLayout";
import PlumberStatTile from "../../../components/plumbers/PlumberStatTile";

const mockAfterHoursCalls = [
  {
    id: "ah_301",
    timeLabel: "Feb 18, 11:24 PM",
    badge: "app-pill--accent",
    badgeLabel: "Emergency",
    summary: "Main line backup causing basement flooding. Customer shut off water and waiting for dispatch.",
  },
  {
    id: "ah_302",
    timeLabel: "Feb 18, 10:08 PM",
    badge: "app-pill--success",
    badgeLabel: "Captured",
    summary: "Water heater pilot won’t relight. Scheduled first slot for morning technician call.",
  },
  {
    id: "ah_303",
    timeLabel: "Feb 18, 8:57 PM",
    badge: "app-pill--success",
    badgeLabel: "Captured",
    summary: "Slow drain issue in master bath. Caller requested callback after 7 AM.",
  },
  {
    id: "ah_304",
    timeLabel: "Feb 17, 1:12 AM",
    badge: "app-pill--accent",
    badgeLabel: "Emergency",
    summary: "Frozen pipe burst in crawlspace. On-call tech contacted and routed.",
  },
];

function MockAfterHoursPage() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <PlumberStatTile label="After-hours calls" value="12" helper="Last 50 calls" />
        <PlumberStatTile label="Emergency calls" value="4" helper="After-hours" tone="warning" />
        <PlumberStatTile label="Missed calls" value="1" helper="After-hours" tone="warning" />
      </div>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">After-hours workflow</h2>
          <p className="text-sm text-muted">AI captures intake and texts the owner summary based on your SMS mode.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
            <p className="text-sm font-semibold text-text">Coverage hours</p>
            <p className="text-xs text-muted">08:00 - 18:00 (America/New_York)</p>
            <button type="button" className="secondary">
              View settings
            </button>
          </div>
          <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
            <p className="text-sm font-semibold text-text">Owner SMS alerts</p>
            <p className="text-xs text-muted">Configured for emergency + missed call alerts only.</p>
            <button type="button" className="secondary">
              Manage SMS alerts
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-text">Recent after-hours calls</h2>
          <span className="app-pill app-pill--accent text-xs">Auto-captured</span>
        </div>
        <div className="space-y-3">
          {mockAfterHoursCalls.map((call) => (
            <div key={call.id} className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">{call.timeLabel}</span>
                <span className={`app-pill ${call.badge} text-xs`}>{call.badgeLabel}</span>
              </div>
              <p className="mt-2 text-sm text-text">{call.summary}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

MockAfterHoursPage.getLayout = (page: ReactElement) => <PlumberMockLayout>{page}</PlumberMockLayout>;

export default MockAfterHoursPage;
