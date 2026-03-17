import Link from "next/link";
import Head from "next/head";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import type { ReactElement } from "react";

import { AnimatedBackground } from "@/components/landing/animated-background";
import { Footer } from "@/components/landing/footer";
import { Header } from "@/components/landing/header";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CALENDLY_URL } from "@/components/landing/links";
import { useAuth } from "@/hooks/useAuth";
import { usePlumberTheme } from "@/hooks/usePlumberTheme";
import { BRAND_NAME } from "@/lib/brand";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading, business } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  usePlumberTheme();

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
    <div className="callpilot-landing min-h-screen overflow-x-hidden bg-[#06080d] text-foreground relative">
      <Head>
        <title>{`Log in | ${BRAND_NAME}`}</title>
        <meta name="description" content={`Secure invite-only login for ${BRAND_NAME}.`} />
        <meta property="og:title" content={`Log in | ${BRAND_NAME}`} />
        <meta property="og:description" content={`Secure invite-only login for ${BRAND_NAME}.`} />
        <meta property="og:site_name" content={BRAND_NAME} />
        <meta name="twitter:title" content={`Log in | ${BRAND_NAME}`} />
        <meta name="twitter:description" content={`Secure invite-only login for ${BRAND_NAME}.`} />
      </Head>

      <AnimatedBackground />
      <Header />

      <main className="relative z-10 pt-28 pb-24">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="mx-auto max-w-xl text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-medium">
              Invite-only access
            </div>
            <h1 className="mt-6 text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.1] text-foreground">
              Log in to {BRAND_NAME}
            </h1>
            <p className="mt-4 text-muted-foreground text-base sm:text-lg">
              Use the account created through your invite link.
            </p>
          </div>

          {inviteMessage && !isAuthenticated ? (
            <div className="mx-auto mt-6 w-full max-w-md rounded-2xl glass-card px-4 py-3 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">Invite required.</span> Check your email for an invite link.
            </div>
          ) : null}

          <div className="mx-auto mt-6 w-full max-w-md rounded-3xl glass-card p-6">
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <label htmlFor="email" className="text-xs uppercase tracking-wider text-muted-foreground">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  className="h-11 rounded-xl border-white/10 bg-white/[0.04] text-foreground placeholder:text-muted-foreground"
                  required
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="password" className="text-xs uppercase tracking-wider text-muted-foreground">
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-11 rounded-xl border-white/10 bg-white/[0.04] text-foreground placeholder:text-muted-foreground"
                  required
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <button
                type="submit"
                disabled={submitting}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 w-full rounded-full bg-cyan-500 hover:bg-cyan-400 text-[#06080d] font-medium btn-glow btn-shimmer"
                )}
              >
                {submitting ? "Signing in…" : "Log in"}
              </button>
              <p className="text-center text-xs text-muted-foreground">
                <Link href="/reset-password" className="font-medium text-cyan-300 hover:text-cyan-200">
                  Forgot password?
                </Link>
              </p>
            </form>

            <div className="mt-4 space-y-3 text-center">
              {isAuthenticated ? <p className="text-sm text-muted-foreground">Redirecting…</p> : null}
              {!isAuthenticated && isPlumberFunnel ? (
                <p className="text-xs text-muted-foreground">Invite-only early access. Use the invite link we sent you.</p>
              ) : null}
            </div>
          </div>

          <div className="mx-auto mt-6 w-full max-w-md rounded-3xl glass-card p-6">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-foreground">No invite?</p>
              <p className="text-sm text-muted-foreground">We’re onboarding a few plumbing teams at a time.</p>
            </div>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <a
                href={CALENDLY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-11 w-full sm:w-auto rounded-full bg-cyan-500 hover:bg-cyan-400 text-[#06080d] font-medium btn-glow"
                )}
              >
                Book a demo
              </a>
              <Link
                href="/technology"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-11 w-full sm:w-auto rounded-full border-white/10 bg-white/[0.02] text-foreground hover:bg-white/[0.05]"
                )}
              >
                See the tech
              </Link>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

LoginPage.getLayout = (page: ReactElement) => page;

