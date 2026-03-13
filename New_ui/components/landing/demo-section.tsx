"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Play, Phone, Bot, CheckCircle2, RotateCcw, User } from "lucide-react"
import { cn } from "@/lib/utils"

interface Message {
  id: number
  sender: "system" | "ai" | "caller"
  text: string
  delay: number
  extractsField?: string
}

const conversation: Message[] = [
  { id: 1, sender: "system", text: "Incoming call from +1 (555) 000-2222", delay: 0 },
  { id: 2, sender: "ai", text: "Thank you for calling ABC Plumbing. This is our AI assistant. How can I help you today?", delay: 1500 },
  { id: 3, sender: "caller", text: "Hi, yeah I've got a burst pipe under my kitchen sink and water is going everywhere!", delay: 3500, extractsField: "issue" },
  { id: 4, sender: "ai", text: "I understand this is urgent. Let me get some details to dispatch help right away. Can I get your name please?", delay: 5500 },
  { id: 5, sender: "caller", text: "It's John S.", delay: 7000, extractsField: "name" },
  { id: 6, sender: "ai", text: "Thank you John. And what's the address where you're having this emergency?", delay: 8500 },
  { id: 7, sender: "caller", text: "123 Peachtree Street in Atlanta", delay: 10500, extractsField: "address" },
  { id: 8, sender: "ai", text: "Got it. And is this number the best callback number for our technician?", delay: 12500 },
  { id: 9, sender: "caller", text: "Yes, this is my cell", delay: 14000, extractsField: "phone" },
  { id: 10, sender: "ai", text: "Perfect. I'm flagging this as an emergency and dispatching a technician now. They'll call you back within 5 minutes.", delay: 15500, extractsField: "urgency" },
  { id: 11, sender: "caller", text: "Thank you so much!", delay: 17500 },
  { id: 12, sender: "system", text: "Call ended - Handoff sent to owner", delay: 19000 },
]

const intakeFields = [
  { key: "name", label: "Caller", value: "John S." },
  { key: "phone", label: "Callback", value: "+1 (555) 000-2222" },
  { key: "issue", label: "Issue", value: "Burst pipe under sink" },
  { key: "address", label: "Address", value: "123 Peachtree St, Atlanta" },
  { key: "urgency", label: "Urgency", value: "Emergency", isUrgent: true },
]

