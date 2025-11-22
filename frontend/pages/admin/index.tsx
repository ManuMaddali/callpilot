import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";

import { withProtectedPage } from "../../components/ProtectedRoute";
import { useAuth } from "../../hooks/useAuth";
import { getApiBaseUrl } from "../../lib/apiBase";

type BusinessSummary = {
  id: number;
  name: string;
  category: string;
  is_active: boolean;
  created_at: string;
  owner_email?: string | null;
  plan_name?: string | null;
  plan_id?: number | null;
  stripe_status?: string | null;
};

type BusinessListResponse = {
  items: BusinessSummary[];
};

const PLAN_FILTERS = [
  { label: "All plans", value: "all" },
  { label: "Full Suite", value: "full suite" },
  { label: "Social Pro", value: "social pro" },
  { label: "Call Agent", value: "call agent" },
  { label: "Basic Reviews", value: "basic reviews" },
  { label: "No plan", value: "none" },
];

function AdminDashboardPage() {
  const router = useRouter();
  const { user, token, isLoading: authLoading } = useAuth();
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("all");

  const isAdmin = useMemo(() => user?.role === "admin", [user]);

  useEffect(() => {
    if (authLoading || !isAdmin) {
      return;
    }
    const controller = new AbortController();
    const fetchBusinesses = async () => {
      const apiBase = getApiBaseUrl();
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${apiBase}/admin/businesses`, {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          signal: controller.signal,
        });
        if (response.status === 401) {
          void router.replace({ pathname: "/login", query: { next: "/admin" } });
          return;
        }
        if (response.status === 403) {
          setError("You are not authorized to view admin data.");
          return;
        }
        if (!response.ok) {
          throw new Error("Unable to load businesses.");
        }
        const payload = (await response.json()) as BusinessListResponse;
        setBusinesses(payload.items);
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return;
        }
        setError(err instanceof Error ? err.message : "Unable to load businesses.");
      } finally {
        setLoading(false);
      }
    };

    void fetchBusinesses();
    return () => controller.abort();
  }, [authLoading, isAdmin, router, token]);

  const filteredBusinesses = useMemo(() => {
    const normalizedSearch = search.toLowerCase().trim();
    return businesses.filter((business) => {
      if (planFilter !== "all") {
        if (planFilter === "none" && business.plan_name) {
          return false;
        }
        if (planFilter !== "none" && business.plan_name?.toLowerCase() !== planFilter) {
          return false;
        }
      }

      if (!normalizedSearch) {
        return true;
      }

      return (
        business.name.toLowerCase().includes(normalizedSearch) ||
        business.category.toLowerCase().includes(normalizedSearch) ||
        business.owner_email?.toLowerCase().includes(normalizedSearch)
      );
    });
  }, [businesses, planFilter, search]);

  if (authLoading) {
    return <p className="muted">Checking permissions…</p>;
  }

  if (!isAdmin) {
    return (
      <div className="card">
        <h1>Not authorized</h1>
        <p className="muted">You need an admin account to view this page.</p>
        <Link className="link" href="/dashboard">
          Return to dashboard
        </Link>
      </div>
    );
  }

  const totalActive = businesses.filter((business) => business.is_active).length;
  const totalInactive = businesses.length - totalActive;
  const totalWithPlans = businesses.filter((business) => Boolean(business.plan_name)).length;

  const statValues: Record<string, number> = {
    total: businesses.length,
    active: totalActive,
    inactive: totalInactive,
    plans: totalWithPlans,
  };

  return (
    <div className="admin-dashboard">
      <div className="admin-hero">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Monitor tenant health, spot subscription gaps, and deep-dive into each workspace.</p>
        </div>
        <div className="admin-hero__actions">
          <button type="button" onClick={() => router.reload()}>
            Refresh data
          </button>
        </div>
      </div>

      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span>Total businesses</span>
          <strong>{statValues.total}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>Active tenants</span>
          <strong>{statValues.active}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>Inactive tenants</span>
          <strong>{statValues.inactive}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>With subscriptions</span>
          <strong>{statValues.plans}</strong>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-card__header">
          <div>
            <h2>Tenant roster</h2>
            <p>Search by name, owner, or filter by plan to jump into a workspace.</p>
          </div>
          <div className="admin-filters">
            <input
              type="search"
              placeholder="Search by name, category, owner…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select value={planFilter} onChange={(event) => setPlanFilter(event.target.value)}>
              {PLAN_FILTERS.map((plan) => (
                <option key={plan.value} value={plan.value}>
                  {plan.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && <div className="admin-alert">{error}</div>}

        {loading ? (
          <p className="admin-muted">Loading businesses…</p>
        ) : filteredBusinesses.length === 0 ? (
          <p className="admin-muted">
            No businesses match your filters. Try clearing the search or switching the plan filter.
          </p>
        ) : (
          <div className="admin-table">
            <div className="admin-table__head">
              <span>Business</span>
              <span>Owner</span>
              <span>Plan</span>
              <span>Stripe status</span>
              <span>Status</span>
              <span>Created</span>
              <span>Actions</span>
            </div>
            {filteredBusinesses.map((business) => (
              <div key={business.id} className="admin-table__row">
                <div>
                  <div className="admin-table__primary">{business.name}</div>
                  <div className="admin-muted">{business.category}</div>
                </div>
                <div className="admin-muted">{business.owner_email ?? "—"}</div>
                <div>
                  {business.plan_name ? (
                    <span className="admin-pill">{business.plan_name}</span>
                  ) : (
                    <span className="admin-muted">None</span>
                  )}
                </div>
                <div className="admin-muted">{business.stripe_status ?? "unknown"}</div>
                <div>
                  <span className={`admin-status ${business.is_active ? "admin-status--active" : "admin-status--inactive"}`}>
                    {business.is_active ? "Active" : "Disabled"}
                  </span>
                </div>
                <div className="admin-muted">
                  {new Date(business.created_at).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </div>
                <div>
                  <Link className="admin-link" href={`/admin/businesses/${business.id}`}>
                    View
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="admin-roster-footer">
          <span>
            Showing <strong>{filteredBusinesses.length}</strong> of <strong>{businesses.length}</strong>{" "}
            tenants
          </span>
          <button
            type="button"
            className="admin-reset"
            onClick={() => {
              setSearch("");
              setPlanFilter("all");
            }}
          >
            Reset filters
          </button>
        </div>
      </div>
    </div>
  );
}

export default withProtectedPage(AdminDashboardPage);
