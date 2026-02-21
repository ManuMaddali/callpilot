import Link from "next/link";
import type { ReactElement } from "react";

import PlumberMockLayout from "../../../components/plumbers/PlumberMockLayout";

const showcasePages = [
  {
    href: "/plumbers/mock/overview",
    title: "Overview mock",
    description: "Full dashboard overview with metrics, jobs, and owner actions.",
  },
  {
    href: "/plumbers/mock/leads",
    title: "Leads / Bookings mock",
    description: "Lead pipeline with realistic inbound call summaries and statuses.",
  },
  {
    href: "/plumbers/mock/after-hours",
    title: "After-hours mock",
    description: "After-hours workflow cards and captured emergency call examples.",
  },
];

function PlumberMockIndexPage() {
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg">
        <h2 className="text-xl font-semibold text-text">Mock showcase pages</h2>
        <p className="mt-2 text-sm text-muted">
          Temporary pages with realistic demo data for screenshots and social posts.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {showcasePages.map((page) => (
          <Link
            key={page.href}
            href={page.href}
            className="rounded-3xl border border-border bg-surface p-5 shadow-soft-lg transition hover:bg-surface-alt"
          >
            <p className="text-base font-semibold text-text">{page.title}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{page.description}</p>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-accent-strong">Open page</p>
          </Link>
        ))}
      </section>
    </div>
  );
}

PlumberMockIndexPage.getLayout = (page: ReactElement) => <PlumberMockLayout>{page}</PlumberMockLayout>;

export default PlumberMockIndexPage;
