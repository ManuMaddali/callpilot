import Link from "next/link";

import { SocialWorkspace } from "../components/social/SocialWorkspace";
import { withProtectedPage } from "../components/ProtectedRoute";
import { useTenant } from "../hooks/useTenant";
import { isFeatureEnabled } from "../lib/featureFlags";

function SocialPage() {
  const { subscription, loading, error, refresh } = useTenant();
  const hasAccess = isFeatureEnabled(subscription, "social");

  if (loading) {
    return <p className="muted">Loading your subscription…</p>;
  }

  if (error) {
    return (
      <div className="card">
        <p className="muted">{error}</p>
        <button type="button" onClick={refresh}>
          Retry
        </button>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="card">
        <h1>Unlock Social ideas</h1>
        <p className="muted">
          Your current plan doesn&apos;t include the Social AI workspace. Upgrade to start generating multi-platform
          video ideas.
        </p>
        <Link href="/pricing">
          <button type="button" className="btn-primary">
            View plans
          </button>
        </Link>
      </div>
    );
  }

  return <SocialWorkspace />;
}

export default withProtectedPage(SocialPage);



