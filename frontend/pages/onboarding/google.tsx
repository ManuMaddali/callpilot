import { useRouter } from "next/router";
import { useState } from "react";

import { withProtectedPage } from "../../components/ProtectedRoute";
import { ApiError, useApi } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";

type ConnectResponse = {
  auth_url: string;
};

function GoogleOnboardingPage() {
  const api = useApi();
  const router = useRouter();
  const { logout } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleConnect = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<ConnectResponse>("/google/connect-url");
      window.location.href = response.auth_url;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        void router.replace({ pathname: "/login", query: { next: "/onboarding/google" } });
        return;
      }
      setError(err instanceof Error ? err.message : "Unable to build Google OAuth URL.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
    <h1>Connect Google Reviews</h1>
      <p className="muted">
        Securely connect your Google Business Profile so we can sync reviews and respond with AI.
      </p>
      {error && <p className="muted">{error}</p>}
      <button type="button" onClick={handleConnect} disabled={loading}>
        {loading ? "Preparing…" : "Connect Google"}
      </button>
      <p className="muted" style={{ marginTop: "1rem" }}>
        You will be redirected to Google to authorize access. Once finished you&apos;ll return here automatically.
      </p>
    </div>
  );
}

export default withProtectedPage(GoogleOnboardingPage);

