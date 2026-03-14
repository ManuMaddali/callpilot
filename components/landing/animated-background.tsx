"use client";

import { useEffect, useRef } from "react";

type WaveConfig = {
  yRatio: number;
  amplitude: number;
  frequency: number;
  speed: number;
  opacity: number;
};

type IconConfig = {
  type: "phone" | "wave" | "ring" | "signal";
  xRatio: number;
  yRatio: number;
  size: number;
  floatRange: number;
  opacity: number;
  phase: number;
};

const GRID_SPACING = 60;
const MAX_RING_RADIUS = 250;

const waves: WaveConfig[] = [
  { yRatio: 0.25, amplitude: 22, frequency: 1.1, speed: 0.3, opacity: 0.12 },
  { yRatio: 0.45, amplitude: 28, frequency: 1.35, speed: 0.36, opacity: 0.14 },
  { yRatio: 0.65, amplitude: 24, frequency: 1.2, speed: 0.42, opacity: 0.16 },
  { yRatio: 0.85, amplitude: 32, frequency: 1.5, speed: 0.5, opacity: 0.18 },
];

const ringSources = [
  { xRatio: 0.2, yRatio: 0.3 },
  { xRatio: 0.8, yRatio: 0.6 },
];

const floatingIcons: IconConfig[] = [
  { type: "phone", xRatio: 0.12, yRatio: 0.18, size: 18, floatRange: 18, opacity: 0.55, phase: 0.4 },
  { type: "wave", xRatio: 0.88, yRatio: 0.16, size: 20, floatRange: 16, opacity: 0.45, phase: 1.2 },
  { type: "ring", xRatio: 0.06, yRatio: 0.55, size: 18, floatRange: 15, opacity: 0.5, phase: 2.0 },
  { type: "signal", xRatio: 0.94, yRatio: 0.5, size: 18, floatRange: 17, opacity: 0.6, phase: 0.8 },
  { type: "phone", xRatio: 0.18, yRatio: 0.86, size: 16, floatRange: 15, opacity: 0.5, phase: 1.6 },
  { type: "wave", xRatio: 0.82, yRatio: 0.84, size: 20, floatRange: 18, opacity: 0.45, phase: 2.4 },
  { type: "ring", xRatio: 0.5, yRatio: 0.08, size: 16, floatRange: 15, opacity: 0.4, phase: 0.2 },
  { type: "signal", xRatio: 0.42, yRatio: 0.92, size: 18, floatRange: 16, opacity: 0.55, phase: 2.8 },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPhoneIcon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const width = size * 0.55;
  const height = size;
  const radius = 3;
  ctx.save();
  ctx.translate(x - width / 2, y - height / 2);
  drawRoundedRect(ctx, 0, 0, width, height, radius);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width / 2, height - 3.5, 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawWaveIcon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const length = size;
  const amplitude = size * 0.18;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 24; i += 1) {
    const progress = i / 24;
    const offsetX = (progress - 0.5) * length;
    const offsetY = Math.sin(progress * Math.PI * 2) * amplitude;
    if (i === 0) {
      ctx.moveTo(x + offsetX, y + offsetY);
    } else {
      ctx.lineTo(x + offsetX, y + offsetY);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawRingIcon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, size * 0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, size * 0.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSignalIcon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const barWidth = size * 0.12;
  const gap = size * 0.08;
  const baseHeight = size * 0.25;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i += 1) {
    const height = baseHeight + i * size * 0.16;
    const offsetX = x + (i - 1.5) * (barWidth + gap);
    ctx.beginPath();
    ctx.moveTo(offsetX, y + height / 2);
    ctx.lineTo(offsetX, y - height / 2);
    ctx.stroke();
  }
  ctx.restore();
}

export default function AnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frameId = 0;
    let time = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawGrid = () => {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += GRID_SPACING) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y <= height; y += GRID_SPACING) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    };

    const drawWaves = () => {
      waves.forEach((wave) => {
        const yBase = height * wave.yRatio;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 6) {
          const progress = (x / width) * Math.PI * 2 * wave.frequency;
          const y = yBase + Math.sin(progress + time * wave.speed) * wave.amplitude;
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.strokeStyle = `rgba(45, 212, 191, ${wave.opacity})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });
    };

    const drawCenterGlow = () => {
      const glowRadius = Math.max(width, height) * 0.6;
      const gradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, glowRadius);
      gradient.addColorStop(0, "rgba(45, 212, 191, 0.12)");
      gradient.addColorStop(1, "rgba(45, 212, 191, 0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    };

    const drawRings = () => {
      ringSources.forEach((source) => {
        const centerX = width * source.xRatio;
        const centerY = height * source.yRatio;
        for (let i = 0; i < 4; i += 1) {
          const phase = (time * 0.3 + i / 4) % 1;
          const radius = phase * MAX_RING_RADIUS;
          const alpha = 0.35 * (1 - phase);
          ctx.beginPath();
          ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(45, 212, 191, ${alpha})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });
    };

    const drawIcons = () => {
      floatingIcons.forEach((icon) => {
        const x = width * icon.xRatio;
        const y = height * icon.yRatio + Math.sin(time + icon.phase) * icon.floatRange;
        ctx.strokeStyle = `rgba(45, 212, 191, ${icon.opacity})`;
        ctx.lineWidth = 1.4;
        ctx.lineJoin = "round";
        switch (icon.type) {
          case "phone":
            drawPhoneIcon(ctx, x, y, icon.size);
            break;
          case "wave":
            drawWaveIcon(ctx, x, y, icon.size);
            break;
          case "ring":
            drawRingIcon(ctx, x, y, icon.size);
            break;
          case "signal":
            drawSignalIcon(ctx, x, y, icon.size);
            break;
          default:
            break;
        }
      });
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const background = ctx.createLinearGradient(0, 0, 0, height);
      background.addColorStop(0, "hsl(222 47% 8%)");
      background.addColorStop(1, "hsl(222 47% 6%)");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);

      drawGrid();
      drawWaves();
      drawCenterGlow();
      drawRings();
      drawIcons();

      time += 0.008;
      frameId = window.requestAnimationFrame(render);
    };

    resize();
    render();
    window.addEventListener("resize", resize);

    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 h-full w-full"
      style={{ zIndex: -1 }}
      aria-hidden="true"
    />
  );
}
