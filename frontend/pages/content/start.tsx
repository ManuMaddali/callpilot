import Link from "next/link";

import { withProtectedPage } from "../../components/ProtectedRoute";
import { useTenant } from "../../hooks/useTenant";
import { isFeatureEnabled } from "../../lib/featureFlags";

function StartContentPage() {
  const { subscription } = useTenant();
  const unlocked = isFeatureEnabled(subscription, "social");

  return (
    <div className="card">
      <h1>Start generating content</h1>
      {unlocked ? (
        <>
          <p className="muted">Give us a topic and tone—we&apos;ll craft captions and scripts for every platform.</p>
          <textarea
            placeholder="Describe the offer or promotion…"
            style={{ width: "100%", minHeight: "120px", marginBottom: "1rem" }}
          />
          <button type="button">Generate content</button>
        </>
      ) : (
        <>
          <p className="muted">This feature is included in the Social Pro plan and higher.</p>
          <Link href="/pricing">
            <button type="button">Upgrade to unlock</button>
          </Link>
        </>
      )}
    </div>
  );
}

export default withProtectedPage(StartContentPage);

