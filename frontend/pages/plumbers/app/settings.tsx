import type { ReactElement } from "react";
import { useEffect, useState } from "react";

import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";
import { ApiError, useApi } from "../../../hooks/useApi";
import type { PhoneAgentConfig } from "../../../types/phone";

const COMMON_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "UTC",
] as const;

function PlumberSettingsPage() {
  const api = useApi();
  const [agentConfig, setAgentConfig] = useState<PhoneAgentConfig | null>(null);
  const [twilioNumberInput, setTwilioNumberInput] = useState("");
  const [ownerSmsNumberInput, setOwnerSmsNumberInput] = useState("");
  const [routingSaving, setRoutingSaving] = useState(false);
  const [routingMessage, setRoutingMessage] = useState<string | null>(null);
  const [coverageHours, setCoverageHours] = useState({ start: "08:00", end: "18:00" });
  const [timeZone, setTimeZone] = useState("America/New_York");
  const [hoursSaving, setHoursSaving] = useState(false);
  const [hoursMessage, setHoursMessage] = useState<string | null>(null);
  const [smsSettings, setSmsSettings] = useState({
    enabled: true,
    mode: "all" as "all" | "important_only",
    includeLink: true,
  });
  const [smsSaving, setSmsSaving] = useState(false);
  const [smsMessage, setSmsMessage] = useState<string | null>(null);
  const [activationStatus, setActivationStatus] = useState<"paused" | "test" | "active">("paused");
  const [testAllowlistInput, setTestAllowlistInput] = useState("");
  const [forwardToNumber, setForwardToNumber] = useState("");
  const [activationSaving, setActivationSaving] = useState(false);
  const [activationMessage, setActivationMessage] = useState<string | null>(null);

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
        setOwnerSmsNumberInput(typeof smsConfig.owner_phone === "string" ? smsConfig.owner_phone : "");
        setTwilioNumberInput(typeof config.twilio_phone_number === "string" ? config.twilio_phone_number : "");
        const status =
          config.activation_status === "active" || config.activation_status === "test"
            ? config.activation_status
            : "paused";
        setActivationStatus(status);
        const allowlist = Array.isArray(config?.test_allowlist) ? config.test_allowlist : [];
        setTestAllowlistInput(allowlist.join(", "));
        setForwardToNumber(config?.forward_to_number ?? "");
        setCoverageHours({
          start: typeof config.opening_hour === "string" && config.opening_hour ? config.opening_hour.slice(0, 5) : "08:00",
          end: typeof config.closing_hour === "string" && config.closing_hour ? config.closing_hour.slice(0, 5) : "18:00",
        });
        setTimeZone(typeof config.timezone === "string" && config.timezone ? config.timezone : "America/New_York");
      } catch (err) {
        if (!isActive) {
          return;
        }
        if (process.env.NODE_ENV === "development" && err instanceof Error) {
          console.error("[plumber settings load]", err instanceof ApiError ? err.message : err.message);
        }
        setSmsMessage("Unable to load phone agent settings right now.");
      }
    };
    void loadConfig();
    return () => {
      isActive = false;
    };
  }, [api]);

  const normalizePhone = (value: string) => {
    const trimmed = value.trim();
    const hasPlus = trimmed.startsWith("+");
    const digits = trimmed.replace(/[\s\-()]/g, "").replace(/[^\d]/g, "");
    return hasPlus ? `+${digits}` : digits;
  };
  const isValidE164 = (value: string) => /^\+[1-9]\d{7,14}$/.test(value);

  const getGenericActivationError = (status: number): string => {
    if (status === 403) return "You don't have permission to update these settings.";
    if (status === 429) return "Too many attempts. Try again in a minute.";
    if (status >= 500) return "Something went wrong. Try again.";
    if (status >= 400 && status < 500) return "Couldn't save activation settings. Please check your inputs.";
    return "Something went wrong. Try again.";
  };

  const getGenericHoursError = (status: number): string => {
    if (status === 403) return "You don't have permission to update these settings.";
    if (status === 429) return "Too many attempts. Try again in a minute.";
    if (status >= 500) return "Something went wrong. Try again.";
    if (status >= 400 && status < 500) return "Couldn't save coverage hours. Please check your inputs.";
    return "Something went wrong. Try again.";
  };

  const parseAllowlist = () =>
    testAllowlistInput
      .split(",")
      .map((entry) => normalizePhone(entry.trim()))
      .filter((entry) => entry.length > 0);

  const handleSaveActivation = async () => {
    if (!agentConfig) {
      setActivationMessage("Phone agent configuration not available yet.");
      return;
    }
    setActivationMessage(null);
    const allowlist = parseAllowlist();
    if (activationStatus === "test" && allowlist.length === 0) {
      setActivationMessage("Add at least one test allowlist number for test mode.");
      return;
    }
    if (allowlist.some((entry) => !isValidE164(entry))) {
      setActivationMessage("Test allowlist must be valid E.164 numbers (e.g. +15551234567).");
      return;
    }
    const normalizedForward = forwardToNumber ? normalizePhone(forwardToNumber.trim()) : "";
    if (normalizedForward && !isValidE164(normalizedForward)) {
      setActivationMessage("Forward-to number must be a valid E.164 number.");
      return;
    }
    setActivationSaving(true);
    try {
      const payload = {
        activation_status: activationStatus,
        test_allowlist: allowlist,
        forward_to_number: normalizedForward || null,
      };
      const saved = await api.patch<PhoneAgentConfig>("/phone/agent/activation", payload);
      setAgentConfig(saved);
      setActivationMessage("Saved.");
      setTimeout(() => setActivationMessage(null), 3000);
    } catch (err) {
      if (process.env.NODE_ENV === "development" && err instanceof Error) {
        console.error("[plumber activation save]", err instanceof ApiError ? err.message : err.message);
      }
      const message =
        err instanceof ApiError ? getGenericActivationError(err.status) : "Something went wrong. Try again.";
      setActivationMessage(message);
    } finally {
      setActivationSaving(false);
    }
  };

  const buildAgentPayload = (config: PhoneAgentConfig, verticalConfig: Record<string, unknown>) => ({
    language: config.language ?? "en",
    vertical_type: config.vertical_type ?? "plumber",
    vertical_config_json: verticalConfig,
    // Keep undefined so JSON.stringify omits the field unless we intentionally set it.
    twilio_phone_number: config.twilio_phone_number ?? undefined,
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

  const handleSaveRouting = async () => {
    if (!agentConfig) {
      setRoutingMessage("Phone agent configuration not available yet.");
      return;
    }
    setRoutingMessage(null);

    const normalizedTwilio = twilioNumberInput ? normalizePhone(twilioNumberInput) : "";
    if (normalizedTwilio && !isValidE164(normalizedTwilio)) {
      setRoutingMessage("Twilio AI phone number must be E.164 (e.g. +15551234567).");
      return;
    }
    const normalizedOwnerSms = ownerSmsNumberInput ? normalizePhone(ownerSmsNumberInput) : "";
    if (normalizedOwnerSms && !isValidE164(normalizedOwnerSms)) {
      setRoutingMessage("Owner SMS number must be E.164 (e.g. +15551234567).");
      return;
    }
    if (smsSettings.enabled && !normalizedOwnerSms) {
      setRoutingMessage("Add an owner SMS number (or disable SMS summaries).");
      return;
    }

    setRoutingSaving(true);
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
        owner_phone: normalizedOwnerSms || null,
      };

      const payload = {
        ...buildAgentPayload(agentConfig, { ...existingVertical, sms: updatedSms }),
        twilio_phone_number: normalizedTwilio || null,
      };

      const saved = await api.put<PhoneAgentConfig>("/phone/agent", payload);
      setAgentConfig(saved);
      setTwilioNumberInput(saved.twilio_phone_number ?? "");
      const savedVertical =
        typeof saved.vertical_config_json === "object" && saved.vertical_config_json
          ? saved.vertical_config_json
          : {};
      const savedSmsRaw = savedVertical ? (savedVertical["sms"] as Record<string, unknown> | null) : null;
      const savedSms = savedSmsRaw && typeof savedSmsRaw === "object" ? savedSmsRaw : {};
      setOwnerSmsNumberInput(typeof savedSms.owner_phone === "string" ? (savedSms.owner_phone as string) : "");

      setRoutingMessage("Saved.");
      setTimeout(() => setRoutingMessage(null), 3000);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Failed to save routing settings.";
      setRoutingMessage(message);
    } finally {
      setRoutingSaving(false);
    }
  };

  const handleSaveCoverageHours = async () => {
    if (!agentConfig) {
      setHoursMessage("Phone agent configuration not available yet.");
      return;
    }
    setHoursMessage(null);
    if (!coverageHours.start || !coverageHours.end) {
      setHoursMessage("Set both opening and closing hours.");
      return;
    }
    if (!timeZone.trim()) {
      setHoursMessage("Select a timezone.");
      return;
    }
    setHoursSaving(true);
    try {
      const existingVertical =
        typeof agentConfig.vertical_config_json === "object" && agentConfig.vertical_config_json
          ? agentConfig.vertical_config_json
          : {};
      const base = buildAgentPayload(agentConfig, existingVertical);
      const payload = {
        ...base,
        opening_hour: coverageHours.start,
        closing_hour: coverageHours.end,
        timezone: timeZone.trim(),
      };
      const saved = await api.put<PhoneAgentConfig>("/phone/agent", payload);
      setAgentConfig(saved);
      setCoverageHours({
        start: typeof saved.opening_hour === "string" && saved.opening_hour ? saved.opening_hour.slice(0, 5) : coverageHours.start,
        end: typeof saved.closing_hour === "string" && saved.closing_hour ? saved.closing_hour.slice(0, 5) : coverageHours.end,
      });
      setTimeZone(typeof saved.timezone === "string" && saved.timezone ? saved.timezone : timeZone);
      setHoursMessage("Coverage hours saved.");
      setTimeout(() => setHoursMessage(null), 3000);
    } catch (err) {
      const message =
        err instanceof ApiError ? getGenericHoursError(err.status) : "Something went wrong. Try again.";
      setHoursMessage(message);
    } finally {
      setHoursSaving(false);
    }
  };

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

  const timezoneOptions = (() => {
    const seen = new Set<string>();
    const options: string[] = [];
    if (timeZone && !seen.has(timeZone)) {
      seen.add(timeZone);
      options.push(timeZone);
    }
    COMMON_TIMEZONES.forEach((tz) => {
      if (!seen.has(tz)) {
        seen.add(tz);
        options.push(tz);
      }
    });
    return options;
  })();

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Phone number routing</h2>
          <p className="text-sm text-muted">
            Map your Twilio AI number to this account and choose where call summaries get texted.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="twilioAiNumber">Twilio AI phone number</label>
            <input
              id="twilioAiNumber"
              type="text"
              value={twilioNumberInput}
              onChange={(event) => setTwilioNumberInput(event.target.value)}
              placeholder="+15551234567"
              disabled={routingSaving}
            />
            <p className="mt-1 text-xs text-muted">
              This must match the Twilio number that points its webhook to your backend.
            </p>
          </div>
          <div>
            <label htmlFor="ownerSmsNumber">Owner / on-call SMS number</label>
            <input
              id="ownerSmsNumber"
              type="text"
              value={ownerSmsNumberInput}
              onChange={(event) => setOwnerSmsNumberInput(event.target.value)}
              placeholder="+15551234567"
              disabled={routingSaving}
            />
            <p className="mt-1 text-xs text-muted">We send call summaries + missed-call alerts here.</p>
          </div>
        </div>
        {routingMessage ? <p className="text-xs text-muted">{routingMessage}</p> : null}
        <button
          type="button"
          className="secondary w-full"
          onClick={() => void handleSaveRouting()}
          disabled={routingSaving}
        >
          {routingSaving ? "Saving..." : "Save routing settings"}
        </button>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Phone agent activation</h2>
          <p className="text-sm text-muted">
            Control when the AI answers calls. Test mode answers only the numbers you list.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { value: "paused", label: "Paused", description: "AI won’t answer calls." },
            { value: "test", label: "Test", description: "AI answers only allowlisted numbers." },
            { value: "active", label: "Active", description: "AI answers all callers." },
          ].map((option) => (
            <label key={option.value} className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-text">{option.label}</span>
                <input
                  type="radio"
                  name="activationStatus"
                  value={option.value}
                  checked={activationStatus === option.value}
                  onChange={() => setActivationStatus(option.value as "paused" | "test" | "active")}
                  disabled={activationSaving}
                  className="h-4 w-4 border-border bg-surface"
                />
              </div>
              <p className="text-xs text-muted">{option.description}</p>
            </label>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="testAllowlist">Test allowlist (comma separated)</label>
            <input
              id="testAllowlist"
              type="text"
              value={testAllowlistInput}
              onChange={(event) => setTestAllowlistInput(event.target.value)}
              placeholder="+15551234567, +15559876543"
              disabled={activationSaving}
            />
          </div>
          <div>
            <label htmlFor="forwardToNumber">Forward-to number (optional)</label>
            <input
              id="forwardToNumber"
              type="text"
              value={forwardToNumber}
              onChange={(event) => setForwardToNumber(event.target.value)}
              placeholder="+15551234567"
              disabled={activationSaving}
            />
          </div>
        </div>
        {activationMessage ? <p className="text-xs text-muted">{activationMessage}</p> : null}
        <button type="button" className="secondary w-full" onClick={() => void handleSaveActivation()} disabled={activationSaving}>
          {activationSaving ? "Saving..." : "Save activation settings"}
        </button>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Coverage hours</h2>
          <p className="text-sm text-muted">
            Used to label after-hours calls and drive your after-hours dashboard.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="coverageStart">Opening time</label>
            <input
              id="coverageStart"
              type="time"
              value={coverageHours.start}
              onChange={(event) => setCoverageHours((prev) => ({ ...prev, start: event.target.value }))}
              disabled={hoursSaving}
            />
          </div>
          <div>
            <label htmlFor="coverageEnd">Closing time</label>
            <input
              id="coverageEnd"
              type="time"
              value={coverageHours.end}
              onChange={(event) => setCoverageHours((prev) => ({ ...prev, end: event.target.value }))}
              disabled={hoursSaving}
            />
          </div>
          <div>
            <label htmlFor="coverageTimezone">Timezone</label>
            <select
              id="coverageTimezone"
              value={timeZone}
              onChange={(event) => setTimeZone(event.target.value)}
              disabled={hoursSaving}
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>
        {hoursMessage ? <p className="text-xs text-muted">{hoursMessage}</p> : null}
        <button type="button" className="secondary w-full" onClick={() => void handleSaveCoverageHours()} disabled={hoursSaving}>
          {hoursSaving ? "Saving..." : "Save coverage hours"}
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

PlumberSettingsPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberSettingsPage, { allowIncompleteOnboarding: true });
