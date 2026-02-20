"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

type FaqItem = {
  category?: string;
  question: string;
  answer: string;
};

type FaqProps = {
  items: FaqItem[];
};

export default function Faq({ items }: FaqProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-4xl space-y-3.5 md:space-y-4">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        return (
          <article
            key={item.question}
            className={`rounded-2xl border border-border bg-surface transition-all duration-200 ${
              isOpen ? "border-primary/35 shadow-soft ring-1 ring-primary/15" : "hover:bg-surface-alt"
            }`}
          >
            <button
              type="button"
              className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left md:px-6 md:py-5"
              onClick={() => setOpenIndex(isOpen ? null : index)}
              aria-expanded={isOpen}
            >
              <div className="space-y-2">
                {item.category ? (
                  <span className="inline-flex rounded-full bg-surface-alt px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {item.category}
                  </span>
                ) : null}
                <p className="text-base font-semibold leading-snug text-foreground md:text-lg">{item.question}</p>
              </div>
              <ChevronDown
                className={`mt-0.5 h-5 w-5 flex-shrink-0 text-muted-foreground transition-transform duration-200 ${
                  isOpen ? "rotate-180 text-primary" : ""
                }`}
              />
            </button>

            <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? "max-h-80" : "max-h-0"}`}>
              <div className="border-l-2 border-primary/35 px-5 pb-5 pl-4 md:px-6 md:pl-5">
                <p className="text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
