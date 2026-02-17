import { useRouter } from "next/router";
import type { ComponentType, ReactElement } from "react";
import { useEffect, useRef, useState } from "react";

import MarketingLayout from "../../components/plumbers/MarketingLayout";
import { withProtectedPage } from "../../components/ProtectedRoute";
import { useAuth } from "../../hooks/useAuth";
import { useApi } from "../../hooks/useApi";
import { usePlumberLeadDraft } from "../../hooks/usePlumberLeadDraft";

function PlumberActivatePage() {
  const router = useRouter();
  const api = useApi();
  const { business } = useAuth();
  const { draft, loading, clearDraft } = usePlumberLeadDraft();
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasStartedProvisioning = useRef(false);

  useEffect(() => {
    if (loading) {
      return;
    }
    // If the business is already onboarded, skip this funnel page entirely.
    if (business?.category === "plumber" && business?.onboarding_complete) {
      clearDraft();
      void router.replace("/plumbers/app/overview");
      return;
    }
    if (!draft && !hasStartedProvisioning.current) {
      void router.replace("/plumbers/setup");
      return;
    }
    if (!draft || hasStartedProvisioning.current) {
      return;
    }
    hasStartedProvisioning.current = true;
    let cancelled = false;
    setError(null);
    const persistOnboarding = async () => {
      try {
        await api.put("/plumbers/onboarding", {
          business_name: draft.businessName,
          business_phone: draft.businessPhone,
          owner_sms_phone: draft.ownerSmsPhone,
          twilio_phone_number: draft.twilioPhoneNumber || null,
          service_zip: draft.serviceZip,
          after_hours: draft.afterHours,
          preferred_contact: draft.preferredContact,
          opening_hour: draft.coverageStart,
          closing_hour: draft.coverageEnd,
        });
        if (cancelled) {
          return;
        }
        clearDraft();
        await router.replace("/plumbers/app/overview");
      } catch (_err) {
        if (cancelled) {
          return;
        }
        setError("We couldn't finish setup. Please try again.");
        setIsProvisioning(false);
      }
    };

    const timer = window.setTimeout(() => {
      setIsProvisioning(true);
      void persistOnboarding();
    }, 1400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [api, business?.category, business?.onboarding_complete, clearDraft, draft, loading, router]);

  return (
    <MarketingLayout showHeader={false}>
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-soft-lg space-y-4 max-w-lg text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-strong text-lg font-semibold">
            ✓
          </div>
          <h1 className="text-2xl font-semibold text-text">Setting up your AI receptionist…</h1>
          <p className="text-sm text-muted">
            We&apos;re building your plumber workspace, configuring call flows, and prepping your onboarding checklist.
          </p>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <div className="space-y-2">
            <div className="h-2 w-full rounded-full bg-border/60" />
            <div className="h-2 w-4/5 rounded-full bg-border/60" />
            <div className="h-2 w-3/5 rounded-full bg-border/60" />
          </div>
          <p className="text-xs text-muted">Provisioning plumber tools…</p>
        </div>
      </div>
    </MarketingLayout>
  );
}

const ProtectedPlumberActivatePage = withProtectedPage(PlumberActivatePage, { allowIncompleteOnboarding: true });
(ProtectedPlumberActivatePage as ComponentType<unknown> & { getLayout?: (page: ReactElement) => ReactElement }).getLayout = (page: ReactElement) => page;

export default ProtectedPlumberActivatePage;
