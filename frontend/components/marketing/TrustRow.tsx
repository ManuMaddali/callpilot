import type { ReactNode } from "react";

export type TrustItem = {
  label: string;
  icon?: ReactNode;
};

export function TrustRow({ items }: { items: TrustItem[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => (
        <span
          key={item.label}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-xs font-semibold text-muted-foreground shadow-soft"
        >
          {item.icon}
          {item.label}
        </span>
      ))}
    </div>
  );
}

