import { useState } from "react";

import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";

function PlumberSettingsPage() {
  const [intakeToggles, setIntakeToggles] = useState({
    collectAddress: true,
    askUrgency: true,
    requestPhotos: false,
  });

  const [keywords, setKeywords] = useState("flooding, burst pipe, gas smell, no hot water");
  const [coverageHours, setCoverageHours] = useState({ start: "06:00", end: "20:00" });
  const [escalationMethod, setEscalationMethod] = useState("sms");

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Intake script</h2>
          <p className="text-sm text-muted">Toggle what the AI asks on every call.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            {
              id: "collectAddress",
              label: "Collect address",
              description: "Confirm service address up front.",
            },
            {
              id: "askUrgency",
              label: "Ask urgency",
              description: "Flag emergency situations immediately.",
            },
            {
              id: "requestPhotos",
              label: "Request photos",
              description: "Send MMS link after the call.",
            },
          ].map((item) => (
            <label key={item.id} className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-text">{item.label}</span>
                <input
                  type="checkbox"
                  checked={intakeToggles[item.id as keyof typeof intakeToggles]}
                  onChange={(event) =>
                    setIntakeToggles((prev) => ({ ...prev, [item.id]: event.target.checked }))
                  }
                  className="h-4 w-4 rounded border-border bg-surface"
                />
              </div>
              <p className="text-xs text-muted">{item.description}</p>
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Emergency keywords</h2>
          <p className="text-sm text-muted">AI escalates when any of these phrases are detected.</p>
        </div>
        <textarea
          rows={3}
          value={keywords}
          onChange={(event) => setKeywords(event.target.value)}
          placeholder="flooding, burst pipe, gas smell"
        />
        <button type="button" className="secondary w-full">
          Save keywords
        </button>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Coverage hours</h2>
          <p className="text-sm text-muted">Define when the AI receptionist answers live.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="coverageStart">Opening time</label>
            <input
              id="coverageStart"
              type="time"
              value={coverageHours.start}
              onChange={(event) => setCoverageHours((prev) => ({ ...prev, start: event.target.value }))}
            />
          </div>
          <div>
            <label htmlFor="coverageEnd">Closing time</label>
            <input
              id="coverageEnd"
              type="time"
              value={coverageHours.end}
              onChange={(event) => setCoverageHours((prev) => ({ ...prev, end: event.target.value }))}
            />
          </div>
        </div>
        <button type="button" className="secondary w-full">
          Update hours
        </button>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Escalation preferences</h2>
          <p className="text-sm text-muted">Choose how your team receives emergency alerts.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="escalationMethod">Alert method</label>
            <select
              id="escalationMethod"
              value={escalationMethod}
              onChange={(event) => setEscalationMethod(event.target.value)}
            >
              <option value="sms">SMS to on-call tech</option>
              <option value="call">Phone call to dispatcher</option>
              <option value="email">Email summary</option>
            </select>
          </div>
          <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">
            Route emergency calls instantly to your on-call line and send a full summary with the caller&apos;s address.
          </div>
        </div>
        <button type="button" className="secondary w-full">
          Save escalation settings
        </button>
      </section>
    </div>
  );
}

PlumberSettingsPage.getLayout = (page) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberSettingsPage, { allowIncompleteOnboarding: true });
