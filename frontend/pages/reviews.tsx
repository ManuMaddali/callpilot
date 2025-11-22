import Link from "next/link";

import { withProtectedPage } from "../components/ProtectedRoute";
import { useTenant } from "../hooks/useTenant";

function ReviewsPage() {
  const { subscription, loading } = useTenant();
  const hasReviews = subscription?.feature_flags.has_reviews;

  return (
    <div className="card space-y-4">
      <h1>Reviews workspace</h1>
      <p className="muted">
        Manage Google reviews, monitor sentiment, and prepare AI-powered replies. This module mirrors the actions
        available on your dashboard.
      </p>
      {loading ? (
        <p className="muted">Loading subscription details…</p>
      ) : hasReviews ? (
        <p className="text-green-300">Reviews feature is enabled for your plan.</p>
      ) : (
        <p className="text-yellow-300">
          Reviews are locked for your current plan. Upgrade under{" "}
          <Link className="link" href="/pricing">
            Pricing
          </Link>{" "}
          to unlock.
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

export default withProtectedPage(ReviewsPage);



