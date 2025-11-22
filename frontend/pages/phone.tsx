import Link from "next/link";

import { withProtectedPage } from "../components/ProtectedRoute";
import { useTenant } from "../hooks/useTenant";

function PhonePage() {
  const { subscription, loading } = useTenant();
  const hasPhone = subscription?.feature_flags.has_phone;

  return (
    <div className="card space-y-4">
      <h1>Phone agent workspace</h1>
      <p className="muted">
        Review your AI phone agent knowledge base and conversations. Full controls still live on the dashboard; this
        page gives you a quick status overview.
      </p>
      {loading ? (
        <p className="muted">Loading subscription details…</p>
      ) : hasPhone ? (
        <p className="text-green-300">Phone agent is enabled for your plan.</p>
      ) : (
        <p className="text-yellow-300">
          Phone agent is locked. Upgrade under{" "}
          <Link className="link" href="/pricing">
            Pricing
          </Link>{" "}
          to unlock voice automation.
        </p>
      )}
      <div>
        <Link className="link" href="/dashboard">
          Go back to dashboard
        </Link>
      </div>
    </div>
  );
}

export default withProtectedPage(PhonePage);



