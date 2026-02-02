type PlumberStatTileProps = {
  label: string;
  value: string;
  helper?: string;
  tone?: "accent" | "success" | "warning";
};

const toneStyles: Record<NonNullable<PlumberStatTileProps["tone"]>, string> = {
  accent: "bg-accent-soft text-accent-strong",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
};

export default function PlumberStatTile({ label, value, helper, tone = "accent" }: PlumberStatTileProps) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft space-y-2">
      <div className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${toneStyles[tone]}`}>
        {label}
      </div>
      <p className="text-3xl font-semibold text-text">{value}</p>
      {helper ? <p className="text-xs text-muted">{helper}</p> : null}
    </div>
  );
}
