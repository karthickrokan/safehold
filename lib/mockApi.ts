/**
 * Offline fallback (NEXT_PUBLIC_MOCK_MODE=true): the same functions, names and return types as lib/api.ts,
 * but everything lives in this browser's localStorage. No server, no Telegram, a demo-only hash.
 * Same rules as the real backend (risk engine, identical held/duress responses, duress can't be approved).
 */
import { maskAccount } from "./format";
import { assessRisk, type Reason, type Signals } from "./risk";
import {
  HOLD_MINUTES, type AppConfig, type AuditEntry, type AuditVerify, type CustomerView, type GuardianView, type LinkCode,
  type OpsView, type Result, type SendResult, type StaffStatus,
} from "./types";

type MTransfer = {
  id: string; ref: string; payeeId: string; payeeName: string; account: string; amountPaise: number; remarks: string;
  createdAt: number; status: StaffStatus; duress: boolean; score: number; suggestStopSwitch: boolean; reasons: Reason[];
  resolvedBy: "guardian" | "timeout" | "stop-switch" | null; decision: "approved" | "declined" | null; resolvedAt: number | null;
};
type MState = {
  v: 3; balancePaise: number; stopSwitch: boolean; signals: Signals;
  payees: { id: string; name: string; account: string; addedAt: number }[];
  transfers: MTransfer[]; audit: AuditEntry[]; idem: Record<string, SendResult>; fails: number; lockedUntil: number;
};

const KEY = "safehold-mock-v3";
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const PINS = { normal: "1234", duress: "4321" };

const isBrowser = () => typeof window !== "undefined";
const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150));
const rid = () => Math.random().toString(36).slice(2, 10);
const ref = () => String(Math.floor(1e11 + Math.random() * 9e11));

/** Tiny deterministic hash, demo only. The real backend uses SHA-256 + Ed25519 signatures. */
function hashOf(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}
const eHash = (e: Pick<AuditEntry, "n" | "ts" | "event" | "detail" | "prevHash">) => hashOf(`${e.prevHash}|${e.n}|${e.ts}|${e.event}|${e.detail}`);

function audit(s: MState, event: string, detail: string) {
  const prevHash = s.audit.length ? s.audit[s.audit.length - 1].hash : "0".repeat(16);
  const e: AuditEntry = { n: s.audit.length + 1, ts: Date.now(), event, detail, prevHash, hash: "", sig: "mock" };
  e.hash = eHash(e);
  s.audit.push(e);
}

function seed(): MState {
  const now = Date.now();
  const s: MState = {
    v: 3, balancePaise: 6_20_000_00, stopSwitch: false,
    signals: { available: true, onCallUnknownNumber: false, callMinutes: 0, screenShared: false, sideloadedAccessibilityApp: false },
    payees: [
      { id: "p1", name: "Ramesh Kumar (landlord)", account: "50100234561234", addedAt: now - 90 * DAY },
      { id: "p2", name: "Meena Stores", account: "30220198765678", addedAt: now - 30 * DAY },
    ],
    transfers: [{
      id: "t0seed", ref: ref(), payeeId: "p1", payeeName: "Ramesh Kumar (landlord)", account: "50100234561234", amountPaise: 18_000_00,
      remarks: "December rent", createdAt: now - 3 * DAY, status: "completed", duress: false, score: 0, suggestStopSwitch: false,
      reasons: [], resolvedBy: null, decision: null, resolvedAt: null,
    }],
    audit: [], idem: {}, fails: 0, lockedUntil: 0,
  };
  audit(s, "SYSTEM_START", "SafeHold mock demo started (offline mode)");
  return s;
}

function save(s: MState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  if (isBrowser()) window.dispatchEvent(new Event("safehold:change"));
}

