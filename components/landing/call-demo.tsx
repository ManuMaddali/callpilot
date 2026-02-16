"use client";

import { useState, useEffect, useCallback } from "react";
import {
  PhoneIncoming,
  User,
  Bot,
  MapPin,
  Phone,
  AlertTriangle,
  Wrench,
  CheckCircle2,
} from "lucide-react";

type CallPhase = "ringing" | "greeting" | "issue" | "details" | "confirm" | "complete";

const phases: {
  id: CallPhase;
  label: string;
  duration: number;
}[] = [
  { id: "ringing", label: "Incoming call", duration: 1500 },
  { id: "greeting", label: "AI answers", duration: 2000 },
  { id: "issue", label: "Caller describes issue", duration: 2500 },
  { id: "details", label: "AI collects details", duration: 2500 },
  { id: "confirm", label: "AI confirms booking", duration: 2000 },
  { id: "complete", label: "Call complete", duration: 0 },
];

const transcript: {
  phase: CallPhase;
  speaker: "caller" | "ai";
  text: string;
}[] = [
  {
    phase: "greeting",
    speaker: "ai",
    text: "Thank you for calling Mike's Plumbing. How can I help you today?",
  },
  {
    phase: "issue",
    speaker: "caller",
    text: "Hi, my basement is flooding -- there's water coming up through the floor drain. I need someone tonight if possible.",
  },
  {
    phase: "details",
    speaker: "ai",
    text: "I understand -- that sounds urgent. Can I get your name and the best address for the visit?",
  },
  {
    phase: "details",
    speaker: "caller",
    text: "Sarah Mitchell, 142 Oak Street, Apt 3B.",
  },
  {
    phase: "confirm",
    speaker: "ai",
    text: "Got it, Sarah. I'm dispatching our on-call technician to 142 Oak Street now. You'll get a confirmation text shortly. Is there anything else?",
  },
  {
    phase: "complete",
    speaker: "caller",
    text: "No, that's perfect. Thank you!",
  },
];

const extractedFields = [
  { icon: User, label: "Name", value: "Sarah Mitchell" },
  { icon: Phone, label: "Phone", value: "(555) 234-8901" },
  { icon: Wrench, label: "Issue", value: "Basement flooding, floor drain backup" },
  { icon: MapPin, label: "Address", value: "142 Oak Street, Apt 3B" },
  { icon: AlertTriangle, label: "Urgency", value: "Emergency" },
];

