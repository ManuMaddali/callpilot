import Link from "next/link";

import { withProtectedPage } from "../components/ProtectedRoute";
import { useGoogleStatus } from "../hooks/useGoogleStatus";
import { useTenant } from "../hooks/useTenant";
import { isFeatureEnabled } from "../lib/featureFlags";

function DashboardPage() {
  const { subscription, loading, error, refresh } = useTenant();
  const google = useGoogleStatus();

  if (loading) {
    return <p className="muted">Loading your workspace…</p>;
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

  return (
    <div className="dashboard">
      <section className="card">
        <h1>Welcome back</h1>
        <p className="muted">
          {subscription?.plan_name ? `You are on the ${subscription.plan_name} plan.` : "Select a plan to unlock features."}
        </p>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
          <Link href="/pricing">
            <button type="button">Upgrade plan</button>
          </Link>
          <Link href="/billing/manage">
            <button type="button">Open billing portal</button>
          </Link>
          {!google.loading &&
            (google.connected ? (
              <span className="muted" style={{ alignSelf: "center" }}>
                Google Connected ✓
                {google.account_name && (
                  <span className="muted" style={{ marginLeft: "0.25rem" }}>
                    {google.account_name}
                  </span>
                )}
              </span>
            ) : (
              <Link href="/onboarding/google">
                <button type="button">Connect Google Reviews</button>
              </Link>
            ))}
        </div>
        <div className="mt-4">
          {google.loading ? null : google.connected ? (
            <div className="p-3 rounded bg-green-900 text-green-300">
              Google Business Connected ✓
              {google.account_name && <div className="text-sm opacity-80">{google.account_name}</div>}
            </div>
          ) : (
            <Link className="p-3 rounded bg-blue-900 text-blue-300 inline-block" href="/onboarding/google">
              Connect Google Business
            </Link>
          )}
        </div>
      </section>

      <section className="card">
        <h2>Feature access</h2>
        <ul className="feature-list">
          <li>
            Reviews engine: {isFeatureEnabled(subscription, "reviews") ? "Enabled" : "Locked"}{" "}
            {!isFeatureEnabled(subscription, "reviews") && <Link href="/pricing">Upgrade</Link>}
          </li>
          <li>
            Social content: {isFeatureEnabled(subscription, "social") ? "Enabled" : "Locked"}{" "}
            {!isFeatureEnabled(subscription, "social") && <Link href="/pricing">Upgrade</Link>}
          </li>
          <li>
            Phone agent: {isFeatureEnabled(subscription, "phone") ? "Enabled" : "Locked"}{" "}
            {!isFeatureEnabled(subscription, "phone") && <Link href="/pricing">Upgrade</Link>}
          </li>
        </ul>
      </section>

      <section className="card">
        <h2>Playbooks</h2>
        <ol>
          <li>Connect Google Reviews so we can sync your latest feedback.</li>
          <li>Generate social content under <strong>Start generating content</strong>.</li>
          <li>Launch the AI phone agent to capture inbound calls.</li>
        </ol>
      </section>
    </div>
  );
}

export default withProtectedPage(DashboardPage);

