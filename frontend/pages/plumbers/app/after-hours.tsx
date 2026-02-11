import type { ReactElement } from "react";
import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";
import PlumberStatTile from "../../../components/plumbers/PlumberStatTile";

const afterHoursCalls = [
  { id: "ah-1", time: "9:48 PM", summary: "Leak under sink, booked for morning." },
  { id: "ah-2", time: "11:22 PM", summary: "Emergency pipe burst, dispatch sent." },
  { id: "ah-3", time: "1:04 AM", summary: "Water heater outage, follow-up SMS sent." },
];

function PlumberAfterHoursPage() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <PlumberStatTile label="After-hours calls" value="24" helper="Last 14 days" />
        <PlumberStatTile label="Emergency dispatches" value="7" helper="Escalated" tone="warning" />
        <PlumberStatTile label="Bookings captured" value="11" helper="Morning slots" tone="success" />
      </div>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">After-hours workflow</h2>
          <p className="text-sm text-muted">AI answers, qualifies, and sends SMS to on-call techs.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
            <p className="text-sm font-semibold text-text">Coverage hours</p>
            <p className="text-xs text-muted">Weekdays 6 PM - 7 AM, Weekends 24/7</p>
            <button type="button" className="secondary">
              Edit coverage hours
            </button>
          </div>
          <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
            <p className="text-sm font-semibold text-text">Escalation routing</p>
            <p className="text-xs text-muted">Emergency calls route to on-call dispatch line.</p>
            <button type="button" className="secondary">
              Update escalation rules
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
          {afterHoursCalls.map((call) => (
            <div key={call.id} className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">{call.time}</span>
                <span className="app-pill app-pill--success text-xs">Captured</span>
              </div>
              <p className="mt-2 text-sm text-text">{call.summary}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

PlumberAfterHoursPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberAfterHoursPage, { allowIncompleteOnboarding: true });
