"use client"

import { useEffect, useRef, useState } from "react"
import { Shield, Zap, Clock, MessageSquare } from "lucide-react"

const badges = [
  { icon: Shield, text: "Emergency-ready" },
  { icon: Clock, text: "24/7 coverage" },
  { icon: Zap, text: "Instant response" },
  { icon: MessageSquare, text: "SMS handoff" },
]

export function TrustBadges() {
  const [isVisible, setIsVisible] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true)
      },
      { threshold: 0.2 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={sectionRef} className="relative py-12 lg:py-16">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-px bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent" />

      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex flex-wrap justify-center gap-3">
          {badges.map((badge, i) => (
            <div
              key={badge.text}
              className={`flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.02] border border-white/[0.06] text-sm text-muted-foreground transition-all duration-500 hover:border-cyan-500/20 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
              }`}
              style={{ transitionDelay: `${i * 60}ms` }}
            >
              <badge.icon className="w-4 h-4 text-cyan-400" />
              {badge.text}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
