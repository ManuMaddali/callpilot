"use client"

import { useEffect, useRef, useState } from "react"

export function AnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 })
  const scrollRef = useRef(0)
  const [reduceMotion, setReduceMotion] = useState(false)

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
    setReduceMotion(mediaQuery.matches)
    const handleChange = (e: MediaQueryListEvent) => setReduceMotion(e.matches)
    mediaQuery.addEventListener("change", handleChange)
    return () => mediaQuery.removeEventListener("change", handleChange)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let animationId: number
    let time = 0

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener("resize", resize)

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current.targetX = e.clientX
      mouseRef.current.targetY = e.clientY
    }
    window.addEventListener("mousemove", handleMouseMove)

    const handleScroll = () => {
      scrollRef.current = window.scrollY
    }
    window.addEventListener("scroll", handleScroll)

    const particles: Array<{
      x: number
      y: number
      baseX: number
      baseY: number
      vx: number
      vy: number
      size: number
      opacity: number
      speed: number
    }> = []

    for (let i = 0; i < 60; i++) {
      const x = Math.random() * canvas.width
      const y = Math.random() * canvas.height
      particles.push({
        x,
        y,
        baseX: x,
        baseY: y,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        size: Math.random() * 2 + 0.5,
        opacity: Math.random() * 0.5 + 0.1,
        speed: Math.random() * 0.5 + 0.5,
      })
    }

    const blobs = [
      { x: canvas.width * 0.2, y: canvas.height * 0.3, size: 400, phase: 0 },
      { x: canvas.width * 0.8, y: canvas.height * 0.6, size: 350, phase: Math.PI },
      { x: canvas.width * 0.5, y: canvas.height * 0.8, size: 300, phase: Math.PI / 2 },
    ]

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      if (reduceMotion) {
        ctx.fillStyle = "rgba(34, 211, 238, 0.02)"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        animationId = requestAnimationFrame(draw)
        return
      }

      time += 0.002

      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.05
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.05

      const scrollOffset = scrollRef.current * 0.1

      blobs.forEach((blob, i) => {
        const morphX = Math.sin(time * 0.5 + blob.phase) * 50
        const morphY = Math.cos(time * 0.4 + blob.phase) * 40
        const morphSize = blob.size + Math.sin(time * 0.3 + i) * 30

        const parallaxY = blob.y - scrollOffset * (0.3 + i * 0.1)

        const gradient = ctx.createRadialGradient(
          blob.x + morphX,
          parallaxY + morphY,
          0,
          blob.x + morphX,
          parallaxY + morphY,
          morphSize
        )
        gradient.addColorStop(0, "rgba(34, 211, 238, 0.08)")
        gradient.addColorStop(0.5, "rgba(6, 182, 212, 0.04)")
        gradient.addColorStop(1, "transparent")

        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(blob.x + morphX, parallaxY + morphY, morphSize, 0, Math.PI * 2)
        ctx.fill()
      })

      ctx.strokeStyle = "rgba(34, 211, 238, 0.02)"
      ctx.lineWidth = 1
      const gridSize = 60
      const gridOffsetY = (scrollOffset * 0.2) % gridSize

      for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, canvas.height)
        ctx.stroke()
      }
      for (let y = -gridSize + gridOffsetY; y < canvas.height + gridSize; y += gridSize) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(canvas.width, y)
        ctx.stroke()
      }

      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.strokeStyle = `rgba(34, 211, 238, ${0.05 - i * 0.01})`
        ctx.lineWidth = 1.5

        for (let x = 0; x < canvas.width; x += 4) {
          const waveOffset = scrollOffset * (0.05 + i * 0.02)
          const baseY = canvas.height * (0.2 + i * 0.2) - waveOffset
          const mouseInfluence =
            Math.sin((x - mouseRef.current.x) * 0.005) *
            Math.max(0, 30 - Math.abs(baseY - mouseRef.current.y) * 0.1)

          const y =
            baseY +
            Math.sin(x * 0.003 + time * (1.5 + i * 0.2) + i) * 35 +
            Math.sin(x * 0.006 + time * 0.8) * 20 +
            mouseInfluence

          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }

      const focalX = canvas.width * 0.12
      const focalY = canvas.height * 0.4 - scrollOffset * 0.15

      for (let i = 0; i < 6; i++) {
        const baseRadius = 60 + i * 55
        const pulse = Math.sin(time * 2 - i * 0.4) * 10
        const radius = baseRadius + pulse
        const opacity = 0.06 - i * 0.008

        ctx.beginPath()
        ctx.strokeStyle = `rgba(34, 211, 238, ${opacity})`
        ctx.lineWidth = 1
        ctx.arc(focalX, focalY, radius, 0, Math.PI * 2)
        ctx.stroke()
      }

      const glowGradient = ctx.createRadialGradient(focalX, focalY, 0, focalX, focalY, 20)
      glowGradient.addColorStop(0, "rgba(34, 211, 238, 0.8)")
      glowGradient.addColorStop(0.3, "rgba(34, 211, 238, 0.3)")
      glowGradient.addColorStop(1, "transparent")
      ctx.fillStyle = glowGradient
      ctx.beginPath()
      ctx.arc(focalX, focalY, 20, 0, Math.PI * 2)
      ctx.fill()

      particles.forEach((p) => {
        const dx = mouseRef.current.x - p.x
        const dy = mouseRef.current.y - p.y
        const dist = Math.sqrt(dx * dx + dy * dy)
        const maxDist = 200

        if (dist < maxDist) {
          const force = (1 - dist / maxDist) * 0.5
          p.x += dx * force * 0.02
          p.y += dy * force * 0.02
        }

        p.x += p.vx * p.speed
        p.y += p.vy * p.speed

        p.x += (p.baseX - p.x) * 0.005
        p.y += (p.baseY - p.y) * 0.005

        const parallaxOffset = scrollOffset * p.opacity * 0.3
        const displayY = p.y - parallaxOffset

        if (p.x < 0) p.x = canvas.width
        if (p.x > canvas.width) p.x = 0
        if (p.y < 0) p.y = canvas.height
        if (p.y > canvas.height) p.y = 0

        ctx.beginPath()
        ctx.fillStyle = `rgba(34, 211, 238, ${p.opacity})`
        ctx.arc(p.x, displayY, p.size, 0, Math.PI * 2)
        ctx.fill()
      })

      particles.forEach((p1, i) => {
        const parallaxOffset1 = scrollRef.current * 0.1 * p1.opacity * 0.3
        particles.slice(i + 1).forEach((p2) => {
          const parallaxOffset2 = scrollRef.current * 0.1 * p2.opacity * 0.3
          const dx = p1.x - p2.x
          const dy = (p1.y - parallaxOffset1) - (p2.y - parallaxOffset2)
          const dist = Math.sqrt(dx * dx + dy * dy)

          if (dist < 100) {
            ctx.beginPath()
            ctx.strokeStyle = `rgba(34, 211, 238, ${0.06 * (1 - dist / 100)})`
            ctx.lineWidth = 0.5
            ctx.moveTo(p1.x, p1.y - parallaxOffset1)
            ctx.lineTo(p2.x, p2.y - parallaxOffset2)
            ctx.stroke()
          }
        })
      })

      if (mouseRef.current.x > 0 && mouseRef.current.y > 0) {
        const mouseGlow = ctx.createRadialGradient(
          mouseRef.current.x,
          mouseRef.current.y,
          0,
          mouseRef.current.x,
          mouseRef.current.y,
          200
        )
        mouseGlow.addColorStop(0, "rgba(34, 211, 238, 0.03)")
        mouseGlow.addColorStop(1, "transparent")
        ctx.fillStyle = mouseGlow
        ctx.beginPath()
        ctx.arc(mouseRef.current.x, mouseRef.current.y, 200, 0, Math.PI * 2)
        ctx.fill()
      }

      animationId = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      window.removeEventListener("resize", resize)
      window.removeEventListener("mousemove", handleMouseMove)
      window.removeEventListener("scroll", handleScroll)
      cancelAnimationFrame(animationId)
    }
  }, [reduceMotion])

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
      <div className="absolute inset-0 bg-[#06080d]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_100%_60%_at_50%_-20%,rgba(34,211,238,0.06),transparent_60%)]" />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      <div
        className="absolute inset-0 opacity-[0.015] mix-blend-overlay pointer-events-none animate-grain"
        style={{
          backgroundImage:
            `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  )
}
