"use client"

import { useState, useEffect, useRef } from "react"
import { Calculator, DollarSign, TrendingUp } from "lucide-react"
import { Slider } from "@/components/ui/slider"

export function ROICalculator() {
  const [missedCalls, setMissedCalls] = useState([15])
  const [avgJobValue, setAvgJobValue] = useState([350])
  const [conversionRate, setConversionRate] = useState([30])
  const [isVisible, setIsVisible] = useState(false)
  const [animatedRevenue, setAnimatedRevenue] = useState(0)
  const sectionRef = useRef<HTMLElement>(null)

  const monthlyMissedRevenue = Math.round(missedCalls[0] * 4 * avgJobValue[0] * (conversionRate[0] / 100))
  const yearlyMissedRevenue = monthlyMissedRevenue * 12
  const roi = Math.round((yearlyMissedRevenue / (159 * 12)) * 100)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), { threshold: 0.2 })
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!isVisible) return
    const target = yearlyMissedRevenue
    const duration = 1000
    const steps = 60
    const increment = target / steps
    let current = 0
    const timer = setInterval(() => {
      current += increment
      if (current >= target) {
        setAnimatedRevenue(target)
        clearInterval(timer)
      } else {
        setAnimatedRevenue(Math.round(current))
      }
    }, duration / steps)
    return () => clearInterval(timer)
  }, [yearlyMissedRevenue, isVisible])

  return (
    <section ref={sectionRef} className="relative py-24 lg:py-32">
      <div className="max-w-6xl mx-auto px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2
            className={`text-3xl lg:text-4xl xl:text-5xl font-semibold tracking-tight leading-[1.15] transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
          >
            <span className="text-foreground">How much are missed calls</span>
            <br />
            <span className="gradient-text">costing you?</span>
          </h2>
        </div>

        <div
          className={`grid lg:grid-cols-2 gap-8 lg:gap-12 transition-all duration-700 delay-200 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <div className="glass-card rounded-2xl p-8">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                <Calculator className="w-5 h-5 text-cyan-400" />
              </div>
              <h3 className="text-lg font-medium text-foreground">Calculate your losses</h3>
            </div>

            <div className="space-y-8">
              <div>
                <div className="flex justify-between mb-3">
                  <label className="text-sm text-muted-foreground">Missed calls per week</label>
                  <span className="text-sm font-mono text-cyan-400">{missedCalls[0]} calls</span>
                </div>
                <Slider
                  value={missedCalls}
                  onValueChange={setMissedCalls}
                  min={1}
                  max={50}
                  step={1}
                  className="[&_[role=slider]]:bg-cyan-400 [&_[role=slider]]:border-cyan-400 [&_.relative]:bg-white/10 [&_[data-orientation=horizontal]>div]:bg-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between mb-3">
                  <label className="text-sm text-muted-foreground">Average job value</label>
                  <span className="text-sm font-mono text-cyan-400">${avgJobValue[0]}</span>
                </div>
                <Slider
                  value={avgJobValue}
                  onValueChange={setAvgJobValue}
                  min={100}
                  max={2000}
                  step={50}
                  className="[&_[role=slider]]:bg-cyan-400 [&_[role=slider]]:border-cyan-400 [&_.relative]:bg-white/10 [&_[data-orientation=horizontal]>div]:bg-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between mb-3">
                  <label className="text-sm text-muted-foreground">Conversion rate</label>
                  <span className="text-sm font-mono text-cyan-400">{conversionRate[0]}%</span>
                </div>
                <Slider
                  value={conversionRate}
                  onValueChange={setConversionRate}
                  min={10}
                  max={80}
                  step={5}
                  className="[&_[role=slider]]:bg-cyan-400 [&_[role=slider]]:border-cyan-400 [&_.relative]:bg-white/10 [&_[data-orientation=horizontal]>div]:bg-cyan-400"
                />
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-8 border-cyan-500/20">
            <div className="h-full flex flex-col">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-cyan-400" />
                </div>
                <h3 className="text-lg font-medium text-foreground">Your potential recovery</h3>
              </div>

              <div className="flex-1 flex flex-col justify-center">
                <div className="text-center mb-8">
                  <div className="text-5xl lg:text-6xl font-bold text-foreground mb-2">
                    <span className="gradient-text">${animatedRevenue.toLocaleString()}</span>
                  </div>
                  <p className="text-muted-foreground">recovered revenue per year</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                    <div className="flex items-center gap-2 mb-1">
                      <DollarSign className="w-4 h-4 text-cyan-400" />
                      <span className="text-xs text-muted-foreground">Monthly</span>
                    </div>
                    <p className="text-xl font-semibold text-foreground">${monthlyMissedRevenue.toLocaleString()}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                    <div className="flex items-center gap-2 mb-1">
                      <TrendingUp className="w-4 h-4 text-cyan-400" />
                      <span className="text-xs text-muted-foreground">ROI</span>
                    </div>
                    <p className="text-xl font-semibold text-foreground">{roi.toLocaleString()}%</p>
                  </div>
                </div>

                <div className="mt-6 p-4 rounded-xl bg-cyan-500/5 border border-cyan-500/10">
                  <p className="text-sm text-center">
                    <span className="text-muted-foreground">CallPilot costs </span>
                    <span className="text-cyan-400 font-medium">$159/mo</span>
                    <span className="text-muted-foreground"> — that{"'"}s </span>
                    <span className="text-foreground font-medium">{Math.round(monthlyMissedRevenue / 159)}x</span>
                    <span className="text-muted-foreground"> your potential return</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
