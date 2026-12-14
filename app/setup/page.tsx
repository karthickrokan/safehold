"use client";
import { useState } from "react";
import PageHeader from "@/components/PageHeader";

/** One-time Telegram webhook setup. The APP_SECRET is sent in a POST body, never in the URL. */
export default function Setup() {
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader tag="settings · one-time setup" title="Connect" accent="Telegram.">
        Run this once after deploying. It registers this site&apos;s webhook with your bot. Paste your APP_SECRET from Vercel&apos;s environment variables.
      </PageHeader>
      <form className="panel space-y-4 rounded-2xl p-6" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setOut(null);
        try {
          const r = await fetch("/api/telegram/setup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret }) });
          const d = await r.json();
          setOut(d.ok ? { ok: true, text: `Done. Bot @${d.bot} now sends updates to ${d.webhook}. Next: link the guardian's chat.` } : { ok: false, text: d.error });
        } catch { setOut({ ok: false, text: "Could not reach the server." }); }
        setBusy(false); setSecret("");
      }}>
        <label htmlFor="s" className="eyebrow block">APP_SECRET</label>
        <input id="s" type="password" autoComplete="off" className="field" value={secret} onChange={(e) => setSecret(e.target.value)} />
        <button className="btn btn-primary min-h-11 w-full" disabled={busy || !secret}>{busy ? "Connecting…" : "Register webhook"}</button>
        <p className="text-[12px] text-2">The secret is sent in the request body over HTTPS, never in the address bar, and is cleared from this page afterwards.</p>
      </form>
      {out && <p role="status" className={`mt-4 rounded-xl border p-4 text-sm ${out.ok ? "border-[var(--line-accent)] bg-[rgba(183,255,53,.06)] text-white" : "border-red-500/40 bg-red-500/10 text-red-100"}`}>{out.text}</p>}
    </div>
  );
}
