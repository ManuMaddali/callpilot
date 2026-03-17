"use client"

import { useState, useRef, useEffect, type KeyboardEvent } from "react"
import { Button } from "@/components/ui/button"
import { MessageCircle, X, Send, Bot, User } from "lucide-react"

interface Message {
  role: "user" | "assistant"
  content: string
}

const quickResponses: Record<string, string> = {
  pricing:
    "CallPilot Pro is $159/month and includes 500 call minutes. After that, it's just $0.35/min for overage. No hidden fees!",
  "how does it work":
    "CallPilot answers your calls 24/7, has a natural conversation with the caller, detects emergencies, and instantly texts you a structured summary with all the job details.",
  emergency:
    "Yes! CallPilot automatically detects urgent situations like burst pipes or flooding and flags them as emergencies so you can prioritize dispatch.",
  integrations:
    "We integrate with ServiceTitan, Housecall Pro, Jobber, QuickBooks, and more. Setting up takes just a few minutes.",
  trial:
    "You can start with a free trial - no credit card required. Just click 'Start free trial' to get started!",
  default:
    "I'd be happy to help! You can ask me about pricing, how CallPilot works, emergency detection, integrations, or starting a free trial.",
}

function getResponse(input: string): string {
  const lower = input.toLowerCase()
  for (const [key, response] of Object.entries(quickResponses)) {
    if (key !== "default" && lower.includes(key)) {
      return response
    }
  }
  return quickResponses.default
}

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hi! I'm CallPilot's AI assistant. How can I help you today?" },
  ])
  const [input, setInput] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSend = () => {
    if (!input.trim()) return

    const userMessage = input.trim()
    setMessages((prev) => [...prev, { role: "user", content: userMessage }])
    setInput("")
    setIsTyping(true)

    setTimeout(() => {
      setIsTyping(false)
      setMessages((prev) => [...prev, { role: "assistant", content: getResponse(userMessage) }])
    }, 1000 + Math.random() * 500)
  }

  const handleKeyPress = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-cyan-500 hover:bg-cyan-400 text-cyan-950 shadow-lg shadow-cyan-500/25 flex items-center justify-center transition-all duration-300 hover:scale-105 ${
          isOpen ? "scale-0 opacity-0" : "scale-100 opacity-100"
        }`}
      >
        <MessageCircle className="w-6 h-6" />
      </button>

      <div
        className={`fixed bottom-6 right-6 z-50 w-[380px] max-w-[calc(100vw-48px)] transition-all duration-300 ${
          isOpen ? "scale-100 opacity-100" : "scale-95 opacity-0 pointer-events-none"
        }`}
      >
        <div className="glass-card rounded-2xl border-cyan-500/20 overflow-hidden shadow-2xl shadow-cyan-500/10">
          <div className="p-4 border-b border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 flex items-center justify-center">
                <Bot className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">CallPilot AI</p>
                <p className="text-xs text-muted-foreground">Always here to help</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="h-[350px] overflow-y-auto p-4 space-y-4">
            {messages.map((message, index) => (
              <div key={index} className={`flex gap-3 ${message.role === "user" ? "flex-row-reverse" : ""}`}>
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    message.role === "assistant"
                      ? "bg-cyan-500/20 border border-cyan-500/30"
                      : "bg-white/10 border border-white/20"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <Bot className="w-4 h-4 text-cyan-400" />
                  ) : (
                    <User className="w-4 h-4 text-foreground" />
                  )}
                </div>
                <div
                  className={`max-w-[75%] p-3 rounded-xl text-sm ${
                    message.role === "assistant"
                      ? "bg-white/[0.03] border border-white/[0.06] text-foreground"
                      : "bg-cyan-500/20 border border-cyan-500/30 text-foreground"
                  }`}
                >
                  {message.content}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 typing-dot" />
                    <span className="w-2 h-2 rounded-full bg-cyan-400 typing-dot" />
                    <span className="w-2 h-2 rounded-full bg-cyan-400 typing-dot" />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-4 border-t border-white/[0.06]">
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask about CallPilot..."
                className="flex-1 h-10 px-4 rounded-lg bg-white/[0.03] border border-white/[0.06] text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-500/30"
              />
              <Button
                onClick={handleSend}
                disabled={!input.trim()}
                className="h-10 w-10 p-0 bg-cyan-500 hover:bg-cyan-400 text-cyan-950 rounded-lg disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