export default function CallDemo() {
  const [currentPhaseIndex, setCurrentPhaseIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  const currentPhase = phases[currentPhaseIndex];

  const advancePhase = useCallback(() => {
    setCurrentPhaseIndex((prev) => {
      if (prev < phases.length - 1) return prev + 1;
      setIsPlaying(false);
      return prev;
    });
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const phase = phases[currentPhaseIndex];
    if (phase.duration === 0) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(advancePhase, phase.duration);
    return () => clearTimeout(timer);
  }, [isPlaying, currentPhaseIndex, advancePhase]);

  const handlePlay = () => {
    if (currentPhaseIndex >= phases.length - 1) {
      setCurrentPhaseIndex(0);
    }
    setHasStarted(true);
    setIsPlaying(true);
  };

  const visibleTranscript = transcript.filter((msg) => {
    const msgPhaseIdx = phases.findIndex((p) => p.id === msg.phase);
    return msgPhaseIdx <= currentPhaseIndex;
  });

  const showFields = currentPhaseIndex >= 3;

  return (
    <section id="how-it-works" className="py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center space-y-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            See it in action
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl text-balance">
            Watch the AI handle a real plumbing call
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            From first ring to dispatched technician, in under 90 seconds.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card shadow-lg overflow-hidden">
          <div className="grid lg:grid-cols-[1fr_360px]">
            {/* Left panel - Call timeline + transcript */}
            <div className="border-b border-border p-6 md:p-8 lg:border-b-0 lg:border-r">
              {/* Timeline */}
              <div className="mb-8 flex items-center gap-1.5 overflow-x-auto pb-2">
                {phases.map((phase, idx) => {
                  const isActive = idx === currentPhaseIndex;
                  const isDone = idx < currentPhaseIndex;
                  return (
                    <div key={phase.id} className="flex items-center gap-1.5">
                      <div
                        className={`flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : isDone
                            ? "bg-primary/10 text-primary"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {isDone && <CheckCircle2 className="h-3 w-3" />}
                        {isActive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground animate-pulse-soft" />
                        )}
                        {phase.label}
                      </div>
                      {idx < phases.length - 1 && (
                        <div
                          className={`h-px w-3 flex-shrink-0 ${
                            isDone ? "bg-primary/40" : "bg-border"
                          }`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Play button */}
              {!hasStarted && (
                <div className="mb-8 flex justify-center">
                  <button
                    type="button"
                    onClick={handlePlay}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-90 active:scale-[0.98]"
                  >
                    <PhoneIncoming className="h-4 w-4" />
                    Simulate incoming call
                  </button>
                </div>
              )}

              {/* Transcript */}
              {hasStarted && (
                <div className="space-y-4">
                  {currentPhaseIndex === 0 && isPlaying && (
                    <div className="flex items-center justify-center gap-3 rounded-xl bg-primary/5 px-5 py-6">
                      <div className="flex items-center justify-center h-10 w-10 rounded-full bg-primary/10">
                        <PhoneIncoming className="h-5 w-5 text-primary animate-pulse-soft" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Incoming call...
                        </p>
                        <p className="text-xs text-muted-foreground">
                          (555) 234-8901
                        </p>
                      </div>
                    </div>
                  )}

                  {visibleTranscript.map((msg, idx) => (
                    <div
                      key={idx}
                      className="flex gap-3 animate-fade-in-up"
                      style={{ animationDelay: `${idx * 0.05}s` }}
                    >
                      <div
                        className={`mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${
                          msg.speaker === "ai"
                            ? "bg-primary/10"
                            : "bg-secondary"
                        }`}
                      >
                        {msg.speaker === "ai" ? (
                          <Bot className="h-4 w-4 text-primary" />
                        ) : (
                          <User className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {msg.speaker === "ai" ? "AI Receptionist" : "Caller"}
                        </p>
                        <p className="text-sm leading-relaxed text-foreground">
                          {msg.text}
                        </p>
                      </div>
                    </div>
                  ))}

                  {currentPhaseIndex >= phases.length - 1 && (
                    <div className="mt-6 flex justify-center">
                      <button
                        type="button"
                        onClick={handlePlay}
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-all hover:bg-secondary active:scale-[0.98]"
                      >
                        Replay demo
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right panel - Extracted fields */}
            <div className="bg-background p-6 md:p-8">
              <h4 className="mb-5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Extracted intake fields
              </h4>
              <div className="space-y-4">
                {extractedFields.map((field) => {
                  const Icon = field.icon;
                  const isVisible = showFields;
                  return (
                    <div
                      key={field.label}
                      className={`flex items-start gap-3 transition-all duration-300 ${
                        isVisible
                          ? "opacity-100 translate-y-0"
                          : "opacity-30 translate-y-1"
                      }`}
                    >
                      <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {field.label}
                        </p>
                        <p className="text-sm font-medium text-foreground">
                          {isVisible ? field.value : "---"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {showFields && (
                <div className="mt-8 rounded-xl border border-primary/20 bg-primary/5 p-4 animate-fade-in">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <p className="text-sm font-semibold text-foreground">
                      Auto-generated summary
                    </p>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Emergency dispatch created for Sarah Mitchell at 142 Oak St.
                    Basement flooding via floor drain backup. On-call tech notified
                    via SMS. Confirmation sent to caller.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
