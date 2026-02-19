import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactElement } from "react";

import { withProtectedPage } from "../../components/ProtectedRoute";
import PlumberLayout from "../../components/plumbers/PlumberLayout";
import { useAuth } from "../../hooks/useAuth";
import { ApiError, useApi } from "../../hooks/useApi";
import { getApiBaseUrl } from "../../lib/apiBase";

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
  const apiBase = useMemo(() => getApiBaseUrl(), []);

  const isOwner = useMemo(() => (user?.email || "").toLowerCase() === OWNER_EMAIL, [user?.email]);

  const fetchUsage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await api.get<PlumberUsageResponse>("/owner/plumbers/usage");
      setItems(payload.items || []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError("Not authorized.");
        return;
      }
      // A network error surfaces as "Failed to fetch" in most browsers.
      setError(err instanceof Error ? err.message : "Unable to load plumber usage.");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (authLoading || !isOwner) return;
    void fetchUsage();
  }, [authLoading, fetchUsage, isOwner]);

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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-text">Plumber Usage</h1>
          <p className="text-sm text-muted">
            Minutes used vs included, plus projected overage for the current month.
          </p>
        </div>
        <button type="button" className="secondary" onClick={() => void fetchUsage()} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: "Plumbers", value: String(items.length) },
          { label: "Avg % included used", value: `${averagePercent.toFixed(0)}%` },
          { label: "Projected overage (sum)", value: `$${totalProjectedOverage.toFixed(2)}` },
        ].map((stat) => (
          <div key={stat.label} className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">{stat.label}</p>
            <p className="text-3xl font-semibold text-text">{stat.value}</p>
          </div>
        ))}
      </div>

      {error ? (
        <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          {error === "Failed to fetch" ? (
            <div className="space-y-1">
              <p>Unable to reach the API.</p>
              <p className="text-xs opacity-90">
                Using API base: <span className="font-mono">{apiBase}</span>
              </p>
              <p className="text-xs opacity-90">
                This is usually a bad URL or a CORS block (backend must allow your Vercel domain).
              </p>
            </div>
          ) : (
            error
          )}
        </div>
      ) : null}

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text">Roster</h2>
            <p className="text-sm text-muted">{items.length} businesses</p>
          </div>
          <Link href="/admin" className="text-sm font-semibold text-accent-strong">
            Open legacy admin →
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">Loading…</div>
        ) : error && items.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">
            Fix the API error to load the roster.
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">
            No plumber businesses found.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((row) => {
              const percent = Math.max(0, Math.min(200, row.percent_included_used || 0));
              const barPercent = Math.max(0, Math.min(100, percent));
              const overageLabel = row.projected_overage_cost > 0 ? `$${row.projected_overage_cost.toFixed(2)}` : "$0.00";
              return (
                <div key={row.business_id} className="rounded-2xl border border-border bg-surface-alt p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-text">{row.business_name}</p>
                      <p className="text-xs text-muted">
                        Owner: {row.owner_email ?? "—"} · Twilio: {row.twilio_phone_number ?? "—"} · #{row.business_id}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-text">
                        {Math.round(row.used_minutes)}/{row.included_minutes} min
                      </p>
                      <p className="text-xs text-muted">Overage: {overageLabel}</p>
                    </div>
                  </div>
                  <div className="mt-3 h-2 w-full rounded-full bg-border/60 overflow-hidden">
                    <div className="h-2 bg-accent" style={{ width: `${barPercent}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-muted">{percent.toFixed(0)}% of included minutes used</p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

const ProtectedOwnerPlumbersUsagePage = withProtectedPage(OwnerPlumbersUsagePage, { allowIncompleteOnboarding: true });
(ProtectedOwnerPlumbersUsagePage as { getLayout?: (page: ReactElement) => ReactElement }).getLayout = (page: ReactElement) => (
  <PlumberLayout>{page}</PlumberLayout>
);

export default ProtectedOwnerPlumbersUsagePage;

