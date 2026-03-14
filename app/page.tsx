import { Header } from "@/components/landing/header"
import { AnimatedBackground } from "@/components/landing/animated-background"
import { SMSPreview } from "@/components/landing/sms-preview"
import { ProblemSection } from "@/components/landing/problem-section"
import { DemoSection } from "@/components/landing/demo-section"
import { HowItWorks } from "@/components/landing/how-it-works"
import { PricingSection } from "@/components/landing/pricing-section"
import { FAQSection } from "@/components/landing/faq-section"
import { FooterCTA } from "@/components/landing/footer-cta"

export default function LandingPage() {
  return (
    <main className="min-h-screen text-foreground overflow-x-hidden relative isolate">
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
  )
}
