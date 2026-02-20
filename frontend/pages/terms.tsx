import Link from "next/link";
import type { ReactElement } from "react";
import { BRAND_NAME, SUPPORT_EMAIL } from "../lib/brand";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto w-full max-w-4xl px-5 py-10 lg:px-8 lg:py-14">
        <div className="space-y-4">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Terms of Service</h1>
          <p className="text-sm text-muted-foreground">Last updated: February 2026</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            By using {BRAND_NAME}, you agree to these terms. If you do not agree, do not use the
            service.
          </p>
        </div>

        <section className="mt-8 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">Service scope</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {BRAND_NAME} provides AI-assisted call intake and communication workflows. It is not a
            licensed emergency response provider, legal advisor, or full dispatch ERP replacement.
          </p>
        </section>

        <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">Your responsibilities</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>You are responsible for final dispatch, scheduling, and operational decisions.</li>
            <li>You must review and comply with applicable telephony, consumer, and local laws.</li>
            <li>You are responsible for account security and authorized use of your workspace.</li>
          </ul>
        </section>

        <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">No warranties</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The service is provided on an &quot;as is&quot; and &quot;as available&quot; basis, without warranties of
            any kind, to the fullest extent permitted by law.
          </p>
        </section>

        <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">Limitation of liability</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            To the fullest extent permitted by law, {BRAND_NAME} and its operators are not liable for
            indirect, incidental, special, consequential, or punitive damages, including lost profits
            or business interruption.
          </p>
        </section>

        <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-semibold">Contact</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            For legal questions, contact{" "}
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

TermsPage.getLayout = (page: ReactElement) => page;
