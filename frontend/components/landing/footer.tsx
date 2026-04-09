"use client"

import Link from "next/link"
import { Phone } from "lucide-react"

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-cyan-500/[0.08]">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-400 to-cyan-600 flex items-center justify-center">
              <Phone className="w-3.5 h-3.5 text-[#06080d]" strokeWidth={2.5} />
            </div>
            <span className="text-base font-semibold text-foreground">CallPilot</span>
          </Link>

          <p className="text-sm text-muted-foreground">AI receptionist for plumbing companies.</p>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground/80">
            <Link href="/privacy" className="hover:text-foreground transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-foreground transition-colors">
              Terms
            </Link>
            <Link href="/sms-consent" className="hover:text-foreground transition-colors">
              SMS Consent
            </Link>
          </div>

          <p className="text-xs text-muted-foreground/60">© 2026 CallPilot</p>
        </div>
      </div>
    </footer>
  )
}
