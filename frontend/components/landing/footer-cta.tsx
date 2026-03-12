"use client"

import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowRight, Phone } from "lucide-react"
import { BRAND_NAME } from "@/lib/brand"

export function FooterCTA() {
  return (
    <section className="py-24 px-4 relative">
      {/* Background gradient */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-t from-primary/10 via-transparent to-transparent" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-primary/20 rounded-full blur-3xl" />
      </div>

      <div className="max-w-4xl mx-auto text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 border border-primary/30 mb-8">
          <Phone className="h-8 w-8 text-primary" />
        </div>

        <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6 text-balance">
          Stop losing jobs to missed calls.{" "}
          <span className="text-primary">Go live today.</span>
        </h2>

        <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10">
          Join plumbing teams that never miss a call. Setup takes under an hour.
        </p>

        {/* CTA buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button size="lg" className="group px-8 py-6 text-base font-semibold" asChild>
            <a href="https://calendly.com/manumaddali1999/30min" target="_blank" rel="noopener noreferrer">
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
            <Link href="/login?next=/plumbers/setup&message=invite_required">
              I have an invite
            </Link>
          </Button>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-24 pt-8 border-t border-border">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-primary">{BRAND_NAME}</span>
            </div>
            <div className="flex items-center gap-6">
              <Link href="/technology" className="hover:text-foreground transition-colors">
                Technology
              </Link>
              <Link href="/privacy" className="hover:text-foreground transition-colors">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-foreground transition-colors">
                Terms
              </Link>
            </div>
          </div>
          <p className="text-center text-sm text-muted-foreground">© 2026 {BRAND_NAME}. All rights reserved.</p>
        </div>
      </div>
    </section>
  )
}
