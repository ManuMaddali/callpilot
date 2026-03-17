"use client"

import { useEffect, useRef, useState } from "react"
import { Phone, AlertTriangle, MessageSquare, Clock, UserCheck, BarChart3 } from "lucide-react"

const features = [
  {
    icon: Phone,
    title: "24/7 answering",
    description: "Never miss a call. AI picks up instantly, day or night.",
  },
  {
    icon: AlertTriangle,
    title: "Emergency detection",
    description: "Flags urgent calls like burst pipes for immediate attention.",
  },
  {
    icon: MessageSquare,
    title: "SMS summaries",
    description: "Get structured job details texted within seconds.",
  },
  {
    icon: UserCheck,
    title: "Lead qualification",
    description: "Captures name, address, issue, and urgency automatically.",
  },
  {
    icon: Clock,
    title: "After-hours coverage",
    description: "Your business stays open even when you're not.",
  },
  {
    icon: BarChart3,
    title: "Call analytics",
    description: "Track call volume, response times, and job types.",
  },
]

export function FeaturesSection() {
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
    <section ref={sectionRef} id="features" className="relative py-24 lg:py-32">
      <div className="relative max-w-7xl mx-auto px-6 lg:px-8">
        <div className="max-w-2xl mb-14">
          <h2
            className={`text-3xl lg:text-4xl font-semibold tracking-tight leading-[1.15] transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <span className="text-foreground">Built for plumbers,</span>
            <br />
            <span className="text-muted-foreground">not generic answering.</span>
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((feature, index) => (
            <div
              key={index}
              className={`group relative transition-all duration-500 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
              }`}
              style={{ transitionDelay: `${100 + index * 60}ms` }}
            >
              <div className="relative h-full p-5 rounded-xl glass-card glass-card-hover transition-all">
                <div className="flex items-start gap-4">
                  <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center flex-shrink-0 group-hover:bg-cyan-500/15 transition-all">
                    <feature.icon className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div>
                    <h3 className="text-base font-medium text-foreground mb-1">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
