"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    question: "Does the AI handle after-hours and weekend calls?",
    answer:
      "Yes. Plumber AI answers every call 24/7, including nights, weekends, and holidays. After-hours calls are captured, summarized, and queued so you wake up to a ready-to-book pipeline.",
  },
  {
    question: "Can it transfer callers to a real person for emergencies?",
    answer:
      "Absolutely. You configure emergency routing rules during setup. When the AI detects an urgent situation (burst pipe, flooding, gas leak), it can immediately transfer the call to your on-call technician or dispatch number.",
  },
  {
    question: "Will I get transcripts and summaries of every call?",
    answer:
      "Every call is recorded, transcribed, and summarized automatically. You get the full transcript, extracted intake fields (name, phone, address, issue, urgency), and a brief summary sent to your inbox or dashboard in real time.",
  },
  {
    question: "How long does setup take?",
    answer:
      "Most plumbing businesses go live in under an hour. You just connect your phone number, set your service area and hours, and review the intake script. We handle the rest.",
  },
  {
    question: "Can I cancel anytime?",
    answer:
      "Yes. There are no long-term contracts. You can cancel your subscription at any time from your dashboard with no cancellation fees.",
  },
  {
    question: "What if my team wants to review calls before booking?",
    answer:
      "You can enable approval-first mode. The AI captures the lead and intake details, then holds the booking until your team reviews and approves. You stay in full control.",
  },
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center space-y-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            FAQ
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl text-balance">
            Common questions
          </h2>
        </div>

        <div className="mx-auto max-w-2xl space-y-3">
          {faqs.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={item.question}
                className="rounded-xl border border-border bg-card shadow-sm transition-all"
              >
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  aria-expanded={isOpen}
                >
                  <span className="text-base font-semibold text-foreground">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 flex-shrink-0 text-muted-foreground transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-200 ${
                    isOpen ? "max-h-96 pb-5" : "max-h-0"
                  }`}
                >
                  <p className="px-6 text-sm leading-relaxed text-muted-foreground">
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
