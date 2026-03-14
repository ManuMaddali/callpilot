"use client"

import { useState } from "react"
import { ChevronDown, MessageCircleQuestion } from "lucide-react"

const faqs = [
  {
    question: "What happens when someone calls after hours?",
    answer:
      "CallPilot answers immediately, 24/7. It greets the caller professionally, collects their issue, address, and urgency level, then sends you a dispatch-ready summary via SMS and email. You never miss a lead, even at 2 AM.",
  },
  {
    question: "How does the AI handle real emergencies like burst pipes or gas leaks?",
    answer:
      "Our AI is trained to detect emergency keywords and urgency signals. When it identifies an emergency, it immediately flags the call as high-priority and sends you an urgent notification so you can dispatch quickly.",
  },
  {
    question: "Will callers know they're talking to an AI?",
    answer:
      "The AI identifies itself naturally at the start of the call. Most callers appreciate the immediate response and professional intake process. They get helped faster than waiting for voicemail.",
  },
  {
    question: "Do I need to change my business phone number?",
    answer:
      "No. You keep your existing number. Simply set up call forwarding to route calls to CallPilot when you're unavailable. Setup takes about 5 minutes.",
  },
  {
    question: "How long does it take to set up?",
    answer:
      "Most plumbing teams are live within an hour. Connect your number, configure your preferences (hours, test mode), and you're ready to capture calls.",
  },
  {
    question: "What if the AI captures something wrong or misunderstands the caller?",
    answer:
      "Every call is recorded and transcribed. You can review the full conversation in your dashboard. The AI also asks clarifying questions to ensure accuracy before ending the call.",
  },
  {
    question: "Is this worth it for a small plumbing operation?",
    answer:
      "Absolutely. Even a single recovered emergency job ($800+) pays for months of service. Most small teams see ROI in their first week from calls they would have otherwise missed.",
  },
  {
    question: "Can I pause or cancel anytime?",
    answer:
      "Yes. You have full control. Pause the service during slow periods, use test mode to try it out, or cancel anytime with no long-term contracts.",
  },
]

export function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section className="py-24 px-4 relative">
      {/* Background elements */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute top-1/4 -left-32 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 -right-32 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="max-w-4xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground text-balance">
            Common questions from plumbing teams
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Everything you need to know before getting started
          </p>
        </div>

        {/* FAQ Grid */}
        <div className="space-y-4">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index
            return (
              <div
                key={index}
                className={`group relative transition-all duration-300 ${
                  isOpen ? "z-10" : "z-0"
                }`}
              >
                {/* Card with 3D depth effect */}
                <div
                  className={`relative rounded-2xl transition-all duration-300 ${
                    isOpen
                      ? "bg-card shadow-2xl shadow-primary/10"
                      : "bg-card/50 hover:bg-card"
                  }`}
                >
                  {/* Gradient border effect */}
                  <div
                    className={`absolute inset-0 rounded-2xl transition-opacity duration-300 ${
                      isOpen ? "opacity-100" : "opacity-0 group-hover:opacity-50"
                    }`}
                    style={{
                      background:
                        "linear-gradient(135deg, rgba(45,212,191,0.3) 0%, transparent 50%, rgba(45,212,191,0.1) 100%)",
                      padding: "1px",
                    }}
                  >
                    <div className="absolute inset-[1px] rounded-2xl bg-card" />
                  </div>

                  {/* Inner glow when open */}
                  {isOpen && (
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary/5 via-transparent to-primary/5" />
                  )}

                  {/* Content */}
                  <div className="relative">
                    <button
                      onClick={() => setOpenIndex(isOpen ? null : index)}
                      className="w-full text-left p-6 flex items-start gap-4"
                    >
                      {/* Icon */}
                      <div
                        className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 ${
                          isOpen
                            ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                            : "bg-secondary text-muted-foreground group-hover:bg-primary/20 group-hover:text-primary"
                        }`}
                      >
                        <MessageCircleQuestion className="w-5 h-5" />
                      </div>

                      {/* Question */}
                      <div className="flex-1 pt-1.5">
                        <h3
                          className={`text-lg font-semibold transition-colors duration-300 ${
                            isOpen ? "text-foreground" : "text-foreground/80 group-hover:text-foreground"
                          }`}
                        >
                          {faq.question}
                        </h3>
                      </div>

                      {/* Chevron */}
                      <div
                        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 ${
                          isOpen
                            ? "bg-primary/20 rotate-180"
                            : "bg-secondary group-hover:bg-primary/10"
                        }`}
                      >
                        <ChevronDown
                          className={`w-5 h-5 transition-colors duration-300 ${
                            isOpen ? "text-primary" : "text-muted-foreground"
                          }`}
                        />
                      </div>
                    </button>

                    {/* Answer with animation */}
                    <div
                      className={`overflow-hidden transition-all duration-300 ease-out ${
                        isOpen ? "max-h-48 opacity-100" : "max-h-0 opacity-0"
                      }`}
                    >
                      <div className="px-6 pb-6 pl-20">
                        <p className="text-muted-foreground leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Shadow layer for 3D effect */}
                <div
                  className={`absolute inset-0 -z-10 rounded-2xl transition-all duration-300 ${
                    isOpen
                      ? "translate-y-1 bg-primary/10 blur-sm"
                      : "translate-y-0.5 bg-black/20 blur-sm"
                  }`}
                />
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
