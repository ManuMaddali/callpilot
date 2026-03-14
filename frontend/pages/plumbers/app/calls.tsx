import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import {
  AlertTriangle,
  Clock,
  FileText,
  Filter,
  Loader2,
  MapPin,
  Phone,
  PhoneForwarded,
  PhoneOff,
  User,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { withProtectedPage } from "@/components/ProtectedRoute";
import PlumberLayout from "@/components/plumbers/PlumberLayout";
import { usePlumberCallDetail, usePlumberCallsList } from "@/hooks/usePlumberCalls";
import { cn } from "@/lib/utils";

const filterOptions = [
  { value: "all", label: "All" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "missed", label: "Missed" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
] as const;

type FilterValue = (typeof filterOptions)[number]["value"];

function PlumberCallsPage() {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState<FilterValue>("all");
  const { calls, loading, error, refresh } = usePlumberCallsList({ limit: 50 });
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const { call: callDetail, loading: detailLoading, error: detailError, refresh: refreshDetail } =
    usePlumberCallDetail(selectedCallId);

  useEffect(() => {
    const queryValue = router.query.callId;
    if (typeof queryValue !== "string" || !queryValue) {
      return;
    }
    // Only set from query if we haven't picked something already.
    setSelectedCallId((prev) => prev ?? queryValue);
  }, [router.query.callId]);

  const filteredCalls = useMemo(() => {
    if (activeFilter === "all") {
      return calls;
    }
    return calls.filter((call) => call.status === activeFilter);
  }, [activeFilter, calls]);

  const formattedCalls = useMemo(
    () =>
      filteredCalls.map((call) => ({
        ...call,
        summary: call.issue_summary || call.summary || call.notes || "No summary yet.",
        callerName: call.caller_name || call.caller_phone || "Unknown",
      })),
    [filteredCalls]
  );

  const selectedCall = formattedCalls.find((call) => call.id === selectedCallId) ?? null;
  const summaryText =
    callDetail?.summary ||
    callDetail?.transcript?.ai_summary ||
    selectedCall?.summary ||
    "No summary available.";
  const callerName = callDetail?.caller_name || selectedCall?.callerName || "Unknown";
  const callerPhone = callDetail?.caller_phone || selectedCall?.caller_phone || "Not provided";

  const transcriptLines = useMemo(() => {
    const segments = callDetail?.transcript?.segments;
    if (Array.isArray(segments) && segments.length > 0) {
      return segments.map((segment) => {
        if (typeof segment?.text === "string") {
          return segment.text as string;
        }
        if (typeof segment?.content === "string") {
          return segment.content as string;
        }
        return JSON.stringify(segment);
      });
    }
    const transcriptText = callDetail?.transcript?.transcript_text;
    if (transcriptText) {
      return transcriptText.split("\n").filter((line) => line.trim().length > 0);
    }
    return [];
  }, [callDetail?.transcript?.segments, callDetail?.transcript?.transcript_text]);

  const addressFromAnalysis = useMemo(() => {
    const analysis = callDetail?.transcript?.analysis;
    if (!analysis || typeof analysis !== "object") {
      return null;
    }
    const candidate =
      (analysis as Record<string, unknown>).service_address ||
      (analysis as Record<string, unknown>).address ||
      (analysis as Record<string, unknown>).location;
    return typeof candidate === "string" ? candidate : null;
  }, [callDetail?.transcript?.analysis]);
  const serviceAddress = callDetail?.service_address || addressFromAnalysis || selectedCall?.service_address;

  function formatDuration(seconds: number | null) {
    if (!seconds || seconds <= 0) return "--";
    const mins = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function formatTime(isoString: string) {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 1000 / 60);

    if (Number.isNaN(diffMins)) return "Unknown";
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)} hr ago`;
    return date.toLocaleDateString();
  }

  function getStatusColor(status: FilterValue | string) {
    switch (status) {
      case "completed":
        return "bg-emerald-500/10 text-emerald-500";
      case "in_progress":
        return "bg-blue-500/10 text-blue-500";
      case "missed":
        return "bg-amber-500/10 text-amber-500";
      case "failed":
        return "bg-red-500/10 text-red-500";
      case "cancelled":
        return "bg-muted text-muted-foreground";
      default:
        return "bg-muted text-muted-foreground";
    }
  }

  function getStatusIcon(status: FilterValue | string) {
    switch (status) {
      case "completed":
        return Phone;
      case "in_progress":
        return PhoneForwarded;
      case "missed":
        return PhoneOff;
      case "failed":
        return X;
      case "cancelled":
        return X;
      default:
        return Phone;
    }
  }

  return (
    <div className="flex h-[calc(100vh-8rem)]">
      <div className={cn("flex-1 flex flex-col min-w-0 transition-all duration-200", selectedCallId ? "lg:mr-96" : "")}>
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Call inbox</h2>
            <p className="text-sm text-muted-foreground">Filter urgent calls and review transcripts.</p>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 sm:ml-auto">
            <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            {filterOptions.map((filter) => (
              <button
                key={filter.value}
                type="button"
                data-slot="button"
                onClick={() => setActiveFilter(filter.value)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors",
                  activeFilter === filter.value
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 bg-card border border-border rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground gap-3">
              <p className="text-sm">{error}</p>
              <Button variant="outline" size="sm" onClick={() => void refresh()}>
                Retry
              </Button>
            </div>
          ) : filteredCalls.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <Phone className="w-10 h-10 mb-3 opacity-50" />
              <p className="font-medium">No calls found</p>
              <p className="text-sm">Try adjusting your filters</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {formattedCalls.map((call) => {
                const StatusIcon = getStatusIcon(call.status);
                return (
                  <div
                    key={call.id}
                    onClick={() => setSelectedCallId(call.id)}
                    className={cn(
                      "flex items-center gap-4 p-4 cursor-pointer transition-colors",
                      selectedCallId === call.id ? "bg-primary/5" : "hover:bg-secondary/50"
                    )}
                  >
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0",
                        call.urgency === "emergency" ? "bg-red-500/10" : "bg-secondary"
                      )}
                    >
                      <StatusIcon
                        className={cn(
                          "w-4 h-4",
                          call.urgency === "emergency" ? "text-red-500" : "text-muted-foreground"
                        )}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-foreground">{call.callerName}</span>
                        {call.urgency === "emergency" ? (
                          <span className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded bg-red-500/10 text-red-500 uppercase">
                            <AlertTriangle className="w-3 h-3" />
                            Emergency
                          </span>
                        ) : null}
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{call.summary}</p>
                    </div>

                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        {formatDuration(call.duration_seconds ?? null)}
                      </div>
                      <span className={cn("px-2 py-1 text-xs font-medium rounded-full capitalize", getStatusColor(call.status))}>
                        {call.status.replace("_", " ")}
                      </span>
                      <span className="text-xs text-muted-foreground hidden md:inline w-20 text-right">
                        {formatTime(call.started_at)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {selectedCallId ? (
        <>
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSelectedCallId(null)}
          />

          <div className="fixed right-0 top-0 h-full w-full sm:w-96 bg-card border-l border-border z-50 lg:z-auto overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-foreground">Call details</h3>
              </div>
              <button
                type="button"
                data-slot="button"
                onClick={() => setSelectedCallId(null)}
                className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                <h4 className="text-xs font-medium text-primary mb-2 uppercase">AI Summary</h4>
                <p className="text-sm text-foreground">{summaryText}</p>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <User className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground">Caller</p>
                    <p className="text-sm font-medium text-foreground">{callerName}</p>
                    <p className="text-sm text-muted-foreground">{callerPhone}</p>
                  </div>
                </div>

                {serviceAddress ? (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Address</p>
                      <p className="text-sm font-medium text-foreground">{serviceAddress}</p>
                    </div>
                  </div>
                ) : null}

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground">Duration</p>
                    <p className="text-sm font-medium text-foreground">
                      {formatDuration(callDetail?.duration_seconds ?? selectedCall?.duration_seconds ?? null)}
                    </p>
                  </div>
                </div>
              </div>

              {detailLoading ? (
                <div className="rounded-lg border border-border bg-secondary/30 p-4 text-sm text-muted-foreground">
                  Loading details…
                </div>
              ) : detailError ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive space-y-2">
                  <p>Could not load details.</p>
                  <Button variant="outline" size="sm" onClick={() => void refreshDetail()}>
                    Retry
                  </Button>
                </div>
              ) : transcriptLines.length > 0 ? (
                <div>
                  <h4 className="text-xs font-medium text-muted-foreground mb-3 uppercase">Transcript</h4>
                  <div className="space-y-3">
                    {transcriptLines.map((line, index) => (
                      <div
                        key={`${callDetail?.id ?? "call"}-${index}`}
                        className={cn("p-3 rounded-lg text-sm", index % 2 === 0 ? "bg-secondary/50 text-foreground" : "bg-primary/10 text-foreground ml-4")}
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No transcript available</p>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

PlumberCallsPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberCallsPage, { allowIncompleteOnboarding: true });
