"use client"

import { useEffect, useRef, useState } from "react"
import { PhoneOff, AlertTriangle, Clipboard, ArrowRight } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"

const DEMO_HREF = "https://calendly.com/manumaddali1999/30min"
const INVITE_HREF = "/login?next=/plumbers/setup&message=invite_required"

const problems = [
  {
    icon: PhoneOff,
    title: "Missed after-hours calls",
    description:
      "62% of plumbing calls come outside business hours. Voicemail does not book jobs. Callers move to the next listing.",
    stat: "62%",
    statLabel: "of calls after hours",
  },
  {
    icon: AlertTriangle,
    title: "Lost emergency jobs",
    description:
      "Urgent leak and burst-pipe calls are high-value. If you cannot answer in seconds, that job goes to a competitor.",
    stat: "$800+",
    statLabel: "avg emergency job value",
  },
  {
    icon: Clipboard,
    title: "Dispatch chaos",
    description:
      "Without proper intake (name, address, issue, urgency), your team wastes time on callbacks and missed details.",
    stat: "3x",
    statLabel: "more callbacks without intake",
  },
]

export function ProblemSection() {
  const [isVisible, setIsVisible] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    setIsVisible(true)
  }, [])

  return (
    <section ref={sectionRef} className="min-h-screen flex items-center py-24 px-4 relative">
      {/* Animated gradient background */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-primary/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl" />
      </div>

      {/* Grid pattern overlay */}
      <div
        className="absolute inset-0 -z-10 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                           linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />

      <div className="max-w-6xl mx-auto w-full">
        {/* Section header */}
        <div className="text-center mb-16">
          {/* Badge */}
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/50 border border-border mb-8 transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
            <span className="text-sm text-muted-foreground">Early access for plumbing teams</span>
          </div>

          <h1
            className={`text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-foreground text-balance transition-all duration-700 delay-100 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            Your phone is your biggest{" "}
            <span className="text-primary">revenue leak</span>
          </h1>
          <p
            className={`mt-4 text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto transition-all duration-700 delay-200 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            Plumbers lose thousands/month to unanswered calls + incomplete intake.
          </p>
        </div>

        {/* Problem cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {problems.map((problem, index) => (
            <div
              key={index}
              className={`group relative bg-card border border-border rounded-2xl p-6 transition-all duration-500 hover:border-primary/50 ${
                isVisible
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-8"
              }`}
              style={{ transitionDelay: `${300 + index * 100}ms` }}
            >
              {/* Icon */}
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                <problem.icon className="h-6 w-6 text-primary" />
              </div>

              {/* Content */}
              <h3 className="text-xl font-semibold text-foreground mb-2">
                {problem.title}
              </h3>
              <p className="text-muted-foreground text-sm mb-6">
                {problem.description}
              </p>

              {/* Stat */}
              <div className="pt-4 border-t border-border">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-primary">
                    {problem.stat}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {problem.statLabel}
                  </span>
                </div>
              </div>

              {/* Hover glow */}
              <div className="absolute inset-0 -z-10 bg-primary/5 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          ))}
        </div>

        {/* CTA Buttons */}
        <div
          className={`flex flex-col sm:flex-row items-center justify-center gap-4 transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
          style={{ transitionDelay: "600ms" }}
        >
          <Button size="lg" className="group px-8 py-6 text-base font-semibold" asChild>
            <a href={DEMO_HREF} target="_blank" rel="noopener noreferrer">
              Book a live demo
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </a>
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="px-8 py-6 text-base font-semibold border-border hover:bg-secondary"
            asChild
          >
            <Link href={INVITE_HREF}>I have an invite</Link>
          </Button>
        </div>

        {/* Social proof */}
        <p
          className={`text-center mt-6 text-sm text-muted-foreground transition-all duration-700 ${
            isVisible ? "opacity-100" : "opacity-0"
          }`}
          style={{ transitionDelay: "700ms" }}
        >
          Invite-only beta. We onboard a few teams at a time.
        </p>
      </div>
    </section>
  )
}
