export default function PlumberAudioDemo() {
  return (
    <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-6">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Audio demo</p>
        <h3 className="text-2xl font-semibold text-text">Hear how the AI handles a real plumbing call</h3>
        <p className="text-sm text-muted">Real after-hours call. No scripts. No editing.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-text">Call snippet</p>
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-strong">
              0:38s
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button type="button" className="primary">
              Play demo
            </button>
            <div className="flex-1 space-y-2">
              <div className="h-2 rounded-full bg-border/60"></div>
              <div className="h-2 rounded-full bg-border/60 w-3/4"></div>
              <div className="h-2 rounded-full bg-border/60 w-2/3"></div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-3">
          <p className="text-sm font-semibold text-text">Transcript preview</p>
          <div className="space-y-3 text-sm text-muted">
            <div className="rounded-2xl border border-border bg-surface p-3">
              <p className="text-xs font-semibold uppercase text-muted">Caller</p>
              <p>My basement is flooding and I need someone tonight.</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-3">
              <p className="text-xs font-semibold uppercase text-muted">AI receptionist</p>
              <p>We can dispatch emergency support now. What&apos;s the best address for the visit?</p>
            </div>
          </div>
          <p className="text-xs text-muted">Summary: Emergency dispatch created, SMS sent to on-call tech.</p>
        </div>
      </div>
    </div>
  );
}