function load(): MState {
  let s: MState | null = null;
  try { const raw = isBrowser() ? localStorage.getItem(KEY) : null; if (raw) s = JSON.parse(raw); } catch {}
  if (!s || s.v !== 3) { s = seed(); save(s); }
  let changed = false;
  for (const t of s.transfers) {
    if (t.status === "held" && Date.now() >= t.createdAt + HOLD_MINUTES * MIN) {
      t.status = "expired"; t.resolvedBy = "timeout"; t.resolvedAt = Date.now(); changed = true;
      audit(s, "HOLD_EXPIRED", `${t.ref} auto-cancelled after ${HOLD_MINUTES} minutes`);
    }
  }
  if (changed) save(s);
  return s;
}

const sess = {
  get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string | null) => { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch {} },
};

function pinKind(s: MState, pin: string): "normal" | "duress" | "wrong" | "locked" {
  if (Date.now() < s.lockedUntil) return "locked";
  return pin === PINS.normal ? "normal" : pin === PINS.duress ? "duress" : "wrong";
}
function failPin(s: MState): string {
  s.fails++;
  if (s.fails >= 5) { s.fails = 0; s.lockedUntil = Date.now() + 15 * MIN; audit(s, "PIN_LOCKOUT", "5 wrong PINs: locked for 15 minutes"); save(s); return "Too many wrong PINs. Try again in 15 minutes."; }
  audit(s, "PIN_FAILED", "Wrong PIN entered"); save(s);
  return `Wrong PIN. ${5 - s.fails} ${5 - s.fails === 1 ? "try" : "tries"} left.`;
}

export async function getConfig(): Promise<AppConfig> {
  return wait({ mock: true, demoMode: true, telegram: false, storage: "browser", botUsername: null });
}

// ---------- customer ----------
export async function login(pin: string): Promise<Result> {
  const s = load();
  const k = pinKind(s, pin);
  if (k === "locked") return wait({ ok: false, error: "Too many wrong PINs. Try again in 15 minutes." });
  if (k === "wrong") return wait({ ok: false, error: failPin(s) });
  s.fails = 0;
  sess.set("mock-cust", k);
  audit(s, "LOGIN", k === "duress" ? "Customer signed in with the DURESS PIN" : "Customer signed in");
  save(s);
  return wait({ ok: true });
}

export async function logout(): Promise<void> { sess.set("mock-cust", null); if (isBrowser()) window.dispatchEvent(new Event("safehold:change")); }

export async function getMe(): Promise<CustomerView | null> {
  if (!sess.get("mock-cust")) return wait(null);
  const s = load();
  return wait({
    balancePaise: s.balancePaise, stopSwitch: s.stopSwitch,
    payees: s.payees.map((p) => ({ id: p.id, name: p.name, accountMasked: maskAccount(p.account), addedAt: p.addedAt })),
    transfers: s.transfers.slice(0, 20).map((t) => ({
      id: t.id, ref: t.ref, payeeName: t.payeeName, accountMasked: maskAccount(t.account), amountPaise: t.amountPaise, createdAt: t.createdAt,
      status: t.status === "completed" ? "sent" : t.status === "held" ? "processing" : t.status === "expired" ? "expired" : "cancelled",
    })),
    guardian: { linked: false, pendingChangeAt: null },
  });
}

export async function addPayee(name: string, account: string): Promise<Result<{ payeeId: string }>> {
  const n = name.trim().slice(0, 40); const a = account.replace(/\s/g, "");
  if (n.length < 2) return wait({ ok: false, error: "Enter the payee's name." });
  if (!/^\d{6,18}$/.test(a)) return wait({ ok: false, error: "Account number must be 6 to 18 digits." });
  const s = load();
  const p = { id: rid(), name: n, account: a, addedAt: Date.now() };
  s.payees.push(p);
  audit(s, "PAYEE_ADDED", `${n} (${maskAccount(a)})`);
  save(s);
  return wait({ ok: true, payeeId: p.id });
}

