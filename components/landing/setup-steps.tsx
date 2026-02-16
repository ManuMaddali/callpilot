import { Phone, Settings, Zap } from "lucide-react";

const steps = [
  {
    icon: Phone,
    number: "01",
    title: "Connect your number",
    description:
      "Forward your business line or get a new local number. We handle the porting -- zero downtime.",
  },
  {
    icon: Settings,
    number: "02",
    title: "Configure your rules",
    description:
      "Set your service area, hours, emergency routing, and intake questions. Takes about 15 minutes.",
  },
  {
    icon: Zap,
    number: "03",
    title: "Go live",
    description:
      "Your AI receptionist starts answering calls immediately. Get summaries, transcripts, and booked jobs in real time.",
  },
];

export default function SetupSteps() {
  return (
    <section className="py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center space-y-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            How it works
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl text-balance">
            From setup to live calls in under an hour
          </h2>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="relative flex flex-col items-center text-center">
                {/* Connector line */}
                {index < steps.length - 1 && (
                  <div className="absolute left-[calc(50%+36px)] top-9 hidden h-px w-[calc(100%-72px)] bg-border md:block" />
                )}

                <div className="relative mb-6 flex h-[72px] w-[72px] items-center justify-center rounded-2xl border border-border bg-card shadow-sm">
                  <Icon className="h-7 w-7 text-primary" />
                  <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {step.number}
                  </span>
                </div>

                <h3 className="mb-2 font-display text-lg font-bold text-foreground">
                  {step.title}
                </h3>
                <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
