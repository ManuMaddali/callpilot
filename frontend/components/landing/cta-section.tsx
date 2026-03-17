"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowRight } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CALENDLY_URL } from "@/components/landing/links"

export function CTASection() {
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
          className={`relative overflow-hidden rounded-3xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl px-8 py-16 text-center transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute -top-20 left-1/2 h-[300px] w-[500px] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[120px]" />
          </div>

          <div className="relative">
            <h2 className="text-3xl lg:text-4xl font-semibold tracking-tight text-foreground mb-4 text-balance">
              Ready to stop losing plumbing jobs?
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto mb-8">
              Join hundreds of plumbing businesses using CallPilot to capture every call and win more jobs.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href={CALENDLY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 px-7 bg-cyan-500 hover:bg-cyan-400 text-[#06080d] font-medium rounded-full btn-glow"
                )}
              >
                Start free trial
                <ArrowRight className="ml-2 w-4 h-4" />
              </a>
              <a
                href={CALENDLY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-12 px-7 border-white/10 bg-white/[0.02] hover:bg-white/[0.05] text-foreground rounded-full"
                )}
              >
                Book a demo
              </a>
            </div>
            <p className="text-xs text-muted-foreground mt-6">No credit card required. Cancel anytime.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
