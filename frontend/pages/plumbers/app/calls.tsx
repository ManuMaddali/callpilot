import { useMemo, useState } from "react";

import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberCallList, { type PlumberCall } from "../../../components/plumbers/PlumberCallList";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";

const allCalls: PlumberCall[] = [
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

const transcripts: Record<string, string[]> = {
  "call-1": [
    "Caller: My kitchen pipe burst and water is everywhere.",
    "AI: I can dispatch emergency support now. What address should we send a tech to?",
    "Caller: 91 Mission St, San Francisco.",
  ],
  "call-2": [
    "Caller: Can I get a follow-up on the water heater estimate?",
    "AI: Absolutely. I can schedule a visit or send your quote by SMS.",
  ],
  "call-3": [
    "Caller: The sink is leaking again, but it can wait until morning.",
    "AI: I booked you for the first available slot tomorrow.",
  ],
  "call-4": ["Call blocked by spam filter."],
};

const filterOptions = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "emergency", label: "Emergency" },
  { value: "after-hours", label: "After-hours" },
  { value: "spam", label: "Spam blocked" },
] as const;

type FilterValue = (typeof filterOptions)[number]["value"];

function PlumberCallsPage() {
  const [activeFilter, setActiveFilter] = useState<FilterValue>("all");
  const [selectedCall, setSelectedCall] = useState<PlumberCall | null>(allCalls[0] ?? null);

  const filteredCalls = useMemo(() => {
    if (activeFilter === "all") {
      return allCalls;
    }
    return allCalls.filter((call) => call.status === activeFilter);
  }, [activeFilter]);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-text">Call inbox</h2>
            <p className="text-sm text-muted">Filter urgent calls and review transcripts.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {filterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`app-pill text-xs ${
                  activeFilter === option.value ? "app-pill--accent" : "bg-surface-alt text-muted"
                }`}
                onClick={() => setActiveFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <PlumberCallList calls={filteredCalls} selectedId={selectedCall?.id} onSelect={setSelectedCall} />
      </div>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-text">Transcript drawer</h3>
            <p className="text-sm text-muted">Select a call to review the AI summary and transcript.</p>
          </div>
          {selectedCall ? (
            <span className="app-pill app-pill--accent text-xs">{selectedCall.time}</span>
          ) : null}
        </div>
        {selectedCall ? (
          <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-semibold text-text">{selectedCall.summary}</h4>
                <p className="text-xs text-muted">Caller: {selectedCall.caller ?? "Unknown"} · Zip {selectedCall.zip}</p>
              </div>
              <button type="button" className="btn-ghost text-xs" onClick={() => setSelectedCall(null)}>
                Close
              </button>
            </div>
            <div className="space-y-2">
              {(transcripts[selectedCall.id] ?? []).map((line, index) => (
                <div key={`${selectedCall.id}-${index}`} className="rounded-2xl border border-border bg-surface p-3 text-sm text-muted">
                  {line}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="secondary">
                Mark as booked
              </button>
              <button type="button" className="secondary">
                Send SMS follow-up
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">
            No call selected yet.
          </div>
        )}
      </section>
    </div>
  );
}

PlumberCallsPage.getLayout = (page) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberCallsPage, { allowIncompleteOnboarding: true });
