"use client";

import { useRef } from "react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(MotionPathPlugin, useGSAP);

const log: [string, string, string, string?][] = [
  ["14:02:09", "signal", "call.unknown 35m", "+30"],
  ["14:02:09", "signal", "screen.shared", "+25"],
  ["14:02:10", "payee", "added 4 min ago", "+20"],
  ["14:02:10", "decision", "HOLD_GUARDIAN · score 75"],
  ["14:02:11", "telegram", "guardian alerted"],
  ["14:02:11", "customer", "sees \"Transfer processing\""],
];

function Node({ x, y, title, sub, tone = "base", id }: { x: number; y: number; title: string; sub: string; tone?: "base" | "hot" | "dim"; id?: string }) {
  const stroke = tone === "hot" ? "rgba(183,255,53,.7)" : "rgba(255,255,255,.12)";
  const fill = tone === "hot" ? "rgba(183,255,53,.07)" : "rgba(255,255,255,.035)";
  return (
    <g id={id} opacity={tone === "dim" ? 0.45 : 1}>
      <rect x={x} y={y} width="150" height="50" rx="9" fill={fill} stroke={stroke} />
      <text x={x + 13} y={y + 21} fill="#fff" fontSize="12.5" fontWeight="500">{title}</text>
      <text x={x + 13} y={y + 37} fill="rgba(255,255,255,.45)" fontSize="10.5" className="font-mono">{sub}</text>
    </g>
  );
}

export default function HoldFlow() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.4, delay: 1.2 });
      tl.set("[data-f='row']", { autoAlpha: 0, y: 6 })
        .set("[data-f='dot']", { autoAlpha: 1 })
        .set("#hf-hot", { opacity: 1 })
        .to("[data-f='dot']", { duration: 1.1, ease: "power1.inOut", motionPath: { path: "#hf-p1", align: "#hf-p1", alignOrigin: [0.5, 0.5] } })
        .to("[data-f='row']", { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.12 }, "<0.2")
        .to("[data-f='dot']", { duration: 1.1, ease: "power1.inOut", motionPath: { path: "#hf-p2", align: "#hf-p2", alignOrigin: [0.5, 0.5] } }, ">-0.2")
        .fromTo("#hf-hot rect", { filter: "drop-shadow(0 0 0 rgba(183,255,53,0))" }, { filter: "drop-shadow(0 0 14px rgba(183,255,53,.55))", duration: 0.5, yoyo: true, repeat: 3 })
        .to("[data-f='dot']", { autoAlpha: 0, duration: 0.3 }, "<");
      gsap.to("[data-f='flow']", { strokeDashoffset: -24, duration: 1.2, ease: "none", repeat: -1 });
    });
  }, { scope: root });

  return (
    <div ref={root} className="panel relative overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-white/[.07] px-4 py-3 text-[12px]">
        <span className="text-white/80">Transfer <span className="font-mono text-white/45">#4821</span> · ₹2,50,000</span>
        <span className="flex items-center gap-3">
          <span className="font-mono text-white/40">3 checks / 1 branch</span>
          <span className="flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-300/10 px-2 py-0.5 font-mono text-[11px] text-amber-200"><span className="h-1.5 w-1.5 rounded-full bg-amber-300" />held</span>
        </span>
      </div>

      <div className="flex">
        <div className="hidden flex-col gap-2 border-r border-white/[.07] p-2.5 sm:flex" aria-hidden="true">
          {["M3 3l7 17 2-7 7-2z", "M12 5v14M5 12h14", "M7 17L17 7M9 7h8v8"].map((d) => (
            <span key={d} className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[.08] text-white/50">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
            </span>
          ))}
        </div>

        <svg viewBox="0 0 560 250" className="block w-full" role="img" aria-label="A ₹2,50,000 transfer goes through a risk check, scores 75 and is held while the guardian is alerted, instead of being sent.">
          <defs>
            <pattern id="hf-grid" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="rgba(255,255,255,.07)" /></pattern>
          </defs>
          <rect width="560" height="250" fill="url(#hf-grid)" />
          {/* edges */}
          <path id="hf-p1" d="M170 125 C 190 125, 190 125, 210 125" stroke="rgba(183,255,53,.6)" strokeWidth="1.4" fill="none" />
          <path id="hf-p2" d="M360 125 C 385 125, 370 55, 395 55" stroke="rgba(183,255,53,.75)" strokeWidth="1.4" fill="none" />
          <path data-f="flow" d="M360 125 C 385 125, 370 55, 395 55" stroke="rgba(183,255,53,.9)" strokeWidth="1.4" fill="none" strokeDasharray="3 9" />
          <path d="M360 125 C 385 125, 370 195, 395 195" stroke="rgba(255,255,255,.18)" strokeWidth="1.2" fill="none" strokeDasharray="3 4" />
          <text x="338" y="88" fill="rgba(183,255,53,.85)" fontSize="10" className="font-mono">≥ 30</text>
          <text x="340" y="170" fill="rgba(255,255,255,.35)" fontSize="10" className="font-mono">else</text>
          {/* nodes */}
          <Node x={20} y={100} title="Transfer requested" sub="safebank · new payee" />
          <Node x={210} y={100} title="Risk check" sub="score 75 · signals" />
          <Node id="hf-hot" x={395} y={30} title="Hold + alert guardian" sub="telegram · 60 min" tone="hot" />
          <Node x={395} y={170} title="Send now" sub="upi" tone="dim" />
          <circle data-f="dot" cx="170" cy="125" r="4.5" fill="#d9ff9e" opacity="0" style={{ filter: "drop-shadow(0 0 6px #b7ff35)" }} />
        </svg>
      </div>

      <div className="border-t border-white/[.07] px-4 py-3">
        <p className="mb-2 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[.14em] text-white/35"><span className="h-3 w-3 rounded-full border border-white/25" />Event log</p>
        <ul className="space-y-1.5 font-mono text-[11.5px]">
          {log.map(([t, k, v, p], i) => (
            <li data-f="row" key={i} className="grid grid-cols-[64px_74px_1fr_auto] items-center gap-2 text-white/60">
              <span className="text-white/30">{t}</span>
              <span className={k === "decision" ? "text-amber-200" : k === "telegram" ? "text-sky-300" : "text-[var(--accent)]"}>{k}</span>
              <span className="truncate text-white/75">{v}</span>
              <span className="text-white/40">{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
