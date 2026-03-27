"use client"

import { useEffect, useRef, useState } from "react"

type Integration = {
  name: string
  description: string
  logoSrc?: string
  logoAlt?: string
}

const integrations: Integration[] = [
  { name: "Twilio", description: "Voice & SMS" },
  { name: "ElevenLabs", description: "Voice AI", logoSrc: "/brand/elevenlabs-logo.svg", logoAlt: "ElevenLabs logo" },
  { name: "ServiceTitan", description: "Dispatch" },
  { name: "Housecall Pro", description: "Scheduling" },
  { name: "Jobber", description: "CRM" },
  { name: "QuickBooks", description: "Invoicing" },
  { name: "Google Calendar", description: "Scheduling" },
]

function IntegrationLogo({ integration, index }: { integration: Integration; index: number }) {
  const { name, logoSrc, logoAlt } = integration
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)

  return (
    <div
      className="w-12 h-12 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center text-sm font-medium text-muted-foreground group-hover:border-cyan-500/20 group-hover:bg-cyan-500/5 group-hover:text-cyan-400 transition-all duration-300"
      style={{ animationDelay: `${index * 100}ms` }}
    >
      {logoSrc ? (
        <img src={logoSrc} alt={logoAlt ?? `${name} logo`} className="h-6 w-auto object-contain opacity-90" />
      ) : (
        initials
      )}
    </div>
  )
}

export function IntegrationsSection() {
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
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-px bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent" />

      <div className="relative max-w-7xl mx-auto px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2
            className={`text-3xl lg:text-4xl font-semibold tracking-tight transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <span className="text-foreground">Works with your </span>
            <span className="text-muted-foreground">existing tools.</span>
          </h2>
          <p
            className={`mt-4 text-muted-foreground transition-all duration-700 delay-100 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            CallPilot integrates seamlessly with the software you already use.
          </p>
        </div>

        <div
          className={`flex flex-wrap justify-center gap-4 transition-all duration-700 delay-200 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          {integrations.map((integration, index) => (
            <div
              key={integration.name}
              className={`group flex items-center gap-3 px-4 py-3 rounded-xl glass-card hover:border-cyan-500/20 transition-all duration-500 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
              }`}
              style={{ transitionDelay: `${200 + index * 60}ms` }}
            >
              <IntegrationLogo integration={integration} index={index} />
              <div>
                <div className="text-sm font-medium text-foreground group-hover:text-cyan-400 transition-colors">
                  {integration.name}
                </div>
                <div className="text-xs text-muted-foreground">{integration.description}</div>
              </div>
            </div>
          ))}
        </div>

        <p
          className={`text-center text-sm text-muted-foreground mt-8 transition-all duration-700 delay-500 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          More integrations coming soon. Request yours during onboarding.
        </p>
      </div>
    </section>
  )
}
