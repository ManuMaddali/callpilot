"use client"

import { useEffect, useRef, useState } from "react"
import { PhoneOff, AlertTriangle, Clipboard, ArrowRight, Phone, Clock, Zap, Shield } from "lucide-react"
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

const features = [
  { icon: Clock, text: "Answers in < 2 seconds, 24/7" },
  { icon: Zap, text: "Dispatch-ready handoff via SMS" },
  { icon: Shield, text: "Emergency detection built-in" },
  { icon: Phone, text: "Keep your existing number" },
]

export function ProblemSection() {
  const [isVisible, setIsVisible] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    setIsVisible(true)
  }, [])

  return (
    <section ref={sectionRef} className="min-h-screen flex items-center pt-28 pb-24 px-4 relative overflow-hidden">
      {/* Multi-layer animated gradient background */}
      <div className="absolute inset-0 -z-10">
        {/* Primary glow orbs */}
        <div className="absolute top-[15%] left-[20%] w-[500px] h-[500px] bg-primary/20 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-[15%] right-[15%] w-[400px] h-[400px] bg-primary/15 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: "1s" }} />
        <div className="absolute top-[50%] left-[50%] -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-primary/5 rounded-full blur-[150px]" />

        {/* Secondary accent orbs */}
        <div className="absolute top-[10%] right-[30%] w-[200px] h-[200px] bg-cyan-500/10 rounded-full blur-[80px] animate-pulse" style={{ animationDelay: "2s" }} />
        <div className="absolute bottom-[30%] left-[10%] w-[250px] h-[250px] bg-emerald-500/8 rounded-full blur-[90px] animate-pulse" style={{ animationDelay: "3s" }} />
      </div>

      {/* Animated grid pattern overlay */}
      <div
        className="absolute inset-0 -z-10 opacity-[0.04]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                           linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />

      {/* Radial gradient vignette for depth */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(0,0,0,0.3)_100%)]" />

      {/* Floating decorative elements */}
      <div className="absolute top-[20%] right-[8%] w-20 h-20 border border-primary/20 rounded-2xl rotate-12 animate-[spin_20s_linear_infinite] hidden lg:block" />
      <div className="absolute bottom-[25%] left-[5%] w-16 h-16 border border-primary/15 rounded-full animate-[spin_25s_linear_infinite_reverse] hidden lg:block" />
      <div className="absolute top-[60%] right-[12%] w-3 h-3 bg-primary/40 rounded-full animate-bounce hidden lg:block" style={{ animationDelay: "0.5s" }} />
      <div className="absolute top-[30%] left-[8%] w-2 h-2 bg-primary/30 rounded-full animate-bounce hidden lg:block" style={{ animationDelay: "1.5s" }} />
      <div className="absolute bottom-[40%] right-[25%] w-2 h-2 bg-cyan-400/30 rounded-full animate-bounce hidden lg:block" style={{ animationDelay: "2.5s" }} />

      <div className="max-w-6xl mx-auto w-full">
        {/* Section header */}
        <div className="text-center mb-12">
          {/* Badge */}
          <div
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-secondary/50 border border-primary/20 mb-8 transition-all duration-700 backdrop-blur-sm ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
            <span className="text-sm font-medium text-muted-foreground">Early access for plumbing teams</span>
          </div>

          <h1
            className={`text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold text-foreground text-balance leading-[1.1] transition-all duration-700 delay-100 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            Your phone is your
            <br />
            biggest{" "}
            <span className="relative inline-block">
              <span className="text-primary">revenue leak</span>
              {/* Animated underline accent */}
              <span className="absolute -bottom-2 left-0 w-full h-1 bg-gradient-to-r from-primary/80 via-primary to-primary/80 rounded-full" />
            </span>
          </h1>
          <p
            className={`mt-6 text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed transition-all duration-700 delay-200 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            Plumbers lose thousands every month to unanswered calls and incomplete intake.
            <span className="text-foreground font-medium"> CallPilot answers 24/7</span>, qualifies the job, flags emergencies, and sends you a dispatch-ready handoff in seconds.
          </p>
        </div>

        {/* Feature pills row */}
        <div
          className={`flex flex-wrap justify-center gap-3 mb-14 transition-all duration-700 delay-250 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          {features.map((feature, index) => (
            <div
              key={index}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-card/60 backdrop-blur-sm border border-border/60 text-sm hover:border-primary/40 transition-colors"
            >
              <feature.icon className="h-4 w-4 text-primary" />
              <span className="text-foreground/80">{feature.text}</span>
            </div>
          ))}
        </div>

        {/* Problem cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {problems.map((problem, index) => (
            <div
              key={index}
              className={`group relative bg-card/80 backdrop-blur-sm border border-border rounded-2xl p-6 transition-all duration-500 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1 ${
                isVisible
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-8"
              }`}
              style={{ transitionDelay: `${400 + index * 100}ms` }}
            >
              {/* Icon */}
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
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
          style={{ transitionDelay: "700ms" }}
        >
          <Button size="lg" className="group px-8 py-6 text-base font-semibold shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-shadow" asChild>
            <a href={DEMO_HREF} target="_blank" rel="noopener noreferrer">
              Book a live demo
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </a>
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="px-8 py-6 text-base font-semibold border-border hover:bg-secondary backdrop-blur-sm"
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
          style={{ transitionDelay: "800ms" }}
        >
          Invite-only beta. We onboard a few teams at a time.
        </p>
      </div>
    </section>
  )
}
