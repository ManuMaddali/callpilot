"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CALENDLY_URL, LOGIN_HREF } from "@/components/landing/links"
import { ArrowRight, Phone, Zap, Play, Pause, Volume2 } from "lucide-react"

const conversations = {
  emergency: [
    { type: "caller", text: "Hi, I have a water heater that's leaking badly in my basement." },
    { type: "ai", text: "I understand — that sounds urgent. Can you tell me your address so we can dispatch help?" },
    { type: "caller", text: "Yes, it's 74 Meadow Lane in Aurora." },
    { type: "ai", text: "Got it. Is the water actively flooding?" },
    { type: "caller", text: "Yes, water is spreading across the floor right now." },
    { type: "ai", text: "I'm flagging this as an emergency. A plumber will call you back within minutes." },
  ],
  routine: [
    { type: "caller", text: "Hi, I'd like to schedule a routine drain cleaning." },
    { type: "ai", text: "Of course! I can help you with that. What's a good day for you?" },
    { type: "caller", text: "Maybe sometime next week? Tuesday or Wednesday." },
    { type: "ai", text: "Let me check availability. We have openings Tuesday at 10am or 2pm. Which works better?" },
    { type: "caller", text: "2pm on Tuesday would be perfect." },
    { type: "ai", text: "Great! I've scheduled you for Tuesday at 2pm. You'll receive a confirmation text shortly." },
  ],
}

const smsSummaries = {
  emergency: {
    caller: "Sarah M",
    phone: "(555) 201-4482",
    issue: "Water heater burst",
    address: "74 Meadow Ln, Aurora",
    urgency: "Emergency",
    note: "Active flooding in basement. Dispatch ASAP.",
  },
  routine: {
    caller: "Mike T",
    phone: "(555) 867-5309",
    issue: "Drain cleaning",
    address: "123 Oak St, Denver",
    urgency: "Routine",
    note: "Scheduled for Tuesday 2pm. Confirmation sent.",
  },
}

type ScenarioType = "emergency" | "routine"

function MessageAudioBars({ variant }: { variant: "caller" | "ai" }) {
  const barClass = variant === "ai" ? "bg-cyan-400/70" : "bg-white/35"
  const heights = [6, 10, 8]

  return (
    <span className="flex items-end gap-[2px] pt-0.5" aria-hidden="true">
      {heights.map((height, index) => (
        <span
          key={index}
          className={`w-[3px] rounded-full ${barClass}`}
          style={{ height: `${height}px` }}
        />
      ))}
    </span>
  )
}

