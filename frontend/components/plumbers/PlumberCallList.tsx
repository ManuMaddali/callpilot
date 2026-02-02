type PlumberCall = {
  id: string;
  summary: string;
  zip: string;
  time: string;
  status: "new" | "emergency" | "after-hours" | "spam";
  caller?: string;
};

type PlumberCallListProps = {
  calls?: PlumberCall[];
  selectedId?: string | null;
  onSelect?: (call: PlumberCall) => void;
  showActions?: boolean;
};

const defaultCalls: PlumberCall[] = [
  {
    id: "call-1",
    summary: "Burst pipe in kitchen, needs same-day visit.",
    zip: "94107",
    time: "8:12 AM",
    status: "emergency",
    caller: "Unknown",
  },
  {
    id: "call-2",
    summary: "Follow-up on water heater quote.",
    zip: "94016",
    time: "9:03 AM",
    status: "new",
    caller: "Marie F.",
  },
  {
    id: "call-3",
    summary: "After-hours leak under sink, booked for tomorrow.",
    zip: "94110",
    time: "9:48 PM",
    status: "after-hours",
    caller: "Luis P.",
  },
  {
    id: "call-4",
    summary: "Robocall blocked before ringing.",
    zip: "—",
    time: "7:31 AM",
    status: "spam",
    caller: "Blocked",
  },
];

const statusLabel: Record<PlumberCall["status"], string> = {
  new: "New",
  emergency: "Emergency",
  "after-hours": "After-hours",
  spam: "Spam blocked",
};

const statusTone: Record<PlumberCall["status"], string> = {
  new: "app-pill--accent",
  emergency: "bg-warning/20 text-warning",
  "after-hours": "bg-info/15 text-info",
  spam: "bg-surface-alt text-muted border border-border",
};

export type { PlumberCall };

export default function PlumberCallList({
  calls = defaultCalls,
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
            onClick={() => onSelect?.(call)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect?.(call);
              }
            }}
            className={`w-full rounded-2xl border border-border bg-surface p-4 text-left shadow-soft transition ${
              isActive ? "ring-1 ring-accent" : "hover:bg-surface-alt"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${statusTone[call.status]}`}>
                    {statusLabel[call.status]}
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
                    onClick={(event) => event.stopPropagation()}
                  >
                    View
                  </button>
                  <button
                    type="button"
                    className="btn-ghost text-xs"
                    onClick={(event) => event.stopPropagation()}
                  >
                    Text lead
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
