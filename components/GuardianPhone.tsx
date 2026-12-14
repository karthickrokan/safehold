"use client";
import { useState } from "react";
import Phone from "./Phone";
import { decide, getHeld, guardianLogin, guardianLogout } from "@/lib/client";
import { rupees } from "@/lib/format";
import type { GuardianAlert } from "@/lib/types";
import { useNow, usePoll } from "@/lib/useDemo";

/** The guardian's view: the same alert they get on Telegram, with the same buttons. */
function left(expiresAt: number, now: number) {
  const s = Math.max(0, Math.floor((expiresAt - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Alert({ t, now, onDecide, busy }: { t: GuardianAlert; now: number; onDecide: (a: "approve" | "decline") => void; busy: boolean }) {
  return (
    <article className={`${t.duress ? "alarm" : "rise"} overflow-hidden rounded-2xl ${t.duress ? "border-2 border-red-500 bg-[#2a0d0d]" : "glass"}`} aria-label={t.duress ? "Duress alert" : "Hold alert"}>
      {t.duress ? (
        <div className="bg-[#b71c1c] px-4 py-2.5 text-sm font-bold text-white">🚨 Possible digital arrest in progress</div>
      ) : (
        <div className="bg-white/10 px-4 py-2.5 text-sm font-semibold">⏸ A transfer is on hold for your decision</div>
      )}
      <div className="space-y-2 p-4 text-sm">
        {t.duress && <p className="font-medium text-red-100">They used their secret duress PIN. Someone may be forcing them to pay. Do not approve. Call them on a number you trust.</p>}
        <p className="text-2xl font-bold">{rupees(t.amountPaise)}</p>
        <p className="text-white/80">To {t.payeeName} · {t.accountMasked}</p>
        {!t.duress && (
          <div className="flex gap-2 pt-1">
            <button disabled={busy} className="btn btn-primary min-h-11 flex-1" onClick={() => onDecide("approve")}>✅ Approve</button>
            <button disabled={busy} className="btn btn-danger min-h-11 flex-1" onClick={() => onDecide("decline")}>❌ Decline</button>
          </div>
        )}
        {t.duress && (
          <>
            <button disabled={busy} className="btn btn-danger min-h-11 w-full" onClick={() => onDecide("decline")}>❌ Decline</button>
            <p className="text-center font-semibold text-red-100">Report at cybercrime.gov.in or call 1930</p>
          </>
        )}
        <p className="pt-1 text-xs font-semibold uppercase tracking-wider text-white/70">Why it was held</p>
        <ul className="space-y-1">
          {t.reasons.map((r) => <li key={r.code} className="text-white/90">• {r.label}</li>)}
        </ul>
        {!t.duress && t.suggestStopSwitch && <p className="rounded-lg bg-yellow-400/15 p-2 text-yellow-100">Risk is severe. Ask them to turn on the Stop Switch.</p>}
        <p className="text-xs text-white/70">Auto-cancels in <span className="font-mono">{left(t.expiresAt, now)}</span> if no one decides.</p>
      </div>
    </article>
  );
}

export default function GuardianPhone() {
  const { data, error, loading, refresh } = usePoll(getHeld, 2000);
  const now = useNow();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const title = (
    <span className="flex w-full items-center justify-between">
      <span>SafeHold Bot · Guardian</span>
      {data && <button className="min-h-11 px-1 text-xs font-medium text-white/70 underline" onClick={async () => { await guardianLogout(); void refresh(); }}>Sign out</button>}
    </span>
  );

  if (loading) return <Phone title="SafeHold Bot · Guardian" label="Guardian phone"><p className="pt-40 text-center text-sm text-white/70" role="status">Loading…</p></Phone>;

  if (error && !data) {
    return (
      <Phone title="SafeHold Bot · Guardian" label="Guardian phone">
        <div className="pt-32 text-center" role="alert">
          <p className="mb-2 font-semibold">Can't load alerts</p>
          <p className="mb-6 text-sm text-white/70">{error}</p>
          <button className="btn btn-ghost min-h-11" onClick={() => void refresh()}>Try again</button>
        </div>
      </Phone>
    );
  }

  if (!data) {
    return (
      <Phone title="SafeHold Bot · Guardian" label="Guardian phone">
        <form className="space-y-3 pt-16" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setMsg("");
          const r = await guardianLogin(code); setBusy(false);
          if (r.ok) { setCode(""); void refresh(); } else setMsg(r.error);
        }}>
          <h2 className="text-lg font-bold">Guardian sign-in</h2>
          <p className="text-sm text-white/70">Enter the guardian code once. This is separate from the customer's sign-in, so nobody can approve their own hold.</p>
          <label htmlFor="gc" className="sr-only">Guardian code</label>
          <input id="gc" type="password" autoComplete="off" className="field" placeholder="Guardian code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn btn-primary min-h-11 w-full" disabled={busy || !code}>{busy ? "Checking…" : "Sign in"}</button>
          {msg && <p className="text-sm text-red-300" role="alert">{msg}</p>}
        </form>
      </Phone>
    );
  }

  const act = async (id: string, a: "approve" | "decline") => {
    setBusy(true); setMsg("");
    const r = await decide(id, a);
    setBusy(false);
    if (!r.ok) setMsg(r.error);
    void refresh();
  };

  return (
    <Phone title={title} label="Guardian phone">
      <div className="space-y-4" aria-live="polite">
        {msg && <p className="rounded-xl bg-red-500/15 p-3 text-sm text-red-200" role="alert">{msg}</p>}
        {data.held.length === 0 && (
          <div className="pt-20 text-center">
            <p className="mb-1 text-3xl" aria-hidden>🛡️</p>
            <p className="font-semibold">No alerts right now</p>
            <p className="mt-1 text-sm text-white/70">If a risky transfer is held, it appears here and on Telegram.</p>
          </div>
        )}
        {data.held.map((t) => <Alert key={t.id} t={t} now={now} busy={busy} onDecide={(a) => act(t.id, a)} />)}
        {data.recent.length > 0 && (
          <div className="space-y-1 pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/70">Earlier</p>
            {data.recent.map((r) => (
              <p key={r.id} className="text-sm text-white/80">
                {r.outcome === "approved" ? "✅" : r.outcome === "declined" ? "❌" : r.outcome === "expired" ? "⌛" : "🛑"} {rupees(r.amountPaise)} to {r.payeeName}: {r.outcome}
              </p>
            ))}
          </div>
        )}
      </div>
    </Phone>
  );
}
