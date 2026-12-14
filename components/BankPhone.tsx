"use client";
import { useState } from "react";
import Phone from "./Phone";
import PinPad from "./PinPad";
import Status from "./Status";
import { addPayee, createGuardianLink, getMe, login, logout, sendTransfer, setStopSwitch } from "@/lib/client";
import { rupees } from "@/lib/format";
import type { CustomerTransfer, LinkCode } from "@/lib/types";
import { usePoll } from "@/lib/useDemo";

/**
 * The customer's SafeBank app: what the victim (and a scammer watching their screen) sees.
 * A held transfer and a duress-held transfer look exactly the same here: "Transfer processing".
 */
type View = "home" | "payees" | "send" | "pin" | "result" | "detail";

const NOT_COMPLETED = "This transfer could not be completed. No money left your account.";

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`;
}

const btn = "min-h-11 rounded-xl px-4 font-semibold transition active:scale-[.98] disabled:opacity-50";
const primary = `${btn} bg-[#13294b] text-white`;
const secondary = `${btn} border border-[#c9d0d9] bg-white text-[#13294b]`;
const input = "min-h-11 w-full rounded-xl border border-[#c9d0d9] bg-white px-3 text-[#13294b] placeholder:text-[#5f6b7a]";

function Back({ onClick }: { onClick: () => void }) {
  return <button onClick={onClick} className="mb-2 min-h-11 pr-4 text-sm font-semibold text-[#13294b]">← Back</button>;
}

function Row({ t, onOpen }: { t: CustomerTransfer; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-left text-sm shadow-sm">
      <span className="min-w-0">
        <span className="block truncate font-medium">{t.payeeName}</span>
        <span className="text-xs text-[#4a5568]">{new Date(t.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className={`block font-semibold ${t.status === "cancelled" || t.status === "expired" ? "text-[#4a5568] line-through" : ""}`}>{rupees(t.amountPaise)}</span>
        <Status s={t.status} />
      </span>
    </button>
  );
}

export default function BankPhone() {
  const { data: me, error: loadError, loading, refresh } = usePoll(getMe, 2000);
  const [view, setView] = useState<View>("home");
  const [busy, setBusy] = useState(false);
  const [loginMsg, setLoginMsg] = useState("");
  const [payeeId, setPayeeId] = useState("");
  const [amount, setAmount] = useState("");
  const [remarks, setRemarks] = useState("");
  const [idemKey, setIdemKey] = useState("");
  const [result, setResult] = useState<{ kind: "sent" | "processing" | "error"; id?: string; ref?: string; error?: string } | null>(null);
  const [detailId, setDetailId] = useState("");
  const [name, setName] = useState("");
  const [acc, setAcc] = useState("");
  const [payeeMsg, setPayeeMsg] = useState("");
  const [link, setLink] = useState<LinkCode | null>(null);
  const [linkMsg, setLinkMsg] = useState("");
  const [stopMsg, setStopMsg] = useState("");

  const amountPaise = Math.round(Number(amount || 0) * 100);
  const title = (
    <span className="flex w-full items-center justify-between">
      <span>SafeBank</span>
      {me && (
        <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-xs font-medium">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /></svg>
          Protection on
        </span>
      )}
    </span>
  );

  const doLogin = async (pin: string) => {
    setBusy(true);
    const r = await login(pin);
    setBusy(false);
    if (!r.ok) return setLoginMsg(r.error);
    setLoginMsg("");
    setView("home");
    void refresh();
  };

  const confirm = async (pin: string) => {
    setBusy(true);
    const r = await sendTransfer({ payeeId, amountPaise, remarks, pin }, idemKey);
    setBusy(false);
    setResult(r.ok ? { kind: r.outcome, id: r.transferId, ref: r.ref } : { kind: "error", error: r.error });
    setView("result");
  };

  const done = () => { setAmount(""); setRemarks(""); setPayeeId(""); setResult(null); setView("home"); };

  if (loading) return <Phone tone="bank" title="SafeBank" label="Customer phone"><p className="pt-40 text-center text-sm text-[#4a5568]" role="status">Loading…</p></Phone>;

  if (loadError && !me) {
    return (
      <Phone tone="bank" title="SafeBank" label="Customer phone">
        <div className="pt-32 text-center" role="alert">
          <p className="mb-2 font-semibold">Can't load your account</p>
          <p className="mb-6 text-sm text-[#4a5568]">{loadError}</p>
          <button className={secondary} onClick={() => void refresh()}>Try again</button>
        </div>
      </Phone>
    );
  }

  if (!me) {
    return (
      <Phone tone="bank" title={title} label="Customer phone">
        <div className="pt-4">
          <h2 className="mb-1 text-xl font-bold">Welcome back</h2>
          <p className="mb-8 text-sm text-[#4a5568]">Enter your SafeBank PIN to continue</p>
          <PinPad title={loginMsg || "Enter 4-digit PIN"} onDone={doLogin} busy={busy} />
        </div>
      </Phone>
    );
  }

  const live = result?.id ? me.transfers.find((t) => t.id === result.id) : undefined;
  const detail = me.transfers.find((t) => t.id === detailId);

  return (
    <Phone tone="bank" title={title} label="Customer phone">
      {view === "home" && (
        <div className="space-y-4 rise">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-[#4a5568]">Savings account · XXXX4821</p>
            <p className="mt-1 text-3xl font-bold tracking-tight">{rupees(me.balancePaise)}</p>
            <p className="text-xs text-[#4a5568]">Available balance</p>
          </div>
          <button className={`${primary} w-full py-3 text-base`} disabled={me.stopSwitch} onClick={() => { setIdemKey(newKey()); setView("send"); }}>
            Send money
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button className={secondary} onClick={() => setView("payees")}>Payees</button>
            <button
              role="switch" aria-checked={me.stopSwitch} aria-label="Stop Switch"
              onClick={async () => { setStopMsg(""); const r = await setStopSwitch(!me.stopSwitch); if (!r.ok) setStopMsg(r.error); }}
              className={`${btn} flex items-center justify-between gap-2 whitespace-nowrap border px-3 ${me.stopSwitch ? "border-[#8c2424] bg-[#8c2424] text-white" : "border-[#c9d0d9] bg-white text-[#13294b]"}`}>
              <span className="text-sm">Stop Switch</span>
              <span className={`h-6 w-10 shrink-0 rounded-full p-0.5 ${me.stopSwitch ? "bg-white" : "bg-[#c9d0d9]"}`}>
                <span className={`block h-5 w-5 rounded-full transition ${me.stopSwitch ? "translate-x-4 bg-[#8c2424]" : "bg-white"}`} />
              </span>
            </button>
          </div>
          {me.stopSwitch && <p className="rounded-xl bg-[#f8e4e4] p-3 text-sm font-medium text-[#8c2424]" role="status">Stop Switch is on. All payments are paused.</p>}
          {stopMsg && <p className="text-sm text-[#8c2424]" role="alert">{stopMsg}</p>}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#4a5568]">Recent transfers</p>
            {me.transfers.length === 0 ? (
              <p className="rounded-xl bg-white p-4 text-center text-sm text-[#4a5568]">No transfers yet.</p>
            ) : (
              <div className="space-y-2">
                {me.transfers.slice(0, 3).map((t) => <Row key={t.id} t={t} onOpen={() => { setDetailId(t.id); setView("detail"); }} />)}
              </div>
            )}
          </div>
          <button className="min-h-11 w-full text-sm font-medium text-[#4a5568] underline" onClick={async () => { await logout(); void refresh(); }}>Sign out</button>
        </div>
      )}

      {view === "detail" && (
        <div className="rise">
          <Back onClick={() => setView("home")} />
          {!detail ? <p className="text-sm text-[#4a5568]">Transfer not found.</p> : (
            <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
              <Status s={detail.status} />
              <p className="text-2xl font-bold">{rupees(detail.amountPaise)}</p>
              <p className="text-sm">To {detail.payeeName} · {detail.accountMasked}</p>
              <p className="text-sm text-[#4a5568]">{new Date(detail.createdAt).toLocaleString("en-IN")}</p>
              <p className="text-sm">Reference no. <span className="font-mono font-semibold">{detail.ref}</span></p>
              {detail.status === "processing" && <p className="text-sm text-[#4a5568]">This usually completes within an hour.</p>}
              {(detail.status === "cancelled" || detail.status === "expired") && <p className="text-sm font-medium">{NOT_COMPLETED}</p>}
            </div>
          )}
        </div>
      )}

      {view === "payees" && (
        <div className="space-y-3 rise">
          <Back onClick={() => setView("home")} />
          {me.payees.map((p) => (
            <div key={p.id} className="rounded-xl bg-white p-3 text-sm shadow-sm">
              <b>{p.name}</b><br /><span className="text-[#4a5568]">{p.accountMasked}</span>
            </div>
          ))}
          <form className="space-y-2 pt-1" onSubmit={async (e) => {
            e.preventDefault(); setBusy(true);
            const r = await addPayee(name, acc); setBusy(false);
            if (r.ok) { setName(""); setAcc(""); setPayeeMsg("Payee added."); } else setPayeeMsg(r.error);
          }}>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4a5568]">Add payee</p>
            <label className="sr-only" htmlFor="pn">Payee name</label>
            <input id="pn" className={input} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
            <label className="sr-only" htmlFor="pa">Account number</label>
            <input id="pa" className={input} inputMode="numeric" placeholder="Account number" value={acc} onChange={(e) => setAcc(e.target.value.replace(/\D/g, ""))} />
            <button className={`${primary} w-full`} disabled={busy || name.trim().length < 2 || acc.length < 6}>Add payee</button>
            {payeeMsg && <p className="text-sm" role="status">{payeeMsg}</p>}
          </form>

          <div className="mt-3 rounded-xl border border-[#c9d0d9] bg-white p-3 text-sm">
            <p className="font-semibold">Trusted guardian</p>
            {me.guardian.pendingChangeAt ? (
              <p className="text-[#4a5568]">Guardian change pending. It takes effect {new Date(me.guardian.pendingChangeAt).toLocaleString("en-IN")}. Your current guardian has been told.</p>
            ) : (
              <p className="text-[#4a5568]">{me.guardian.linked ? "Linked on Telegram." : "No guardian linked yet."}</p>
            )}
            {link ? (
              <div className="mt-2 space-y-1">
                <p>Ask your guardian to send this to the SafeHold bot on Telegram:</p>
                <p className="font-mono text-base font-bold">/start {link.code}</p>
                {link.deepLink && <a className="font-semibold underline" href={link.deepLink} target="_blank" rel="noreferrer">Open in Telegram</a>}
                {link.replacesExisting && <p className="text-[#4a5568]">A new guardian takes effect 24 hours after linking. Your current guardian is told straight away.</p>}
              </div>
            ) : (
              <button className={`${secondary} mt-2 w-full`} onClick={async () => { setLinkMsg(""); const r = await createGuardianLink(); if (r.ok) setLink(r.link); else setLinkMsg(r.error); }}>
                {me.guardian.linked ? "Change guardian" : "Link a guardian"}
              </button>
            )}
            {linkMsg && <p className="mt-1 text-[#8c2424]" role="alert">{linkMsg}</p>}
          </div>
        </div>
      )}

      {view === "send" && (
        <form className="space-y-3 rise" onSubmit={(e) => { e.preventDefault(); setView("pin"); }}>
          <Back onClick={() => setView("home")} />
          <h2 className="text-lg font-bold">Send money</h2>
          <label className="block text-sm font-medium" htmlFor="sp">To</label>
          <select id="sp" className={input} value={payeeId} onChange={(e) => setPayeeId(e.target.value)}>
            <option value="">Choose payee</option>
            {me.payees.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <label className="block text-sm font-medium" htmlFor="sa">Amount (₹)</label>
          <input id="sa" className={`${input} text-lg`} inputMode="numeric" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, "").slice(0, 9))} />
          {amountPaise > 0 && <p className="text-sm text-[#4a5568]">{rupees(amountPaise)}</p>}
          <label className="block text-sm font-medium" htmlFor="sr">Note (optional)</label>
          <input id="sr" className={input} maxLength={60} placeholder="What's it for?" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          <button className={`${primary} w-full`} disabled={!payeeId || amountPaise <= 0}>Continue</button>
        </form>
      )}

      {view === "pin" && (
        <div className="pt-2 rise">
          <Back onClick={() => setView("send")} />
          <PinPad title={`Enter PIN to send ${rupees(amountPaise)}`} onDone={confirm} busy={busy} />
        </div>
      )}

      {view === "result" && result && (
        <div className="pt-12 text-center rise" role="status" aria-live="polite">
          {result.kind === "error" ? (
            <>
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#f8e4e4] text-2xl text-[#8c2424]" aria-hidden>!</div>
              <h2 className="text-xl font-bold">Could not send</h2>
              <p className="mt-1 text-sm text-[#4a5568]">{result.error}</p>
              <button className={`${secondary} mt-8 w-full`} onClick={() => setView(result.error?.includes("PIN") ? "pin" : "send")}>Try again</button>
            </>
          ) : (() => {
            // Follow the live status: processing → sent, or → could not be completed.
            const status = live?.status ?? (result.kind === "sent" ? "sent" : "processing");
            return (
              <>
                <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${status === "sent" ? "bg-[#e3f1ea] text-[#24573f]" : status === "processing" ? "bg-[#fbf0d6] text-[#7a4f00]" : "bg-[#e8ebef] text-[#3d4a5c]"}`} aria-hidden>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    {status === "sent" ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : status === "processing" ? <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> : <path d="M6 6l12 12M18 6L6 18" />}
                  </svg>
                </div>
                {status === "sent" && <><h2 className="text-xl font-bold">Sent</h2><p className="mt-1 text-sm text-[#4a5568]">{rupees(amountPaise)} transferred</p></>}
                {status === "processing" && <><h2 className="text-xl font-bold">Transfer processing</h2><p className="mt-1 text-sm text-[#4a5568]">This usually completes within an hour.</p></>}
                {(status === "cancelled" || status === "expired") && <><h2 className="text-xl font-bold">Transfer not completed</h2><p className="mt-1 text-sm text-[#4a5568]">{NOT_COMPLETED}</p></>}
                <p className="mt-6 text-sm">Reference no.</p>
                <p className="font-mono text-lg font-semibold">{result.ref}</p>
                <button className={`${primary} mt-8 w-full`} onClick={done}>Done</button>
              </>
            );
          })()}
        </div>
      )}
    </Phone>
  );
}
