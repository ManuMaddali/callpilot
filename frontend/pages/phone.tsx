import Link from "next/link";
import { useMemo } from "react";

import { withProtectedPage } from "../components/ProtectedRoute";
import { useTenant } from "../hooks/useTenant";
import { isFeatureEnabled } from "../lib/featureFlags";

function PhonePage() {
  const { subscription, loading, error, refresh } = useTenant();
  const hasPhone = useMemo(() => isFeatureEnabled(subscription, "phone"), [subscription]);

  const renderLockedCard = () => (
    <div className="card space-y-4">
      <h2 className="text-xl font-semibold text-text">Unlock the AI phone agent</h2>
      <p className="muted">
        Upgrade to configure custom greetings, manage your knowledge base, and triage call transcripts in one view.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/pricing">
          <button type="button">See plans</button>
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
            <h2 className="text-lg font-semibold text-text">Agent configuration</h2>
            <p className="muted text-sm">Name, greeting, availability, and fallbacks.</p>
          </div>
          <div className="space-y-3">
            <div>
              <label htmlFor="agentName">Agent display name</label>
              <input id="agentName" type="text" placeholder="e.g. LAG Concierge" disabled />
            </div>
            <div>
              <label htmlFor="agentGreeting">Greeting message</label>
              <textarea id="agentGreeting" rows={3} placeholder="Thanks for calling…" disabled />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="hoursStart">Opening hour</label>
                <input id="hoursStart" type="time" disabled />
              </div>
              <div>
                <label htmlFor="hoursEnd">Closing hour</label>
                <input id="hoursEnd" type="time" disabled />
              </div>
            </div>
          </div>
        </section>

        <section className="card space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-text">Knowledge base</h2>
            <p className="muted text-sm">Key FAQs and playbooks referenced by the agent.</p>
          </div>
          <div className="space-y-3">
            <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm text-muted">
              Knowledge entries will show up here once added. Upload your menus, pricing, and policies to get started.
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled>
                Add entry
              </button>
              <button type="button" disabled>
                Import document
              </button>
            </div>
          </div>
        </section>
      </div>

      <div className="space-y-4">
        <section className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-text">Recent calls</h2>
            <span className="muted text-sm">Last 24h</span>
          </div>
          <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-2">
            <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm text-muted">
              Incoming and missed calls will populate here. Select a call to review transcripts and follow-ups.
            </div>
          </div>
        </section>

        <section className="card space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-text">Transcript</h2>
            <p className="muted text-sm">Pick a call to inspect the conversation.</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface-alt px-4 py-6 text-sm text-muted">
            No call selected. Choose one from the list to see the AI summary, key actions, and raw transcript.
          </div>
        </section>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">AI phone agent</h1>
        <p className="muted">Configure your agent, manage its knowledge, and review call transcripts.</p>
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
      ) : !hasPhone ? (
        renderLockedCard()
      ) : (
        renderWorkspace()
      )}
    </div>
  );
}

export default withProtectedPage(PhonePage);



