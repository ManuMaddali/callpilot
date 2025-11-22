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
    <div className="card" style={{ maxWidth: "400px" }}>
      <h1>Login</h1>
      <p className="muted">Enter the email and password you created during onboarding.</p>
      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {error && <p className="muted">{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? "Signing in…" : "Login"}
        </button>
      </form>
      {isAuthenticated && (
        <p className="muted" style={{ marginTop: "1rem" }}>
          Redirecting…
        </p>
      )}
    </div>
  );
}

