import Link from "next/link";
import { useRouter } from "next/router";

import { withProtectedPage } from "../components/ProtectedRoute";
import { useAuth } from "../hooks/useAuth";
import { useGoogleStatus } from "../hooks/useGoogleStatus";
import { useTenant } from "../hooks/useTenant";
import { isFeatureEnabled } from "../lib/featureFlags";

function DashboardPage() {
  const router = useRouter();
  const { subscription, loading, error, refresh } = useTenant();
  const google = useGoogleStatus();
  const { business } = useAuth();

  // Plumber accounts should never land on the legacy SMB dashboard.
  if (business?.category === "plumber") {
    // If onboarding isn't finished, send them to the plumber setup funnel.
    const destination = business.onboarding_complete ? "/plumbers/app/overview" : "/plumbers/setup";
    void router.replace(destination);
    return <p className="muted">Redirecting to your plumber workspace…</p>;
  }

  if (loading) {
    return <p className="muted">Loading your workspace…</p>;
  }

  if (error) {
    return (
      <div className="card space-y-4">
        <p className="muted">{error}</p>
        <button type="button" onClick={refresh}>
          Retry
        </button>
      </div>
    );
  }

  const planName = subscription?.plan_name ?? "No plan selected";
  const renewal = subscription?.current_period_end
    ? new Date(subscription.current_period_end).toLocaleDateString()
    : "—";

  return (
    <div className="space-y-6">
      <div className="space-y-1 mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome back{business ? `, ${business.name}` : ""}
          </h1>
          <p className="muted">Your AI engines at a glance.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="primary" onClick={() => router.push("/social")}>
            Create social campaign
          </button>
          <button type="button" className="secondary" onClick={() => router.push("/reviews")}>
            View latest reviews
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <section className="card space-y-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-semibold text-text">Plan status</h2>
              <p className="muted">
                {subscription?.plan_name
                  ? `You are on the ${subscription.plan_name} plan.`
                  : "Select a plan to unlock every module."}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-muted">Current plan</p>
                <p className="text-sm font-semibold text-text">{planName}</p>
              </div>
              <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-muted">Renews on</p>
                <p className="text-sm font-semibold text-text">{renewal}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/pricing">
                <button type="button" className="secondary">
                  Upgrade plan
                </button>
              </Link>
              <Link href="/billing/manage">
                <button type="button" className="primary">
                  Manage billing
                </button>
              </Link>
            </div>
          </section>

          <section className="card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-text">Google Business Profile</h2>
                <p className="muted text-sm">Sync reviews and power AI replies.</p>
              </div>
              {!google.loading && (
                <span className={`app-pill ${google.connected ? "app-pill--success" : "app-pill--accent"}`}>
                  {google.connected ? "Connected" : "Not connected"}
                </span>
              )}
            </div>
            {google.loading ? (
              <p className="muted text-sm">Checking connection…</p>
            ) : google.connected ? (
              <div className="space-y-2">
                <div className="rounded-2xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
                  Connected as {google.account_name || "Google Business Profile"}
                </div>
                <Link href="/onboarding/google" className="text-sm font-semibold text-accent hover:underline">
                  Manage connection
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="muted text-sm">Connect Google to start syncing incoming reviews.</p>
                <Link href="/onboarding/google">
                  <button type="button" className="primary">
                    Connect Google
                  </button>
                </Link>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="card space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-text">Activity</h2>
              <p className="muted text-sm">High-level pulse across all assistants.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-muted">Reviews replied</p>
                <p className="text-2xl font-semibold text-text">—</p>
                <p className="muted text-xs">This week</p>
              </div>
              <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-muted">Ideas generated</p>
                <p className="text-2xl font-semibold text-text">—</p>
                <p className="muted text-xs">Last 7 days</p>
              </div>
              <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-muted">Calls handled</p>
                <p className="text-2xl font-semibold text-text">—</p>
                <p className="muted text-xs">This month</p>
              </div>
            </div>
          </section>

          <section className="card space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-text">Quick links</h2>
              <p className="muted text-sm">Jump into any workspace.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Link href="/social" className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm font-semibold text-text">
                Social workspace
              </Link>
              <Link href="/reviews" className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm font-semibold text-text">
                Reviews workspace
              </Link>
              <Link href="/phone" className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm font-semibold text-text">
                Phone agent
              </Link>
              <Link href="/content/start" className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm font-semibold text-text">
                Content studio
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default withProtectedPage(DashboardPage);

