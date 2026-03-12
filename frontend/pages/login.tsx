import Link from "next/link";
import Head from "next/head";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import type { ReactElement } from "react";

import AuthOnboardingLayout from "../components/plumbers/AuthOnboardingLayout";
import { PrimaryCTA, SecondaryCTA } from "../components/marketing/CTA";
import { useAuth } from "../hooks/useAuth";
import { BRAND_NAME } from "../lib/brand";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading, business } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const requestedNextRoute = useMemo(() => {
    const query = router.query.next;
    if (typeof query === "string" && query.startsWith("/")) {
      return query;
    }
    return "/dashboard";
  }, [router.query.next]);

  const isPlumberFunnel = requestedNextRoute.startsWith("/plumbers");
  const inviteMessage = typeof router.query.message === "string" && router.query.message === "invite_required";

  const resolveNextRoute = useCallback(
    (category: string | undefined, onboardingComplete: boolean | undefined) => {
      const defaultRoute = category === "plumber" ? "/plumbers/app/overview" : "/dashboard";
      const normalized = requestedNextRoute || defaultRoute;
      if (category === "plumber") {
        if (!onboardingComplete) {
          return "/plumbers/setup";
        }
        // If already onboarded, never send plumbers back to the setup/activate funnel.
        // This avoids "onboarding again" when a login link uses next=/plumbers/activate.
        if (normalized === "/plumbers/setup" || normalized === "/plumbers/activate") {
          return "/plumbers/app/overview";
        }
        return normalized.startsWith("/plumbers") ? normalized : "/plumbers/app/overview";
      }
      return normalized;
    },
    [requestedNextRoute]
  );

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      void router.replace(resolveNextRoute(business?.category, business?.onboarding_complete));
    }
  }, [business?.category, business?.onboarding_complete, isAuthenticated, isLoading, resolveNextRoute, router]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await login(email, password);
      void router.replace(resolveNextRoute(response.business.category, response.business.onboarding_complete));
    } catch (err) {
      // Keep errors short and non-scary.
      setError("Unable to sign in. Check your email and password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthOnboardingLayout title={`Log in to ${BRAND_NAME}`} subtitle="Use the account created through your invite link.">
      <Head>
        <title>{`Log in | ${BRAND_NAME}`}</title>
        <meta name="description" content={`Secure invite-only login for ${BRAND_NAME}.`} />
        <meta property="og:title" content={`Log in | ${BRAND_NAME}`} />
        <meta property="og:description" content={`Secure invite-only login for ${BRAND_NAME}.`} />
        <meta property="og:site_name" content={BRAND_NAME} />
        <meta name="twitter:title" content={`Log in | ${BRAND_NAME}`} />
        <meta name="twitter:description" content={`Secure invite-only login for ${BRAND_NAME}.`} />
      </Head>
      {inviteMessage && !isAuthenticated ? (
        <div className="mx-auto mb-4 w-full max-w-md rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground shadow-soft">
          <span className="font-semibold text-foreground">Invite required.</span> Check your email for an invite link.
        </div>
      ) : null}

      <div className="mx-auto w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-soft-lg">
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="text"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              className="mb-0 bg-surface"
              required
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="mb-0 bg-surface"
              required
            />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Signing in…" : "Log in"}
          </button>
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/reset-password" className="font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          </p>
        </form>

        <div className="mt-4 space-y-3 text-center">
          {isAuthenticated ? <p className="text-sm text-muted-foreground">Redirecting…</p> : null}
          {!isAuthenticated && (
            <p className="text-xs text-muted-foreground">
              {isPlumberFunnel ? (
                <>Invite-only early access. Use the invite link we sent you.</>
              ) : (
                <>
                  Don&apos;t have an account?{" "}
                  <Link href="/signup" className="font-medium text-primary hover:underline">
                    Sign up
                  </Link>
                </>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto mt-4 w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-soft-lg">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">No invite?</p>
          <p className="text-sm text-muted-foreground">We’re onboarding a few plumbing teams at a time.</p>
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <PrimaryCTA
            href="https://calendly.com/manumaddali1999/30min"
            className="w-full sm:w-auto"
          >
            Book a demo
          </PrimaryCTA>
          <SecondaryCTA href="/technology" className="w-full sm:w-auto">
            See the tech
          </SecondaryCTA>
        </div>
      </div>
    </AuthOnboardingLayout>
  );
}

LoginPage.getLayout = (page: ReactElement) => page;

