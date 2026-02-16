import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import type { ComponentType, ReactElement } from "react";

import AuthOnboardingLayout from "../../components/plumbers/AuthOnboardingLayout";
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
    <AuthOnboardingLayout
      title="Connect Google Business Profile"
      subtitle="Sync reviews and streamline follow-up workflows in your workspace."
    >
      <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Onboarding · Google</p>
        {error && (
          <div className="mt-3 rounded-2xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>
        )}
        <button type="button" onClick={handleConnect} disabled={loading} className="mt-4 w-full justify-center">
          {loading ? "Preparing…" : "Connect Google"}
        </button>
        <p className="mt-3 text-sm text-muted-foreground">
          You&apos;ll be redirected to Google to authorize access. Once complete, we bring you back automatically.
        </p>
        <Link href="/onboarding" className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
          Back to onboarding
        </Link>
      </div>
    </AuthOnboardingLayout>
  );
}

const ProtectedGoogleOnboardingPage = withProtectedPage(GoogleOnboardingPage);
(ProtectedGoogleOnboardingPage as ComponentType<unknown> & { getLayout?: (page: ReactElement) => ReactElement }).getLayout = (
  page: ReactElement,
) => page;

export default ProtectedGoogleOnboardingPage;

