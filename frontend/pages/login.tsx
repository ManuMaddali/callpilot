import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import type { ReactElement } from "react";

import AuthOnboardingLayout from "../components/plumbers/AuthOnboardingLayout";
import { useAuth } from "../hooks/useAuth";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nextRoute = useMemo(() => {
    const query = router.query.next;
    if (typeof query === "string" && query.startsWith("/")) {
      return query;
    }
    return "/dashboard";
  }, [router.query.next]);

  const isPlumberFunnel = nextRoute.startsWith("/plumbers");
  const inviteMessage = typeof router.query.message === "string" && router.query.message === "invite_required";

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      void router.replace(nextRoute);
    }
  }, [isAuthenticated, isLoading, nextRoute, router]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to login.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthOnboardingLayout
      title="Log in to your workspace"
      subtitle="Use the account created through your invite link."
    >
      <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-soft">
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <label htmlFor="email">Username or email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              className="mb-0 rounded-xl border border-border bg-white px-4 py-3 text-base text-foreground placeholder:text-muted-foreground shadow-none focus:border-primary focus:ring-2 focus:ring-primary/30"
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
              className="mb-0 rounded-xl border border-border bg-white px-4 py-3 text-base text-foreground placeholder:text-muted-foreground shadow-none focus:border-primary focus:ring-2 focus:ring-primary/30"
              required
            />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Signing in…" : "Log in"}
          </button>
        </form>

        <div className="mt-4 space-y-2 text-center">
          {isAuthenticated ? <p className="text-sm text-muted-foreground">Redirecting…</p> : null}
          {!isAuthenticated && (
            <p className="text-xs text-muted-foreground">
              {isPlumberFunnel ? (
                <>Invite-only access. Use the invite link we sent you.</>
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
          {inviteMessage && !isAuthenticated && (
            <p className="text-sm text-muted-foreground">Invite required. Check your email for an invite link.</p>
          )}
        </div>
      </div>
    </AuthOnboardingLayout>
  );
}

LoginPage.getLayout = (page: ReactElement) => page;

