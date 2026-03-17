"use client"

import { useEffect, useRef, useState } from "react"
import { PhoneCall, UserCheck, AlertTriangle, MessageSquare } from "lucide-react"

const checklist = [
  {
    icon: PhoneCall,
    title: "Call forwarding",
    description: "Route your main line to CallPilot or use a dedicated number.",
  },
  {
    icon: UserCheck,
    title: "Greeting + business name",
    description: "Customize the greeting, questions, and name pronunciation.",
  },
  {
    icon: AlertTriangle,
    title: "Emergency criteria",
    description: "Define what counts as urgent and how to escalate.",
  },
  {
    icon: MessageSquare,
    title: "SMS summary format",
    description: "Choose the exact intake fields you want texted.",
  },
]

export function CaseStudy() {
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
    <section ref={sectionRef} className="relative py-24 lg:py-32">
      <div className="max-w-6xl mx-auto px-6 lg:px-8">
        <div
          className={`glass-card rounded-3xl p-8 lg:p-12 border-cyan-500/20 transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <div className="grid lg:grid-cols-[1fr_1fr] gap-10 items-center">
            <div>
              <div className="text-cyan-400 text-sm font-medium mb-4">Launch checklist</div>
              <h3 className="text-2xl lg:text-3xl font-semibold text-foreground leading-[1.2] mb-4">
                Configure CallPilot for your plumbing business.
              </h3>
              <p className="text-muted-foreground">
                A few quick decisions shape how the AI answers, triages, and hands off every call.
              </p>
            </div>

            <div className="grid gap-4">
              {checklist.map((item, index) => (
                <div
                  key={item.title}
                  className={`p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] transition-all duration-700 ${
                    isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                  }`}
                  style={{ transitionDelay: `${200 + index * 100}ms` }}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                      <item.icon className="w-5 h-5 text-cyan-400" />
                    </div>
                    <div>
                      <p className="text-base font-medium text-foreground">{item.title}</p>
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
