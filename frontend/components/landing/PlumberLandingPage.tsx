"use client";

import { usePlumberTheme } from "@/hooks/usePlumberTheme";
import { Header } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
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
    <main className="plumber-theme min-h-screen bg-background text-foreground overflow-x-hidden">
      <Header />
      <Hero />
      <DemoSection />
      <SMSPreview />
      <section id="features">
        <ProblemSection />
      </section>
      <section id="how-it-works">
        <HowItWorks />
      </section>
      <section id="pricing">
        <PricingSection />
      </section>
      <section id="faq">
        <FAQSection />
      </section>
      <FooterCTA />
    </main>
  );
}
