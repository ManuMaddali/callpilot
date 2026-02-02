type ChecklistItem = {
  id: string;
  label: string;
  description: string;
  status: "complete" | "pending" | "in-progress";
};

type PlumberSetupChecklistProps = {
  items?: ChecklistItem[];
};

const defaultItems: ChecklistItem[] = [
  {
    id: "profile",
    label: "Confirm service area",
    description: "Zip codes and primary neighborhoods.",
    status: "complete",
  },
  {
    id: "hours",
    label: "Set coverage hours",
    description: "Weekdays + after-hours routing.",
    status: "in-progress",
  },
  {
    id: "script",
    label: "Review intake script",
    description: "Confirm emergency & photo prompts.",
    status: "pending",
  },
];

const statusLabel: Record<ChecklistItem["status"], string> = {
  complete: "Done",
  "in-progress": "In progress",
  pending: "Next up",
};

const statusTone: Record<ChecklistItem["status"], string> = {
  complete: "bg-success/15 text-success",
  "in-progress": "bg-accent-soft text-accent-strong",
  pending: "bg-surface-alt text-muted border border-border",
};

export default function PlumberSetupChecklist({ items = defaultItems }: PlumberSetupChecklistProps) {
  const totalCount = items.length;
  const completedCount = items.filter((item) => item.status === "complete").length;
  const isComplete = totalCount > 0 && completedCount === totalCount;

  if (isComplete) {
    return null;
  }

  return (
    <div className="rounded-3xl border border-border bg-surface p-5 shadow-soft-lg space-y-4">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Setup checklist</p>
        <h3 className="text-lg font-semibold text-text">Finish your call setup</h3>
        <p className="text-sm text-muted">
          {completedCount} of {totalCount} steps completed
        </p>
      </div>
      <button type="button" className="secondary w-full">
        Finish setup
      </button>
    </div>
  );
}
