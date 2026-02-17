import { useRouter } from "next/router";
import { useEffect, useMemo } from "react";
import type { ComponentType } from "react";

import { useAuth } from "../hooks/useAuth";
import { useOnboardingStatus } from "../hooks/useOnboardingStatus";

type ProtectedPageOptions = {
  allowIncompleteOnboarding?: boolean;
};

export function withProtectedPage<P extends object>(PageComponent: ComponentType<P>, options: ProtectedPageOptions = {}) {
  function ProtectedPage(props: P) {
    const { allowIncompleteOnboarding = false } = options;
    const router = useRouter();
    const { isAuthenticated, isLoading, business } = useAuth();
    const loginDestination = useMemo(() => {
      return router.asPath && router.asPath !== "/login"
        ? { pathname: "/login", query: { next: router.asPath } }
        : { pathname: "/login" };
    }, [router.asPath]);

    const onboardingDestination = useMemo(() => {
      // Plumber accounts should never be pushed through the legacy SMB onboarding wizard.
      if (business?.category === "plumber") {
        return "/plumbers/setup";
      }
      return "/onboarding";
    }, [business?.category]);

    useEffect(() => {
      if (!isLoading && !isAuthenticated) {
        void router.replace(loginDestination);
      }
    }, [isAuthenticated, isLoading, loginDestination, router]);

    const shouldCheckOnboarding = !allowIncompleteOnboarding && isAuthenticated;
    const {
      status: onboardingStatus,
      loading: onboardingLoading,
    } = useOnboardingStatus({ enabled: shouldCheckOnboarding });

    const shouldRedirectToOnboarding =
      shouldCheckOnboarding &&
      !onboardingLoading &&
      onboardingStatus &&
      !onboardingStatus.onboarding_complete &&
      router.pathname !== onboardingDestination;

    useEffect(() => {
      if (shouldRedirectToOnboarding) {
        void router.replace(onboardingDestination);
      }
    }, [onboardingDestination, router, shouldRedirectToOnboarding]);

    if (isLoading || (shouldCheckOnboarding && onboardingLoading)) {
      return <p className="muted">Checking workspace access…</p>;
    }

    if (!isAuthenticated) {
      return (
        <div className="card">
          <h1>Login required</h1>
          <p className="muted">Please log in to access this page.</p>
          <button type="button" onClick={() => void router.push(loginDestination)}>
            Go to login
          </button>
        </div>
      );
    }

    if (shouldRedirectToOnboarding) {
      return (
        <div className="card">
          <h1>Finish onboarding</h1>
          <p className="muted">We&apos;re redirecting you to complete your business profile.</p>
        </div>
      );
    }

    return <PageComponent {...(props as P & JSX.IntrinsicAttributes)} />;
  }

  ProtectedPage.displayName = `withProtectedPage(${PageComponent.displayName || PageComponent.name || "Component"})`;

  // Preserve Next.js per-page layout on wrapped pages.
  // Without this, pages that set `Page.getLayout = ...` will silently fall back
  // to the default Layout (causing plumber pages to render the legacy shell).
  (ProtectedPage as unknown as { getLayout?: unknown }).getLayout = (PageComponent as unknown as { getLayout?: unknown }).getLayout;

  return ProtectedPage;
}

