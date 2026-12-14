"use client";

import { useEffect, useRef } from "react";

/**
 * Flowing luminous ribbons drawn on a 2D canvas: many thin sine-driven strands
 * with additive blending. Pauses when the tab is hidden; one static frame when
 * the visitor prefers reduced motion.
 */
export default function Aurora({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, running = true;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const STRANDS = 64;
    // Sparse motes that ride the ribbon field: position along the sweep + offset within the bundle.
    const motes = Array.from({ length: 38 }, () => ({ u: Math.random(), k: Math.random(), speed: 0.00002 + Math.random() * 0.00005, size: 0.6 + Math.random() * 1.4, tw: Math.random() * 6.28 }));
    const curve = (u: number, k: number, time: number) => {
      // A diagonal sweep from lower-left to upper-right, twisted by layered waves.
      const base = h * (0.86 - 0.7 * u);
      const twist = Math.sin(u * 2.6 + time * 2.1 + k * 1.8) * h * 0.13;
      const wave = Math.sin(u * 6.1 - time * 3.3 + k * 4.2) * h * 0.04 * (0.3 + k);
      const spread = (k - 0.5) * h * 0.55 * (0.35 + 0.65 * Math.sin(u * 2.4 + time * 1.4 + 1.1) ** 2);
      return base + twist + wave + spread;
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const time = t * 0.00012;
      // Soft glow bands under the strands
      for (const [k, width, a] of [[0.5, 140, 0.03], [0.4, 60, 0.035], [0.62, 26, 0.05]] as const) {
        ctx.strokeStyle = `rgba(175,255,60,${a})`;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let x = -40; x <= w + 40; x += 24) { const y = curve(x / w, k, time); if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.stroke();
      }
      for (let i = 0; i < STRANDS; i++) {
        const k = i / STRANDS;
        const hueMix = k; // lime -> teal across the bundle
        const r = Math.round(183 - 42 * hueMix), g = Math.round(255 - 36 * hueMix), b = Math.round(53 - 16 * hueMix);
        const alpha = 0.04 + 0.2 * Math.sin(Math.PI * k) ** 2;
        ctx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.lineWidth = 0.5 + 1.1 * Math.sin(Math.PI * k) ** 8;
        ctx.beginPath();
        for (let x = -20; x <= w + 20; x += 14) {
          const y = curve(x / w, k, time);
          if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      for (const m of motes) {
        const u = (m.u + t * m.speed) % 1.1 - 0.05;
        const x = u * w, y = curve(u, m.k, time) + Math.sin(t * 0.001 + m.tw) * 6;
        const a = 0.35 + 0.45 * Math.sin(t * 0.002 + m.tw) ** 2;
        ctx.fillStyle = `rgba(214,255,150,${a})`;
        ctx.beginPath(); ctx.arc(x, y, m.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    };

    const loop = (t: number) => {
      if (running) draw(t);
      raf = requestAnimationFrame(loop);
    };

    const onVis = () => { running = !document.hidden; };
    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);
    if (reduced) draw(4000);
    else raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
