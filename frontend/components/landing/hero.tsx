"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Phone, Zap, Shield, ArrowRight } from "lucide-react";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";

const DEMO_HREF = "https://calendly.com/manumaddali1999/30min";
const INVITE_HREF = "/login?next=/plumbers/setup&message=invite_required";

const features = [
  { icon: Zap, text: "< 5s dispatch handoff" },
  { icon: Phone, text: "Barge-in + low latency realtime" },
  { icon: Shield, text: "Kill switch + activation controls" },
];

export function Hero() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden px-4 pt-24 pb-12">
      {/* Animated gradient background */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-primary/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl" />
      </div>

      {/* Grid pattern overlay */}
      <div
        className="absolute inset-0 -z-10 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                           linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />

      <div className="max-w-5xl mx-auto text-center">
        {/* Badge */}
        <div
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/50 border border-border mb-8 transition-all duration-700 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
          </span>
          <span className="text-sm text-muted-foreground">Early access for plumbing teams</span>
        </div>

        {/* Main heading */}
        <h1
          className={`text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight text-balance mb-6 transition-all duration-700 delay-100 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          Every missed call is a{" "}
          <span className="text-primary">job lost</span>. Stop losing them.
        </h1>

        {/* Subheading */}
        <p
          className={`text-lg sm:text-xl text-muted-foreground max-w-3xl mx-auto mb-8 transition-all duration-700 delay-200 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          {BRAND_NAME} answers 24/7, qualifies the job, flags emergencies, and sends a
          dispatch-ready handoff in seconds — with a clean dashboard when you need it.
        </p>

        {/* Feature pills */}
        <div
          className={`flex flex-wrap justify-center gap-3 mb-10 transition-all duration-700 delay-300 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          {features.map((feature, index) => (
            <div
              key={index}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-card border border-border text-sm"
            >
              <feature.icon className="h-4 w-4 text-primary" />
              <span className="text-foreground/80">{feature.text}</span>
            </div>
          ))}
        </div>

        {/* CTA buttons */}
        <div
          className={`flex flex-col sm:flex-row items-center justify-center gap-4 mb-8 transition-all duration-700 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          <Button size="lg" className="group px-8 py-6 text-base font-semibold" asChild>
            <a href={DEMO_HREF} target="_blank" rel="noopener noreferrer">
              Book a live demo
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </a>
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="px-8 py-6 text-base font-semibold border-border hover:bg-secondary"
            asChild
          >
            <Link href={INVITE_HREF}>I have an invite</Link>
          </Button>
        </div>

        {/* Social proof */}
        <p
          className={`text-sm text-muted-foreground transition-all duration-700 ${
            mounted ? "opacity-100" : "opacity-0"
          }`}
        >
          Invite-only beta. We onboard a few teams at a time.
        </p>
      </div>
    </section>
  );
}