"use client"

import { useEffect, useRef, useState } from "react"
import { Phone, Clock, Zap, MessageSquare } from "lucide-react"

const stats = [
  {
    icon: Phone,
    value: "24/7",
    label: "Coverage window",
  },
  {
    icon: Zap,
    value: "Emergency-ready",
    label: "Triage logic",
  },
  {
    icon: MessageSquare,
    value: "SMS",
    label: "Summary handoff",
  },
  {
    icon: Clock,
    value: "Real-time",
    label: "Response flow",
  },
]

export function LiveStats() {
  const sectionRef = useRef<HTMLElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), { threshold: 0.3 })
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={sectionRef} className="relative py-16 lg:py-20 border-y border-white/[0.04]">
      <div className="max-w-6xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className={`text-center transition-all duration-700 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
              }`}
              style={{ transitionDelay: `${index * 100}ms` }}
            >
              <div className="flex justify-center mb-4">
                <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                  <stat.icon className="w-5 h-5 text-cyan-400" />
                </div>
              </div>
              <div className="text-2xl lg:text-3xl font-semibold text-foreground mb-1">{stat.value}</div>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
