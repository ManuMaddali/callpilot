import Link from "next/link";
import { useEffect, useMemo, useState, type ReactElement } from "react";

import { withProtectedPage } from "../../components/ProtectedRoute";
import { useAuth } from "../../hooks/useAuth";
import { ApiError, useApi } from "../../hooks/useApi";

type PlumberUsageRow = {
  business_id: number;
  business_name: string;
  owner_email?: string | null;
  twilio_phone_number?: string | null;
  period_start: string;
  period_end: string;
  included_minutes: number;
  used_minutes: number;
  remaining_included_minutes: number;
  overage_minutes: number;
  projected_overage_cost: number;
  percent_included_used: number;
};

type PlumberUsageResponse = {
  items: PlumberUsageRow[];
};

const OWNER_EMAIL = "manumaddali1999@gmail.com";

function OwnerPlumbersUsagePage() {
  const api = useApi();
  const { user, isLoading: authLoading } = useAuth();
  const [items, setItems] = useState<PlumberUsageRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwner = useMemo(() => (user?.email || "").toLowerCase() === OWNER_EMAIL, [user?.email]);

  useEffect(() => {
    if (authLoading || !isOwner) return;
    let active = true;
    setLoading(true);
    setError(null);
    api
      .get<PlumberUsageResponse>("/owner/plumbers/usage")
      .then((payload) => {
        if (!active) return;
        setItems(payload.items || []);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setError("Not authorized.");
          return;
        }
        setError(err instanceof Error ? err.message : "Unable to load plumber usage.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, authLoading, isOwner]);

  if (authLoading) {
    return <p className="muted">Checking permissions…</p>;
  }

  if (!isOwner) {
    return (
      <div className="card space-y-2">
        <h1>Not authorized</h1>
        <p className="muted">This dashboard is restricted.</p>
        <Link className="link" href="/dashboard">
          Return to dashboard
        </Link>
      </div>
    );
  }

  const totalProjectedOverage = items.reduce((sum, row) => sum + (row.projected_overage_cost || 0), 0);
  const averagePercent = items.length
    ? items.reduce((sum, row) => sum + (row.percent_included_used || 0), 0) / items.length
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Plumber Usage</h1>
          <p className="muted">Minutes used vs included, plus projected overage for the current month.</p>
        </div>
        <button type="button" className="secondary" onClick={() => window.location.reload()}>
          Refresh
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card space-y-1">
          <p className="muted text-sm">Plumbers</p>
          <p className="text-2xl font-semibold">{items.length}</p>
        </div>
        <div className="card space-y-1">
          <p className="muted text-sm">Avg % included used</p>
          <p className="text-2xl font-semibold">{averagePercent.toFixed(0)}%</p>
        </div>
        <div className="card space-y-1">
          <p className="muted text-sm">Projected overage (sum)</p>
          <p className="text-2xl font-semibold">${totalProjectedOverage.toFixed(2)}</p>
        </div>
      </div>

      {error ? (
        <div className="card">
          <p className="muted">{error}</p>
        </div>
      ) : null}

      {loading ? (
        <div className="card">
          <p className="muted">Loading…</p>
        </div>
      ) : (
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-text">Roster</h2>
            <p className="muted text-sm">{items.length} businesses</p>
          </div>
          <div className="admin-table">
            <div className="admin-table__head">
              <span>Business</span>
              <span>Owner</span>
              <span>Twilio #</span>
              <span>Used / Included</span>
              <span>%</span>
              <span>Overage</span>
            </div>
            {items.map((row) => (
              <div key={row.business_id} className="admin-table__row">
                <div>
                  <div className="admin-table__primary">{row.business_name}</div>
                  <div className="admin-muted">#{row.business_id}</div>
                </div>
                <div className="admin-muted">{row.owner_email ?? "—"}</div>
                <div className="admin-muted">{row.twilio_phone_number ?? "—"}</div>
                <div className="admin-muted">
                  {Math.round(row.used_minutes)}/{row.included_minutes}
                </div>
                <div className="admin-muted">{(row.percent_included_used || 0).toFixed(0)}%</div>
                <div>
                  {row.projected_overage_cost > 0 ? (
                    <span className="admin-pill">${row.projected_overage_cost.toFixed(2)}</span>
                  ) : (
                    <span className="admin-muted">$0.00</span>
                  )}
                </div>
              </div>
            ))}
            {items.length === 0 ? <p className="admin-muted">No plumber businesses found.</p> : null}
          </div>
        </div>
      )}
    </div>
  );
}

const ProtectedOwnerPlumbersUsagePage = withProtectedPage(OwnerPlumbersUsagePage, { allowIncompleteOnboarding: true });
(ProtectedOwnerPlumbersUsagePage as { getLayout?: (page: ReactElement) => ReactElement }).getLayout = (page: ReactElement) => page;

export default ProtectedOwnerPlumbersUsagePage;

