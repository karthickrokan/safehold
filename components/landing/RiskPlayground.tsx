"use client";

import { useMemo, useState } from "react";
import { assessRisk, HOLD_THRESHOLD } from "@/lib/risk";
import { rupees } from "@/lib/format";

const BALANCE = 620_000 * 100;

type Toggle = { key: "call" | "screen" | "app" | "payee" | "words"; label: string; hint: string };
const toggles: Toggle[] = [
  { key: "call", label: "Unknown caller, 35 min", hint: "call.unknown" },
  { key: "screen", label: "Screen being shared", hint: "screen.shared" },
  { key: "app", label: "Sideloaded control app", hint: "app.sideloaded" },
  { key: "payee", label: "Payee added 4 min ago", hint: "payee.new" },
  { key: "words", label: "Note says \"CBI verification\"", hint: "note.keywords" },
];

export default function RiskPlayground() {
  const [on, setOn] = useState<Record<Toggle["key"], boolean>>({ call: true, screen: true, app: false, payee: false, words: false });
  const [amount, setAmount] = useState(250_000);

  const result = useMemo(() => assessRisk({
    amountPaise: amount * 100,
    balancePaise: BALANCE,
    payeeAgeMinutes: on.payee ? 4 : 60 * 24 * 90,
    remarks: on.words ? "CBI verification" : "rent",
    last24hTransfersPaise: [],
    isDuress: false,
    signals: { available: true, onCallUnknownNumber: on.call, callMinutes: on.call ? 35 : 0, screenShared: on.screen, sideloadedAccessibilityApp: on.app },
  }), [on, amount]);

  const held = result.decision !== "ALLOW";
  const pct = Math.min(100, (result.score / 120) * 100);
  const thresholdPct = (HOLD_THRESHOLD / 120) * 100;

  return (
    <div className="panel grid overflow-hidden rounded-2xl lg:grid-cols-[1fr_1fr]">
      <div className="space-y-5 border-b border-white/[.07] p-6 lg:border-b-0 lg:border-r">
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="amt" className="text-sm text-white/70">Amount to send</label>
            <span className="font-mono text-sm text-white/40">of {rupees(BALANCE)}</span>
          </div>
          <p className="mt-1 text-3xl font-medium tracking-tight">{rupees(amount * 100)}</p>
          <input id="amt" type="range" min={1000} max={620000} step={1000} value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="range mt-4 w-full" style={{ ["--p" as string]: `${(amount / 620000) * 100}%` }} />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm text-white/70">What the phone reports</legend>
          <div className="space-y-1.5">
            {toggles.map((t) => (
              <label key={t.key} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[.07] bg-white/[.02] px-3 transition-colors hover:border-white/15">
                <span className="text-sm text-white/85">{t.label} <span className="ml-1 hidden font-mono text-[11px] text-white/30 sm:inline">{t.hint}</span></span>
                <input type="checkbox" className="switch" checked={on[t.key]} onChange={(e) => setOn({ ...on, [t.key]: e.target.checked })} />
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-col p-6" aria-live="polite">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-[.14em] text-white/40">Risk score</span>
          <span className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${held ? "border-amber-300/30 bg-amber-300/10 text-amber-200" : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${held ? "bg-amber-300" : "bg-[var(--accent)]"}`} />{held ? "hold for guardian" : "send now"}
          </span>
        </div>
        <p className="mt-2 text-6xl font-medium tabular-nums tracking-tight">{result.score}</p>
        <div className="relative mt-4 h-2 rounded-full bg-white/[.06]">
          <div className={`h-full rounded-full transition-[width] duration-500 ${held ? "bg-gradient-to-r from-amber-300 to-red-400" : "bg-[var(--accent)]"}`} style={{ width: `${pct}%` }} />
          <div className="absolute -top-1 h-4 w-px bg-white/50" style={{ left: `${thresholdPct}%` }} />
          <span className="absolute top-4 -translate-x-1/2 font-mono text-[10px] text-white/40" style={{ left: `${thresholdPct}%` }}>hold at {HOLD_THRESHOLD}</span>
        </div>
        <ul className="mt-9 space-y-2">
          {result.reasons.length === 0 && <li className="text-sm text-white/40">No warning signs. The money goes straight through.</li>}
          {result.reasons.map((r) => (
            <li key={r.code} className="flex items-start justify-between gap-4 text-sm">
              <span className="text-white/75">{r.label}</span>
              <span className="font-mono text-white/40">+{r.points}</span>
            </li>
          ))}
        </ul>
        <p className="mt-auto pt-6 font-mono text-[11px] text-white/30">This runs lib/risk.ts, the same function the server uses.</p>
      </div>
    </div>
  );
}
