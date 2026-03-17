"use client"

import { useEffect, useRef, useState } from "react"
import { ShieldCheck, Lock, Server, Scale } from "lucide-react"

const badges = [
  {
    icon: ShieldCheck,
    title: "SOC 2",
    description: "Certified security controls",
  },
  {
    icon: Lock,
    title: "End-to-end encryption",
    description: "TLS + at-rest encryption",
  },
  {
    icon: Server,
    title: "99.9% uptime",
    description: "Redundant infrastructure",
  },
  {
    icon: Scale,
    title: "TCPA compliant",
    description: "Built for phone regulations",
  },
]

export function SecurityBadges() {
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
    <section ref={sectionRef} className="relative py-16 lg:py-20 border-y border-white/[0.04]">
      <div className="max-w-6xl mx-auto px-6 lg:px-8">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {badges.map((badge, index) => (
            <div
              key={badge.title}
              className={`flex items-center gap-3 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] transition-all duration-700 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
              }`}
              style={{ transitionDelay: `${index * 100}ms` }}
            >
              <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                <badge.icon className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{badge.title}</p>
                <p className="text-xs text-muted-foreground">{badge.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
