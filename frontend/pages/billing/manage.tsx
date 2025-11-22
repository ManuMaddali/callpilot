import { useRouter } from "next/router";
import { useState } from "react";

import { withProtectedPage } from "../../components/ProtectedRoute";
import { ApiError, useApi } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";

type PortalResponse = {
  portal_url: string;
};

function BillingPortalPage() {
  const api = useApi();
  const router = useRouter();
  const { logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenPortal = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<PortalResponse>("/billing/portal-session");
      window.location.href = response.portal_url;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        void router.replace({ pathname: "/login", query: { next: "/billing/manage" } });
        return;
      }
      setError(err instanceof Error ? err.message : "Unable to open billing portal.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <h1>Manage billing</h1>
      <p className="muted">Update payment methods, invoices, and subscription status via Stripe.</p>
      {error && <p className="muted">{error}</p>}
      <button type="button" onClick={handleOpenPortal} disabled={loading}>
        {loading ? "Opening…" : "Open Stripe Billing Portal"}
      </button>
    </div>
  );
}

export default withProtectedPage(BillingPortalPage);

