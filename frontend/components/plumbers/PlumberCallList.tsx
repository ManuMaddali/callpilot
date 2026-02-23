type PlumberCall = {
  id: string;
  summary: string;
  zip: string;
  time: string;
  status: string;
  caller?: string;
};

type PlumberCallListProps = {
  calls?: PlumberCall[];
  selectedId?: string | null;
  onSelect?: (callId: string) => void;
  showActions?: boolean;
};

const statusLabel: Record<string, string> = {
  pending: "Pending",
  queued: "Queued",
  in_progress: "In progress",
  completed: "Completed",
  failed: "Failed",
  missed: "Missed",
  cancelled: "Cancelled",
};

const statusTone: Record<string, string> = {
  pending: "bg-surface-alt text-muted border border-border",
  queued: "bg-surface-alt text-muted border border-border",
  in_progress: "app-pill--accent",
  completed: "bg-success/15 text-success",
  failed: "bg-warning/20 text-warning",
  missed: "bg-warning/20 text-warning",
  cancelled: "bg-surface-alt text-muted border border-border",
};

export type { PlumberCall };

export default function PlumberCallList({
  calls = [],
  selectedId,
  onSelect,
  showActions = true,
}: PlumberCallListProps) {
  return (
    <div className="space-y-3">
      {calls.map((call) => {
        const isActive = call.id === selectedId;
        return (
          <div
            key={call.id}
            role="button"
            tabIndex={0}
            onClick={() => onSelect?.(call.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect?.(call.id);
              }
            }}
            className={`w-full rounded-2xl border border-border bg-surface p-4 text-left shadow-soft transition ${
              isActive ? "ring-1 ring-accent" : "hover:bg-surface-alt"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                      statusTone[call.status] ?? "bg-surface-alt text-muted border border-border"
                    }`}
                  >
                    {statusLabel[call.status] ?? call.status}
                  </span>
                  <span className="text-xs text-muted">{call.time}</span>
                  <span className="text-xs text-muted">Zip {call.zip}</span>
                </div>
                <p className="text-sm font-semibold text-text">{call.summary}</p>
                <p className="text-xs text-muted">Caller: {call.caller ?? "Unknown"}</p>
              </div>
              {showActions ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn-ghost text-xs"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect?.(call.id);
                    }}
                  >
                    View
                  </button>
                  <button
                    type="button"
                    className="btn-ghost text-xs"
                    onClick={(event) => event.stopPropagation()}
                  >
                    Mark as booked
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
