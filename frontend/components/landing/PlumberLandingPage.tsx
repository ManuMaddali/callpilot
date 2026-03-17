"use client";

import { usePlumberTheme } from "@/hooks/usePlumberTheme";
import { Header } from "@/components/landing/header";
import { AnimatedBackground } from "@/components/landing/animated-background";
import { CommandPalette } from "@/components/landing/command-palette";
import { Hero } from "@/components/landing/hero";
import { LiveStats } from "@/components/landing/live-stats";
import { TrustBadges } from "@/components/landing/trust-badges";
import { ProblemSection } from "@/components/landing/problem-section";
import { FeaturesSection } from "@/components/landing/features-section";
import { AudioSection } from "@/components/landing/audio-section";
import { WorkflowSection } from "@/components/landing/workflow-section";
import { ROICalculator } from "@/components/landing/roi-calculator";
import { PricingSection } from "@/components/landing/pricing-section";
import { CaseStudy } from "@/components/landing/case-study";
import { IntegrationsSection } from "@/components/landing/integrations-section";
import { ComparisonSection } from "@/components/landing/comparison-section";
import { SecurityBadges } from "@/components/landing/security-badges";
import { FAQSection } from "@/components/landing/faq-section";
import { CTASection } from "@/components/landing/cta-section";
import { Footer } from "@/components/landing/footer";
import { StickyCTA } from "@/components/landing/sticky-cta";
import { ChatWidget } from "@/components/landing/chat-widget";

export default function PlumberLandingPage() {
  usePlumberTheme();
  return (
    <div className="callpilot-landing min-h-screen overflow-x-hidden bg-[#06080d] text-foreground relative">
      <AnimatedBackground />
      <CommandPalette />
      <Header />
      <main className="relative z-10">
        <Hero />
        <LiveStats />
        <TrustBadges />
        <ProblemSection />
        <FeaturesSection />
        <AudioSection />
        <WorkflowSection />
        <ROICalculator />
        <PricingSection />
        <CaseStudy />
        <IntegrationsSection />
        <ComparisonSection />
        <SecurityBadges />
        <FAQSection />
        <CTASection />
      </main>
      <Footer />
      <StickyCTA />
      <ChatWidget />
    </div>
  );
}
