import type { ReactElement } from "react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Loader2, Search } from "lucide-react";

import { withProtectedPage } from "@/components/ProtectedRoute";
import PlumberLayout from "@/components/plumbers/PlumberLayout";
import { Button } from "@/components/ui/button";
import { useCallTraceList } from "@/hooks/useCallTrace";
import { cn } from "@/lib/utils";

const statusOptions = ["all", "in_progress", "completed", "missed", "failed", "cancelled"] as const;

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

function CallTraceListPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");

  const { calls, loading, error, refresh } = useCallTraceList({
    limit: 100,
    status: status === "all" ? undefined : status,
    search: search || undefined,
  });

  const rows = useMemo(() => calls, [calls]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">CallTrace</h2>
          <p className="text-sm text-muted-foreground">Internal call debugging surface for recent production calls.</p>
        </div>
        <div className="text-xs text-muted-foreground">{rows.length} calls</div>
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_180px_auto]">
        <form
          className="relative"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(searchInput.trim());
          }}
        >
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search caller, status, call SID, summary…"
            className="w-full rounded-md border border-border bg-background pl-9 pr-3 py-2 text-sm"
          />
        </form>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm"
        >
          {statusOptions.map((option) => (
            <option key={option} value={option}>
              {option === "all" ? "All statuses" : option.replace("_", " ")}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          onClick={() => {
            void refresh();
          }}
        >
          Refresh
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="flex h-40 flex-col items-center justify-center gap-3 p-6">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={() => void refresh()}>
              Retry
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-medium text-foreground">No calls found</p>
            <p className="text-sm text-muted-foreground">Try a different search term or status.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Call</th>
                  <th className="px-4 py-3 font-medium">Started</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                  <th className="px-4 py-3 font-medium">Caller</th>
                  <th className="px-4 py-3 font-medium">Business</th>
                  <th className="px-4 py-3 font-medium">Eval</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Preview</th>
                  <th className="px-4 py-3 font-medium text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((call) => (
                  <tr key={call.id} className="hover:bg-secondary/30">
                    <td className="px-4 py-3 font-mono text-xs text-foreground">{call.id.slice(0, 8)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDateTime(call.started_at)}</td>
                    <td className="px-4 py-3">{formatDuration(call.duration_seconds)}</td>
                    <td className="px-4 py-3">
                      <div className="text-foreground">{call.caller_phone || "--"}</div>
                      {call.caller_name ? <div className="text-xs text-muted-foreground">{call.caller_name}</div> : null}
                    </td>
                    <td className="px-4 py-3 text-foreground">{call.business_name}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <span
                          className={cn(
                            "inline-flex w-fit rounded-full px-2 py-0.5 text-xs font-medium",
                            (call.eval_score ?? 0) >= 85
                              ? "bg-emerald-500/10 text-emerald-500"
                              : (call.eval_score ?? 0) >= 65
                                ? "bg-amber-500/10 text-amber-500"
                                : "bg-red-500/10 text-red-500"
                          )}
                        >
                          {typeof call.eval_score === "number" ? `Score ${call.eval_score}` : "Score --"}
                        </span>
                        {Array.isArray(call.failure_tags) && call.failure_tags.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {call.failure_tags.slice(0, 2).map((tag) => (
                              <span key={`${call.id}-${tag}`} className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {tag.replace(/_/g, " ")}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2 py-1 text-xs capitalize",
                          call.status === "completed"
                            ? "bg-emerald-500/10 text-emerald-500"
                            : call.status === "in_progress"
                              ? "bg-blue-500/10 text-blue-500"
                              : call.status === "missed"
                                ? "bg-amber-500/10 text-amber-500"
                                : "bg-secondary text-muted-foreground"
                        )}
                      >
                        {call.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-muted-foreground">{call.preview || "--"}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/plumbers/app/calltrace/${call.id}`}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

CallTraceListPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(CallTraceListPage, { allowIncompleteOnboarding: true });
