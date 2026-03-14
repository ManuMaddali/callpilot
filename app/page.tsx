import Navbar from "@/components/landing/navbar";
import Hero from "@/components/landing/hero";
import ProblemCards from "@/components/landing/problem-cards";
import CallDemo from "@/components/landing/call-demo";
import SetupSteps from "@/components/landing/setup-steps";
import Pricing from "@/components/landing/pricing";
import FAQ from "@/components/landing/faq";
import FinalCTA from "@/components/landing/final-cta";
import Footer from "@/components/landing/footer";
import AnimatedBackground from "@/components/landing/animated-background";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <AnimatedBackground />
        <Hero />
        <div className="mx-auto max-w-6xl px-5 lg:px-8">
          <hr className="border-border" />
        </div>
        <ProblemCards />
        <div className="bg-secondary/50">
          <CallDemo />
        </div>
        <SetupSteps />
        <div className="mx-auto max-w-6xl px-5 lg:px-8">
          <hr className="border-border" />
        </div>
        <Pricing />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
