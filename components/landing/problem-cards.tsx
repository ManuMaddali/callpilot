import { PhoneOff, AlertTriangle, ClipboardList } from "lucide-react";

const problems = [
  {
    icon: PhoneOff,
    title: "Missed after-hours calls",
    description:
      "62% of plumbing calls come outside business hours. Voicemail doesn't book jobs -- callers move on to the next listing.",
    stat: "62%",
    statLabel: "of calls after hours",
  },
  {
    icon: AlertTriangle,
    title: "Lost emergency jobs",
    description:
      "Urgent leak and burst-pipe calls are high-value. If you can't answer in seconds, that $800+ job goes to your competitor.",
    stat: "$800+",
    statLabel: "avg emergency job value",
  },
  {
    icon: ClipboardList,
    title: "Dispatch chaos",
    description:
      "Without proper intake -- name, address, issue, urgency -- your team wastes time on callbacks and missed details.",
    stat: "3x",
    statLabel: "more callbacks without intake",
  },
];

export default function ProblemCards() {
  return (
    <section className="py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center space-y-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            The problem
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl text-balance">
            Your phone is your biggest revenue leak
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Plumbing businesses lose thousands every month to unanswered calls and
            incomplete intake. Here is what that looks like.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {problems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="group rounded-2xl border border-border bg-card p-7 shadow-sm transition-all hover:shadow-md hover:border-primary/30"
              >
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                  <Icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mb-2 font-display text-lg font-bold text-foreground">
                  {item.title}
                </h3>
                <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
                <div className="flex items-end gap-2 border-t border-border pt-5">
                  <span className="font-display text-3xl font-bold text-primary">
                    {item.stat}
                  </span>
                  <span className="pb-1 text-sm text-muted-foreground">
                    {item.statLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