export function DemoSection() {
  const [isPlaying, setIsPlaying] = useState(false)
  const [visibleMessages, setVisibleMessages] = useState<number[]>([])
  const [extractedFields, setExtractedFields] = useState<string[]>([])
  const [isComplete, setIsComplete] = useState(false)
  const [elapsedTime, setElapsedTime] = useState(0)
  const chatRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight
    }
  }, [visibleMessages])

  // Main timer for elapsed time display
  useEffect(() => {
    if (isPlaying && !isComplete) {
      timerRef.current = setInterval(() => {
        setElapsedTime(prev => prev + 100)
      }, 100)
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [isPlaying, isComplete])

  // Message reveal logic
  useEffect(() => {
    if (!isPlaying) return

    const timeouts: NodeJS.Timeout[] = []

    conversation.forEach((msg) => {
      const timeout = setTimeout(() => {
        setVisibleMessages(prev => [...prev, msg.id])
        
        // Extract field if this message triggers one
        if (msg.extractsField) {
          setTimeout(() => {
            setExtractedFields(prev => [...prev, msg.extractsField!])
          }, 400)
        }

        // Check if this is the last message
        if (msg.id === conversation.length) {
          setTimeout(() => {
            setIsComplete(true)
            setIsPlaying(false)
            if (timerRef.current) clearInterval(timerRef.current)
          }, 800)
        }
      }, msg.delay)
      
      timeouts.push(timeout)
    })

    return () => timeouts.forEach(t => clearTimeout(t))
  }, [isPlaying])

  const handleSimulate = () => {
    setVisibleMessages([])
    setExtractedFields([])
    setIsComplete(false)
    setElapsedTime(0)
    setIsPlaying(true)
  }

  const handleReset = () => {
    setIsPlaying(false)
    setVisibleMessages([])
    setExtractedFields([])
    setIsComplete(false)
    setElapsedTime(0)
    if (timerRef.current) clearInterval(timerRef.current)
  }

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <section id="demo" className="py-16 sm:py-20 px-4 relative">
      {/* Subtle background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="max-w-6xl mx-auto relative">
        {/* Header */}
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground text-balance">
            See CallPilot in action
          </h2>
          <p className="mt-2 text-muted-foreground max-w-xl mx-auto">
            Watch a real-time simulation of an emergency call being handled
          </p>
        </div>

        {/* Main container */}
        <div className="bg-card/80 backdrop-blur-sm border border-border rounded-2xl overflow-hidden shadow-2xl shadow-primary/5">
          {/* Top bar */}
          <div className="bg-secondary/50 border-b border-border px-4 sm:px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center transition-all",
                isPlaying ? "bg-primary animate-pulse" : isComplete ? "bg-primary" : "bg-muted"
              )}>
                {isComplete ? (
                  <CheckCircle2 className="h-5 w-5 text-primary-foreground" />
                ) : (
                  <Phone className="h-5 w-5 text-primary-foreground" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {isComplete ? "Call completed successfully" : isPlaying ? "Live call in progress..." : "Ready to simulate"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isPlaying || isComplete ? (
                    <span className="flex items-center gap-2">
                      <span className={cn("w-2 h-2 rounded-full", isPlaying ? "bg-red-500 animate-pulse" : "bg-primary")} />
                      Duration: {formatTime(elapsedTime)}
                    </span>
                  ) : "Click to start the demo"}
                </p>
              </div>
            </div>
            <Button
              onClick={isPlaying || isComplete ? handleReset : handleSimulate}
              size="sm"
              variant={isPlaying || isComplete ? "outline" : "default"}
              className="gap-2"
            >
              {isPlaying ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </>
              ) : isComplete ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Run again
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Start simulation
                </>
              )}
            </Button>
          </div>

          {/* Main content - side by side */}
          <div className="grid lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-border">
            {/* Left: Live call transcript (wider) */}
            <div className="lg:col-span-3 p-4 sm:p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="flex items-center gap-1.5">
                  <Phone className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium text-foreground">Live Call Transcript</span>
                </div>
                {isPlaying && (
                  <span className="ml-auto text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                    Recording
                  </span>
                )}
              </div>
              
              {/* Chat container with fixed height */}
              <div 
                ref={chatRef}
                className="bg-secondary/30 rounded-xl p-4 h-[320px] overflow-y-auto scroll-smooth space-y-3"
              >
                {visibleMessages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                    <div className="text-center">
                      <Phone className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      <p>Press "Start simulation" to watch the call</p>
                    </div>
                  </div>
                ) : (
                  conversation.filter(msg => visibleMessages.includes(msg.id)).map((msg) => (
                    <div 
                      key={msg.id} 
                      className={cn(
                        "flex items-start gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-300",
                        msg.sender === "caller" && "flex-row-reverse"
                      )}
                    >
                      {msg.sender === "system" ? (
                        <div className="w-full text-center py-2">
                          <span className="text-xs text-muted-foreground bg-secondary/50 px-3 py-1 rounded-full">
                            {msg.text}
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className={cn(
                            "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                            msg.sender === "ai" ? "bg-primary" : "bg-muted"
                          )}>
                            {msg.sender === "ai" ? (
                              <Bot className="h-4 w-4 text-primary-foreground" />
                            ) : (
                              <User className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className={cn(
                            "rounded-2xl px-4 py-2.5 max-w-[80%]",
                            msg.sender === "ai" 
                              ? "bg-primary/10 border border-primary/20 rounded-tl-sm" 
                              : "bg-card border border-border rounded-tr-sm"
                          )}>
                            <p className="text-sm leading-relaxed">{msg.text}</p>
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
                
                {/* Typing indicator */}
                {isPlaying && !isComplete && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Extracted fields (narrower) */}
            <div className="lg:col-span-2 p-4 sm:p-6 bg-secondary/20">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-foreground">Extracted Fields</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {extractedFields.length}/{intakeFields.length} captured
                </span>
              </div>

              <div className="space-y-2.5">
                {intakeFields.map((field) => {
                  const isExtracted = extractedFields.includes(field.key)
                  return (
                    <div
                      key={field.key}
                      className={cn(
                        "flex flex-col gap-1 px-4 py-3 rounded-xl border transition-all duration-500",
                        isExtracted
                          ? field.isUrgent
                            ? "border-destructive/50 bg-destructive/10 shadow-lg shadow-destructive/10"
                            : "border-primary/40 bg-primary/5 shadow-lg shadow-primary/10"
                          : "border-border/50 bg-card/50"
                      )}
                    >
                      <span className="text-xs text-muted-foreground uppercase tracking-wide">{field.label}</span>
                      <span
                        className={cn(
                          "text-sm font-semibold transition-all duration-300",
                          isExtracted
                            ? field.isUrgent
                              ? "text-destructive"
                              : "text-foreground"
                            : "text-muted-foreground/30"
                        )}
                      >
                        {isExtracted ? (
                          <span className="animate-in fade-in slide-in-from-left-2 duration-300 inline-block">
                            {field.value}
                          </span>
                        ) : (
                          "Waiting..."
                        )}
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* Dispatch ready badge */}
              {isComplete && (
                <div className="mt-5 p-4 rounded-xl bg-primary/10 border border-primary/30 animate-in fade-in zoom-in-95 duration-500">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />
                    <p className="text-sm font-bold text-primary">Ready for dispatch</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    SMS handoff sent to owner with all job details
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
