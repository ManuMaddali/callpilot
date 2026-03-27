"use client"

import { useEffect, useRef, useState } from "react"
import { Play, Pause, Volume2 } from "lucide-react"

/** Drop MP3s in `frontend/public/demos/` (e.g. from ElevenLabs Studio export or TTS API). */
const audioSamples = [
  {
    title: "Emergency Call",
    description: "Water heater burst at 2am",
    duration: "1:24",
    transcript: "Caller reports active flooding in basement. AI identifies urgency and dispatches alert within 15 seconds.",
    color: "red",
    audioSrc: "/demos/emergency-call.mp3",
  },
  {
    title: "Appointment Booking",
    description: "Routine drain cleaning",
    duration: "0:58",
    transcript: "AI schedules Tuesday 2pm appointment, confirms address, and sends confirmation text automatically.",
    color: "cyan",
    audioSrc: "/demos/appointment-booking.mp3",
  },
  {
    title: "After-Hours Inquiry",
    description: "Price quote request at 11pm",
    duration: "1:12",
    transcript: "Caller asks about pricing. AI provides general info and offers to schedule a callback during business hours.",
    color: "cyan",
    audioSrc: "/demos/after-hours-inquiry.mp3",
  },
] as const

function WaveformVisualizer({ isPlaying, color }: { isPlaying: boolean; color: string }) {
  const [bars, setBars] = useState<number[]>([0.3, 0.5, 0.7, 0.4, 0.8, 0.3, 0.6, 0.5, 0.4, 0.7, 0.5, 0.3])

  useEffect(() => {
    if (!isPlaying) return

    const interval = setInterval(() => {
      setBars((prev) => prev.map(() => 0.2 + Math.random() * 0.8))
    }, 120)

    return () => clearInterval(interval)
  }, [isPlaying])

  const colorClass = color === "red" ? "bg-red-400" : "bg-cyan-400"
  const inactiveClass = "bg-white/10"

  return (
    <div className="flex items-center gap-[2px] h-8">
      {bars.map((height, i) => (
        <div
          key={i}
          className={`w-[3px] rounded-full transition-all duration-100 ${isPlaying ? colorClass : inactiveClass}`}
          style={{
            height: isPlaying ? `${height * 32}px` : "8px",
          }}
        />
      ))}
    </div>
  )
}

function AudioCard({
  sample,
  index,
  isVisible,
  isPlaying,
  onTogglePlay,
}: {
  sample: (typeof audioSamples)[number]
  index: number
  isVisible: boolean
  isPlaying: boolean
  onTogglePlay: () => void
}) {
  const colorClasses =
    sample.color === "red"
      ? "border-red-500/20 bg-red-500/5 hover:bg-red-500/10 hover:border-red-500/30"
      : "border-cyan-500/20 bg-cyan-500/5 hover:bg-cyan-500/10 hover:border-cyan-500/30"

  const iconBg =
    sample.color === "red"
      ? "bg-red-500/15 border-red-500/25 text-red-400"
      : "bg-cyan-500/15 border-cyan-500/25 text-cyan-400"

  return (
    <div
      className={`transition-all duration-500 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
      style={{ transitionDelay: `${150 + index * 100}ms` }}
    >
      <div className={`relative p-5 rounded-xl border ${colorClasses} transition-all duration-300`}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-base font-medium text-foreground mb-1">{sample.title}</h3>
            <p className="text-sm text-muted-foreground">{sample.description}</p>
          </div>
          <button
            onClick={onTogglePlay}
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all ${iconBg} hover:scale-105`}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
        </div>

        <div className="mb-4">
          <WaveformVisualizer isPlaying={isPlaying} color={sample.color} />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground font-mono">{isPlaying ? "Playing..." : sample.duration}</span>
          <Volume2 className="w-3.5 h-3.5 text-muted-foreground" />
        </div>

        <div className="mt-4 pt-4 border-t border-white/[0.04]">
          <p className="text-xs text-muted-foreground/70 leading-relaxed italic">&quot;{sample.transcript}&quot;</p>
        </div>
      </div>
    </div>
  )
}

export function AudioSection() {
  const [isVisible, setIsVisible] = useState(false)
  const [playingIndex, setPlayingIndex] = useState<number | null>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true)
      },
      { threshold: 0.1 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    const onEnded = () => setPlayingIndex(null)
    el.addEventListener("ended", onEnded)
    return () => el.removeEventListener("ended", onEnded)
  }, [])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    if (playingIndex === null) {
      el.pause()
      return
    }

    const sample = audioSamples[playingIndex]
    el.pause()
    el.src = sample.audioSrc
    void el.play().catch(() => setPlayingIndex(null))
  }, [playingIndex])

  const handleTogglePlay = (index: number) => {
    setPlayingIndex(playingIndex === index ? null : index)
  }

  return (
    <section ref={sectionRef} className="relative py-24 lg:py-32">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-px bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent" />

      <div className="relative max-w-7xl mx-auto px-6 lg:px-8">
        <div className="max-w-2xl mb-14">
          <h2
            className={`text-3xl lg:text-4xl font-semibold tracking-tight leading-[1.15] transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <span className="text-foreground">Hear it in action.</span>
            <br />
            <span className="text-muted-foreground">Real call scenarios.</span>
          </h2>
          <p
            className={`mt-4 text-muted-foreground transition-all duration-700 delay-100 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            Listen to how CallPilot handles different types of calls with natural conversation and smart responses.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {audioSamples.map((sample, index) => (
            <AudioCard
              key={index}
              sample={sample}
              index={index}
              isVisible={isVisible}
              isPlaying={playingIndex === index}
              onTogglePlay={() => handleTogglePlay(index)}
            />
          ))}
        </div>

        <audio ref={audioRef} className="hidden" preload="none" />
      </div>
    </section>
  )
}
