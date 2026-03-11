import Link from "next/link";
import type { ReactElement } from "react";
import { BRAND_NAME } from "../lib/brand";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ── Sticky top bar ── */}
      <header className="sticky top-0 z-10 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-5 py-3 lg:px-8">
          <Link href="/plumbers" className="text-sm font-semibold text-primary hover:underline">
            &larr; Back to Home
          </Link>
          <Link href="/privacy" className="text-sm text-muted-foreground hover:text-foreground">
            Privacy Policy
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-12 lg:px-8 lg:py-16">
        {/* ── Page heading ── */}
        <div className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Terms of Service</h1>
          <p className="text-sm text-muted-foreground">Effective March 10, 2026</p>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            These Terms of Service (&quot;Terms&quot;) govern your access to and use of {BRAND_NAME}{" "}
            (&quot;we,&quot; &quot;us,&quot; or &quot;our&quot;). By using {BRAND_NAME}, you agree to be
            bound by these Terms. If you do not agree, please do not use the service.
          </p>
        </div>

        <div className="mt-10 space-y-5">
          {/* ── 1. Service Scope ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">1. Service Scope</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {BRAND_NAME} provides AI-assisted call intake, automated SMS notifications, and related
              communication workflows for service businesses. {BRAND_NAME} is not a licensed emergency
              response provider, legal advisor, medical service, or full dispatch and ERP replacement. The
              service is designed to assist &mdash; not replace &mdash; your existing operational
              processes.
            </p>
          </section>

          {/* ── 2. Your Responsibilities ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">2. Your Responsibilities</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              As a user of {BRAND_NAME}, you agree to the following:
            </p>
            <ul className="space-y-2 pl-4 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                You are responsible for all final dispatch, scheduling, and operational decisions made in
                connection with information provided by the service.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                You must review and comply with all applicable telephony, consumer protection, and local
                regulations in your jurisdiction.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                You are responsible for maintaining the security of your account credentials and for all
                activity that occurs under your workspace.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                You agree not to use the service for any unlawful purpose or in any manner that could
                damage, disable, or impair {BRAND_NAME}.
              </li>
            </ul>
          </section>

          {/* ── 3. Disclaimer of Warranties ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">3. Disclaimer of Warranties</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              The service is provided on an &quot;as is&quot; and &quot;as available&quot; basis, without
              warranties of any kind, whether express or implied, including but not limited to implied
              warranties of merchantability, fitness for a particular purpose, and non-infringement, to the
              fullest extent permitted by applicable law.
            </p>
          </section>

          {/* ── 4. Limitation of Liability ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">4. Limitation of Liability</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Except as expressly provided in this agreement, {BRAND_NAME} and its operators are not
              liable for any indirect, incidental, or consequential damages (including but not limited to
              damages resulting from loss of use, loss of profits, interruption or loss of business, lost
              revenue, and lost opportunity) arising out of any of the terms of this agreement or with
              respect to its performance hereunder.
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              The foregoing limitation of liability and exclusion of damages applies even if a party had
              or should have had knowledge, actual or constructive, of the possibility of such damages.
              This limitation shall apply whether a claim is based on breach of contract, breach of
              warranty, tort (including negligence), product liability, strict liability, or otherwise, and
              notwithstanding any failure of essential purpose of any limited remedy herein.
            </p>
          </section>

          {/* ── 5. Modifications to These Terms ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">5. Modifications to These Terms</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We reserve the right to update or modify these Terms at any time. If we make material
              changes, we will update the effective date at the top of this page. Your continued use of{" "}
              {BRAND_NAME} following any changes constitutes acceptance of the revised Terms.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}

TermsPage.getLayout = (page: ReactElement) => page;
