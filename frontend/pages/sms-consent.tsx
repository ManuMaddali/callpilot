import Head from "next/head";
import Link from "next/link";
import type { ReactElement } from "react";

import { BRAND_NAME } from "../lib/brand";

const CONSENT_EXACT_TEXT =
  "By checking this box, I agree to receive SMS notifications from CallPilot related to my business account, including call summaries, missed call alerts, and urgent service notifications. Message frequency varies. Msg & data rates may apply. Reply STOP to opt out and HELP for help.";

const useCaseItems = [
  { title: "Missed call alerts", description: "Timely notice when a caller could not reach your business line." },
  { title: "Call summaries", description: "Concise recap of what was discussed on inbound calls handled by CallPilot." },
  { title: "Caller details", description: "Name, callback number, and context your team needs to follow up." },
  { title: "Issue summaries", description: "Structured notes about the reason for the call or reported problem." },
  { title: "Urgency updates", description: "Operational signals so you can prioritize time-sensitive situations." },
] as const;

export default function SmsConsentPage() {
  const title = `${BRAND_NAME} — SMS notifications consent`;
  const description =
    "How subscribed business users opt in to transactional SMS from CallPilot about inbound calls handled by the AI receptionist. Operational messages only; not marketing.";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:site_name" content={BRAND_NAME} />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
      </Head>

      <header className="sticky top-0 z-10 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-3 lg:px-8">
          <Link href="/plumbers" className="text-sm font-semibold text-primary hover:underline">
            &larr; Back to Home
          </Link>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Link href="/privacy" className="text-muted-foreground hover:text-foreground">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-muted-foreground hover:text-foreground">
              Terms of Service
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-12 lg:px-8 lg:py-16">
        <p className="text-xs text-muted-foreground/90">
          This page documents {BRAND_NAME}&apos;s SMS consent and notification process for verification and
          transparency.
        </p>

        <div className="mt-6 space-y-4">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">SMS Notifications Consent</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            CallPilot sends transactional SMS notifications to subscribed business users regarding inbound call
            activity handled by the CallPilot AI receptionist. These messages may include missed call alerts,
            call summaries, caller details, issue summaries, and urgency classifications. These messages are
            operational and account-related, not marketing or promotional.
          </p>
        </div>

        <div
          className="mt-8 rounded-2xl border border-primary/25 bg-primary/[0.06] p-5 shadow-soft md:p-6"
          role="note"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-primary/90">For reviewers</p>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
            <li className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
              Messages are transactional and operational in nature (account-related call activity).
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
              SMS is sent only after explicit opt-in during onboarding; users are not auto-enrolled by default.
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
              Intended for subscribed business users (business owners or authorized staff who enroll).
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
              Not used for marketing or promotional campaigns.
            </li>
          </ul>
        </div>

        <div className="mt-10 space-y-5">
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">What these messages are for</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              These messages help business owners respond quickly to customer calls handled by CallPilot.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {useCaseItems.map((item) => (
                <div key={item.title} className="rounded-xl border border-border/60 bg-background p-4">
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">How users opt in</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Users opt in during account onboarding by entering their mobile number and checking an unchecked
              consent box agreeing to receive SMS notifications related to their business account. Consent is
              collected before any messages are sent.
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Only business owners or authorized staff who are permitted to manage the account should enroll the
              mobile number used for these notifications.
            </p>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">Consent language</h2>
            <p className="text-sm text-muted-foreground">
              The following is the exact consent language shown at opt-in:
            </p>
            <div className="rounded-xl border-2 border-primary/35 bg-muted/40 p-5 shadow-inner md:p-6">
              <p className="text-sm font-medium leading-relaxed text-foreground md:text-[0.9375rem]">
                &ldquo;{CONSENT_EXACT_TEXT}&rdquo;
              </p>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">Example onboarding consent step</h2>
            <p className="text-sm text-muted-foreground">
              Illustrative example of the consent step (not a live enrollment form).
            </p>
            <div className="rounded-xl border border-border/80 bg-background p-5 shadow-soft md:p-6">
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">Mobile number for business alerts</p>
                <div
                  className="w-full rounded-lg border border-input bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground"
                  aria-hidden
                >
                  (555) 000-0000
                </div>
              </div>
              <div className="mt-5 flex gap-3 rounded-lg border border-dashed border-border/70 bg-card/50 p-4">
                {/* Static illustration: empty box = unchecked; not a functional checkbox */}
                <div
                  className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded border-2 border-muted-foreground/50 bg-background shadow-sm"
                  aria-hidden
                />
                <div className="min-w-0 space-y-2 text-sm leading-relaxed text-muted-foreground">
                  <p>
                    By checking this box, I agree to receive SMS notifications from CallPilot related to my
                    business account, including call summaries, missed call alerts, and urgent service
                    notifications. Message frequency varies. Msg &amp; data rates may apply. Reply STOP to opt out
                    and HELP for help.
                  </p>
                  <p className="text-xs text-muted-foreground/90">
                    <Link href="/privacy" className="font-medium text-primary underline-offset-4 hover:underline">
                      Privacy Policy
                    </Link>
                    <span className="mx-1.5 text-muted-foreground/50">&middot;</span>
                    <Link href="/terms" className="font-medium text-primary underline-offset-4 hover:underline">
                      Terms of Service
                    </Link>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled
                className="mt-6 w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground opacity-90 shadow-soft"
              >
                Activate notifications
              </button>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">Opt-out and help</h2>
            <ul className="space-y-2 pl-4 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                Reply <span className="font-mono font-semibold text-foreground">STOP</span> to unsubscribe at any
                time.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                Reply <span className="font-mono font-semibold text-foreground">HELP</span> for help.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                Message frequency varies.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                Msg &amp; data rates may apply.
              </li>
            </ul>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Users can reply STOP to unsubscribe at any time or HELP for help. For additional support, contact{" "}
              <a href="mailto:support@trycallpilot.co" className="font-medium text-primary hover:underline">
                support@trycallpilot.co
              </a>
              .
            </p>
          </section>

          <section className="space-y-3 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-lg font-semibold">Related policies</h2>
            <p className="text-sm text-muted-foreground">
              <Link href="/privacy" className="font-medium text-primary hover:underline">
                Privacy Policy
              </Link>
              <span className="mx-2 text-muted-foreground/40">|</span>
              <Link href="/terms" className="font-medium text-primary hover:underline">
                Terms of Service
              </Link>
            </p>
          </section>
        </div>

        <p className="mt-10 text-center text-xs text-muted-foreground/80">
          This page is provided to document CallPilot&apos;s SMS consent and notification process.
        </p>
      </main>
    </div>
  );
}

SmsConsentPage.getLayout = (page: ReactElement) => page;
