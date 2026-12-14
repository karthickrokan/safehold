"use client";
import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import StaffBanner from "@/components/StaffBanner";
import { getAudit, tamperAudit, verifyAudit } from "@/lib/client";
import { usePoll } from "@/lib/useDemo";

export default function Audit() {
  const { data, error, loading, refresh } = usePoll(async () => {
    const [entries, verify] = await Promise.all([getAudit(), verifyAudit()]);
    return { entries, verify };
  }, 3000);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const v = data?.verify;

  return (
    <div>
      <StaffBanner />
      <PageHeader tag="audit · append-only" title="A log nobody can" accent="quietly edit.">
        Each entry&apos;s SHA-256 hash covers the one before it, and every hash is signed with Ed25519. The server re-checks the whole chain and every signature.
      </PageHeader>

      {loading && <div className="space-y-2" role="status" aria-label="Checking the chain">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-14" />)}</div>}
      {error && !data && <div role="alert" className="panel rounded-2xl p-5"><p className="mb-3">{error}</p><button className="btn btn-ghost min-h-11" onClick={() => void refresh()}>Try again</button></div>}

      {data && v && (
        <>
          <div role="status" aria-live="polite"
            className={`mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 transition-colors duration-500 ${v.ok ? "border-[var(--line-accent)] bg-[rgba(183,255,53,.05)]" : "border-red-500/50 bg-red-500/10"}`}>
            <div className="flex items-center gap-4">
              <span className={`flex h-11 w-11 items-center justify-center rounded-full ${v.ok ? "bg-[var(--accent)] text-black shadow-[0_0_24px_rgba(183,255,53,.5)]" : "bg-[var(--danger)] text-white shadow-[0_0_24px_rgba(255,90,82,.5)]"}`} aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">{v.ok ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M6 6l12 12M18 6L6 18" />}</svg>
              </span>
              <div>
                <p className="text-lg font-medium">{v.ok ? "Chain intact" : `Tampered at entry #${v.badAt}`}</p>
                <p className="text-[13px] text-2">{v.ok ? `${v.count} entries, all signatures valid` : "A stored entry no longer matches its hash and signature"}</p>
              </div>
            </div>
            <button className="btn btn-ghost" disabled={busy} onClick={async () => { setBusy(true); const r = await tamperAudit(); setMsg(r.ok ? "" : r.error); await refresh(); setBusy(false); }}>
              {busy ? "Editing…" : "Simulate insider edit"}
            </button>
          </div>
          {msg && <p className="mb-3 text-sm text-red-300" role="alert">{msg}</p>}

          {data.entries.length === 0 ? <p className="panel rounded-2xl p-8 text-center text-2">No entries yet.</p> : (
            <ol className="relative space-y-2 pl-6 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-[var(--line)]">
              {[...data.entries].reverse().map((e) => {
                const bad = !v.ok && e.n === v.badAt;
                return (
                  <li key={e.n} className={`relative rounded-xl border p-4 text-sm transition-colors ${bad ? "border-red-500/60 bg-red-500/[.08]" : "panel border-[var(--line)] hover:border-[var(--line-accent)]"}`}>
                    <span aria-hidden="true" className={`absolute -left-[22px] top-5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg)] ${bad ? "bg-[var(--danger)]" : "bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]"}`} />
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-mono text-[11px] text-white/40">#{e.n}</span>
                      <span className="font-mono text-[11px] text-white/40">{new Date(e.ts).toLocaleTimeString("en-IN")}</span>
                      <b className="font-medium">{e.event}</b>
                      <code className={`ml-auto font-mono text-[11px] ${bad ? "text-red-300" : "text-[var(--accent)]"}`} title={`hash ${e.hash}\nsig ${e.sig}`}>{e.hash.slice(0, 12)}</code>
                    </div>
                    <p className="mt-1 text-white/70">{e.detail}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
