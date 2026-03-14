"use client";

import { usePlumberTheme } from "@/hooks/usePlumberTheme";
import { AnimatedBackground } from "@/components/landing/animated-background";
import { Header } from "@/components/landing/header";
import { DemoSection } from "@/components/landing/demo-section";
import { SMSPreview } from "@/components/landing/sms-preview";
import { ProblemSection } from "@/components/landing/problem-section";
import { HowItWorks } from "@/components/landing/how-it-works";
import { PricingSection } from "@/components/landing/pricing-section";
import { FAQSection } from "@/components/landing/faq-section";
import { FooterCTA } from "@/components/landing/footer-cta";

export default function PlumberLandingPage() {
  usePlumberTheme();
  return (
    <main className="plumber-theme min-h-screen bg-background text-foreground overflow-x-hidden relative">
      <AnimatedBackground />
      <div className="relative z-10">
        <Header />
        <section id="features">
          <ProblemSection />
        </section>
        <DemoSection />
        <SMSPreview />
        <HowItWorks />
        <section id="pricing">
          <PricingSection />
        </section>
        <section id="faq">
          <FAQSection />
        </section>
        <FooterCTA />
      </div>
    </main>
  );
}
