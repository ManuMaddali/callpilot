import { useRouter } from "next/router";

import { withProtectedPage } from "../../components/ProtectedRoute";

function StartContentPage() {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="space-y-1 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Create content</h1>
        <p className="muted">Start a social campaign or explore AI content tools.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-2">
          <h2 className="text-lg font-medium text-text">Social video campaigns</h2>
          <p className="muted">
            Upload your visuals and generate ready-to-shoot video ideas for Reels, TikTok, and more.
          </p>
          <button type="button" className="primary" onClick={() => router.push("/social")}>
            Open Social workspace
          </button>
        </div>
        <div className="card space-y-2">
          <h2 className="text-lg font-medium text-text">Review reply studio</h2>
          <p className="muted">
            Jump into the reviews workspace to keep conversations flowing with AI-drafted responses.
          </p>
          <button type="button" className="secondary" onClick={() => router.push("/reviews")}>
            Go to Reviews workspace
          </button>
        </div>
      </div>
    </div>
  );
}

export default withProtectedPage(StartContentPage);

