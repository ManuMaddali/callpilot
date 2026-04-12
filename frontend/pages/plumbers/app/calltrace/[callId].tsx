import type { ReactElement } from "react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/router";
import { ChevronLeft, Loader2 } from "lucide-react";

import { withProtectedPage } from "@/components/ProtectedRoute";
import PlumberLayout from "@/components/plumbers/PlumberLayout";
import { Button } from "@/components/ui/button";
import { useCallTraceDetail } from "@/hooks/useCallTrace";
import { cn } from "@/lib/utils";

function formatDateTime(value?: string | null): string {
  if (!value) {
    return "--";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function formatDuration(seconds?: number | null): string {
  if (seconds == null || seconds < 0) {
    return "--";
  }
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (mins === 0) {
    return `${rem}s`;
  }
  if (rem === 0) {
    return `${mins}m`;
  }
  return `${mins}m ${rem}s`;
}

function CallTraceDetailPage() {
  const router = useRouter();
  const callId = typeof router.query.callId === "string" ? router.query.callId : null;
  const { detail, loading, error, refresh } = useCallTraceDetail(callId);
  const [expandedPayloadIds, setExpandedPayloadIds] = useState<Record<string, boolean>>({});
  const [showRawDebug, setShowRawDebug] = useState(false);

  const timeline = useMemo(() => detail?.timeline ?? [], [detail?.timeline]);
  const transcriptTurns = useMemo(() => detail?.transcript_turns ?? [], [detail?.transcript_turns]);
  const metadata = detail?.metadata;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/plumbers/app/calltrace" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-4 w-4" />
          Back to CallTrace list
        </Link>
        <Button variant="outline" onClick={() => void refresh()}>
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-border bg-card">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      ) : !detail || !metadata ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">Call not found.</div>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="mb-4 text-lg font-semibold text-foreground">Call summary</h2>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs uppercase text-muted-foreground">Call ID</p>
                <p className="font-mono text-xs text-foreground">{metadata.call_id}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Status</p>
                <p className="text-foreground capitalize">{metadata.status.replace("_", " ")}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Started</p>
                <p className="text-foreground">{formatDateTime(metadata.started_at)}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Ended</p>
                <p className="text-foreground">{formatDateTime(metadata.ended_at)}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Duration</p>
                <p className="text-foreground">{formatDuration(metadata.duration_seconds)}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Caller</p>
                <p className="text-foreground">{metadata.caller_phone || "--"}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Business</p>
                <p className="text-foreground">{metadata.business_name}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Provider ref</p>
                <p className="font-mono text-xs text-foreground">{metadata.call_sid || metadata.external_call_id || "--"}</p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <h3 className="mb-4 text-base font-semibold text-foreground">Timeline</h3>
            {timeline.length === 0 ? (
              <p className="text-sm text-muted-foreground">No timeline events available.</p>
            ) : (
              <div className="space-y-3">
                {timeline.map((event) => {
                  const isExpanded = expandedPayloadIds[event.id] === true;
                  return (
                    <div key={event.id} className="rounded-lg border border-border bg-secondary/20 p-3">
                      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-foreground">{event.label}</p>
                          <p className="text-sm text-muted-foreground">{event.summary}</p>
                        </div>
                        <div className="text-xs text-muted-foreground">{formatDateTime(event.timestamp)}</div>
                      </div>
                      {event.payload ? (
                        <div className="mt-2">
                          <button
                            type="button"
                            className="text-xs text-primary hover:underline"
                            onClick={() =>
                              setExpandedPayloadIds((prev) => ({
                                ...prev,
                                [event.id]: !prev[event.id],
                              }))
                            }
                          >
                            {isExpanded ? "Hide raw payload" : "Show raw payload"}
                          </button>
                          {isExpanded ? (
                            <pre className="mt-2 overflow-x-auto rounded-md bg-background p-3 text-xs text-foreground">
                              {JSON.stringify(event.payload, null, 2)}
                            </pre>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <h3 className="mb-4 text-base font-semibold text-foreground">Transcript</h3>
            {transcriptTurns.length === 0 ? (
              <p className="text-sm text-muted-foreground">No transcript turns found for this call.</p>
            ) : (
              <div className="space-y-3">
                {transcriptTurns.map((turn) => (
                  <div
                    key={turn.id}
                    className={cn(
                      "rounded-lg border p-3",
                      turn.role === "assistant"
                        ? "border-primary/25 bg-primary/5"
                        : turn.role === "caller"
                          ? "border-border bg-secondary/30"
                          : "border-border bg-card"
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between text-xs uppercase">
                      <span
                        className={cn(
                          "font-medium",
                          turn.role === "assistant" ? "text-primary" : turn.role === "caller" ? "text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {turn.role}
                      </span>
                      <span className="text-muted-foreground">{formatDateTime(turn.timestamp)}</span>
                    </div>
                    <p className="text-sm text-foreground whitespace-pre-wrap">{turn.text}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <button
              type="button"
              className="text-sm font-medium text-foreground hover:text-primary"
              onClick={() => setShowRawDebug((prev) => !prev)}
            >
              {showRawDebug ? "Hide raw debug data" : "Show raw debug data"}
            </button>
            {showRawDebug ? (
              <pre className="mt-3 overflow-x-auto rounded-md bg-background p-3 text-xs text-foreground">
                {JSON.stringify(detail.debug ?? {}, null, 2)}
              </pre>
            ) : null}
          </section>
        </>
      )}
    </div>
  );
}

CallTraceDetailPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(CallTraceDetailPage, { allowIncompleteOnboarding: true });
