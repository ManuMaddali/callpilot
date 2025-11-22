import Link from "next/link";

import { useAuth } from "../hooks/useAuth";

export default function Home() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="card">
      <h1>Local AI Growth Suite</h1>
      <p className="muted">
        Manage reviews, generate social content, and run AI phone agents from a single dashboard.
      </p>
      <div style={{ display: "flex", gap: "1rem", marginTop: "1.5rem", flexWrap: "wrap" }}>
        <Link href="/pricing">
          <button type="button">View pricing</button>
        </Link>
        <Link href={isAuthenticated ? "/dashboard" : "/login"}>
          <button type="button">{isAuthenticated ? "Go to dashboard" : "Log in"}</button>
        </Link>
      </div>
    </div>
  );
}

