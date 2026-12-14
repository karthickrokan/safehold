"use client";
import { useState } from "react";
import { getSignals, resetDemo, setSignals } from "@/lib/client";
import type { Signals } from "@/lib/types";
import { usePoll } from "@/lib/useDemo";

/** Stands in for the bank's Android safety SDK. */
function Toggle({ label, hint, on, set, compact }: { label: string; hint?: string; on: boolean; set: (v: boolean) => void; compact?: boolean }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => set(!on)}
      className={`glass flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl text-left ${compact ? "px-3 py-2" : "p-4"}`}>
      <span className="text-sm">
        <b>{label}</b>
        {hint && <><br /><span className="text-xs text-white/70">{hint}</span></>}
      </span>
      <span className={`h-6 w-11 shrink-0 rounded-full p-0.5 ${on ? "bg-[#b7ff35]" : "bg-white/25"}`}>
        <span className={`block h-5 w-5 rounded-full bg-[#050605] transition ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}

const SCAM: Partial<Signals> = { available: true, onCallUnknownNumber: true, callMinutes: 35, screenShared: true };
const CLEAR: Partial<Signals> = { available: true, onCallUnknownNumber: false, callMinutes: 0, screenShared: false, sideloadedAccessibilityApp: false };

export default function ScenarioControls({ compact = false }: { compact?: boolean }) {
  const { data: g, error, refresh } = usePoll(getSignals, 3000);
  const [msg, setMsg] = useState("");
  const set = async (p: Partial<Signals>) => {
    const r = await setSignals(p);
    if (!r.ok) setMsg(r.error); else setMsg("");
    void refresh();
  };

  if (!g) return <p className="text-sm text-white/70" role={error ? "alert" : "status"}>{error ?? "Loading scenario…"}</p>;

  const active = g.onCallUnknownNumber && g.callMinutes > 20 && g.screenShared;

  if (compact) {
    return (
      <div className="glass rounded-2xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold">Scam scenario</span>
          <button className={`btn min-h-11 text-sm ${active ? "btn-ghost" : "btn-primary"}`} onClick={() => set(SCAM)}>
            {active ? "✓ On: 35-min unknown call + screen shared" : "▶ Turn on: 35-min unknown call + screen shared"}
          </button>
          <button className="btn btn-ghost min-h-11 text-sm" onClick={() => set({ sideloadedAccessibilityApp: !g.sideloadedAccessibilityApp })} aria-pressed={g.sideloadedAccessibilityApp}>
            {g.sideloadedAccessibilityApp ? "✓ " : ""}Sideloaded control app
          </button>
          <button className="btn btn-ghost min-h-11 text-sm" onClick={() => set(CLEAR)}>Clear signals</button>
          <button className="btn btn-ghost min-h-11 text-sm" onClick={async () => { await resetDemo(); void refresh(); }}>Reset demo</button>
        </div>
        {msg && <p className="mt-2 text-sm text-red-300" role="alert">{msg}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button className="btn btn-primary min-h-11 w-full" onClick={() => set(SCAM)}>▶ Digital-arrest scenario: 35-minute unknown call + screen shared</button>
      <Toggle label="On a call with an unknown number" hint="Call state" on={g.onCallUnknownNumber}
        set={(v) => set({ onCallUnknownNumber: v, callMinutes: v ? Math.max(g.callMinutes, 35) : 0 })} />
      <div className="glass rounded-2xl p-4">
        <div className="mb-2 flex justify-between text-sm"><label htmlFor="cm"><b>Call length</b></label><span>{g.callMinutes} min</span></div>
        <input id="cm" type="range" min={0} max={120} value={g.callMinutes} className="h-11 w-full accent-[#b7ff35]" onChange={(e) => set({ callMinutes: Number(e.target.value) })} />
        <p className="text-xs text-white/70">Unknown calls over 20 minutes add risk.</p>
      </div>
      <Toggle label="Screen is being shared or recorded" hint="Screen-recording detection" on={g.screenShared} set={(v) => set({ screenShared: v })} />
      <Toggle label="Sideloaded app with accessibility access" hint="An app from outside the Play Store can control the phone" on={g.sideloadedAccessibilityApp} set={(v) => set({ sideloadedAccessibilityApp: v })} />
      <Toggle label="Phone sends safety signals" hint="Turn off to test fail-closed (+15 risk)" on={g.available} set={(v) => set({ available: v })} />
      <button className="btn btn-ghost min-h-11 w-full" onClick={() => set(CLEAR)}>Clear all signals</button>
      {msg && <p className="text-sm text-red-300" role="alert">{msg}</p>}
    </div>
  );
}
