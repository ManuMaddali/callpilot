"use client"

import { useEffect, useRef } from "react"

type FloatingElement = {
  baseX: number
  baseY: number
  size: number
  rotation: number
  floatOffset: number
  type: "phone" | "wave" | "ring" | "signal"
  opacity: number
}

export function AnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let animationFrameId: number
    let time = 0
    let width = 0
    let height = 0

    const positions = [
      { x: 0.12, y: 0.25 },
      { x: 0.88, y: 0.18 },
      { x: 0.08, y: 0.65 },
      { x: 0.92, y: 0.55 },
      { x: 0.75, y: 0.82 },
      { x: 0.25, y: 0.85 },
      { x: 0.5, y: 0.12 },
      { x: 0.65, y: 0.45 },
    ]

    let elements: FloatingElement[] = []

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      const dpr = window.devicePixelRatio || 1
      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      elements = positions.map((pos, i) => ({
        baseX: pos.x * width,
        baseY: pos.y * height,
        size: 20 + (i % 4) * 2,
        rotation: i * 0.4,
        floatOffset: i * 0.9,
        type: ["phone", "wave", "ring", "signal"][i % 4] as FloatingElement["type"],
        opacity: 0.6 + (i % 3) * 0.08,
      }))
    }

    resize()
    window.addEventListener("resize", resize)

    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      const radius = Math.min(r, w / 2, h / 2)
      ctx.beginPath()
      ctx.moveTo(x + radius, y)
      ctx.lineTo(x + w - radius, y)
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
      ctx.lineTo(x + w, y + h - radius)
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
      ctx.lineTo(x + radius, y + h)
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
      ctx.lineTo(x, y + radius)
      ctx.quadraticCurveTo(x, y, x + radius, y)
      ctx.closePath()
    }

    // Draw phone icon
    const drawPhone = (x: number, y: number, size: number, opacity: number) => {
      ctx.strokeStyle = `rgba(45, 212, 191, ${opacity})`
      ctx.lineWidth = 1.5
      if (typeof ctx.roundRect === "function") {
        ctx.beginPath()
        ctx.roundRect(x - size * 0.35, y - size * 0.5, size * 0.7, size, 4)
        ctx.stroke()
        ctx.beginPath()
        ctx.roundRect(x - size * 0.25, y - size * 0.35, size * 0.5, size * 0.55, 2)
        ctx.stroke()
      } else {
        drawRoundedRect(x - size * 0.35, y - size * 0.5, size * 0.7, size, 4)
        ctx.stroke()
        drawRoundedRect(x - size * 0.25, y - size * 0.35, size * 0.5, size * 0.55, 2)
        ctx.stroke()
      }
    }

    // Draw wave icon
    const drawWave = (x: number, y: number, size: number, opacity: number) => {
      ctx.strokeStyle = `rgba(45, 212, 191, ${opacity})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(x - size * 0.4, y)
      ctx.quadraticCurveTo(x - size * 0.2, y - size * 0.3, x, y)
      ctx.quadraticCurveTo(x + size * 0.2, y + size * 0.3, x + size * 0.4, y)
      ctx.stroke()
    }

    // Draw ring/ripple icon
    const drawRing = (x: number, y: number, size: number, opacity: number) => {
      ctx.strokeStyle = `rgba(45, 212, 191, ${opacity})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(x, y, size * 0.25, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, y, size * 0.45, 0, Math.PI * 2)
      ctx.stroke()
    }

    // Draw signal bars icon
    const drawSignal = (x: number, y: number, size: number, opacity: number) => {
      ctx.fillStyle = `rgba(45, 212, 191, ${opacity})`
      const barWidth = size * 0.15
      const gap = size * 0.08
      for (let i = 0; i < 3; i++) {
        const barHeight = size * (0.3 + i * 0.25)
        const barX = x - size * 0.3 + i * (barWidth + gap)
        ctx.fillRect(barX, y + size * 0.4 - barHeight, barWidth, barHeight)
      }
    }

    const animate = () => {
      const renderWidth = width
      const renderHeight = height
      ctx.globalAlpha = 1

      // Clear with dark background
      const gradient = ctx.createLinearGradient(0, 0, 0, renderHeight)
      gradient.addColorStop(0, "rgb(10, 14, 23)")
      gradient.addColorStop(1, "rgb(8, 11, 18)")
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, renderWidth, renderHeight)

      // Subtle grid pattern
      ctx.strokeStyle = "rgba(255, 255, 255, 0.18)"
      ctx.lineWidth = 1.1
      const gridSize = 60
      for (let x = 0; x < renderWidth; x += gridSize) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, renderHeight)
        ctx.stroke()
      }
      for (let y = 0; y < renderHeight; y += gridSize) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(renderWidth, y)
        ctx.stroke()
      }

      // Slow sine wave lines
      const waveConfigs = [
        { y: renderHeight * 0.25, amplitude: 34, frequency: 0.003, speed: 0.4, opacity: 0.3 },
        { y: renderHeight * 0.45, amplitude: 28, frequency: 0.004, speed: 0.3, opacity: 0.26 },
        { y: renderHeight * 0.65, amplitude: 38, frequency: 0.002, speed: 0.5, opacity: 0.24 },
        { y: renderHeight * 0.85, amplitude: 24, frequency: 0.005, speed: 0.35, opacity: 0.26 },
      ]

      ctx.save()
      ctx.globalCompositeOperation = "screen"
      ctx.lineCap = "round"
      waveConfigs.forEach((wave) => {
        ctx.beginPath()
        ctx.strokeStyle = `rgba(45, 212, 191, ${wave.opacity})`
        ctx.lineWidth = 2
        for (let x = 0; x < renderWidth; x += 3) {
          const y = wave.y + Math.sin(x * wave.frequency + time * wave.speed) * wave.amplitude
          if (x === 0) {
            ctx.moveTo(x, y)
          } else {
            ctx.lineTo(x, y)
          }
        }
        ctx.stroke()
      })
      ctx.restore()

      // Very subtle center glow
      const centerGlow = ctx.createRadialGradient(
        renderWidth * 0.5, renderHeight * 0.4, 0,
        renderWidth * 0.5, renderHeight * 0.4, renderWidth * 0.55
      )
      centerGlow.addColorStop(0, "rgba(45, 212, 191, 0.26)")
      centerGlow.addColorStop(0.5, "rgba(45, 212, 191, 0.12)")
      centerGlow.addColorStop(1, "rgba(45, 212, 191, 0)")
      ctx.fillStyle = centerGlow
      ctx.fillRect(0, 0, renderWidth, renderHeight)

      // Slow pulsing concentric rings - 2 sources
      const ringSources = [
        { x: renderWidth * 0.2, y: renderHeight * 0.3 },
        { x: renderWidth * 0.8, y: renderHeight * 0.6 },
      ]

      ctx.save()
      ctx.globalCompositeOperation = "screen"
      ringSources.forEach((source, sourceIndex) => {
        // 4 rings per source, expanding slowly
        for (let i = 0; i < 4; i++) {
          const maxRadius = 300
          const phase = (time * 0.3 + i * 0.25 + sourceIndex * 0.5) % 1
          const radius = phase * maxRadius
          const opacity = (1 - phase) * 0.6 // Fade out as it expands

          ctx.beginPath()
          ctx.arc(source.x, source.y, radius, 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(45, 212, 191, ${opacity})`
          ctx.lineWidth = 1.6
          ctx.stroke()
        }
      })
      ctx.restore()

      // Draw floating elements with slow, gentle motion
      elements.forEach((el) => {
        // Very slow floating - like Maven
        const floatX = Math.sin(time * 0.2 + el.floatOffset) * 15
        const floatY = Math.cos(time * 0.15 + el.floatOffset * 1.3) * 12
        
        const x = el.baseX + floatX
        const y = el.baseY + floatY

        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(el.rotation + time * 0.02) // Very slow rotation

        switch (el.type) {
          case "phone":
            drawPhone(0, 0, el.size, el.opacity)
            break
          case "wave":
            drawWave(0, 0, el.size, el.opacity)
            break
          case "ring":
            drawRing(0, 0, el.size, el.opacity)
            break
          case "signal":
            drawSignal(0, 0, el.size, el.opacity)
            break
        }

        ctx.restore()
      })

      time += 0.008 // Slow speed like Maven
      animationFrameId = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      window.removeEventListener("resize", resize)
      cancelAnimationFrame(animationFrameId)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none h-full w-full"
      style={{ zIndex: 0 }}
      aria-hidden="true"
    />
  )
}
