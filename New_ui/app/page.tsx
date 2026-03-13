import { Header } from "@/components/landing/header"
import { Hero } from "@/components/landing/hero"
import { SMSPreview } from "@/components/landing/sms-preview"
import { ProblemSection } from "@/components/landing/problem-section"
import { DemoSection } from "@/components/landing/demo-section"
import { HowItWorks } from "@/components/landing/how-it-works"
import { PricingSection } from "@/components/landing/pricing-section"
import { FAQSection } from "@/components/landing/faq-section"
import { FooterCTA } from "@/components/landing/footer-cta"

export default function Home() {
  return (
    <main className="min-h-screen bg-background text-foreground overflow-x-hidden">
      <Header />
      <Hero />
      <DemoSection />
      <SMSPreview />
      <section id="features">
        <ProblemSection />
      </section>
      <HowItWorks />
      <section id="pricing">
        <PricingSection />
      </section>
      <section id="faq">
        <FAQSection />
      </section>
      <FooterCTA />
    </main>
  )
}
