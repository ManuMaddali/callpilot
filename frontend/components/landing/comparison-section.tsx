"use client"

import { useEffect, useRef, useState } from "react"
import { Check, X } from "lucide-react"

const comparisons = [
  {
    title: "CallPilot",
    highlight: true,
    items: [
      { text: "Answers every call 24/7", included: true },
      { text: "Detects plumbing emergencies", included: true },
      { text: "Instant SMS summaries", included: true },
      { text: "Customizable scripts", included: true },
      { text: "Integrations with your tools", included: true },
    ],
  },
  {
    title: "Voicemail",
    highlight: false,
    items: [
      { text: "Answers every call 24/7", included: false },
      { text: "Detects plumbing emergencies", included: false },
      { text: "Instant SMS summaries", included: false },
      { text: "Customizable scripts", included: false },
      { text: "Integrations with your tools", included: false },
    ],
  },
  {
    title: "Answering service",
    highlight: false,
    items: [
      { text: "Answers every call 24/7", included: true },
      { text: "Detects plumbing emergencies", included: false },
      { text: "Instant SMS summaries", included: false },
      { text: "Customizable scripts", included: false },
      { text: "Integrations with your tools", included: false },
    ],
  },
]

export function ComparisonSection() {
  const [isVisible, setIsVisible] = useState(false)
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
    <section ref={sectionRef} id="compare" className="relative py-24 lg:py-32">
      <div className="max-w-6xl mx-auto px-6 lg:px-8">
        <div className="max-w-2xl mb-14">
          <h2
            className={`text-3xl lg:text-4xl font-semibold tracking-tight leading-[1.15] transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <span className="text-foreground">Compare your options.</span>
            <br />
            <span className="text-muted-foreground">CallPilot is purpose-built for plumbers.</span>
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {comparisons.map((plan, index) => (
            <div
              key={plan.title}
              className={`relative transition-all duration-700 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
              }`}
              style={{ transitionDelay: `${150 + index * 100}ms` }}
            >
              <div
                className={`h-full rounded-2xl p-6 border ${
                  plan.highlight
                    ? "border-cyan-500/25 bg-cyan-500/5 shadow-[0_0_40px_rgba(34,211,238,0.1)]"
                    : "border-white/[0.06] bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-medium text-foreground">{plan.title}</h3>
                  {plan.highlight && (
                    <span className="text-xs text-cyan-400 font-medium px-2 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20">
                      Best fit
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {plan.items.map((item) => (
                    <div key={item.text} className="flex items-center gap-3">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center ${
                          item.included ? "bg-cyan-500/15 text-cyan-400" : "bg-white/5 text-muted-foreground/60"
                        }`}
                      >
                        {item.included ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                      </div>
                      <span className="text-sm text-muted-foreground">{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
