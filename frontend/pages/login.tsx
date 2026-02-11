import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";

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
    <div className="min-h-screen flex items-center justify-center bg-bg px-4 py-8">
      <div className="card w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold text-text">Log in to Local AI Growth Suite</h1>
          <p className="muted">Enter the email and password you created during onboarding.</p>
        </div>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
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
              required
            />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Signing in…" : "Log in"}
          </button>
        </form>
        {isAuthenticated && <p className="muted text-center text-sm">Redirecting…</p>}
        {!isAuthenticated && (
          <p className="muted text-center text-xs">
            {isPlumberFunnel ? (
              <>Got an invite? Use the link we sent you.</>
            ) : (
              <>
                Don&apos;t have an account?{" "}
                <Link href="/signup" className="text-accent font-medium">
                  Sign up
                </Link>
              </>
            )}
          </p>
        )}
        {inviteMessage && !isAuthenticated && (
          <p className="text-center text-sm text-muted">Invite required. Check your email for an invite link.</p>
        )}
      </div>
    </div>
  );
}

