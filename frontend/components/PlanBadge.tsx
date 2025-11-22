type PlanBadgeProps = {
  label: string;
};

export function PlanBadge({ label }: PlanBadgeProps) {
  return <span className="plan-badge">{label}</span>;
}

