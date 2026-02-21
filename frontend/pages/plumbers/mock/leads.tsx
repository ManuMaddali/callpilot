import type { ReactElement } from "react";

import PlumberMockLayout from "../../../components/plumbers/PlumberMockLayout";
import PlumberStatTile from "../../../components/plumbers/PlumberStatTile";

const mockLeads = [
  {
    id: "lead_201",
    name: "Mason R.",
    issue: "Kitchen sink backing up after dishwasher cycle",
    zip: "30318",
    timeLabel: "Feb 19, 10:46 AM",
    pillClass: "app-pill--accent",
    pillLabel: "in progress",
  },
  {
    id: "lead_202",
    name: "Dana C.",
    issue: "No hot water since last night, pilot won’t stay lit",
    zip: "30327",
    timeLabel: "Feb 19, 9:52 AM",
    pillClass: "app-pill--accent",
    pillLabel: "follow up",
  },
  {
    id: "lead_203",
    name: "Terrence B.",
    issue: "Burst exterior spigot line, water pooling near driveway",
    zip: "30030",
    timeLabel: "Feb 19, 8:41 AM",
    pillClass: "app-pill--accent",
    pillLabel: "emergency",
  },
];

function MockLeadsPage() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <PlumberStatTile label="Inbound calls" value="26" helper="Last 50 calls" />
        <PlumberStatTile label="Emergency calls" value="5" helper="Inbound" tone="warning" />
        <PlumberStatTile label="Missed calls" value="3" helper="Inbound" tone="warning" />
      </div>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Lead pipeline</h2>
          <p className="text-sm text-muted">Inbound callers captured by the AI. Review details and follow up.</p>
        </div>
        <div className="space-y-3">
          {mockLeads.map((lead) => (
            <div key={lead.id} className="rounded-2xl border border-border bg-surface-alt p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-text">{lead.name}</p>
                  <p className="text-xs text-muted">
                    {lead.issue} · Zip {lead.zip} · {lead.timeLabel}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`app-pill ${lead.pillClass}`}>{lead.pillLabel}</span>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="secondary">
                  View details
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

MockLeadsPage.getLayout = (page: ReactElement) => <PlumberMockLayout>{page}</PlumberMockLayout>;

export default MockLeadsPage;
