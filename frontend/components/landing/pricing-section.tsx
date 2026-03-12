"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Check, ArrowRight, Sparkles } from "lucide-react"
import { BRAND_PRODUCT } from "@/lib/brand"

const features = [
  "Activation controls (paused/test/active)",
  "Call review workspace",
  "Structured intake + summary",
  "Emergency detection",
  "24/7 call answering",
]

export function PricingSection() {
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
    <section ref={sectionRef} className="py-24 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16">
          <span className="inline-block text-sm text-primary font-medium mb-4">
            Pricing
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground text-balance">
            One plan. Everything included.
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            One recovered job pays for the month.
          </p>
        </div>

        {/* Pricing card */}
        <div
          className={`relative transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          {/* Glow effect */}
          <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-3xl" />

          <div className="relative bg-card border-2 border-primary/50 rounded-3xl p-8 sm:p-10">
            {/* Badge */}
            <div className="absolute -top-4 left-1/2 -translate-x-1/2">
              <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary text-primary-foreground text-sm font-medium">
                <Sparkles className="h-4 w-4" />
                Most popular
              </span>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-start gap-8 lg:gap-12">
              {/* Left: Plan info */}
              <div className="flex-1">
                <h3 className="text-2xl font-bold text-foreground mb-2">
                  {BRAND_PRODUCT}
                </h3>
                <p className="text-muted-foreground mb-6">
                  Everything you need to capture calls and dispatch faster.
                </p>

                <div className="flex items-baseline gap-1 mb-2">
                  <span className="text-5xl font-bold text-foreground">$159</span>
                  <span className="text-muted-foreground">/month</span>
                </div>
                <p className="text-sm text-muted-foreground mb-8">
                  Includes 500 call minutes/month, then $0.35/min overage.
                </p>

                {/* CTA buttons */}
                <div className="flex flex-col sm:flex-row gap-4">
                  <Button size="lg" className="group gap-2" asChild>
                    <a href="https://calendly.com/manumaddali1999/30min" target="_blank" rel="noopener noreferrer">
                      Book a live demo
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </a>
                  </Button>
                  <Button variant="outline" size="lg" asChild>
                    <Link href="/login?next=/plumbers/setup&message=invite_required">
                      I have an invite
                    </Link>
                  </Button>
                </div>

                <p className="text-xs text-muted-foreground mt-4">
                  No credit card required. Cancel anytime.
                </p>
              </div>

              {/* Right: Features */}
              <div className="flex-1 space-y-4">
                {features.map((feature, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 p-3 rounded-xl bg-secondary/50"
                  >
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                      <Check className="h-4 w-4 text-primary" />
                    </div>
                    <span className="text-foreground">{feature}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer notes */}
            <div className="mt-8 pt-8 border-t border-border flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between text-sm text-muted-foreground">
              <span>SMS handoff & analytics rolling out next.</span>
              <span className="text-primary font-medium">
                Early partner pricing available for first 20 plumbing businesses.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
