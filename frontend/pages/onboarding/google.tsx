import Link from "next/link";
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
    <div className="min-h-screen bg-bg px-4 py-12">
      <div className="mx-auto flex max-w-4xl items-center justify-center">
        <div className="card w-full max-w-md space-y-4 text-center">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Onboarding · Google</p>
            <h1 className="text-2xl font-semibold text-text">Connect your Google Business Profile</h1>
            <p className="muted">
              Sync reviews, send AI-powered replies, and unlock local SEO insights by linking your Business Profile.
            </p>
          </div>
          {error && (
            <div className="rounded-2xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>
          )}
          <button type="button" onClick={handleConnect} disabled={loading} className="w-full justify-center">
            {loading ? "Preparing…" : "Connect Google"}
          </button>
          <p className="muted text-sm">
            You&apos;ll be redirected to Google to authorize access. Once you finish, we&apos;ll bring you right back here.
          </p>
          <Link href="/onboarding" className="text-sm font-semibold text-accent hover:underline">
            Back to onboarding
          </Link>
        </div>
      </div>
    </div>
  );
}

export default withProtectedPage(GoogleOnboardingPage);

