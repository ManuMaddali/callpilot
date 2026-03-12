import Link from "next/link";
import Head from "next/head";
import { FormEvent, useState } from "react";
import type { ReactElement } from "react";

import AuthOnboardingLayout from "../components/plumbers/AuthOnboardingLayout";
import { BRAND_NAME } from "../lib/brand";
import { getApiBaseUrl } from "../lib/apiBase";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${getApiBaseUrl()}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, new_password: newPassword }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.detail || "Something went wrong.");
      }

      setSuccess(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthOnboardingLayout title="Reset your password" subtitle="Enter your email and a new password.">
      <Head>
        <title>{`Reset Password | ${BRAND_NAME}`}</title>
        <meta name="description" content={`Reset your ${BRAND_NAME} password.`} />
      </Head>

      <div className="mx-auto w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-soft-lg">
        {success ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-foreground font-semibold">Password updated!</p>
            <p className="text-sm text-muted-foreground">You can now log in with your new password.</p>
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white shadow-soft transition hover:bg-accent-strong"
            >
              Go to login
            </Link>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mb-0 bg-surface"
                required
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="mb-0 bg-surface"
                required
                minLength={8}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="confirm-password">Confirm password</label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="mb-0 bg-surface"
                required
                minLength={8}
              />
            </div>
            {error && <p className="text-sm text-danger">{error}</p>}
            <button type="submit" disabled={submitting} className="w-full">
              {submitting ? "Resetting…" : "Reset password"}
            </button>
            <p className="text-center text-xs text-muted-foreground">
              <Link href="/login" className="font-medium text-primary hover:underline">
                Back to login
              </Link>
            </p>
          </form>
        )}
      </div>
    </AuthOnboardingLayout>
  );
}

ResetPasswordPage.getLayout = (page: ReactElement) => page;