export function Hero() {
  const [scenario, setScenario] = useState<ScenarioType>("emergency")
  const [messages, setMessages] = useState<Array<{ type: string; text: string }>>([])
  const [isTyping, setIsTyping] = useState(false)
  const [typingType, setTypingType] = useState<string | null>(null)
  const [showSMS, setShowSMS] = useState(false)
  const [isAISpeaking, setIsAISpeaking] = useState(false)
  const [callDuration, setCallDuration] = useState(0)
  const [isCallActive, setIsCallActive] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [waveformHeights, setWaveformHeights] = useState([0.3, 0.5, 0.8, 0.4, 0.6, 0.3, 0.7])
  const [isVisible, setIsVisible] = useState(false)

  const timeoutsRef = useRef<NodeJS.Timeout[]>([])
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)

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

  useEffect(() => {
    if (!isAISpeaking) return

    const interval = setInterval(() => {
      setWaveformHeights((prev) => prev.map(() => 0.2 + Math.random() * 0.8))
    }, 100)

    return () => clearInterval(interval)
  }, [isAISpeaking])

  useEffect(() => {
    if (!messagesContainerRef.current) return
    messagesContainerRef.current.scrollTo({
      top: messagesContainerRef.current.scrollHeight,
      behavior: "smooth",
    })
  }, [messages, isTyping])

  const clearAllTimeouts = useCallback(() => {
    timeoutsRef.current.forEach(clearTimeout)
    timeoutsRef.current = []
    if (intervalRef.current) clearInterval(intervalRef.current)
  }, [])

  const runConversation = useCallback(
    (scenarioType: ScenarioType) => {
      clearAllTimeouts()
      setMessages([])
      setShowSMS(false)
      setIsAISpeaking(false)
      setCallDuration(0)
      setIsCallActive(true)
      setIsTyping(false)
      setTypingType(null)
      setIsPaused(false)

      const conversation = conversations[scenarioType]

      let currentDuration = 0
      intervalRef.current = setInterval(() => {
        currentDuration++
        setCallDuration(currentDuration)
      }, 1000)

      conversation.forEach((msg, index) => {
        const baseDelay = index * 2600

        const t1 = setTimeout(() => {
          setIsTyping(true)
          setTypingType(msg.type)
          if (msg.type === "ai") setIsAISpeaking(true)
        }, baseDelay + 400)
        timeoutsRef.current.push(t1)

        const t2 = setTimeout(() => {
          setIsTyping(false)
          setTypingType(null)
          setIsAISpeaking(false)
          setMessages((prev) => [...prev, msg])
        }, baseDelay + 1700)
        timeoutsRef.current.push(t2)
      })

      const smsDelay = conversation.length * 2600 + 1200
      const t3 = setTimeout(() => {
        setShowSMS(true)
        if (intervalRef.current) clearInterval(intervalRef.current)
        setIsCallActive(false)
      }, smsDelay)
      timeoutsRef.current.push(t3)

      const t4 = setTimeout(() => runConversation(scenarioType), smsDelay + 6000)
      timeoutsRef.current.push(t4)
    },
    [clearAllTimeouts]
  )

  useEffect(() => {
    runConversation(scenario)
    return clearAllTimeouts
  }, [scenario, runConversation, clearAllTimeouts])

  const togglePause = () => {
    if (isPaused) {
      runConversation(scenario)
    } else {
      clearAllTimeouts()
      setIsCallActive(false)
    }
    setIsPaused(!isPaused)
  }

  const switchScenario = (newScenario: ScenarioType) => {
    if (newScenario !== scenario) {
      setScenario(newScenario)
    }
  }

  const formatDuration = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`

  const currentSMS = smsSummaries[scenario]
  const extraction = {
    caller: messages.length >= 1,
    issue: messages.length >= 1,
    address: messages.length >= 3,
    urgency: messages.length >= 5,
    note: messages.length >= 6,
  }

  return (
    <section ref={sectionRef} id="hero" className="relative min-h-screen flex items-center pt-20">
      <div className="relative w-full max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-5 text-center lg:text-left">
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-medium mb-6 opacity-0 ${
                isVisible ? "animate-fade-in-down" : ""
              }`}
              style={{ animationDelay: "0.1s", animationFillMode: "forwards" }}
            >
              <Zap className="w-3 h-3" />
              AI-powered phone answering
            </div>

            <h1
              className={`text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.1] opacity-0 ${
                isVisible ? "animate-fade-in-up" : ""
              }`}
              style={{ animationDelay: "0.2s", animationFillMode: "forwards" }}
            >
              <span className="text-foreground">Never miss</span>
              <br />
              <span className="text-foreground">another </span>
              <span className="gradient-text">plumbing call</span>
            </h1>

            <p
              className={`mt-6 text-lg text-muted-foreground max-w-md mx-auto lg:mx-0 leading-relaxed opacity-0 ${
                isVisible ? "animate-fade-in-up" : ""
              }`}
              style={{ animationDelay: "0.3s", animationFillMode: "forwards" }}
            >
              CallPilot answers every call, detects emergencies, qualifies leads, and texts you a summary. 24/7.
            </p>

            <div
              className={`mt-8 flex flex-col sm:flex-row gap-3 justify-center lg:justify-start opacity-0 ${
                isVisible ? "animate-fade-in-up" : ""
              }`}
              style={{ animationDelay: "0.4s", animationFillMode: "forwards" }}
            >
              <a
                href={CALENDLY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 px-6 bg-cyan-500 hover:bg-cyan-400 text-[#06080d] font-medium rounded-full btn-glow btn-shimmer"
                )}
              >
                Start free trial
                <ArrowRight className="ml-2 w-4 h-4" />
              </a>
              <a
                href={LOGIN_HREF}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-12 px-6 border-white/10 bg-white/[0.02] hover:bg-white/[0.05] text-foreground rounded-full group"
                )}
              >
                <Volume2 className="mr-2 w-4 h-4 group-hover:text-cyan-400 transition-colors" />
                Login
              </a>
            </div>

            <div
              className={`mt-10 flex items-center gap-6 justify-center lg:justify-start text-sm text-muted-foreground opacity-0 ${
                isVisible ? "animate-fade-in-up" : ""
              }`}
              style={{ animationDelay: "0.5s", animationFillMode: "forwards" }}
            >
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                <span>24/7 coverage</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" style={{ animationDelay: "0.5s" }} />
                <span>Emergency triage</span>
              </div>
            </div>

            <div
              className={`mt-5 inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/5 px-3 py-1.5 text-xs text-cyan-100/90 opacity-0 ${
                isVisible ? "animate-fade-in-up" : ""
              }`}
              style={{ animationDelay: "0.55s", animationFillMode: "forwards" }}
            >
              <span>Powered by</span>
              <img src="/brand/elevenlabs-logo.svg" alt="ElevenLabs logo" className="h-3.5 w-auto object-contain opacity-95" />
              <span className="font-medium text-cyan-300">ElevenLabs</span>
            </div>
          </div>

          <div
            className={`lg:col-span-7 relative opacity-0 ${isVisible ? "animate-fade-in-scale" : ""}`}
            style={{ animationDelay: "0.3s", animationFillMode: "forwards" }}
          >
            <div className="absolute -inset-8 bg-gradient-to-r from-cyan-500/10 via-cyan-500/5 to-transparent rounded-3xl blur-3xl" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div className="flex gap-2">
                  <button
                    onClick={() => switchScenario("emergency")}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all ${
                      scenario === "emergency"
                        ? "bg-red-500/15 text-red-400 border border-red-500/25"
                        : "bg-white/[0.03] text-muted-foreground border border-white/[0.06] hover:border-white/[0.12]"
                    }`}
                  >
                    Emergency
                  </button>
                  <button
                    onClick={() => switchScenario("routine")}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all ${
                      scenario === "routine"
                        ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/25"
                        : "bg-white/[0.03] text-muted-foreground border border-white/[0.06] hover:border-white/[0.12]"
                    }`}
                  >
                    Routine
                  </button>
                </div>
                <button
                  onClick={togglePause}
                  className="p-2 rounded-full bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.12] transition-all"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5 text-muted-foreground" /> : <Pause className="w-3.5 h-3.5 text-muted-foreground" />}
                </button>
              </div>

              <div className="flex flex-col lg:flex-row gap-4">
                <div className="flex-1 glass-card glass-card-interactive rounded-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        {isCallActive && <span className="absolute inset-0 w-2 h-2 rounded-full bg-cyan-400/50 animate-ping" />}
                        <span
                          className={`relative block w-2 h-2 rounded-full transition-colors ${
                            isCallActive ? "bg-cyan-400" : "bg-muted-foreground/30"
                          }`}
                        />
                      </div>
                      <span
                        className={`text-xs font-medium tracking-wide transition-colors ${
                          isCallActive ? "text-cyan-400" : "text-muted-foreground"
                        }`}
                      >
                        {isCallActive ? "LIVE" : "ENDED"}
                      </span>
                    </div>

                    <div className="flex items-end gap-[3px] h-5">
                      {waveformHeights.map((height, i) => (
                        <div
                          key={i}
                          className={`w-[3px] rounded-full transition-all duration-100 ${
                            isAISpeaking ? "bg-cyan-400" : "bg-white/10"
                          }`}
                          style={{
                            height: isAISpeaking ? `${height * 20}px` : "4px",
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="px-4 py-2.5 border-b border-white/[0.04] bg-white/[0.01] flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                        <Phone className="w-3.5 h-3.5 text-cyan-400" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-foreground">{currentSMS.phone}</div>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground font-mono tabular-nums">
                      {formatDuration(callDuration)}
                    </div>
                  </div>

                  <div
                    ref={messagesContainerRef}
                    className="p-4 min-h-[240px] max-h-[260px] overflow-y-auto space-y-3 scroll-smooth"
                  >
                    {messages.map((msg, i) => (
                      <div key={i} className={`flex ${msg.type === "caller" ? "justify-start" : "justify-end"} message-enter`}>
                        <div
                          className={`max-w-[85%] px-3.5 py-2.5 text-sm rounded-2xl ${
                            msg.type === "caller"
                              ? "bg-white/[0.04] text-foreground/90 rounded-bl-md"
                              : "bg-cyan-500/10 border border-cyan-500/20 text-foreground rounded-br-md"
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <MessageAudioBars variant={msg.type === "caller" ? "caller" : "ai"} />
                            <span>{msg.text}</span>
                          </div>
                        </div>
                      </div>
                    ))}

                    {isTyping && (
                      <div className={`flex ${typingType === "caller" ? "justify-start" : "justify-end"}`}>
                        <div
                          className={`px-4 py-3 rounded-2xl ${
                            typingType === "caller"
                              ? "bg-white/[0.04] rounded-bl-md"
                              : "bg-cyan-500/10 border border-cyan-500/20 rounded-br-md"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <MessageAudioBars variant={typingType === "caller" ? "caller" : "ai"} />
                            <div className="flex gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-white/50 typing-dot" />
                              <span className="w-1.5 h-1.5 rounded-full bg-white/50 typing-dot" />
                              <span className="w-1.5 h-1.5 rounded-full bg-white/50 typing-dot" />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative w-full lg:w-64 flex justify-center">
                  <div className="relative w-full max-w-[260px]">
                    <div className="absolute inset-0 rounded-[34px] border border-cyan-500/30 bg-[#06080d]/60 shadow-[0_0_40px_rgba(34,211,238,0.15)]" />
                    <div className="absolute inset-[6px] rounded-[28px] border border-cyan-400/20 bg-[#0b111a]/90" />
                    <div className="absolute top-3 left-1/2 -translate-x-1/2 w-16 h-2 rounded-full bg-black/60 border border-white/10" />
                    <div
                      className={`absolute right-3 top-6 w-2 h-2 rounded-full ${
                        showSMS ? "bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.6)]" : "bg-white/20"
                      }`}
                    />
                    <div className="relative z-10 p-3">
                      <div className="rounded-[22px] border border-white/[0.08] bg-[#0f1724]/70 overflow-hidden">
                        <div className="px-3 py-2.5 border-b border-white/[0.06] flex items-center justify-between">
                          <span className="text-[10px] font-medium text-muted-foreground tracking-wider uppercase">
                            {showSMS ? "SMS Sent" : "Summary"}
                          </span>
                          <span className={`w-1.5 h-1.5 rounded-full ${showSMS ? "bg-cyan-400" : "bg-white/20"}`} />
                        </div>
                        <div className="p-3 space-y-3 text-xs">
                          <div>
                            <div className="text-muted-foreground/60 uppercase tracking-wider text-[9px] mb-0.5">Caller</div>
                            <div className={`text-foreground font-medium transition-all ${extraction.caller ? "opacity-100" : "opacity-40"}`}>
                              {extraction.caller ? currentSMS.caller : "Listening..."}
                            </div>
                            <div className={`text-muted-foreground transition-all ${extraction.caller ? "opacity-100" : "opacity-40"}`}>
                              {extraction.caller ? currentSMS.phone : "Collecting number..."}
                            </div>
                          </div>
                          <div>
                            <div className="text-muted-foreground/60 uppercase tracking-wider text-[9px] mb-0.5">Issue</div>
                            <div className={`text-foreground transition-all ${extraction.issue ? "opacity-100" : "opacity-40"}`}>
                              {extraction.issue ? currentSMS.issue : "Extracting issue..."}
                            </div>
                          </div>
                          <div>
                            <div className="text-muted-foreground/60 uppercase tracking-wider text-[9px] mb-0.5">Address</div>
                            <div className={`text-foreground transition-all ${extraction.address ? "opacity-100" : "opacity-40"}`}>
                              {extraction.address ? currentSMS.address : "Waiting for address..."}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-medium border transition-all ${
                                extraction.urgency
                                  ? currentSMS.urgency === "Emergency"
                                    ? "bg-red-500/15 text-red-400 border-red-500/20"
                                    : "bg-cyan-500/15 text-cyan-400 border-cyan-500/20"
                                  : "bg-white/[0.04] text-muted-foreground border-white/[0.06]"
                              }`}
                            >
                              {extraction.urgency ? currentSMS.urgency.toUpperCase() : "PENDING"}
                            </span>
                          </div>
                          <div className="pt-2 border-t border-white/[0.04]">
                            <div className={`text-muted-foreground/70 leading-relaxed text-[10px] transition-all ${extraction.note ? "opacity-100" : "opacity-40"}`}>
                              {extraction.note ? currentSMS.note : "Generating summary..."}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
