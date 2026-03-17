"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"

const faqs = [
  {
    question: "How does CallPilot know it's an emergency?",
    answer:
      "CallPilot uses advanced AI to analyze keywords, tone, and context in real-time. Phrases like 'flooding,' 'burst pipe,' 'no water,' or 'gas smell' trigger emergency protocols. We also detect urgency in the caller's voice patterns.",
  },
  {
    question: "Can I customize what the AI says?",
    answer:
      "Absolutely. You can customize the greeting, questions asked, business name pronunciation, and how your AI handles different scenarios. Most customers start with our plumber-optimized defaults and tweak from there.",
  },
  {
    question: "What happens if the AI can't help a caller?",
    answer:
      "If a caller has a complex request or explicitly asks for a human, CallPilot offers to take a message or transfer to your personal line (during business hours). You control the fallback behavior.",
  },
  {
    question: "How quickly do I get notified of new calls?",
    answer:
      "SMS summaries are delivered within 10 seconds of the call ending. Emergency calls trigger instant push notifications if you have our mobile app installed.",
  },
  {
    question: "Do callers know they're talking to an AI?",
    answer:
      "We're transparent by default—our AI introduces itself as your automated assistant. However, the experience is so natural that most callers don't mind. You can adjust the disclosure language.",
  },
  {
    question: "What if I already have a phone system?",
    answer:
      "CallPilot works with any existing phone system. We provide a dedicated number that can forward to your line, or you can set up conditional forwarding from your existing number.",
  },
]

function FAQItem({
  question,
  answer,
  isOpen,
  onToggle,
  index,
  isVisible,
}: {
  question: string
  answer: string
  isOpen: boolean
  onToggle: () => void
  index: number
  isVisible: boolean
}) {
  return (
    <div
      className={`border-b border-white/[0.04] last:border-0 transition-all duration-500 ${
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
      }`}
      style={{ transitionDelay: `${100 + index * 60}ms` }}
    >
      <button onClick={onToggle} className="w-full flex items-center justify-between py-5 text-left group">
        <span className="text-base font-medium text-foreground pr-8 group-hover:text-cyan-400 transition-colors">
          {question}
        </span>
        <ChevronDown
          className={`w-5 h-5 text-muted-foreground flex-shrink-0 transition-transform duration-300 ${
            isOpen ? "rotate-180 text-cyan-400" : ""
          }`}
        />
      </button>
      <div className={`overflow-hidden transition-all duration-300 ease-out ${isOpen ? "max-h-48 pb-5" : "max-h-0"}`}>
        <p className="text-sm text-muted-foreground leading-relaxed pr-12">{answer}</p>
      </div>
    </div>
  )
}

export function FAQSection() {
  const [isVisible, setIsVisible] = useState(false)
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true)
      },
      { threshold: 0.1 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={sectionRef} id="faq" className="relative py-24 lg:py-32">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-px bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent" />

      <div className="relative max-w-3xl mx-auto px-6 lg:px-8">
        <h2
          className={`text-3xl lg:text-4xl font-semibold tracking-tight text-center mb-12 transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          <span className="text-foreground">Questions? </span>
          <span className="text-muted-foreground">We&apos;ve got answers.</span>
        </h2>

        <div
          className={`glass-card rounded-2xl p-6 lg:p-8 transition-all duration-700 delay-100 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          {faqs.map((faq, index) => (
            <FAQItem
              key={index}
              question={faq.question}
              answer={faq.answer}
              isOpen={openIndex === index}
              onToggle={() => setOpenIndex(openIndex === index ? null : index)}
              index={index}
              isVisible={isVisible}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
