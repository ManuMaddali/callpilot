import Link from "next/link";

export default function BillingCancelPage() {
  return (
    <div className="card">
      <h1>Checkout cancelled</h1>
      <p className="muted">No worries—your existing subscription hasn’t changed.</p>
      <Link href="/pricing">
        <button type="button">Pick another plan</button>
      </Link>
    </div>
  );
}