export async function sendTransfer(input: { payeeId: string; amountPaise: number; remarks: string; pin: string }, idempotencyKey: string): Promise<SendResult> {
  const s = load();
  const mode = sess.get("mock-cust");
  if (!mode) return wait({ ok: false, error: "Please sign in." });
  if (s.idem[idempotencyKey]) return wait(s.idem[idempotencyKey]);
  const k = pinKind(s, input.pin);
  if (k === "locked") return wait({ ok: false, error: "Too many wrong PINs. Try again in 15 minutes." });
  if (k === "wrong") return wait({ ok: false, error: failPin(s) });
  s.fails = 0;
  const payee = s.payees.find((p) => p.id === input.payeeId);
  if (!payee) return wait({ ok: false, error: "Choose a payee." });
  if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) return wait({ ok: false, error: "Enter a valid amount." });
  if (s.stopSwitch) { audit(s, "BLOCKED_STOP_SWITCH", `Blocked transfer to ${payee.name}`); save(s); return wait({ ok: false, error: "Payments are paused because the Stop Switch is on." }); }
  if (input.amountPaise > s.balancePaise) return wait({ ok: false, error: "Not enough balance for this transfer." });
  const duress = mode === "duress" || k === "duress";
  const now = Date.now();
  const risk = assessRisk({
    amountPaise: input.amountPaise, balancePaise: s.balancePaise, payeeAgeMinutes: (now - payee.addedAt) / MIN, remarks: input.remarks,
    last24hTransfersPaise: s.transfers.filter((t) => now - t.createdAt < DAY && t.status !== "cancelled").map((t) => t.amountPaise),
    signals: s.signals, isDuress: duress,
  });
  const score = duress ? risk.score + 100 : risk.score;
  const t: MTransfer = {
    id: rid(), ref: ref(), payeeId: payee.id, payeeName: payee.name, account: payee.account, amountPaise: input.amountPaise,
    remarks: input.remarks.slice(0, 60), createdAt: now, status: risk.decision === "ALLOW" ? "completed" : "held", duress, score,
    suggestStopSwitch: score >= 70, reasons: duress ? [{ code: "DURESS_PIN", label: "They used their secret duress PIN", points: 100 }, ...risk.reasons] : risk.reasons,
    resolvedBy: null, decision: null, resolvedAt: null,
  };
  if (t.status === "completed") s.balancePaise -= t.amountPaise;
  s.transfers.unshift(t);
  audit(s, risk.decision === "ALLOW" ? "TRANSFER_SENT" : risk.decision, `${t.ref} to ${payee.name} (${maskAccount(payee.account)}) score=${score}`);
  const result: SendResult = t.status === "completed" ? { ok: true, outcome: "sent", transferId: t.id, ref: t.ref } : { ok: true, outcome: "processing", transferId: t.id, ref: t.ref };
  s.idem[idempotencyKey] = result;
  save(s);
  return wait(result);
}

export async function setStopSwitch(on: boolean): Promise<Result<{ stopSwitch: boolean }>> {
  const s = load();
  s.stopSwitch = on;
  if (on) for (const t of s.transfers) if (t.status === "held") { t.status = "cancelled"; t.resolvedBy = "stop-switch"; t.resolvedAt = Date.now(); }
  audit(s, on ? "STOP_SWITCH_ON" : "STOP_SWITCH_OFF", on ? "All new transfers blocked" : "Payments resumed; guardian would be notified");
  save(s);
  return wait({ ok: true, stopSwitch: on });
}

export async function createGuardianLink(): Promise<Result<{ link: LinkCode }>> {
  return wait({ ok: false, error: "Telegram linking needs the real backend (mock mode is offline)." });
}

// ---------- guardian ----------
export async function guardianLogin(code: string): Promise<Result> {
  if (!code.trim()) return wait({ ok: false, error: "Enter the guardian code." });
  sess.set("mock-guard", "1");
  if (isBrowser()) window.dispatchEvent(new Event("safehold:change"));
  return wait({ ok: true });
}

export async function guardianLogout(): Promise<void> { sess.set("mock-guard", null); if (isBrowser()) window.dispatchEvent(new Event("safehold:change")); }

