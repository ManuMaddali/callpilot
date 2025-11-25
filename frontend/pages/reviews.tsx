import Link from "next/link";
import { useMemo } from "react";

import { withProtectedPage } from "../components/ProtectedRoute";
import { useTenant } from "../hooks/useTenant";
import { isFeatureEnabled } from "../lib/featureFlags";

function ReviewsPage() {
  const { subscription, loading, error, refresh } = useTenant();
  const hasReviews = useMemo(() => isFeatureEnabled(subscription, "reviews"), [subscription]);

  const renderLockedCard = () => (
    <div className="card space-y-4">
      <h2 className="text-xl font-semibold text-text">Unlock reviews workspace</h2>
      <p className="muted">
        Your current plan doesn’t include AI-powered review replies. Upgrade to start syncing Google reviews and draft
        responses in one place.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/pricing">
          <button type="button">View plans</button>
        </Link>
        <Link href="/dashboard" className="app-login">
          Back to dashboard
        </Link>
      </div>
    </div>
  );

  const renderWorkspace = () => (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-4">
        <section className="card space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-text">Filter reviews</h2>
            <p className="muted text-sm">Narrow by rating, date, source, and keywords.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="ratingFilter">Rating</label>
              <select id="ratingFilter" defaultValue="all" aria-label="Rating filter">
                <option value="all">All ratings</option>
                <option value="5">★★★★★</option>
                <option value="4">★★★★☆ & up</option>
                <option value="3">★★★☆☆ & up</option>
                <option value="2">★★☆☆☆ & up</option>
                <option value="1">★☆☆☆☆</option>
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="sourceFilter">Source</label>
              <select id="sourceFilter" defaultValue="google">
                <option value="google">Google</option>
                <option value="facebook">Facebook</option>
                <option value="yelp">Yelp</option>
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="startDate">From</label>
              <input id="startDate" type="date" />
            </div>
            <div className="space-y-2">
              <label htmlFor="endDate">To</label>
              <input id="endDate" type="date" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="searchFilter">Search text</label>
              <input id="searchFilter" type="text" placeholder="Search by keyword or author" />
            </div>
          </div>
        </section>

        <section className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-text">Review inbox</h2>
            <span className="muted text-sm">Newest first</span>
          </div>
          <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-2">
            <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm text-muted">
              Reviews will appear here once connected to Google. Use the filters above to zero in on what needs a reply.
            </div>
          </div>
        </section>
      </div>

      <div className="space-y-4">
        <section className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-text">Selected review</h2>
            <span className="app-pill app-pill--accent">Nothing selected</span>
          </div>
          <p className="muted text-sm">
            Pick a review from the inbox to view details. Rating, author, and timestamps will all show up here.
          </p>
        </section>

        <section className="card space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-text">AI reply</h2>
            <p className="muted text-sm">Draft thoughtful responses, then copy or post directly.</p>
          </div>
          <textarea rows={6} placeholder="Select a review to generate a reply…" disabled />
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled>
              Generate reply
            </button>
            <button type="button" disabled>
              Regenerate
            </button>
            <button type="button" disabled>
              Copy to clipboard
            </button>
            <button type="button" disabled>
              Post reply
            </button>
          </div>
        </section>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Reviews & replies</h1>
        <p className="muted">See new reviews, draft AI replies, and keep your reputation sharp.</p>
      </div>

      {loading ? (
        <div className="card">
          <p className="muted">Loading subscription details…</p>
        </div>
      ) : error ? (
        <div className="card space-y-4">
          <p className="text-danger">{error}</p>
          <button type="button" onClick={refresh}>
            Retry
          </button>
        </div>
      ) : !hasReviews ? (
        renderLockedCard()
      ) : (
        renderWorkspace()
      )}
    </div>
  );
}

export default withProtectedPage(ReviewsPage);



