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
    <section id="faq" className="py-14 md:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">FAQ</p>
            <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              Common questions
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/65 md:text-base">
              Answers for plumbing operators, founders evaluating rollout risk, and investors reviewing whether this can
              become a repeatable revenue engine.
            </p>
          </div>

          <div className="space-y-3.5 md:space-y-4">
            {items.map((item) => {
              const isOpen = openId === item.id;
              const answerId = `faq-answer-${item.id}`;
              const parsedAnswer = splitAnswer(item.answer);

              return (
                <article
                  key={item.id}
                  className={`rounded-2xl border px-4 py-4 transition-all duration-200 md:px-5 md:py-5 ${
                    isOpen
                      ? "border-white/20 bg-white/[0.07] ring-1 ring-teal-400/20"
                      : "border-white/10 bg-white/[0.04] hover:border-white/15 hover:bg-white/[0.07]"
                  }`}
                >
                  <button
                    type="button"
                    className="group w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    aria-controls={answerId}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-base font-semibold leading-snug text-foreground md:text-lg">{item.question}</p>
                        {item.audience?.length ? (
                          <div className="mt-3 flex flex-wrap gap-1.5 md:gap-2">
                            {item.audience.map((entry) => (
                              <span
                                key={`${item.id}-${entry}`}
                                className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-white/70 md:px-2.5 md:text-xs"
                              >
                                {entry}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <ChevronDown
                        className={`mt-0.5 h-5 w-5 flex-shrink-0 text-white/65 transition-transform duration-300 ${
                          isOpen ? "rotate-180 text-teal-300" : ""
                        }`}
                      />
                    </div>
                  </button>

                  <div
                    id={answerId}
                    className={`grid overflow-hidden transition-all duration-300 ease-out ${
                      isOpen ? "mt-1 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="border-t border-white/10 pt-3">
                        {parsedAnswer.bullets.length ? (
                          <ul className="space-y-2 pl-5 text-sm leading-relaxed text-white/75 md:text-base">
                            {parsedAnswer.bullets.map((bullet) => (
                              <li key={`${item.id}-${bullet}`} className="list-disc">
                                {bullet}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div className="space-y-2.5">
                            {parsedAnswer.paragraphs.map((paragraph) => (
                              <p key={`${item.id}-${paragraph}`} className="text-sm leading-relaxed text-white/75 md:text-base">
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

            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-soft backdrop-blur-sm md:p-6">
              <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                <div className="space-y-2">
                  <h3 className="text-xl font-semibold tracking-tight text-foreground">Still have questions?</h3>
                  <p className="max-w-xl text-sm leading-relaxed text-white/70 md:text-base">
                    If you&apos;re evaluating CallPilot for your team, we&apos;ll answer fast and get you to a confident
                    yes/no.
                  </p>
                </div>

                <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={openModal}
                    className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    Ask a question
                  </button>
                  <a
                    href={DEMO_HREF}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-medium text-white/80 underline-offset-4 transition hover:text-foreground hover:underline"
                  >
                    Book a live demo
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isModalOpen ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 px-4 py-8"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0B1220] p-6 shadow-2xl">
            {!submitted ? (
              <>
                <div className="mb-5 space-y-1">
                  <h3 className="text-xl font-semibold tracking-tight text-foreground">Ask a question</h3>
                  <p className="text-sm text-white/70">We&apos;ll reply within 24 hours.</p>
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
                    <label htmlFor="faq-name" className="text-xs font-medium uppercase tracking-wide text-white/65">
                      Name (optional)
                    </label>
                    <input
                      id="faq-name"
                      type="text"
                      value={form.name}
                      onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                      className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-white/35 focus:border-white/25"
                      placeholder="Your name"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="faq-email" className="text-xs font-medium uppercase tracking-wide text-white/65">
                      Email
                    </label>
                    <input
                      id="faq-email"
                      type="email"
                      value={form.email}
                      onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                      className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-white/35 focus:border-white/25"
                      placeholder="you@company.com"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="faq-question" className="text-xs font-medium uppercase tracking-wide text-white/65">
                      Question
                    </label>
                    <textarea
                      id="faq-question"
                      value={form.question}
                      onChange={(event) => setForm((prev) => ({ ...prev, question: event.target.value }))}
                      className="min-h-[120px] w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-white/35 focus:border-white/25"
                      placeholder="Tell us what you want to know..."
                      required
                    />
                  </div>

                  <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-white/75 transition hover:border-white/25 hover:text-foreground"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!canSubmit}
                      className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Send
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="space-y-4">
                <h3 className="text-xl font-semibold tracking-tight text-foreground">Sent!</h3>
                <p className="text-sm leading-relaxed text-white/75">Thanks — we&apos;ll get back to you shortly.</p>
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-95"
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
