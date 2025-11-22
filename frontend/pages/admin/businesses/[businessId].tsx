import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";

import { BusinessUserTable } from "../../../components/BusinessUserTable";
import { withProtectedPage } from "../../../components/ProtectedRoute";
import { useAdminBusinessUsers } from "../../../hooks/useBusinessUsers";
import { useAuth } from "../../../hooks/useAuth";
import { getApiBaseUrl } from "../../../lib/apiBase";

type AuditLogEntry = {
  id: number;
  event_type: string;
  description?: string | null;
  created_at: string;
};

type WebhookLogEntry = {
  id: number;
  provider: string;
  event_id?: string | null;
  status: string;
  created_at: string;
};

type BusinessDetail = {
  id: number;
  name: string;
  category: string;
  is_active: boolean;
  created_at: string;
  owner_email?: string | null;
  plan_name?: string | null;
  plan_id?: number | null;
  stripe_status?: string | null;
  brand_tone?: string | null;
  brand_voice?: string | null;
  brand_description?: string | null;
  usage_summary: Record<string, number>;
  audit_logs: AuditLogEntry[];
  webhook_logs: WebhookLogEntry[];
};

function AdminBusinessDetailPage() {
  const router = useRouter();
  const { user, token, isLoading: authLoading } = useAuth();
  const [detail, setDetail] = useState<BusinessDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const businessId = router.query.businessId as string | undefined;
  const isAdmin = useMemo(() => user?.role === "admin", [user]);
  const parsedBusinessId = businessId ? Number.parseInt(businessId, 10) : undefined;
  const numericBusinessId = Number.isNaN(parsedBusinessId ?? NaN) ? undefined : parsedBusinessId;
  const {
    users: roster,
    loading: rosterLoading,
    error: rosterError,
    refresh: refreshRoster,
    updateRole,
  } = useAdminBusinessUsers(numericBusinessId);

  useEffect(() => {
    if (authLoading || !isAdmin || !numericBusinessId) {
      return;
    }
    const apiBase = getApiBaseUrl();
    const controller = new AbortController();
    const fetchDetail = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${apiBase}/admin/businesses/${numericBusinessId}`, {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          signal: controller.signal,
        });
        if (response.status === 401) {
          void router.replace({ pathname: "/login", query: { next: router.asPath } });
          return;
        }
        if (response.status === 403) {
          setError("You are not authorized to view admin data.");
          return;
        }
        if (!response.ok) {
          throw new Error("Unable to load business detail.");
        }
        const payload = (await response.json()) as BusinessDetail;
        setDetail(payload);
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return;
        }
        setError(err instanceof Error ? err.message : "Unable to load business detail.");
      } finally {
        setLoading(false);
      }
    };
    void fetchDetail();
    return () => controller.abort();
  }, [authLoading, isAdmin, numericBusinessId, router, token]);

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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1>{detail?.name ?? "Business"}</h1>
          <p className="muted">
            {detail?.category} · {detail?.owner_email ?? "Owner unknown"}
          </p>
        </div>
        <Link className="link" href="/admin">
          ← Back to list
        </Link>
      </div>

      {error && (
        <div className="card">
          <p className="muted">{error}</p>
        </div>
      )}

      {loading && <p className="muted">Loading business detail…</p>}

      {detail && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card space-y-2">
              <h2>Subscription & Plan</h2>
              <p className="muted">
                Plan: <strong>{detail.plan_name ?? "None"}</strong>
              </p>
              <p className="muted">Stripe status: {detail.stripe_status ?? "unknown"}</p>
              <p className="muted">
                Business is currently{" "}
                <span className={detail.is_active ? "text-green-400" : "text-red-400"}>
                  {detail.is_active ? "active" : "disabled"}
                </span>
              </p>
            </div>

            <div className="card space-y-2">
              <h2>Google Integration</h2>
              <p className="muted">Admin API does not expose Google status per tenant yet.</p>
              <p className="muted">Use the tenant dashboard to confirm connection state.</p>
            </div>
          </div>

          <div className="card space-y-2">
            <h2>Usage snapshot</h2>
            {Object.keys(detail.usage_summary || {}).length === 0 ? (
              <p className="muted">No usage metrics recorded yet.</p>
            ) : (
              <ul className="text-sm text-gray-300">
                {Object.entries(detail.usage_summary).map(([metric, value]) => (
                  <li key={metric} className="flex justify-between border-b border-gray-800 py-1">
                    <span className="text-gray-400">{metric}</span>
                    <span>{value}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="card">
              <h2>Recent audit events</h2>
              {detail.audit_logs.length === 0 ? (
                <p className="muted">No audit events recorded.</p>
              ) : (
                <ul className="text-sm text-gray-300">
                  {detail.audit_logs.map((log) => (
                    <li key={log.id} className="border-b border-gray-800 py-2">
                      <div className="font-medium">{log.event_type}</div>
                      {log.description && <div className="text-gray-400">{log.description}</div>}
                      <div className="text-xs text-gray-500">
                        {new Date(log.created_at).toLocaleString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="card">
              <h2>Recent webhook events</h2>
              {detail.webhook_logs.length === 0 ? (
                <p className="muted">No webhook events recorded.</p>
              ) : (
                <ul className="text-sm text-gray-300">
                  {detail.webhook_logs.map((log) => (
                    <li key={log.id} className="border-b border-gray-800 py-2">
                      <div className="font-medium">{log.provider}</div>
                      <div className="text-gray-400">{log.status}</div>
                      <div className="text-xs text-gray-500">
                        {new Date(log.created_at).toLocaleString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="card">
            <h2>Admin tooling area</h2>
            <p className="muted">
              Future controls for manual plan overrides, business deactivation, and other founder tools will live here.
              For now this page is read-only.
            </p>
          </div>

          <div className="card">
            <BusinessUserTable
              users={roster}
              loading={rosterLoading}
              error={rosterError}
              onRefresh={refreshRoster}
              editable
              onRoleChange={updateRole}
            />
          </div>
        </>
      )}
    </div>
  );
}

export default withProtectedPage(AdminBusinessDetailPage);


