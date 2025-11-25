import Link from "next/link";

export default function Home() {
  return (
    <div className="app-content space-y-24">
      <section className="rounded-3xl bg-gradient-to-br from-accent-soft via-surface to-surface-alt p-10 md:p-16 shadow-soft-lg space-y-6">
        <div className="space-y-4 max-w-3xl">
          <h1 className="text-3xl font-semibold leading-snug tracking-tight text-text md:text-5xl">
            AI Growth Tools for Local Businesses —<br />
            Social content, review replies, and AI phone agents<br />
            in one simple platform.
          </h1>
          <p className="muted max-w-2xl">
            Built for restaurants, salons, barbers, wellness shops, and local founders who want predictable growth
            without the manual work.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/signup">
            <button type="button" className="primary">
              Get started
            </button>
          </Link>
          <Link href="/pricing">
            <button type="button" className="secondary">
              View pricing
            </button>
          </Link>
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">The problem</p>
          <h2 className="text-2xl font-semibold text-text">Running growth manually is exhausting.</h2>
          <ul className="space-y-3 text-muted">
            {[
              "Posting social content consistently is hard.",
              "Replies to Google reviews take forever.",
              "Missed calls = lost customers.",
              "Owners can’t do everything.",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-1 h-2 w-2 rounded-full bg-danger"></span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">Our solution</p>
          <h2 className="text-2xl font-semibold text-text">Let AI run the heavy lifting.</h2>
          <ul className="space-y-3 text-muted">
            {[
              "AI that generates ready-to-shoot social content ideas.",
              "AI that replies to Google reviews in your brand voice.",
              "AI phone agent that answers calls, summarizes, routes, and books.",
              "Everything in one dashboard.",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-1 h-2 w-2 rounded-full bg-success"></span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-semibold text-text">Everything you need to stay top of mind</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Social Campaign Builder",
              description:
                "Upload your visuals, describe your promotion, and let AI generate high-performing video concepts for Reels, TikTok, Shorts, and more.",
              link: "/social",
              linkLabel: "Open Social workspace →",
            },
            {
              title: "AI Review Replies",
              description: "Sync Google reviews instantly. Craft empathetic, on-brand replies in one click.",
              link: "/reviews",
              linkLabel: "Open Reviews →",
            },
            {
              title: "AI Receptionist",
              description:
                "An always-available AI agent that answers calls, books appointments, handles FAQs, and summarizes every conversation.",
              link: "/phone",
              linkLabel: "Open Phone Agent →",
            },
            {
              title: "Automation Workflows",
              description:
                "Route AI outputs into your existing tools, trigger follow-ups, and keep your team in sync automatically.",
              link: "/dashboard",
              linkLabel: "Explore automations →",
            },
          ].map((card) => (
            <div key={card.title} className="card space-y-3">
              <h3 className="text-xl font-semibold text-text">{card.title}</h3>
              <p className="muted text-sm">{card.description}</p>
              <Link href={card.link} className="text-sm font-semibold text-accent">
                {card.linkLabel}
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-semibold text-text">How it works</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { step: "Step 1", title: "Tell us about your business", body: "Onboard once with your brand voice." },
            { step: "Step 2", title: "Connect Google (optional)", body: "Sync reviews for auto replies." },
            {
              step: "Step 3",
              title: "Start generating",
              body: "Launch social content, reviews, and automations instantly.",
            },
          ].map((item) => (
            <div key={item.step} className="card space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{item.step}</p>
              <h3 className="text-lg font-semibold text-text">{item.title}</h3>
              <p className="muted text-sm">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-surface-alt p-10 shadow-soft-lg space-y-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted">Why local businesses choose us</p>
        <ul className="grid gap-3 text-text sm:grid-cols-2">
          {[
            "Save 10+ hours a week",
            "Consistent content output",
            "Zero missed calls",
            "Faster review responses",
            "Cleaner operations",
            "Affordable for small teams",
          ].map((benefit) => (
            <li key={benefit} className="flex items-start gap-3">
              <span className="mt-1 h-2 w-2 rounded-full bg-accent"></span>
              {benefit}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4 text-center">
        <h2 className="text-3xl font-semibold text-text">Ready to grow your business?</h2>
        <p className="muted">Try the platform free. No credit card required.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/signup">
            <button type="button" className="primary">
              Get started
            </button>
          </Link>
          <Link href="/pricing">
            <button type="button" className="secondary">
              View pricing
            </button>
          </Link>
        </div>
      </section>
    </div>
  );
}

