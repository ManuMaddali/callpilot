"use client"

import { useEffect, useRef, useState } from "react"
import { PhoneMissed, Clock, FileQuestion } from "lucide-react"

const problems = [
  {
    icon: PhoneMissed,
    title: "Missed calls = lost jobs",
    description: "Customers call the first plumber who answers. Every ring you miss is revenue walking away.",
    stat: 47,
    statSuffix: "%",
    statLabel: "of calls go unanswered",
  },
  {
    icon: Clock,
    title: "Emergencies hit voicemail",
    description: "Burst pipes and flooding need instant response. Voicemail doesn't cut it at 2am.",
    stat: 3,
    statSuffix: "min",
    statLabel: "avg customer patience",
  },
  {
    icon: FileQuestion,
    title: "Incomplete intake",
    description: "No address, no urgency, no job. Your team wastes hours chasing basic details.",
    stat: 2,
    statSuffix: "hrs",
    statLabel: "wasted daily",
  },
]

function AnimatedCounter({
  value,
  suffix,
  isVisible,
}: {
  value: number
  suffix: string
  isVisible: boolean
}) {
  const [count, setCount] = useState(0)
  const countRef = useRef(0)
  const startTimeRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isVisible) return

    const duration = 1500
    const startValue = 0

    const animate = (timestamp: number) => {
      if (!startTimeRef.current) startTimeRef.current = timestamp
      const progress = Math.min((timestamp - startTimeRef.current) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const currentValue = Math.floor(startValue + (value - startValue) * eased)

      if (currentValue !== countRef.current) {
        countRef.current = currentValue
        setCount(currentValue)
      }

      if (progress < 1) {
        requestAnimationFrame(animate)
      } else {
        setCount(value)
      }
    }

    requestAnimationFrame(animate)

    return () => {
      startTimeRef.current = null
    }
  }, [isVisible, value])

  return (
    <span className="tabular-nums">
      {count}
      <span className="text-lg font-normal text-muted-foreground ml-0.5">{suffix}</span>
    </span>
  )
}

export function ProblemSection() {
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
    <section ref={sectionRef} id="product" className="relative py-24 lg:py-32">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-px bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent" />

      <div className="relative max-w-7xl mx-auto px-6 lg:px-8">
        <h2
          className={`text-3xl lg:text-4xl font-semibold tracking-tight leading-[1.15] max-w-2xl mb-14 transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          <span className="text-foreground">Plumbing calls are lost</span>
          <br />
          <span className="text-muted-foreground">in the moments that matter most.</span>
        </h2>

        <div className="grid md:grid-cols-3 gap-4">
          {problems.map((problem, index) => (
            <div
              key={index}
              className={`group relative transition-all duration-500 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
              }`}
              style={{ transitionDelay: `${150 + index * 100}ms` }}
            >
              <div className="relative h-full p-6 rounded-xl glass-card glass-card-interactive transition-all">
                <div className="w-10 h-10 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4 group-hover:border-red-500/30 group-hover:bg-red-500/5 transition-all duration-300">
                  <problem.icon className="w-5 h-5 text-muted-foreground group-hover:text-red-400 transition-colors duration-300" />
                </div>

                <h3 className="text-lg font-medium text-foreground mb-2">{problem.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed mb-5">{problem.description}</p>

                <div className="pt-4 border-t border-white/[0.04]">
                  <div className="text-3xl font-semibold text-foreground">
                    <AnimatedCounter value={problem.stat} suffix={problem.statSuffix} isVisible={isVisible} />
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">{problem.statLabel}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
