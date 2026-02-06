import { useEffect, useState } from "react";

import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";
import { ApiError, useApi } from "../../../hooks/useApi";
import type { PhoneAgentConfig } from "../../../types/phone";

function PlumberSettingsPage() {
  const api = useApi();
  const [intakeToggles, setIntakeToggles] = useState({
    collectAddress: true,
    askUrgency: true,
    requestPhotos: false,
  });

  const [keywords, setKeywords] = useState("flooding, burst pipe, gas smell, no hot water");
  const [coverageHours, setCoverageHours] = useState({ start: "06:00", end: "20:00" });
  const [escalationMethod, setEscalationMethod] = useState("sms");
  const [agentConfig, setAgentConfig] = useState<PhoneAgentConfig | null>(null);
  const [smsSettings, setSmsSettings] = useState({
    enabled: true,
    mode: "all" as "all" | "important_only",
    includeLink: true,
  });
  const [smsSaving, setSmsSaving] = useState(false);
  const [smsMessage, setSmsMessage] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    const loadConfig = async () => {
      try {
        const config = await api.get<PhoneAgentConfig>("/phone/agent");
        if (!isActive) {
          return;
        }
        setAgentConfig(config);
        const verticalConfig =
          config && typeof config.vertical_config_json === "object" && config.vertical_config_json
            ? config.vertical_config_json
            : {};
        const smsConfigRaw = verticalConfig ? (verticalConfig["sms"] as Record<string, unknown> | null) : null;
        const smsConfig = smsConfigRaw && typeof smsConfigRaw === "object" ? smsConfigRaw : {};
        setSmsSettings({
          enabled: smsConfig.enabled !== false,
          mode: smsConfig.mode === "important_only" ? "important_only" : "all",
          includeLink: smsConfig.include_link !== false,
        });
      } catch (err) {
        if (!isActive) {
          return;
        }
        const message =
          err instanceof ApiError ? err.message : "Unable to load phone agent settings right now.";
        setSmsMessage(message);
      }
    };
    void loadConfig();
    return () => {
      isActive = false;
    };
  }, [api]);

  const buildAgentPayload = (config: PhoneAgentConfig, verticalConfig: Record<string, unknown>) => ({
    language: config.language ?? "en",
    vertical_type: config.vertical_type ?? "plumber",
    vertical_config_json: verticalConfig,
    voice_style: config.voice_style ?? "friendly",
    greeting: config.greeting ?? null,
    closing: config.closing ?? null,
    fallback_message: config.fallback_message ?? null,
    instructions: config.instructions ?? null,
    knowledge: config.knowledge ?? null,
    opening_hour: config.opening_hour ?? null,
    closing_hour: config.closing_hour ?? null,
    timezone: config.timezone ?? null,
    order_notification_email: config.order_notification_email ?? null,
    order_webhook_url: config.order_webhook_url ?? null,
  });

  const handleSaveSms = async () => {
    if (!agentConfig) {
      setSmsMessage("Phone agent configuration not available yet.");
      return;
    }
    setSmsSaving(true);
    setSmsMessage(null);
    try {
      const existingVertical =
        typeof agentConfig.vertical_config_json === "object" && agentConfig.vertical_config_json
          ? agentConfig.vertical_config_json
          : {};
      const existingSmsRaw = existingVertical
        ? (existingVertical["sms"] as Record<string, unknown> | null)
        : null;
      const existingSms =
        existingSmsRaw && typeof existingSmsRaw === "object" ? existingSmsRaw : {};
      const updatedSms = {
        ...existingSms,
        enabled: smsSettings.enabled,
        mode: smsSettings.mode,
        include_link: smsSettings.includeLink,
        throttle_minutes:
          typeof existingSms["throttle_minutes"] === "number" ? existingSms["throttle_minutes"] : 0,
      };
      const payload = buildAgentPayload(agentConfig, { ...existingVertical, sms: updatedSms });
      const saved = await api.put<PhoneAgentConfig>("/phone/agent", payload);
      setAgentConfig(saved);
      setSmsMessage("SMS settings saved.");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Failed to save SMS settings.";
      setSmsMessage(message);
    } finally {
      setSmsSaving(false);
    }
  };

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

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Owner SMS summaries</h2>
          <p className="text-sm text-muted">Send an SMS summary after each inbound call.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-text">Enable SMS</span>
              <input
                type="checkbox"
                checked={smsSettings.enabled}
                onChange={(event) =>
                  setSmsSettings((prev) => ({ ...prev, enabled: event.target.checked }))
                }
                className="h-4 w-4 rounded border-border bg-surface"
              />
            </div>
            <p className="text-xs text-muted">Send summaries to the owner phone number.</p>
          </label>
          <label className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-text">Text me after every call</span>
              <input
                type="checkbox"
                checked={smsSettings.mode === "all"}
                onChange={() =>
                  setSmsSettings((prev) => ({ ...prev, mode: "all" }))
                }
                disabled={!smsSettings.enabled}
                className="h-4 w-4 rounded border-border bg-surface"
              />
            </div>
            <p className="text-xs text-muted">Get a summary for completed calls too.</p>
          </label>
          <label className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-text">Only emergency / missed</span>
              <input
                type="checkbox"
                checked={smsSettings.mode === "important_only"}
                onChange={() =>
                  setSmsSettings((prev) => ({ ...prev, mode: "important_only" }))
                }
                disabled={!smsSettings.enabled}
                className="h-4 w-4 rounded border-border bg-surface"
              />
            </div>
            <p className="text-xs text-muted">Limit SMS to urgent or missed calls.</p>
          </label>
        </div>
        {smsMessage ? <p className="text-xs text-muted">{smsMessage}</p> : null}
        <button type="button" className="secondary w-full" onClick={() => void handleSaveSms()}>
          {smsSaving ? "Saving..." : "Save SMS settings"}
        </button>
      </section>
    </div>
  );
}

PlumberSettingsPage.getLayout = (page) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberSettingsPage, { allowIncompleteOnboarding: true });
