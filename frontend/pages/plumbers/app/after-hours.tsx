import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { AlertTriangle, Clock, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { withProtectedPage } from "@/components/ProtectedRoute";
import PlumberLayout from "@/components/plumbers/PlumberLayout";
import { useApi } from "@/hooks/useApi";
import { usePlumberCallsList } from "@/hooks/usePlumberCalls";
import { cn } from "@/lib/utils";
import type { PhoneAgentConfig } from "@/types/phone";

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

  const stats = [
    { label: "After-hours calls", value: loading ? "—" : String(derivedAfterHoursCalls.length), icon: Phone, tone: "text-primary" },
    { label: "Emergency calls", value: loading ? "—" : String(emergencyCount), icon: AlertTriangle, tone: "text-amber-400" },
    { label: "Missed calls", value: loading ? "—" : String(missedCount), icon: Phone, tone: "text-red-400" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">After-Hours</h1>
        <p className="text-muted-foreground mt-1">
          Configure how CallPilot handles calls outside business hours.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="bg-card border-border">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className="p-2 rounded-lg bg-primary/10">
                  <stat.icon className={cn("h-5 w-5", stat.tone)} />
                </div>
              </div>
              <div className="mt-4">
                <p className="text-2xl font-semibold text-foreground">{stat.value}</p>
                <p className="text-sm text-muted-foreground mt-0.5">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            After-hours workflow
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border bg-secondary/40 p-4 space-y-2">
              <p className="text-sm font-semibold text-foreground">Coverage hours</p>
              <p className="text-xs text-muted-foreground">{hoursLabel}</p>
              <Button variant="outline" size="sm" onClick={() => void router.push("/plumbers/app/settings")}>
                View settings
              </Button>
            </div>
            <div className="rounded-lg border border-border bg-secondary/40 p-4 space-y-2">
              <p className="text-sm font-semibold text-foreground">Owner SMS alerts</p>
              <p className="text-xs text-muted-foreground">Choose SMS for every call, or only emergency / missed calls.</p>
              <Button variant="outline" size="sm" onClick={() => void router.push("/plumbers/app/settings")}>
                Manage SMS alerts
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Phone className="h-4 w-4 text-primary" />
            Recent after-hours calls
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="rounded-lg border border-border bg-secondary/30 p-4 text-sm text-muted-foreground">
              Loading calls…
            </div>
          ) : error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive space-y-2">
              <p>{error}</p>
              <Button variant="outline" size="sm" onClick={() => void refresh()}>
                Retry
              </Button>
            </div>
          ) : derivedAfterHoursCalls.length > 0 ? (
            derivedAfterHoursCalls.slice(0, 12).map((call) => {
              const startedAt = new Date(call.started_at);
              const timeLabel = Number.isNaN(startedAt.getTime())
                ? "Unknown"
                : startedAt.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
              const urgency = (call.urgency || "").toLowerCase();
              const badgeTone = urgency === "emergency" ? "bg-red-500/10 text-red-500" : "bg-emerald-500/10 text-emerald-500";
              const badgeLabel = urgency === "emergency" ? "Emergency" : "Captured";
              return (
                <div
                  key={call.id}
                  className="rounded-lg border border-border bg-secondary/40 p-4 text-sm text-muted-foreground cursor-pointer hover:bg-secondary/60 transition-colors"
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
                    <span className="text-xs text-muted-foreground">{timeLabel}</span>
                    <span className={cn("px-2 py-1 text-xs font-medium rounded-full", badgeTone)}>{badgeLabel}</span>
                  </div>
                  <p className="mt-2 text-sm text-foreground">{call.issue_summary || call.summary || "No summary yet."}</p>
                </div>
              );
            })
          ) : (
            <div className="rounded-lg border border-border bg-secondary/30 p-4 text-sm text-muted-foreground">
              No after-hours calls yet.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

PlumberAfterHoursPage.getLayout = (page: ReactElement) => <PlumberLayout>{page}</PlumberLayout>;

export default withProtectedPage(PlumberAfterHoursPage, { allowIncompleteOnboarding: true });
