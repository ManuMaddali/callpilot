import type { ReactElement } from "react";
import { useMemo } from "react";
import { useRouter } from "next/router";

import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";
import PlumberStatTile from "../../../components/plumbers/PlumberStatTile";
import { usePlumberCallsList } from "../../../hooks/usePlumberCalls";

function extractZip(value?: string | null): string | null {
  if (!value) return null;
  const match = /\b(\d{5})(?:-\d{4})?\b/.exec(value);
  return match ? match[1] : null;
}

function PlumberLeadsPage() {
  const router = useRouter();
  const { calls, loading, error, refresh } = usePlumberCallsList({ limit: 50 });

  const inboundCalls = useMemo(() => calls.filter((call) => call.direction === "inbound"), [calls]);

  const leadRows = useMemo(() => {
    return inboundCalls.map((call) => {
      const startedAt = new Date(call.started_at);
      const timeLabel = Number.isNaN(startedAt.getTime())
        ? "Unknown"
        : startedAt.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      const zip = extractZip(call.service_address) ?? "—";
      const urgency = (call.urgency || "").toLowerCase();
      const status = (call.status || "").toLowerCase();
      const pill = urgency === "emergency" ? "app-pill--accent" : "app-pill--accent";
      const pillLabel = urgency === "emergency" ? "Emergency" : status ? status.replace(/_/g, " ") : "Call";
      return {
        id: call.id,
        name: call.caller_name || call.caller_phone || "Unknown",
        issue: call.issue_summary || call.summary || "No summary yet.",
        zip,
        timeLabel,
        pillClass: pill,
        pillLabel,
      };
    });
  }, [inboundCalls]);

  const emergencyCount = useMemo(
    () => inboundCalls.filter((call) => (call.urgency || "").toLowerCase() === "emergency").length,
    [inboundCalls]
  );
  const missedCount = useMemo(() => inboundCalls.filter((call) => (call.status || "").toLowerCase() === "missed").length, [inboundCalls]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <PlumberStatTile label="Inbound calls" value={loading ? "—" : String(inboundCalls.length)} helper="Last 50 calls" />
        <PlumberStatTile label="Emergency calls" value={loading ? "—" : String(emergencyCount)} helper="Inbound" tone="warning" />
        <PlumberStatTile label="Missed calls" value={loading ? "—" : String(missedCount)} helper="Inbound" tone="warning" />
      </div>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Lead pipeline</h2>
          <p className="text-sm text-muted">Inbound callers captured by the AI. Review details and follow up.</p>
        </div>
        <div className="space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">Loading calls…</div>
          ) : error ? (
            <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger space-y-2">
              <p>{error}</p>
              <button type="button" className="secondary" onClick={() => void refresh()}>
                Retry
              </button>
            </div>
          ) : leadRows.length > 0 ? (
            leadRows.map((lead) => (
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
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => void router.push(`/plumbers/app/calls?callId=${encodeURIComponent(lead.id)}`)}
                  >
                    View details
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">No inbound calls yet.</div>
          )}
        </div>
      </section>
    </div>
  );
}

PlumberLeadsPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberLeadsPage, { allowIncompleteOnboarding: true });
