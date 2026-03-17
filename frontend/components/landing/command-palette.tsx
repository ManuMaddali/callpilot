"use client"

import { useState, useEffect, useRef, type ElementType, type KeyboardEvent as ReactKeyboardEvent } from "react"
import { Search, ArrowRight, Phone, DollarSign, HelpCircle, Zap, MessageSquare } from "lucide-react"
import { CALENDLY_URL } from "@/components/landing/links"

interface Command {
  id: string
  label: string
  description: string
  icon: ElementType
  action: () => void
  shortcut?: string
}

export function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const commands: Command[] = [
    {
      id: "pricing",
      label: "View Pricing",
      description: "See CallPilot pricing details",
      icon: DollarSign,
      action: () => {
        document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth" })
        setIsOpen(false)
      },
    },
    {
      id: "demo",
      label: "Watch Demo",
      description: "See CallPilot in action",
      icon: Phone,
      action: () => {
        document.getElementById("hero")?.scrollIntoView({ behavior: "smooth" })
        setIsOpen(false)
      },
    },
    {
      id: "features",
      label: "Explore Features",
      description: "Learn what CallPilot can do",
      icon: Zap,
      action: () => {
        document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })
        setIsOpen(false)
      },
    },
    {
      id: "faq",
      label: "FAQ",
      description: "Frequently asked questions",
      icon: HelpCircle,
      action: () => {
        document.getElementById("faq")?.scrollIntoView({ behavior: "smooth" })
        setIsOpen(false)
      },
    },
    {
      id: "contact",
      label: "Contact Sales",
      description: "Talk to our team",
      icon: MessageSquare,
      action: () => {
        window.open("mailto:sales@callpilot.ai", "_blank")
        setIsOpen(false)
      },
    },
    {
      id: "trial",
      label: "Start Free Trial",
      description: "Get started with CallPilot",
      icon: ArrowRight,
      action: () => {
        window.open(CALENDLY_URL, "_blank")
        setIsOpen(false)
      },
    },
  ]

  const filteredCommands = commands.filter(
    (cmd) => cmd.label.toLowerCase().includes(search.toLowerCase()) || cmd.description.toLowerCase().includes(search.toLowerCase())
  )

  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault()
        setIsOpen((prev) => !prev)
      }

      if (e.key === "Escape") {
        setIsOpen(false)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus()
      setSearch("")
      setSelectedIndex(0)
    }
  }, [isOpen])

  useEffect(() => {
    setSelectedIndex(0)
  }, [search])

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setSelectedIndex((prev) => (prev + 1) % filteredCommands.length)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length)
    } else if (e.key === "Enter") {
      e.preventDefault()
      filteredCommands[selectedIndex]?.action()
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[20vh]">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsOpen(false)} />

      <div
        className="relative w-full max-w-lg mx-4 glass-card rounded-2xl border-cyan-500/20 overflow-hidden shadow-2xl shadow-cyan-500/10 animate-fade-in-scale"
        style={{ animationDuration: "0.15s" }}
      >
        <div className="flex items-center gap-3 p-4 border-b border-white/[0.06]">
          <Search className="w-5 h-5 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search commands..."
            className="flex-1 bg-transparent text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex h-6 px-2 items-center gap-1 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] text-muted-foreground font-mono">
            ESC
          </kbd>
        </div>

        <div className="max-h-[300px] overflow-y-auto p-2">
          {filteredCommands.length === 0 ? (
            <div className="p-4 text-center text-sm text-muted-foreground">No commands found</div>
          ) : (
            filteredCommands.map((cmd, index) => (
              <button
                key={cmd.id}
                onClick={cmd.action}
                className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition-colors ${
                  index === selectedIndex
                    ? "bg-cyan-500/10 border border-cyan-500/20"
                    : "hover:bg-white/[0.03] border border-transparent"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    index === selectedIndex
                      ? "bg-cyan-500/20 border border-cyan-500/30"
                      : "bg-white/[0.03] border border-white/[0.06]"
                  }`}
                >
                  <cmd.icon
                    className={`w-5 h-5 ${index === selectedIndex ? "text-cyan-400" : "text-muted-foreground"}`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">{cmd.label}</p>
                  <p className="text-xs text-muted-foreground truncate">{cmd.description}</p>
                </div>
                {index === selectedIndex && <ArrowRight className="w-4 h-4 text-cyan-400" />}
              </button>
            ))
          )}
        </div>

        <div className="p-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-muted-foreground">
          <span>Navigate with arrow keys</span>
          <span>Press Enter to select</span>
        </div>
      </div>
    </div>
  )
}
