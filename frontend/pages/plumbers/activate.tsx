import { useRouter } from "next/router";
import { useEffect } from "react";

import MarketingLayout from "../../components/plumbers/MarketingLayout";
import { withProtectedPage } from "../../components/ProtectedRoute";
import { useApi } from "../../hooks/useApi";
import { usePlumberLeadDraft } from "../../hooks/usePlumberLeadDraft";

function PlumberActivatePage() {
  const router = useRouter();
  const api = useApi();
  const { draft, loading, clearDraft } = usePlumberLeadDraft();

  useEffect(() => {
    if (loading) {
      return;
    }
    if (!draft) {
      void router.replace("/plumbers/setup");
      return;
    }
    const persistOnboarding = async () => {
      await api.put("/plumbers/onboarding", {
        business_name: draft.businessName,
        business_phone: draft.businessPhone,
        service_zip: draft.serviceZip,
        after_hours: draft.afterHours,
        preferred_contact: draft.preferredContact,
        opening_hour: draft.coverageStart,
        closing_hour: draft.coverageEnd,
      });
    };

    const timer = window.setTimeout(() => {
      void persistOnboarding().finally(() => {
        clearDraft();
        void router.replace("/plumbers/app/overview");
      });
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [api, clearDraft, draft, loading, router]);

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

ProtectedPlumberActivatePage.getLayout = (page) => page;

export default ProtectedPlumberActivatePage;
