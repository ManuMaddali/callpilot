import type { ReactElement } from "react";
import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";
import PlumberStatTile from "../../../components/plumbers/PlumberStatTile";

const leads = [
  {
    id: "lead-1",
    name: "Marie F.",
    issue: "Water heater quote follow-up",
    zip: "94016",
    status: "Booked",
    value: "$1,250",
  },
  {
    id: "lead-2",
    name: "Isaac P.",
    issue: "Bathroom remodel estimate",
    zip: "94109",
    status: "Needs follow-up",
    value: "$4,800",
  },
  {
    id: "lead-3",
    name: "Callie S.",
    issue: "After-hours drain clog",
    zip: "94110",
    status: "Urgent",
    value: "$350",
  },
];

function PlumberLeadsPage() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <PlumberStatTile label="New leads" value="18" helper="This week" />
        <PlumberStatTile label="Booked jobs" value="11" helper="Converted by AI" tone="success" />
        <PlumberStatTile label="Pipeline value" value="$24.3k" helper="Open opportunities" tone="warning" />
      </div>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Lead pipeline</h2>
          <p className="text-sm text-muted">AI-qualified callers ready for scheduling.</p>
        </div>
        <div className="space-y-3">
          {leads.map((lead) => (
            <div key={lead.id} className="rounded-2xl border border-border bg-surface-alt p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-text">{lead.name}</p>
                  <p className="text-xs text-muted">
                    {lead.issue} · Zip {lead.zip}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="app-pill app-pill--accent">{lead.status}</span>
                  <span className="rounded-full bg-success/15 px-3 py-1 font-semibold text-success">{lead.value}</span>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="secondary">
                  View details
                </button>
                <button type="button" className="secondary">
                  Send quote
                </button>
                <button type="button" className="secondary">
                  Book job
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

PlumberLeadsPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberLeadsPage, { allowIncompleteOnboarding: true });
