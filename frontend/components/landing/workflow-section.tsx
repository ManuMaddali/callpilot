"use client"

import { useEffect, useRef, useState } from "react"
import { PhoneCall, MessagesSquare, AlertTriangle, Send } from "lucide-react"

const steps = [
  {
    icon: PhoneCall,
    title: "Call comes in",
    description: "Calls route instantly to CallPilot — 24/7 coverage with zero rings missed.",
  },
  {
    icon: MessagesSquare,
    title: "AI conversation",
    description: "Natural conversation captures job details with a calm, professional voice.",
  },
  {
    icon: AlertTriangle,
    title: "Urgency detected",
    description: "Emergencies are flagged immediately and prioritized for dispatch.",
  },
  {
    icon: Send,
    title: "SMS summary",
    description: "You get a structured summary with caller info, issue, and urgency.",
  },
]

export function WorkflowSection() {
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
    <section ref={sectionRef} id="workflow" className="relative py-24 lg:py-32">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-px bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent" />

      <div className="relative max-w-7xl mx-auto px-6 lg:px-8">
        <div className="max-w-2xl mb-14">
          <h2
            className={`text-3xl lg:text-4xl font-semibold tracking-tight leading-[1.15] transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <span className="text-foreground">From ring to SMS</span>
            <br />
            <span className="text-muted-foreground">in seconds.</span>
          </h2>
          <p
            className={`mt-4 text-muted-foreground transition-all duration-700 delay-100 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            CallPilot handles the full intake flow so you can focus on the jobs that matter most.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 relative">
          <div className="absolute top-7 left-0 right-0 h-px bg-white/[0.06] hidden lg:block" />
          {steps.map((step, index) => (
            <div
              key={index}
              className={`relative transition-all duration-700 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
              }`}
              style={{ transitionDelay: `${150 + index * 100}ms` }}
            >
              <div className="relative h-full p-6 rounded-xl glass-card glass-card-interactive">
                <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-5">
                  <step.icon className="w-5 h-5 text-cyan-400" />
                </div>
                <h3 className="text-lg font-medium text-foreground mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{step.description}</p>

                <div className="absolute -top-3 left-6 w-6 h-6 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-[10px] font-medium text-cyan-400">
                  {index + 1}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
