"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Sparkles } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CALENDLY_URL } from "@/components/landing/links"

const features = [
  "24/7 AI call answering",
  "Emergency detection & triage",
  "SMS summaries to your phone",
  "Custom business settings",
  "Call transcripts & analytics",
  "Integrations support",
  "No contracts, cancel anytime",
]

export function PricingSection() {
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
    <section ref={sectionRef} id="pricing" className="relative py-24 lg:py-32">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-px bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent" />

      <div className="relative max-w-5xl mx-auto px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2
            className={`text-3xl lg:text-4xl xl:text-5xl font-semibold tracking-tight leading-[1.15] transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
          >
            <span className="text-foreground">Simple pricing.</span>
            <br />
            <span className="text-muted-foreground">No surprises.</span>
          </h2>
        </div>

        <div
          className={`max-w-xl mx-auto transition-all duration-700 delay-100 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <div className="glass-card rounded-3xl p-8 lg:p-10 border-cyan-500/20 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-3xl" />

            <div className="relative">
              <div className="flex items-center gap-2 text-cyan-400 mb-4">
                <Sparkles className="w-4 h-4" />
                <span className="text-sm font-medium">Most popular</span>
              </div>

              <div className="mb-6">
                <p className="text-lg font-medium text-foreground">CallPilot Pro</p>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-5xl font-bold text-foreground">$159</span>
                  <span className="text-muted-foreground">/month</span>
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  Includes 500 call minutes. $0.35/min after.
                </p>
              </div>

              <a
                href={CALENDLY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "w-full h-12 bg-cyan-500 hover:bg-cyan-400 text-[#06080d] font-medium rounded-full btn-glow mb-8"
                )}
              >
                Start free trial
              </a>

              <div className="space-y-3">
                {features.map((feature, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className="w-5 h-5 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center flex-shrink-0">
                      <Check className="w-3 h-3 text-cyan-400" />
                    </div>
                    <span className="text-sm text-muted-foreground">{feature}</span>
                  </div>
                ))}
              </div>

              <p className="text-xs text-muted-foreground mt-8 text-center">
                No credit card required to start. Cancel anytime.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
