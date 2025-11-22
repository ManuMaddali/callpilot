import Link from "next/link";

import { withProtectedPage } from "../components/ProtectedRoute";
import { useTenant } from "../hooks/useTenant";

function SocialPage() {
  const { subscription, loading } = useTenant();
  const hasSocial = subscription?.feature_flags.has_social;

  return (
    <div className="card space-y-4">
      <h1>Social content workspace</h1>
      <p className="muted">
        Generate AI-powered social posts, reuse brand tone, and schedule content. This page links back to the dashboard
        workflow while giving you a quick status check.
      </p>
      {loading ? (
        <p className="muted">Loading subscription details…</p>
      ) : hasSocial ? (
        <p className="text-green-300">Social content is enabled for your plan.</p>
      ) : (
        <p className="text-yellow-300">
          Social tools are locked. Upgrade via{" "}
          <Link className="link" href="/pricing">
            Pricing
          </Link>{" "}
          to unlock scheduling and templates.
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

export default withProtectedPage(SocialPage);