export async function getHeld(): Promise<GuardianView | null> {
  if (!sess.get("mock-guard")) return wait(null);
  const s = load();
  return wait({
    held: s.transfers.filter((t) => t.status === "held").map((t) => ({
      id: t.id, ref: t.ref, payeeName: t.payeeName, accountMasked: maskAccount(t.account), amountPaise: t.amountPaise, createdAt: t.createdAt,
      expiresAt: t.createdAt + HOLD_MINUTES * MIN, duress: t.duress, suggestStopSwitch: t.suggestStopSwitch, reasons: t.reasons,
    })),
    recent: s.transfers.filter((t) => t.resolvedBy && t.resolvedAt && Date.now() - t.resolvedAt < DAY).slice(0, 5).map((t) => ({
      id: t.id, payeeName: t.payeeName, amountPaise: t.amountPaise, outcome: t.decision ?? (t.status === "expired" ? "expired" : "cancelled"),
    })),
  });
}

export async function decide(transferId: string, action: "approve" | "decline"): Promise<Result> {
  if (!sess.get("mock-guard")) return wait({ ok: false, error: "Guardian sign-in needed." });
  const s = load();
  const t = s.transfers.find((x) => x.id === transferId);
  if (!t || t.status !== "held") return wait({ ok: false, error: "This transfer was already resolved." });
  if (action === "approve" && t.duress) { audit(s, "DURESS_APPROVE_BLOCKED", `${t.ref}: approve refused`); save(s); return wait({ ok: false, error: "A duress hold can only be declined." }); }
  if (action === "approve") { t.status = "completed"; s.balancePaise -= t.amountPaise; } else t.status = "cancelled";
  t.resolvedBy = "guardian"; t.decision = action === "approve" ? "approved" : "declined"; t.resolvedAt = Date.now();
  audit(s, action === "approve" ? "GUARDIAN_APPROVED" : "GUARDIAN_DECLINED", `${t.ref}`);
  save(s);
  return wait({ ok: true });
}

// ---------- bank staff ----------
export async function getOps(): Promise<OpsView> {
  const s = load();
  return wait({
    balancePaise: s.balancePaise, stopSwitch: s.stopSwitch,
    transfers: s.transfers.map((t) => ({
      id: t.id, ref: t.ref, payeeName: t.payeeName, accountMasked: maskAccount(t.account), amountPaise: t.amountPaise, createdAt: t.createdAt,
      expiresAt: t.createdAt + HOLD_MINUTES * MIN, status: t.status, duress: t.duress, score: t.score, suggestStopSwitch: t.suggestStopSwitch,
      reasons: t.reasons, resolvedBy: t.resolvedBy,
    })),
  });
}

export async function getAudit(): Promise<AuditEntry[]> { return wait(load().audit); }

export async function verifyAudit(): Promise<AuditVerify> {
  const a = load().audit;
  let prev = "0".repeat(16);
  for (const e of a) { if (e.prevHash !== prev || eHash(e) !== e.hash) return wait({ ok: false, badAt: e.n, count: a.length }); prev = e.hash; }
  return wait({ ok: true, count: a.length });
}

// ---------- demo ----------
export async function tamperAudit(): Promise<Result> {
  const s = load();
  const i = Math.min(1, s.audit.length - 1);
  if (i >= 0) s.audit[i].detail += " (edited)";
  save(s);
  return wait({ ok: true });
}

export async function resetDemo(): Promise<Result> {
  try { localStorage.removeItem(KEY); } catch {}
  sess.set("mock-cust", null);
  save(seed());
  return wait({ ok: true });
}

export async function getSignals(): Promise<Signals> { return wait(load().signals); }

export async function setSignals(patch: Partial<Signals>): Promise<Result<{ signals: Signals }>> {
  const s = load();
  s.signals = { ...s.signals, ...patch };
  audit(s, "SIGNALS_CHANGED", JSON.stringify(patch));
  save(s);
  return wait({ ok: true, signals: s.signals });
}
