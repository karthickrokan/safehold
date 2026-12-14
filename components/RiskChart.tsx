"use client";

import { useState } from "react";
import type { StaffTransfer } from "@/lib/types";
import { rupees } from "@/lib/format";
import { HOLD_THRESHOLD, SEVERE_THRESHOLD } from "@/lib/risk";

const LABEL: Record<StaffTransfer["status"], string> = { completed: "Sent", held: "Held", cancelled: "Cancelled", expired: "Expired" };

/** Risk score per transfer, oldest to newest. One series, so one hue; thresholds are labelled lines. */
export default function RiskChart({ transfers }: { transfers: StaffTransfer[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const data = [...transfers].sort((a, b) => a.createdAt - b.createdAt).slice(-24);
  const W = 640, H = 220, padL = 30, padR = 64, padT = 12, padB = 26;
  const max = Math.max(100, ...data.map((t) => t.score));
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / max);
  const slot = (W - padL - padR) / Math.max(data.length, 8);
  const bw = Math.min(28, slot - 2);
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
        aria-label={`Risk score for the last ${data.length} transfers. Scores at ${HOLD_THRESHOLD} or above are held.`}>
        {[0, 50, 100].filter((v) => v <= max).map((v) => (
          <g key={v}>
            <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,.06)" />
            <text x={padL - 8} y={y(v) + 3} textAnchor="end" fontSize="10" fill="rgba(255,255,255,.35)" className="font-mono">{v}</text>
          </g>
        ))}
        {[[HOLD_THRESHOLD, "hold", "rgba(255,207,92,.7)"], [SEVERE_THRESHOLD, "severe", "rgba(255,90,82,.7)"]].map(([v, l, c]) => (
          <g key={l as string}>
            <line x1={padL} x2={W - padR} y1={y(v as number)} y2={y(v as number)} stroke={c as string} strokeDasharray="3 4" />
            <text x={W - padR + 6} y={y(v as number) + 3} fontSize="10" fill="rgba(255,255,255,.55)" className="font-mono">{l} {v}</text>
          </g>
        ))}
        {data.map((t, i) => {
          const x = padL + i * slot + (slot - bw) / 2;
          const top = y(t.score);
          const bh = Math.max(2, y(0) - top);
          const r = Math.min(4, bw / 2, bh);
          const on = hover === i;
          return (
            <g key={t.id} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
              <rect x={padL + i * slot} y={padT} width={slot} height={H - padT - padB} fill="transparent" />
              <path d={`M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${y(0)} Z`}
                fill={on ? "#d4ff85" : "var(--accent)"} opacity={hover === null || on ? 1 : 0.45} style={{ transition: "opacity .2s, fill .2s" }} />
            </g>
          );
        })}
        <line x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,.15)" />
        <text x={padL} y={H - 6} fontSize="10" fill="rgba(255,255,255,.35)" className="font-mono">oldest</text>
        <text x={W - padR} y={H - 6} textAnchor="end" fontSize="10" fill="rgba(255,255,255,.35)" className="font-mono">newest</text>
      </svg>
      {h && hover !== null && (
        <div className="panel pointer-events-none absolute top-2 z-10 w-56 rounded-xl p-3 text-xs"
          style={{ left: `clamp(0px, calc(${((padL + hover * slot + slot / 2) / W) * 100}% - 7rem), calc(100% - 14rem))` }}>
          <p className="font-medium text-white">{h.payeeName}</p>
          <p className="text-2">{rupees(h.amountPaise)} · {new Date(h.createdAt).toLocaleTimeString("en-IN")}</p>
          <p className="mt-2 flex justify-between"><span className="text-2">Risk score</span><span className="font-mono text-white">{h.score}</span></p>
          <p className="flex justify-between"><span className="text-2">Status</span><span className="text-white">{LABEL[h.status]}{h.duress ? " · duress" : ""}</span></p>
        </div>
      )}
    </div>
  );
}
