import Link from "next/link";
import { useRouter } from "next/router";
import type { FormEvent, ReactElement } from "react";
import { useEffect, useState } from "react";

import MarketingLayout from "../../components/plumbers/MarketingLayout";
import { useAuth } from "../../hooks/useAuth";
import { usePlumberLeadDraft } from "../../hooks/usePlumberLeadDraft";

type PreferredContact = "sms" | "email";

export default function PlumberSetupPage() {
  const router = useRouter();
  const { isAuthenticated, business } = useAuth();
  const { draft, saveDraft } = usePlumberLeadDraft();
  const isAlreadyOnboarded = Boolean(business?.category === "plumber" && business?.onboarding_complete);

  const [formValues, setFormValues] = useState({
    businessName: "",
    businessPhone: "",
    ownerSmsPhone: "",
    twilioPhoneNumber: "",
    serviceZip: "",
    afterHours: true,
    preferredContact: "sms" as PreferredContact,
    coverageStart: "08:00",
    coverageEnd: "18:00",
  });

  useEffect(() => {
    if (isAlreadyOnboarded) {
      void router.replace("/plumbers/app/overview");
    }
  }, [isAlreadyOnboarded, router]);

  useEffect(() => {
    if (!draft) {
      return;
    }
    setFormValues({
      businessName: draft.businessName,
      businessPhone: draft.businessPhone,
      ownerSmsPhone: draft.ownerSmsPhone || draft.businessPhone || "",
      twilioPhoneNumber: draft.twilioPhoneNumber || "",
      serviceZip: draft.serviceZip,
      afterHours: draft.afterHours,
      preferredContact: draft.preferredContact,
      coverageStart: draft.coverageStart ?? "08:00",
      coverageEnd: draft.coverageEnd ?? "18:00",
    });
  }, [draft]);

  const handleChange = (field: keyof typeof formValues, value: string | boolean) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isAlreadyOnboarded) {
      void router.push("/plumbers/app/overview");
      return;
    }
    saveDraft(formValues);
    if (isAuthenticated) {
      void router.push("/plumbers/activate");
      return;
    }
    void router.push("/login?next=/plumbers/setup&message=invite_required");
  };

  return (
    <MarketingLayout
      navLinks={[
        { href: "/plumbers#how-it-works", label: "How it works" },
        { href: "/plumbers#pricing", label: "Pricing" },
        { href: "/plumbers#faq", label: "FAQ" },
      ]}
      ctaSlot={
        <Link href="/login?next=/plumbers/activate" className="app-login">
          I have an invite
        </Link>
      }
    >
      <div className="space-y-10">
        <div className="space-y-3">
          <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-strong">
            Step 1 of 3
          </span>
          <h1 className="text-3xl font-semibold text-text">Tell us about your plumbing business</h1>
          <p className="text-sm text-muted max-w-2xl">
            No login required. We&apos;ll use this to configure your AI receptionist and build the right after-hours flow.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-6">
          <div>
            <label htmlFor="businessName">Business name</label>
            <input
              id="businessName"
              type="text"
              placeholder="e.g. Rapid Rooter Plumbing"
              value={formValues.businessName}
              onChange={(event) => handleChange("businessName", event.target.value)}
              required
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="businessPhone">Main business line</label>
              <input
                id="businessPhone"
                type="tel"
                placeholder="(555) 123-4567"
                value={formValues.businessPhone}
                onChange={(event) => handleChange("businessPhone", event.target.value)}
                required
              />
              <p className="mt-1 text-xs text-muted">
                This is the number customers already know (website, trucks). You will forward it to your AI line.
              </p>
            </div>
            <div>
              <label htmlFor="serviceZip">Primary service zip</label>
              <input
                id="serviceZip"
                type="text"
                placeholder="94110"
                value={formValues.serviceZip}
                onChange={(event) => handleChange("serviceZip", event.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="ownerSmsPhone">Owner / on-call SMS number</label>
              <input
                id="ownerSmsPhone"
                type="tel"
                placeholder="(555) 222-3333"
                value={formValues.ownerSmsPhone}
                onChange={(event) => handleChange("ownerSmsPhone", event.target.value)}
                required
              />
              <p className="mt-1 text-xs text-muted">We text call summaries and missed-call alerts to this number.</p>
            </div>
            <div>
              <label htmlFor="twilioPhoneNumber">Twilio AI phone number (optional)</label>
              <input
                id="twilioPhoneNumber"
                type="tel"
                placeholder="+15551234567"
                value={formValues.twilioPhoneNumber}
                onChange={(event) => handleChange("twilioPhoneNumber", event.target.value)}
              />
              <p className="mt-1 text-xs text-muted">
                If you already have a Twilio number provisioned, paste it here (E.164). You can add it later in Settings.
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-surface-alt p-4">
              <p className="text-sm font-semibold text-text">After-hours coverage</p>
              <p className="text-xs text-muted">
                We can answer calls after-hours and send summary SMS to your on-call tech.
              </p>
              <label className="mt-3 inline-flex items-center gap-3 text-sm text-text">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border bg-surface"
                  checked={formValues.afterHours}
                  onChange={(event) => handleChange("afterHours", event.target.checked)}
                />
                Yes, capture after-hours calls
              </label>
            </div>
            <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
              <label htmlFor="preferredContact">Preferred lead follow-up</label>
              <select
                id="preferredContact"
                value={formValues.preferredContact}
                onChange={(event) => handleChange("preferredContact", event.target.value as PreferredContact)}
              >
                <option value="sms">SMS text message</option>
                <option value="email">Email summary</option>
              </select>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-4">
            <div>
              <p className="text-sm font-semibold text-text">Business hours</p>
              <p className="text-xs text-muted">Let the AI know when you are available to answer live.</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="coverageStart">Opening time</label>
                <input
                  id="coverageStart"
                  type="time"
                  value={formValues.coverageStart}
                  onChange={(event) => handleChange("coverageStart", event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="coverageEnd">Closing time</label>
                <input
                  id="coverageEnd"
                  type="time"
                  value={formValues.coverageEnd}
                  onChange={(event) => handleChange("coverageEnd", event.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/plumbers" className="text-sm font-semibold text-muted hover:text-text">
              ← Back to plumber landing
            </Link>
            <button type="submit" className="primary">
              Continue to account setup
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-border bg-surface-alt p-5 text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login?next=/plumbers/activate" className="font-semibold text-accent">
            Use your invite to continue
          </Link>
          .
        </div>
        <div className="rounded-2xl border border-border bg-surface-alt p-5 text-sm text-muted">
          Invite required. Check your email for an invite link.
        </div>
      </div>
    </MarketingLayout>
  );
}

PlumberSetupPage.getLayout = (page: ReactElement) => page;
