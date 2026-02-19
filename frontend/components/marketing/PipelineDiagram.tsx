import type { ReactNode } from "react";

type Node = {
  label: string;
  sublabel?: string;
  icon?: ReactNode;
};

export function PipelineDiagram({ nodes }: { nodes: Node[] }) {
  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[860px] items-stretch gap-3">
        {nodes.map((node, idx) => (
          <div key={node.label} className="flex items-stretch gap-3">
            <div className="flex w-56 flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">{node.label}</p>
                  {node.sublabel ? <p className="text-xs text-muted-foreground">{node.sublabel}</p> : null}
                </div>
                {node.icon ? (
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    {node.icon}
                  </span>
                ) : null}
              </div>
            </div>
            {idx < nodes.length - 1 ? (
              <div className="flex items-center">
                <div className="h-px w-10 bg-border" />
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

