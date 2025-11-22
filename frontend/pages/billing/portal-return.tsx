import { useRouter } from "next/router";
import { useEffect } from "react";

import { withProtectedPage } from "../../components/ProtectedRoute";

function BillingPortalReturnPage() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      void router.replace("/dashboard");
    }, 1500);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div className="card">
      <h1>Billing portal closed</h1>
      <p className="muted">You&apos;re all set. We&apos;re taking you back to the dashboard.</p>
      <button type="button" onClick={() => void router.replace("/dashboard")}>
        Return now
      </button>
    </div>
  );
}

export default withProtectedPage(BillingPortalReturnPage);


