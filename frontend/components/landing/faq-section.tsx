"use client"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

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
  return (
    <section className="py-24 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16">
          <span className="inline-block text-sm text-primary font-medium mb-4">
            FAQ
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground text-balance">
            Common questions from plumbing teams
          </h2>
        </div>

        {/* Accordion */}
        <Accordion type="single" collapsible className="space-y-4">
          {faqs.map((faq, index) => (
            <AccordionItem
              key={index}
              value={`item-${index}`}
              className="bg-card border border-border rounded-xl px-6 data-[state=open]:border-primary/50 transition-colors"
            >
              <AccordionTrigger className="text-left text-foreground hover:text-primary py-6 [&[data-state=open]>svg]:text-primary">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground pb-6">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}
