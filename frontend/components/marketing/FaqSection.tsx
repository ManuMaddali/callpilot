"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

export type FaqItem = {
  id: string;
  audience?: string[];
  question: string;
  answer: string;
};

type FaqSectionProps = {
  items: FaqItem[];
};

const DEMO_HREF = "https://calendly.com/manumaddali1999/30min";

function splitAnswer(answer: string): { bullets: string[]; paragraphs: string[] } {
  const normalized = answer.trim();
  if (!normalized) {
    return { bullets: [], paragraphs: [] };
  }

  if (normalized.includes("•")) {
    const bullets = normalized
      .split("•")
      .map((part) => part.trim())
      .filter(Boolean);
    return { bullets, paragraphs: [] };
  }

  const sentenceParts = normalized
    .split(/(?<=[.;])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (sentenceParts.length <= 2) {
    return { bullets: [], paragraphs: [normalized] };
  }

  const paragraphs: string[] = [];
  for (let index = 0; index < sentenceParts.length; index += 2) {
    paragraphs.push(sentenceParts.slice(index, index + 2).join(" "));
  }

  return { bullets: [], paragraphs };
}

export default function FaqSection({ items }: FaqSectionProps) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", question: "" });

  const emailValid = form.email.includes("@");
  const questionValid = form.question.trim().length >= 10;
  const canSubmit = emailValid && questionValid;

  useEffect(() => {
    if (!isModalOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsModalOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen]);

  const openModal = () => {
    setSubmitted(false);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
  };

  return (
    <section id="faq" className="py-16 md:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        {/* ── Header ── */}
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">
            FAQ
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Frequently Asked Questions
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-white/60 md:text-base">
            Answers for plumbing operators, founders, and investors evaluating
            CallPilot.
          </p>
        </div>

        {/* ── Accordion ── */}
        <div className="mt-12 space-y-3">
          {items.map((item) => {
            const isOpen = openId === item.id;
            const answerId = `faq-answer-${item.id}`;
            const parsedAnswer = splitAnswer(item.answer);

            return (
              <article
                key={item.id}
                className={`rounded-2xl border transition-all duration-200 ${
                  isOpen
                    ? "border-white/15 bg-white/[0.06]"
                    : "border-white/[0.07] bg-white/[0.02] hover:border-white/12 hover:bg-white/[0.04]"
                }`}
              >
                <button
                  type="button"
                  className="group w-full px-5 py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-2xl md:px-6"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold transition-colors duration-200 ${
                          isOpen
                            ? "bg-primary/15 text-primary"
                            : "bg-white/[0.06] text-white/40"
                        }`}
                      >
                        Q
                      </span>
                      <span className="text-[15px] font-medium leading-snug text-foreground md:text-base">
                        {item.question}
                      </span>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-white/40 transition-transform duration-300 ${
                        isOpen ? "rotate-180 text-primary" : ""
                      }`}
                    />
                  </div>

                  {item.audience?.length ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 pl-10">
                      {item.audience.map((entry) => (
                        <span
                          key={`${item.id}-${entry}`}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] transition-colors duration-200 ${
                            isOpen
                              ? "bg-primary/10 text-primary/80"
                              : "bg-white/[0.05] text-white/40"
                          }`}
                        >
                          {entry}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </button>

                <div
                  id={answerId}
                  className={`grid overflow-hidden transition-all duration-300 ease-out ${
                    isOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="border-t border-white/[0.07] mx-5 md:mx-6 pb-5 pt-4 pl-10">
                      {parsedAnswer.bullets.length ? (
                        <ul className="space-y-2 pl-5 text-sm leading-relaxed text-white/65 md:text-[15px]">
                          {parsedAnswer.bullets.map((bullet) => (
                            <li key={`${item.id}-${bullet}`} className="list-disc">
                              {bullet}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div className="space-y-2.5">
                          {parsedAnswer.paragraphs.map((paragraph) => (
                            <p
                              key={`${item.id}-${paragraph}`}
                              className="text-sm leading-relaxed text-white/65 md:text-[15px]"
                            >
                              {paragraph}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* ── CTA footer ── */}
        <div className="mt-10 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-6 md:p-8">
          <div className="flex flex-col items-center text-center gap-5">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold tracking-tight text-foreground">
                Still have questions?
              </h3>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-white/55">
                If you&apos;re evaluating CallPilot for your team, we&apos;ll get you
                to a confident answer fast.
              </p>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={openModal}
                className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Ask a Question
              </button>
              <a
                href={DEMO_HREF}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-white/60 underline-offset-4 transition hover:text-foreground hover:underline"
              >
                Book a Demo
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* ── Modal ── */}
      {isModalOpen ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-8"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0B1220] p-6 shadow-2xl md:p-8">
            {!submitted ? (
              <>
                <div className="mb-6 space-y-1">
                  <h3 className="text-xl font-semibold tracking-tight text-foreground">
                    Ask a Question
                  </h3>
                  <p className="text-sm text-white/55">
                    We&apos;ll reply within 24 hours.
                  </p>
                </div>

                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!canSubmit) {
                      return;
                    }
                    setSubmitted(true);
                  }}
                >
                  <div className="space-y-1.5">
                    <label
                      htmlFor="faq-name"
                      className="text-xs font-medium uppercase tracking-wide text-white/50"
                    >
                      Name (optional)
                    </label>
                    <input
                      id="faq-name"
                      type="text"
                      value={form.name}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          name: event.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-white/30 focus:border-primary/40 focus:ring-1 focus:ring-primary/20"
                      placeholder="Your name"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="faq-email"
                      className="text-xs font-medium uppercase tracking-wide text-white/50"
                    >
                      Email
                    </label>
                    <input
                      id="faq-email"
                      type="email"
                      value={form.email}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          email: event.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-white/30 focus:border-primary/40 focus:ring-1 focus:ring-primary/20"
                      placeholder="you@company.com"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="faq-question"
                      className="text-xs font-medium uppercase tracking-wide text-white/50"
                    >
                      Question
                    </label>
                    <textarea
                      id="faq-question"
                      value={form.question}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          question: event.target.value,
                        }))
                      }
                      className="min-h-[120px] w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-white/30 focus:border-primary/40 focus:ring-1 focus:ring-primary/20"
                      placeholder="Tell us what you want to know..."
                      required
                    />
                  </div>

                  <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-white/60 transition hover:border-white/20 hover:text-foreground"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!canSubmit}
                      className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Send
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="space-y-4 text-center py-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/15">
                  <svg className="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold tracking-tight text-foreground">
                  Sent!
                </h3>
                <p className="text-sm leading-relaxed text-white/60">
                  Thanks — we&apos;ll get back to you shortly.
                </p>
                <button
                  type="button"
                  onClick={closeModal}
                  className="mt-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
