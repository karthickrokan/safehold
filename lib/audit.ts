import { sha256Hex, signHash, verifyHashSig } from "./crypto";
import { kv } from "./store";
import type { AuditEntry, AuditVerify } from "./types";

/**
 * Append-only, tamper-evident log.
 * hash = SHA-256(prevHash + canonical entry); sig = Ed25519 signature of hash.
 * An insider who edits an entry can't produce a valid signature without the private key.
 */
const KEY = "safehold:audit";
export const GENESIS = "0".repeat(64);

export function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
    .join(",")}}`;
}

export function entryHash(prevHash: string, e: Pick<AuditEntry, "n" | "ts" | "event" | "detail">): string {
  return sha256Hex(prevHash + canonical({ n: e.n, ts: e.ts, event: e.event, detail: e.detail }));
}

export function buildEntry(prev: AuditEntry | undefined, event: string, detail: string, ts = Date.now()): AuditEntry {
  const prevHash = prev ? prev.hash : GENESIS;
  const n = prev ? prev.n + 1 : 1;
  const hash = entryHash(prevHash, { n, ts, event, detail });
  return { n, ts, event, detail, prevHash, hash, sig: signHash(hash) };
}

export function verifyChain(entries: AuditEntry[]): AuditVerify {
  let prevHash = GENESIS;
  for (const e of entries) {
    if (e.prevHash !== prevHash || entryHash(prevHash, e) !== e.hash || !verifyHashSig(e.hash, e.sig))
      return { ok: false, badAt: e.n, count: entries.length };
    prevHash = e.hash;
  }
  return { ok: true, count: entries.length };
}

/** Never let a PIN, token or full account number into the log. */
export function scrub(detail: string): string {
  // Reference numbers ("Ref 123456789012") are not account numbers and stay readable.
  return detail.replace(/(?<!Ref )\b\d{6,}\b/g, (d) => `XXXX${d.slice(-4)}`).slice(0, 300);
}

export async function readAudit(): Promise<AuditEntry[]> {
  return kv().lrange<AuditEntry>(KEY, 0, -1);
}

/** Callers hold the state lock, so appends are serialised. */
export async function appendAudit(items: { event: string; detail: string }[]): Promise<void> {
  if (!items.length) return;
  let [prev] = await kv().lrange<AuditEntry>(KEY, -1, -1);
  for (const it of items) {
    const e = buildEntry(prev, it.event, scrub(it.detail));
    await kv().rpush(KEY, e);
    prev = e;
  }
}

/** Demo only: an insider edits an old entry directly in the database. They can't re-sign it. */
export async function tamperAudit(): Promise<number | null> {
  const entries = await readAudit();
  if (entries.length === 0) return null;
  // Edit the most recent entry that records money (falls back to entry #2).
  let idx = entries.findLastIndex((x) => x.detail.includes("₹"));
  if (idx < 0) idx = Math.min(1, entries.length - 1);
  const e = entries[idx];
  await kv().lset(KEY, idx, { ...e, detail: e.detail.replace(/₹[\d,]+/, "₹100") + " (edited)" });
  return e.n;
}

export async function clearAudit(): Promise<void> {
  await kv().del(KEY);
}
