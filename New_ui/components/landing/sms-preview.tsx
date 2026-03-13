"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { MessageSquare, Bell } from "lucide-react"

const tabs = [
  { id: "emergency", label: "Emergency", icon: "🚨" },
  { id: "missed", label: "Missed call", icon: "📞" },
]

const messages = {
  emergency: {
    title: "🚨 EMERGENCY — Dispatch now",
    lines: [
      "Issue: Burst pipe under sink",
      "Address: 123 Peachtree St, Atlanta",
      "Caller: John S",
      "Callback: +1 (555) 000-2222",
    ],
  },
  missed: {
    title: "📞 Missed Call — Follow up",
    lines: [
      "Issue: Water heater not working",
      "Address: 456 Oak Drive, Marietta",
      "Caller: Sarah M",
      "Callback: +1 (555) 123-4567",
    ],
  },
}

export function SMSPreview() {
  const [activeTab, setActiveTab] = useState<"emergency" | "missed">("emergency")

  return (
    <section className="py-20 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="relative">
          {/* Glow effect */}
          <div className="absolute inset-0 bg-primary/10 blur-3xl rounded-3xl" />

          <div className="relative bg-card border border-border rounded-2xl p-6 sm:p-8 backdrop-blur-sm">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  <h3 className="text-xl font-semibold text-foreground">
                    Owner SMS (handoff preview)
                  </h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  Sent automatically after the call ends.
                </p>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/50 border border-border">
                <Bell className="h-4 w-4 text-primary" />
                <span className="text-sm text-muted-foreground">Owner alert preview</span>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 mb-6">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as "emergency" | "missed")}
                  className={cn(
                    "px-4 py-2 rounded-full text-sm font-medium transition-all",
                    activeTab === tab.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Message preview */}
            <div className="bg-secondary/50 border border-border rounded-xl p-5 transition-all">
              <p className="font-semibold text-foreground mb-3">
                {messages[activeTab].title}
              </p>
              <div className="space-y-1">
                {messages[activeTab].lines.map((line, index) => (
                  <p key={index} className="text-sm text-primary">
                    {line}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
