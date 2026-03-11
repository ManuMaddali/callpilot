import Link from "next/link";
import type { ReactElement } from "react";
import { BRAND_NAME, SUPPORT_EMAIL } from "../lib/brand";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto w-full max-w-4xl px-5 py-10 lg:px-8 lg:py-14">
        <div className="space-y-4">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">Last updated: March 2026</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            This policy describes how {BRAND_NAME} collects and uses information when you use the
            service. If you do not agree with this policy, do not use the service.
          </p>
        </div>

        <section className="mt-8 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">Data we collect</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Account and business details you provide during onboarding.</li>
            <li>Call metadata, transcripts, extracted intake fields, and system logs.</li>
            <li>Operational usage data for reliability, security, and product improvement.</li>
          </ul>
        </section>

        <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">How we use data</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>To provide AI-assisted call intake and SMS handoff workflows.</li>
            <li>To monitor safety, prevent abuse, and investigate incidents.</li>
            <li>To improve model prompts, orchestration quality, and system performance.</li>
          </ul>
        </section>

        <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">Data sharing and retention</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            We use third-party infrastructure providers (for example telephony, model, hosting, and
            database services) to operate the product. We retain data only as needed for service
            operation, security, compliance, and legitimate business purposes.
          </p>
        </section>

        <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">SMS &amp; text messaging</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            When you activate your {BRAND_NAME} account, you consent to receive automated text messages
            related to your AI receptionist service. These include call summary alerts, missed-call
            notifications, and emergency dispatch notices sent to the phone number you provide during
            onboarding.
          </p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <strong>Message frequency:</strong> Varies based on inbound call volume to your business.
            </li>
            <li>
              <strong>Message and data rates may apply.</strong> Contact your wireless carrier for
              details about your messaging plan.
            </li>
            <li>
              <strong>Opt-out:</strong> Reply <span className="font-mono font-semibold">STOP</span> to
              any message to stop receiving texts. You will receive a one-time confirmation that you have
              been unsubscribed.
            </li>
            <li>
              <strong>Help:</strong> Reply <span className="font-mono font-semibold">HELP</span> to any
              message for support information, or contact us at{" "}
              <a className="underline hover:text-foreground" href={`mailto:${SUPPORT_EMAIL}`}>
                {SUPPORT_EMAIL}
              </a>
              .
            </li>
            <li>
              <strong>No sharing:</strong> We will not sell, rent, or share your mobile phone number with
              third parties for promotional purposes.
            </li>
            <li>
              <strong>Carriers supported:</strong> Compatible with all major US carriers. Carriers are
              not liable for delayed or undelivered messages.
            </li>
          </ul>
        </section>

        <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">Security</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            We apply reasonable technical and organizational controls, but no method of transmission
            or storage is guaranteed to be 100% secure.
          </p>
        </section>

        <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">Contact</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            For privacy requests or questions, contact{" "}
            <a className="underline hover:text-foreground" href={`mailto:${SUPPORT_EMAIL}`}>
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>

        <div className="mt-8">
          <Link href="/plumbers" className="text-sm font-semibold text-primary hover:underline">
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}

PrivacyPage.getLayout = (page: ReactElement) => page;
