"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    audience: "For plumbers",
    question: "Will this reliably cover after-hours, weekends, and holiday calls?",
    answer:
      "Yes. Plumber AI answers 24/7 and follows your schedule, service area, and escalation rules. Instead of sending callers to voicemail, it captures the job details immediately and routes urgent calls to your on-call flow.",
  },
  {
    audience: "For dispatch teams",
    question: "How does emergency routing work when someone has an active leak or burst pipe?",
    answer:
      "You define what counts as emergency and who gets paged. The system flags urgency in-call, can transfer live when required, and sends a structured handoff (issue, address, callback, urgency) so your technician is not calling blind.",
  },
  {
    audience: "For owners",
    question: "Do I get actionable summaries or just raw transcripts?",
    answer:
      "You get both. Every call includes transcript + extracted fields (name, number, address, issue, urgency) and a short dispatch-ready summary so your team can book or dispatch quickly without replaying the entire call.",
  },
  {
    audience: "For operators",
    question: "How quickly can a plumbing business go live?",
    answer:
      "Most teams can go live in under an hour. The core steps are forwarding your number, setting service windows and guardrails, and validating your emergency behavior in test mode before flipping to live.",
  },
  {
    audience: "For founders",
    question: "How do you prevent bad automation from creating operational risk?",
    answer:
      "The platform is built with production controls: staged activation (paused/test/active), authenticated ingress, and fail-closed behavior on critical paths. Teams can run approval-first workflows before enabling full autonomy.",
  },
  {
    audience: "For founders & VCs",
    question: "What business outcomes should we expect if this works?",
    answer:
      "The primary outcome is call capture and faster dispatch conversion, especially after hours. Teams typically evaluate impact using missed-call recovery, emergency response speed, and time-to-dispatch from first ring to technician handoff.",
  },
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl space-y-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            FAQ
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl text-balance">
            Common questions
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
            Answers for plumbing operators, founders evaluating rollout risk, and investors reviewing whether this can
            become a repeatable revenue engine.
          </p>
        </div>

        <div className="mx-auto max-w-4xl space-y-4">
          {faqs.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={item.question}
                className={`rounded-2xl border bg-card/95 shadow-soft transition-all ${
                  isOpen ? "border-primary/30 ring-1 ring-primary/20" : "border-border hover:border-primary/20"
                }`}
              >
                <button
                  type="button"
                  className="flex w-full items-start justify-between gap-4 px-6 py-5 text-left md:px-7"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  aria-expanded={isOpen}
                >
                  <div className="space-y-2">
                    <span className="inline-flex rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {item.audience}
                    </span>
                    <p className="text-base font-semibold leading-snug text-foreground md:text-lg">{item.question}</p>
                  </div>
                  <ChevronDown
                    className={`h-5 w-5 flex-shrink-0 text-muted-foreground transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-200 ${
                    isOpen ? "max-h-96 pb-6" : "max-h-0"
                  }`}
                >
                  <p className="px-6 text-sm leading-relaxed text-muted-foreground md:px-7 md:text-base">
                    {item.answer}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
