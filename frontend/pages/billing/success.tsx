import Link from "next/link";

export default function BillingSuccessPage() {
  return (
    <div className="card">
      <h1>Payment successful 🎉</h1>
      <p className="muted">Thanks for upgrading! Your subscription will be active in a few seconds.</p>
      <Link href="/dashboard">
        <button type="button">Return to dashboard</button>
      </Link>
    </div>
  );
}

