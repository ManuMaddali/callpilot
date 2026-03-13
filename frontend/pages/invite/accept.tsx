import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import type { ReactElement } from "react";

import AuthOnboardingLayout from "../../components/plumbers/AuthOnboardingLayout";
import { ApiError } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";

function getGenericInviteError(status: number): string {
  if (status === 429) return "Too many attempts. Try again in a minute.";
  if (status >= 400 && status < 500) return "Invite link is invalid or expired.";
  return "Something went wrong. Try again.";
}

export default function InviteAcceptPage() {
  const router = useRouter();
  const { acceptInvite, isAuthenticated, isLoading } = useAuth();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const token = useMemo(() => {
    const queryToken = router.query.token;
    return typeof queryToken === "string" ? queryToken : "";
  }, [router.query.token]);

  const nextRoute = useMemo(() => {
    const queryNext = router.query.next;
    if (typeof queryNext === "string" && queryNext.startsWith("/")) {
      return queryNext;
    }
    return "/plumbers/setup";
  }, [router.query.next]);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      void router.replace(nextRoute);
    }
  }, [isAuthenticated, isLoading, nextRoute, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError("Invalid invite link.");
      return;
    }
    if (password.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/proxy/auth/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, name: name || undefined }),
      });
      if (!res.ok) {
        const status = res.status;
        throw new ApiError(
          status >= 400 && status < 500
            ? "Invite link is invalid or expired."
            : "Something went wrong. Try again.",
          status,
          null
        );
      }
      const data = await res.json();
      // Persist auth same as useAuth.persistAuthPayload
      if (data.access_token) {
        window.localStorage.setItem("lag_token", data.access_token);
        if (data.user) window.localStorage.setItem("lag_user", JSON.stringify(data.user));
        if (data.business) window.localStorage.setItem("lag_business", JSON.stringify(data.business));
      }
      void router.replace(nextRoute);
    } catch (err) {
      if (process.env.NODE_ENV === "development" && err instanceof Error) {
        console.error("[invite/accept]", err instanceof ApiError ? err.message : err.message);
      }
      const message =
        err instanceof ApiError
          ? getGenericInviteError(err.status)
          : "Something went wrong. Try again.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthOnboardingLayout
      title="Accept invite and create your account"
      subtitle="Set your password to activate your plumber workspace."
    >
      <div className="mx-auto w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-soft">
        {!token ? (
          <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 text-center text-sm text-danger">
            Invalid invite link.
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <label htmlFor="name">Your name (optional)</label>
              <input
                id="name"
                type="text"
                placeholder="Taylor Gomez"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                minLength={10}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="confirmPassword">Confirm password</label>
              <input
                id="confirmPassword"
                type="password"
                minLength={10}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-danger">{error}</p>}
            <button type="submit" disabled={submitting} className="w-full">
              {submitting ? "Creating account…" : "Create account"}
            </button>
          </form>
        )}
      </div>
    </AuthOnboardingLayout>
  );
}

InviteAcceptPage.getLayout = (page: ReactElement) => page;
