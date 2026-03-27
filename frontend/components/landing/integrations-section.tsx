"use client"

import { useEffect, useRef, useState } from "react"

type PoweredByBrand = {
  name: string
  logoSrc: string
  logoAlt: string
}

const poweredByBrands: PoweredByBrand[] = [
  { name: "Twilio", logoSrc: "/brand/twilio-logo.svg", logoAlt: "Twilio logo" },
  { name: "ElevenLabs", logoSrc: "/brand/elevenlabs-logo.svg", logoAlt: "ElevenLabs logo" },
  { name: "OpenAI", logoSrc: "/brand/openai-logo.svg", logoAlt: "OpenAI logo" },
]

function BrandLogo({ brand, index }: { brand: PoweredByBrand; index: number }) {
  const { name, logoSrc, logoAlt } = brand

  return (
    <div
      className="group flex h-20 w-44 items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.02] px-6 transition-all duration-300 hover:border-cyan-500/25 hover:bg-cyan-500/5"
      style={{ animationDelay: `${index * 100}ms` }}
      aria-label={`${name} logo`}
      title={name}
    >
      <img src={logoSrc} alt={logoAlt} className="h-8 w-auto object-contain opacity-90 transition-opacity group-hover:opacity-100" />
    </div>
  )
}

export function IntegrationsSection() {
  const [isVisible, setIsVisible] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true)
      },
      { threshold: 0.2 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={sectionRef} className="relative py-24 lg:py-32">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-px bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent" />

      <div className="relative max-w-7xl mx-auto px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2
            className={`text-2xl lg:text-3xl font-semibold tracking-tight transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <span className="text-muted-foreground">Powered by</span>
          </h2>
        </div>

        <div
          className={`flex flex-wrap justify-center gap-4 transition-all duration-700 delay-200 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          {poweredByBrands.map((brand, index) => (
            <div
              key={brand.name}
              className={`transition-all duration-500 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
              style={{ transitionDelay: `${200 + index * 80}ms` }}
            >
              <BrandLogo brand={brand} index={index} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
