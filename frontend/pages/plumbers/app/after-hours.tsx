import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";

import { withProtectedPage } from "../../../components/ProtectedRoute";
import PlumberLayout from "../../../components/plumbers/PlumberLayout";
import PlumberStatTile from "../../../components/plumbers/PlumberStatTile";
import { useApi } from "../../../hooks/useApi";
import { usePlumberCallsList } from "../../../hooks/usePlumberCalls";
import type { PhoneAgentConfig } from "../../../types/phone";

function parseTimeParts(value?: string | null): { hours: number; minutes: number } | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = /^(\d{1,2}):(\d{2})/.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

function getLocalHM(date: Date, timeZone?: string | null): { hours: number; minutes: number } | null {
  if (!timeZone) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(date);
    const hourPart = parts.find((p) => p.type === "hour")?.value;
    const minutePart = parts.find((p) => p.type === "minute")?.value;
    const hours = hourPart ? Number(hourPart) : NaN;
    const minutes = minutePart ? Number(minutePart) : NaN;
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
    return { hours, minutes };
  } catch {
    return null;
  }
}

function isWithinHours(now: { hours: number; minutes: number }, opening: { hours: number; minutes: number }, closing: { hours: number; minutes: number }) {
  const nowMinutes = now.hours * 60 + now.minutes;
  const openMinutes = opening.hours * 60 + opening.minutes;
  const closeMinutes = closing.hours * 60 + closing.minutes;
  if (openMinutes === closeMinutes) {
    // Treat as "always open" if hours are identical.
    return true;
  }
  if (openMinutes < closeMinutes) {
    return nowMinutes >= openMinutes && nowMinutes < closeMinutes;
  }
  // Overnight window (e.g. 20:00 -> 06:00).
  return nowMinutes >= openMinutes || nowMinutes < closeMinutes;
}

function PlumberAfterHoursPage() {
  const router = useRouter();
  const api = useApi();
  const { calls, loading, error, refresh } = usePlumberCallsList({ limit: 50 });
  const [agentConfig, setAgentConfig] = useState<PhoneAgentConfig | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const config = await api.get<PhoneAgentConfig>("/phone/agent");
        if (active) setAgentConfig(config);
      } catch {
        if (active) setAgentConfig(null);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [api]);

  const derivedAfterHoursCalls = useMemo(() => {
    const opening = parseTimeParts(agentConfig?.opening_hour);
    const closing = parseTimeParts(agentConfig?.closing_hour);
    const timeZone = agentConfig?.timezone ?? null;
    return calls.filter((call) => {
      if (call.direction !== "inbound") return false;
      if (typeof call.after_hours === "boolean") return call.after_hours;
      if (!opening || !closing) return false;
      const started = new Date(call.started_at);
      if (Number.isNaN(started.getTime())) return false;
      const localHM = getLocalHM(started, timeZone);
      if (!localHM) return false;
      return !isWithinHours(localHM, opening, closing);
    });
  }, [agentConfig?.closing_hour, agentConfig?.opening_hour, agentConfig?.timezone, calls]);

  const emergencyCount = useMemo(
    () => derivedAfterHoursCalls.filter((call) => (call.urgency || "").toLowerCase() === "emergency").length,
    [derivedAfterHoursCalls]
  );
  const missedCount = useMemo(
    () => derivedAfterHoursCalls.filter((call) => (call.status || "").toLowerCase() === "missed").length,
    [derivedAfterHoursCalls]
  );

  const hoursLabel = useMemo(() => {
    const opening = agentConfig?.opening_hour ? agentConfig.opening_hour.slice(0, 5) : null;
    const closing = agentConfig?.closing_hour ? agentConfig.closing_hour.slice(0, 5) : null;
    if (!opening || !closing) return "Not set yet";
    return `${opening} - ${closing}${agentConfig?.timezone ? ` (${agentConfig.timezone})` : ""}`;
  }, [agentConfig?.closing_hour, agentConfig?.opening_hour, agentConfig?.timezone]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <PlumberStatTile
          label="After-hours calls"
          value={loading ? "—" : String(derivedAfterHoursCalls.length)}
          helper="Last 50 calls"
        />
        <PlumberStatTile
          label="Emergency calls"
          value={loading ? "—" : String(emergencyCount)}
          helper="After-hours"
          tone="warning"
        />
        <PlumberStatTile
          label="Missed calls"
          value={loading ? "—" : String(missedCount)}
          helper="After-hours"
          tone="warning"
        />
      </div>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">After-hours workflow</h2>
          <p className="text-sm text-muted">AI captures intake and texts the owner summary based on your SMS mode.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
            <p className="text-sm font-semibold text-text">Coverage hours</p>
            <p className="text-xs text-muted">{hoursLabel}</p>
            <button type="button" className="secondary" onClick={() => void router.push("/plumbers/app/settings")}>
              View settings
            </button>
          </div>
          <div className="rounded-2xl border border-border bg-surface-alt p-4 space-y-2">
            <p className="text-sm font-semibold text-text">Owner SMS alerts</p>
            <p className="text-xs text-muted">Choose SMS for every call, or only emergency / missed calls.</p>
            <button type="button" className="secondary" onClick={() => void router.push("/plumbers/app/settings")}>
              Manage SMS alerts
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-6 shadow-soft-lg space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-text">Recent after-hours calls</h2>
          <span className="app-pill app-pill--accent text-xs">Auto-captured</span>
        </div>
        <div className="space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">Loading calls…</div>
          ) : error ? (
            <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger space-y-2">
              <p>{error}</p>
              <button type="button" className="secondary" onClick={() => void refresh()}>
                Retry
              </button>
            </div>
          ) : derivedAfterHoursCalls.length > 0 ? (
            derivedAfterHoursCalls.slice(0, 12).map((call) => {
              const startedAt = new Date(call.started_at);
              const timeLabel = Number.isNaN(startedAt.getTime())
                ? "Unknown"
                : startedAt.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
              const urgency = (call.urgency || "").toLowerCase();
              const badge = urgency === "emergency" ? "app-pill--accent" : "app-pill--success";
              const badgeLabel = urgency === "emergency" ? "Emergency" : "Captured";
              return (
                <div
                  key={call.id}
                  className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted"
                  role="button"
                  tabIndex={0}
                  onClick={() => void router.push(`/plumbers/app/calls?callId=${encodeURIComponent(call.id)}`)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      void router.push(`/plumbers/app/calls?callId=${encodeURIComponent(call.id)}`);
                    }
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted">{timeLabel}</span>
                    <span className={`app-pill ${badge} text-xs`}>{badgeLabel}</span>
                  </div>
                  <p className="mt-2 text-sm text-text">{call.issue_summary || call.summary || "No summary yet."}</p>
                </div>
              );
            })
          ) : (
            <div className="rounded-2xl border border-border bg-surface-alt p-4 text-sm text-muted">
              No after-hours calls yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

PlumberAfterHoursPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberAfterHoursPage, { allowIncompleteOnboarding: true });
