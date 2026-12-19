import type { ReactElement } from "react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/router";
import { Check, ChevronLeft, Copy, Download, Loader2 } from "lucide-react";

import { withProtectedPage } from "@/components/ProtectedRoute";
import PlumberLayout from "@/components/plumbers/PlumberLayout";
import { Button } from "@/components/ui/button";
import { copyCallTraceExport, downloadCallTraceExport, useCallTraceDetail } from "@/hooks/useCallTrace";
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
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!callId) {
      return;
    }
    setCopying(true);
    setDownloadError(null);
    try {
      await copyCallTraceExport(callId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : "Copy failed");
    } finally {
      setCopying(false);
    }
  }

  async function handleDownload() {
    if (!callId) {
      return;
    }
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadCallTraceExport(callId);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloading(false);
    }
  }

  const timeline = useMemo(() => detail?.timeline ?? [], [detail?.timeline]);
  const transcriptTurns = useMemo(() => detail?.transcript_turns ?? [], [detail?.transcript_turns]);
  const metadata = detail?.metadata;
  const extraction = detail?.structured_extraction;
  const evalSummary = detail?.eval;
  const failureTags = detail?.failure_tags ?? [];

  function renderExtractionValue(value?: string | null) {
    if (!value || !value.trim()) {
      return <span className="text-muted-foreground">Not captured</span>;
    }
    return <span className="text-foreground">{value}</span>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/plumbers/app/calltrace" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-4 w-4" />
          Back to CallTrace list
        </Link>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => void handleCopy()}
            disabled={!callId || copying}
            title="Copy this call's debug text to paste into a chat (phone numbers masked)"
          >
            {copying ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : copied ? (
              <Check className="mr-2 h-4 w-4" />
            ) : (
              <Copy className="mr-2 h-4 w-4" />
            )}
            {copied ? "Copied" : "Copy for debugging"}
          </Button>
          <Button
            variant="outline"
            onClick={() => void handleDownload()}
            disabled={!callId || downloading}
            title="Download this call as a text file for debugging (phone numbers masked)"
          >
            {downloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Download for debugging
          </Button>
          <Button variant="outline" onClick={() => void refresh()}>
            Refresh
          </Button>
        </div>
      </div>
      {downloadError ? (
        <p className="text-sm text-destructive">Couldn&apos;t export this call: {downloadError}</p>
      ) : null}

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
                <p className="text-xs uppercase text-muted-foreground">Eval score</p>
                <p
                  className={cn(
                    "font-semibold",
                    (evalSummary?.overall_score ?? 0) >= 85
                      ? "text-emerald-500"
                      : (evalSummary?.overall_score ?? 0) >= 65
                        ? "text-amber-500"
                        : "text-red-500"
                  )}
                >
                  {typeof evalSummary?.overall_score === "number" ? evalSummary.overall_score : "--"}
                </p>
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
            {failureTags.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {failureTags.map((tag) => (
                  <span
                    key={`failure-${tag}`}
                    className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-500"
                  >
                    {tag.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <h3 className="mb-4 text-base font-semibold text-foreground">Structured extraction</h3>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="text-xs uppercase text-muted-foreground">Caller name</p>
                {renderExtractionValue(extraction?.caller_name)}
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Callback number</p>
                {renderExtractionValue(extraction?.callback_number)}
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Caller number</p>
                {renderExtractionValue(extraction?.caller_number)}
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Issue summary</p>
                {renderExtractionValue(extraction?.issue_summary)}
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Urgency</p>
                {renderExtractionValue(extraction?.urgency)}
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Service address</p>
                {renderExtractionValue(extraction?.service_address)}
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Appointment intent</p>
                {renderExtractionValue(extraction?.appointment_intent)}
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Outcome</p>
                {renderExtractionValue(extraction?.outcome)}
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground">Language</p>
                {renderExtractionValue(extraction?.language)}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <h3 className="mb-4 text-base font-semibold text-foreground">Deterministic eval</h3>
            {evalSummary ? (
              <div className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-border bg-secondary/20 p-3">
                    <p className="text-xs uppercase text-muted-foreground">Overall score</p>
                    <p
                      className={cn(
                        "text-lg font-semibold",
                        evalSummary.overall_score >= 85
                          ? "text-emerald-500"
                          : evalSummary.overall_score >= 65
                            ? "text-amber-500"
                            : "text-red-500"
                      )}
                    >
                      {evalSummary.overall_score}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-secondary/20 p-3">
                    <p className="text-xs uppercase text-muted-foreground">Task completed</p>
                    <p className={cn("text-sm font-medium", evalSummary.task_completed ? "text-emerald-500" : "text-amber-500")}>
                      {evalSummary.task_completed ? "Yes" : "No"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-secondary/20 p-3">
                    <p className="text-xs uppercase text-muted-foreground">Required data</p>
                    <p className={cn("text-sm font-medium", evalSummary.required_data.all_captured ? "text-emerald-500" : "text-amber-500")}>
                      {evalSummary.required_data.captured_count}/{evalSummary.required_data.total_required} captured
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-secondary/20 p-3">
                    <p className="text-xs uppercase text-muted-foreground">Tool usage success</p>
                    <p className={cn("text-sm font-medium", evalSummary.tool_usage.successful ? "text-emerald-500" : "text-amber-500")}>
                      {evalSummary.tool_usage.successful ? "Healthy" : "Issues"}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-border bg-secondary/20 p-3">
                    <p className="mb-2 text-xs uppercase text-muted-foreground">Required data checklist</p>
                    <div className="space-y-1 text-sm">
                      {Object.entries(evalSummary.required_data.checklist).map(([key, captured]) => {
                        const fieldState = evalSummary.required_data.field_states?.[key];
                        const label =
                          fieldState === "not_expected"
                            ? "Not expected"
                            : fieldState === "optional_missing"
                              ? "Optional missing"
                              : captured
                                ? "Captured"
                                : "Missing";
                        const toneClass =
                          fieldState === "not_expected"
                            ? "text-muted-foreground"
                            : fieldState === "optional_missing"
                              ? "text-muted-foreground"
                              : captured
                                ? "text-emerald-500"
                                : "text-amber-500";
                        return (
                          <div key={key} className="flex items-center justify-between">
                            <span className="text-foreground">{key.replace(/_/g, " ")}</span>
                            <span className={cn("text-xs font-medium", toneClass)}>{label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-secondary/20 p-3">
                    <p className="mb-2 text-xs uppercase text-muted-foreground">Latency checks</p>
                    <div className="space-y-1 text-sm text-foreground">
                      <div className="flex items-center justify-between">
                        <span>First response</span>
                        <span>{typeof evalSummary.latency.first_response_seconds === "number" ? `${evalSummary.latency.first_response_seconds}s` : "Not captured"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Max silence gap</span>
                        <span>{evalSummary.latency.max_silence_seconds}s</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Slow first response</span>
                        <span className={cn("text-xs font-medium", evalSummary.latency.slow_first_response ? "text-amber-500" : "text-emerald-500")}>
                          {evalSummary.latency.slow_first_response ? "Yes" : "No"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Long silence</span>
                        <span className={cn("text-xs font-medium", evalSummary.latency.long_silence ? "text-amber-500" : "text-emerald-500")}>
                          {evalSummary.latency.long_silence ? "Yes" : "No"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-secondary/20 p-3">
                  <p className="mb-2 text-xs uppercase text-muted-foreground">Eval notes</p>
                  {evalSummary.notes.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
                      {evalSummary.notes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No notable issues detected.</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No eval data available.</p>
            )}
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
