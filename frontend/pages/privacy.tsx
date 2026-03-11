import Link from "next/link";
import type { ReactElement } from "react";
import { BRAND_NAME } from "../lib/brand";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ── Sticky top bar ── */}
      <header className="sticky top-0 z-10 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-5 py-3 lg:px-8">
          <Link href="/plumbers" className="text-sm font-semibold text-primary hover:underline">
            &larr; Back to Home
          </Link>
          <Link href="/terms" className="text-sm text-muted-foreground hover:text-foreground">
            Terms of Service
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-12 lg:px-8 lg:py-16">
        {/* ── Page heading ── */}
        <div className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">Effective March 10, 2026</p>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            This Privacy Policy explains how {BRAND_NAME} (&quot;we,&quot; &quot;us,&quot; or &quot;our&quot;)
            collects, uses, and protects information when you use our service. By accessing or using{" "}
            {BRAND_NAME}, you agree to the practices described below.
          </p>
        </div>

        <div className="mt-10 space-y-5">
          {/* ── 1. Data We Collect ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">1. Data We Collect</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We collect information that you provide directly and information generated through your use
              of the service, including:
            </p>
            <ul className="space-y-2 pl-4 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                Account details, business information, and contact information you provide during
                onboarding.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                Call metadata, transcripts, extracted intake fields, and associated system logs.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                Usage and performance data used for reliability monitoring, security, and product
                improvement.
              </li>
            </ul>
          </section>

          {/* ── 2. How We Use Your Data ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">2. How We Use Your Data</h2>
            <ul className="space-y-2 pl-4 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                To operate and deliver AI-assisted call intake, SMS notifications, and related workflows.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                To monitor for safety, prevent abuse, and investigate potential incidents.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                To improve system performance, model accuracy, and overall service quality.
              </li>
            </ul>
          </section>

          {/* ── 3. Data Sharing and Retention ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">3. Data Sharing and Retention</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We work with third-party infrastructure providers &mdash; including telephony, AI model,
              hosting, and database services &mdash; to operate {BRAND_NAME}. We do not sell your personal
              data. We retain information only as long as necessary for service operation, security,
              compliance, and legitimate business purposes.
            </p>
          </section>

          {/* ── 4. SMS & Text Messaging ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">4. SMS &amp; Text Messaging</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              By activating your {BRAND_NAME} account, you consent to receive automated text messages
              related to your AI receptionist service. These messages include call summary alerts,
              missed-call notifications, and emergency dispatch notices, sent to the phone number you
              provide during onboarding.
            </p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/60 bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                  Frequency
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Varies based on inbound call volume to your business.
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                  Rates
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Message and data rates may apply. Contact your wireless carrier for details.
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                  Opt-Out
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Reply <span className="font-mono font-semibold">STOP</span> to any message to
                  unsubscribe. You will receive a one-time confirmation.
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                  Help
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Reply <span className="font-mono font-semibold">HELP</span> to any message for support
                  information.
                </p>
              </div>
            </div>
            <ul className="mt-2 space-y-2 pl-4 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                We will not sell, rent, or share your mobile phone number with third parties for
                promotional purposes.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                Compatible with all major US carriers.
              </li>
            </ul>
          </section>

          {/* ── 5. Security ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">5. Security</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We implement reasonable technical and organizational safeguards designed to protect your
              information. However, no method of electronic transmission or storage is completely secure,
              and we cannot guarantee absolute security.
            </p>
          </section>

          {/* ── 6. Changes to This Policy ── */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">6. Changes to This Policy</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We may update this Privacy Policy from time to time. If we make material changes, we will
              notify you by updating the effective date at the top of this page. Your continued use of{" "}
              {BRAND_NAME} after any changes constitutes acceptance of the updated policy.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}

PrivacyPage.getLayout = (page: ReactElement) => page;
