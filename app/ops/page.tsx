"use client";
import PageHeader from "@/components/PageHeader";
import RiskChart from "@/components/RiskChart";
import StaffBanner from "@/components/StaffBanner";
import Status from "@/components/Status";
import { getOps } from "@/lib/client";
import { rupees } from "@/lib/format";
import { HOLD_MINUTES } from "@/lib/types";
import { useNow, usePoll } from "@/lib/useDemo";

function Tile({ label, value, sub, children }: { label: string; value: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="panel lift rounded-2xl p-5">
      <p className="eyebrow">{label}</p>
      <p className="mt-3 text-[28px] font-medium tabular-nums tracking-tight">{value}</p>
      {sub && <p className="mt-1 text-[13px] text-2">{sub}</p>}
      {children}
    </div>
  );
}

export default function Ops() {
  const { data, error, loading, refresh } = usePoll(getOps, 2500);
  const now = useNow();
  const secsLeft = (exp: number) => Math.max(0, Math.floor((exp - now) / 1000));
  const left = (exp: number) => { const s = secsLeft(exp); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  const t = data?.transfers ?? [];
  const held = t.filter((x) => x.status === "held");
  const blocked = t.filter((x) => x.status === "cancelled" || x.status === "expired");
  const avg = t.length ? Math.round(t.reduce((s, x) => s + x.score, 0) / t.length) : 0;
  const savedPaise = blocked.reduce((s, x) => s + x.amountPaise, 0);

  return (
    <div>
      <StaffBanner />
      <PageHeader tag="fraud desk · live" title="Every transfer," accent="scored."
        right={<span className="flex items-center gap-2 font-mono text-[11px] text-white/45"><span className="live-dot" />refreshing every 2.5s</span>}>
        Each transfer with its risk score and the reasons behind it. Holds auto-cancel after {HOLD_MINUTES} minutes; held money never leaves the balance.
      </PageHeader>

      {loading && (
        <div className="grid gap-3 md:grid-cols-4" role="status" aria-label="Loading transfers">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}
        </div>
      )}
      {error && !data && <div role="alert" className="panel rounded-2xl p-5"><p className="mb-3">{error}</p><button className="btn btn-ghost min-h-11" onClick={() => void refresh()}>Try again</button></div>}

      {data && (
        <div className="space-y-3">
          <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Balance" value={rupees(data.balancePaise)} sub="Savings · XXXX4821" />
            <Tile label="On hold now" value={held.length} sub={held.length ? `${rupees(held.reduce((s, x) => s + x.amountPaise, 0))} waiting for a guardian` : "Nothing waiting"} />
            <Tile label="Money kept safe" value={rupees(savedPaise)} sub={`${blocked.length} transfer${blocked.length === 1 ? "" : "s"} stopped`} />
            <Tile label="Stop Switch" value={data.stopSwitch ? "On" : "Off"}
              sub={data.stopSwitch ? "All outgoing transfers blocked" : "Transfers allowed"}>
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[.06]"><div className={`h-full rounded-full ${data.stopSwitch ? "w-full bg-[var(--danger)]" : "w-0"}`} style={{ transition: "width .6s var(--ease)" }} /></div>
            </Tile>
          </div>

          <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
            <div className="panel rounded-2xl p-5">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <div><h2 className="font-medium">Risk score per transfer</h2><p className="text-[13px] text-2">Hover a bar for details. The table below lists every value.</p></div>
                <span className="font-mono text-[11px] text-white/40">avg {avg} · {t.length} total</span>
              </div>
              {t.length ? <RiskChart transfers={t} /> : <p className="py-14 text-center text-sm text-2">No transfers yet. Send one from the bank app.</p>}
            </div>
            <div className="panel rounded-2xl p-5">
              <h2 className="font-medium">Holds in progress</h2>
              <p className="text-[13px] text-2">Auto-cancel countdown</p>
              <ul className="mt-4 space-y-3">
                {held.length === 0 && <li className="py-8 text-center text-sm text-2">No transfers on hold.</li>}
                {held.map((x) => {
                  const pct = (secsLeft(x.expiresAt) / (HOLD_MINUTES * 60)) * 100;
                  return (
                    <li key={x.id} className={`rounded-xl border p-3 ${x.duress ? "border-red-500/40 bg-red-500/[.06]" : "border-[var(--line)]"}`}>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate">{x.payeeName}{x.duress && <span className="ml-2 text-[11px] text-red-300">duress</span>}</span>
                        <span className="font-mono text-white/80">{left(x.expiresAt)}</span>
                      </div>
                      <p className="text-[12px] text-2">{rupees(x.amountPaise)} · score {x.score}</p>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-[var(--warn)]" style={{ width: `${pct}%` }} /></div>
                      {x.suggestStopSwitch && <p className="mt-2 text-[12px] font-medium text-red-300">Stop Switch suggested</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="panel overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4"><h2 className="font-medium">All transfers</h2><span className="font-mono text-[11px] text-white/40">newest first</span></div>
            {t.length === 0 ? <p className="p-8 text-center text-sm text-2">No transfers yet.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead><tr className="font-mono text-[10.5px] uppercase tracking-[.12em] text-white/40">
                    {["Time", "Payee", "Amount", "Status", "Risk", "Reasons", "Auto-cancel"].map((h) => <th key={h} scope="col" className="px-5 py-3 font-normal">{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {t.map((x) => (
                      <tr key={x.id} className="border-t border-[var(--line)] align-top transition-colors hover:bg-white/[.02]">
                        <td className="whitespace-nowrap px-5 py-4">{new Date(x.createdAt).toLocaleTimeString("en-IN")}<br /><span className="font-mono text-[11px] text-white/40">{x.ref}</span></td>
                        <td className="px-5 py-4">{x.payeeName}<br /><span className="text-[12px] text-2">{x.accountMasked}</span></td>
                        <td className="whitespace-nowrap px-5 py-4 tabular-nums">{rupees(x.amountPaise)}</td>
                        <td className="px-5 py-4"><Status s={x.status} theme="dark" extra={x.duress ? "duress" : x.resolvedBy === "stop-switch" ? "stop switch" : undefined} /></td>
                        <td className="px-5 py-4">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/[.07]" aria-hidden><div className="h-full rounded-full" style={{ width: `${Math.min(100, x.score)}%`, background: x.score >= 70 ? "var(--danger)" : x.score >= 30 ? "var(--warn)" : "var(--accent)" }} /></div>
                          <span className="mt-1 block font-mono text-[11px] text-white/70">{x.score} · {x.score >= 70 ? "severe" : x.score >= 30 ? "hold" : "low"}</span>
                        </td>
                        <td className="max-w-xs px-5 py-4 text-[12.5px] text-white/70">{x.reasons.map((r) => `${r.label} (+${r.points})`).join("; ") || "—"}</td>
                        <td className="px-5 py-4 font-mono">{x.status === "held" ? left(x.expiresAt) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
