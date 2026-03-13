"use client"

import { useEffect, useRef, useState } from "react"
import { PhoneOff, AlertTriangle, Clipboard } from "lucide-react"

const problems = [
  {
    icon: PhoneOff,
    title: "Missed after-hours calls",
    description:
      "62% of plumbing calls come outside business hours. Voicemail does not book jobs. Callers move to the next listing.",
    stat: "62%",
    statLabel: "of calls after hours",
  },
  {
    icon: AlertTriangle,
    title: "Lost emergency jobs",
    description:
      "Urgent leak and burst-pipe calls are high-value. If you cannot answer in seconds, that job goes to a competitor.",
    stat: "$800+",
    statLabel: "avg emergency job value",
  },
  {
    icon: Clipboard,
    title: "Dispatch chaos",
    description:
      "Without proper intake (name, address, issue, urgency), your team wastes time on callbacks and missed details.",
    stat: "3×",
    statLabel: "more callbacks without intake",
  },
]

export function ProblemSection() {
  const [isVisible, setIsVisible] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
        }
      },
      { threshold: 0.1 }
    )

    if (sectionRef.current) {
      observer.observe(sectionRef.current)
    }

    return () => observer.disconnect()
  }, [])

  return (
    <section ref={sectionRef} className="py-24 px-4 relative">
      {/* Background accent */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/2 left-0 w-1/3 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
        <div className="absolute top-1/2 right-0 w-1/3 h-px bg-gradient-to-l from-transparent via-primary/20 to-transparent" />
      </div>

      <div className="max-w-6xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16">
          <span className="inline-block text-sm text-primary font-medium mb-4">
            The problem
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground text-balance">
            Your phone is your biggest{" "}
            <span className="text-primary">revenue leak</span>
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Plumbers lose thousands/month to unanswered calls + incomplete intake.
          </p>
        </div>

        {/* Problem cards */}
        <div className="grid md:grid-cols-3 gap-6">
          {problems.map((problem, index) => (
            <div
              key={index}
              className={`group relative bg-card border border-border rounded-2xl p-6 transition-all duration-500 hover:border-primary/50 ${
                isVisible
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-8"
              }`}
              style={{ transitionDelay: `${index * 100}ms` }}
            >
              {/* Icon */}
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                <problem.icon className="h-6 w-6 text-primary" />
              </div>

              {/* Content */}
              <h3 className="text-xl font-semibold text-foreground mb-2">
                {problem.title}
              </h3>
              <p className="text-muted-foreground text-sm mb-6">
                {problem.description}
              </p>

              {/* Stat */}
              <div className="pt-4 border-t border-border">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-primary">
                    {problem.stat}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {problem.statLabel}
                  </span>
                </div>
              </div>

              {/* Hover glow */}
              <div className="absolute inset-0 -z-10 bg-primary/5 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
