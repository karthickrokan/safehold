/**
 * SafeHold core: one demo customer account, its payees and transfers, the guardian link,
 * and every rule about holds. All risk decisions happen here, on the server.
 */
import { appendAudit, clearAudit } from "./audit";
import { checkSecret, hashSecret, randomId, referenceNumber } from "./crypto";
import { maskAccount, rupees } from "./format";
import { clearPinFailures, clearPinLock, pinLocked, recordPinFailure } from "./ratelimit";
import { assessRisk, type Reason, type Signals } from "./risk";
import type { Session } from "./session";
import { kv, withLock } from "./store";
import {
  GUARDIAN_CHANGE_HOURS,
  HOLD_MINUTES,
  type CustomerView,
  type GuardianView,
  type LinkCode,
  type OpsView,
  type Result,
  type SendResult,
  type StaffStatus,
} from "./types";

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const STATE_KEY = "safehold:state";
const GUARDIAN_KEY = "safehold:guardian";

export const DEMO_PINS = { normal: "1234", duress: "4321" } as const;

export type Payee = { id: string; name: string; account: string; addedAt: number };
export type Transfer = {
  id: string;
  ref: string;
  payeeId: string;
  payeeName: string;
  account: string;
  amountPaise: number;
  remarks: string;
  createdAt: number;
  status: StaffStatus;
  duress: boolean;
  score: number;
  suggestStopSwitch: boolean;
  reasons: Reason[];
  resolvedBy: "guardian" | "timeout" | "stop-switch" | null;
  decision: "approved" | "declined" | null;
  decidedVia: "web" | "telegram" | null;
  resolvedAt: number | null;
  tgMessageId: number | null;
};
export type State = {
  v: 2;
  epoch: string;
  balancePaise: number;
  stopSwitch: boolean;
  signals: Signals;
  payees: Payee[];
  transfers: Transfer[];
  pins: { normal: string; duress: string };
};
export type Guardian = {
  chatId: number | null;
  linkedAt: number | null;
  pending: { chatId: number; requestedAt: number; effectiveAt: number } | null;
};

/** Side effects (Telegram messages) to run after the response is sent. */
export type Effect =
  | { kind: "holdAlert"; transferId: string }
  | { kind: "outcome"; transferId: string }
  | { kind: "toGuardian"; text: string }
  | { kind: "toChat"; chatId: number; text: string };

type Ctx = {
  st: State;
  g: Guardian;
  audit: (event: string, detail: string) => void;
  effect: (e: Effect) => void;
};

export const expiresAt = (t: Pick<Transfer, "createdAt">) => t.createdAt + HOLD_MINUTES * MIN;

export function seedState(): State {
  const now = Date.now();
  return {
    v: 2,
    epoch: randomId(6),
    balancePaise: 6_20_000_00,
    stopSwitch: false,
    signals: { available: true, onCallUnknownNumber: false, callMinutes: 0, screenShared: false, sideloadedAccessibilityApp: false },
    payees: [
      { id: "p1", name: "Ramesh Kumar (landlord)", account: "50100234561234", addedAt: now - 90 * DAY },
      { id: "p2", name: "Meena Stores", account: "30220198765678", addedAt: now - 30 * DAY },
    ],
    transfers: [
      {
        id: "t0seed", ref: referenceNumber(), payeeId: "p1", payeeName: "Ramesh Kumar (landlord)", account: "50100234561234",
        amountPaise: 18_000_00, remarks: "December rent", createdAt: now - 3 * DAY, status: "completed", duress: false, score: 0,
        suggestStopSwitch: false, reasons: [], resolvedBy: null, decision: null, decidedVia: null, resolvedAt: null, tgMessageId: null,
      },
    ],
    // PINs are stored only as salted scrypt hashes.
    pins: { normal: hashSecret(DEMO_PINS.normal), duress: hashSecret(DEMO_PINS.duress) },
  };
}

const noGuardian = (): Guardian => ({ chatId: null, linkedAt: null, pending: null });

/** Auto-expire old holds and apply guardian changes whose 24 hours are up. */
function housekeeping(ctx: Ctx): boolean {
  let changed = false;
  const now = Date.now();
  for (const t of ctx.st.transfers) {
    if (t.status === "held" && now >= expiresAt(t)) {
      t.status = "expired";
      t.resolvedBy = "timeout";
      t.resolvedAt = now;
      ctx.audit("HOLD_EXPIRED", `Ref ${t.ref} auto-cancelled after ${HOLD_MINUTES} minutes. No money left the account.`);
      ctx.effect({ kind: "outcome", transferId: t.id });
      changed = true;
    }
  }
  const p = ctx.g.pending;
  if (p && now >= p.effectiveAt) {
    const old = ctx.g.chatId;
    ctx.g = { chatId: p.chatId, linkedAt: now, pending: null };
    ctx.audit("GUARDIAN_CHANGED", `New guardian took effect after the ${GUARDIAN_CHANGE_HOURS}-hour wait`);
    ctx.effect({ kind: "toChat", chatId: p.chatId, text: "✅ You are now the trusted guardian for this SafeBank account." });
    if (old) ctx.effect({ kind: "toChat", chatId: old, text: "ℹ️ You are no longer the guardian for this SafeBank account. The 24-hour wait has ended." });
    changed = true;
  }
  return changed;
}

function makeCtx(st: State, g: Guardian) {
  const auditItems: { event: string; detail: string }[] = [];
  const effects: Effect[] = [];
  const ctx: Ctx = { st, g, audit: (event, detail) => auditItems.push({ event, detail }), effect: (e) => effects.push(e) };
  return { ctx, auditItems, effects };
}

async function load(): Promise<{ st: State | null; g: Guardian }> {
  const [st, g] = await Promise.all([kv().get<State>(STATE_KEY), kv().get<Guardian>(GUARDIAN_KEY)]);
  return { st: st && st.v === 2 ? st : null, g: g ?? noGuardian() };
}

/** Run a change under the state lock. Returns the value and the Telegram effects to run afterwards. */
export async function mutate<T>(fn: (ctx: Ctx) => T | Promise<T>): Promise<{ value: T; effects: Effect[] }> {
  return withLock("state", async () => {
    const loaded = await load();
    const { ctx, auditItems, effects } = makeCtx(loaded.st ?? seedState(), loaded.g);
    if (!loaded.st) ctx.audit("SYSTEM_START", "SafeHold demo account created");
    housekeeping(ctx);
    const value = await fn(ctx);
    await kv().set(STATE_KEY, ctx.st);
    await kv().set(GUARDIAN_KEY, ctx.g);
    await appendAudit(auditItems);
    return { value, effects };
  });
}

/** Read the state. If a hold has expired (checked on every read), the change is written first. */
export async function read(): Promise<{ st: State; g: Guardian; effects: Effect[] }> {
  const loaded = await load();
  if (loaded.st) {
    const probe = makeCtx(structuredClone(loaded.st), structuredClone(loaded.g));
    if (!housekeeping(probe.ctx)) return { st: loaded.st, g: loaded.g, effects: [] };
  }
  const { value, effects } = await mutate((ctx) => ({ st: ctx.st, g: ctx.g }));
  return { ...value, effects };
}

// ---------------------------------------------------------------- customer

export type LoginResult = { ok: true; duress: boolean; epoch: string } | { ok: false; error: string };

export async function checkPin(pin: string): Promise<"normal" | "duress" | "wrong" | "locked"> {
  if (await pinLocked()) return "locked";
  const { st } = await read();
  // Always run both checks so timing doesn't reveal which PIN matched.
  const normal = checkSecret(pin, st.pins.normal);
  const duress = checkSecret(pin, st.pins.duress);
  if (normal) return "normal";
  if (duress) return "duress";
  return "wrong";
}

async function pinFailure(): Promise<string> {
  const r = await recordPinFailure();
  await mutate((ctx) => ctx.audit(r.locked ? "PIN_LOCKOUT" : "PIN_FAILED", r.locked ? "5 wrong PINs: sign-in locked for 15 minutes" : "Wrong PIN entered"));
  return r.locked ? "Too many wrong PINs. Try again in 15 minutes." : `Wrong PIN. ${r.left} ${r.left === 1 ? "try" : "tries"} left.`;
}

export const LOCKED_MSG = "Too many wrong PINs. Try again in 15 minutes.";

export async function login(pin: string): Promise<LoginResult> {
  const kind = await checkPin(pin);
  if (kind === "locked") return { ok: false, error: LOCKED_MSG };
  if (kind === "wrong") return { ok: false, error: await pinFailure() };
  await clearPinFailures();
  const { value: epoch } = await mutate((ctx) => {
    ctx.audit("LOGIN", kind === "duress" ? "Customer signed in with the DURESS PIN: every transfer this session will be a duress hold" : "Customer signed in");
    return ctx.st.epoch;
  });
  return { ok: true, duress: kind === "duress", epoch };
}

export async function sessionValid(s: Session | null): Promise<boolean> {
  if (!s) return false;
  const { st } = await read();
  return s.epoch === st.epoch;
}

export function customerView(st: State, g: Guardian): CustomerView {
  return {
    balancePaise: st.balancePaise,
    stopSwitch: st.stopSwitch,
    payees: st.payees.map((p) => ({ id: p.id, name: p.name, accountMasked: maskAccount(p.account), addedAt: p.addedAt })),
    // Held and duress-held both appear as "processing". Nothing else about the hold is exposed.
    transfers: st.transfers.slice(0, 20).map((t) => ({
      id: t.id,
      ref: t.ref,
      payeeName: t.payeeName,
      accountMasked: maskAccount(t.account),
      amountPaise: t.amountPaise,
      createdAt: t.createdAt,
      status: t.status === "completed" ? "sent" : t.status === "held" ? "processing" : t.status === "expired" ? "expired" : "cancelled",
    })),
    guardian: { linked: g.chatId !== null, pendingChangeAt: g.pending?.effectiveAt ?? null },
  };
}

const clean = (s: string, max: number) => s.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max);

export function validatePayee(name: unknown, account: unknown): { name: string; account: string } | string {
  if (typeof name !== "string" || typeof account !== "string") return "Enter a name and an account number.";
  const n = clean(name, 40);
  const a = account.replace(/\s/g, "");
  if (n.length < 2) return "Enter the payee's name.";
  if (!/^\d{6,18}$/.test(a)) return "Account number must be 6 to 18 digits.";
  return { name: n, account: a };
}

export async function addPayee(name: unknown, account: unknown): Promise<Result<{ payeeId: string }>> {
  const v = validatePayee(name, account);
  if (typeof v === "string") return { ok: false, error: v };
  const { value } = await mutate((ctx) => {
    if (ctx.st.payees.length >= 30) return { ok: false as const, error: "Too many payees." };
    const p: Payee = { id: randomId(6), name: v.name, account: v.account, addedAt: Date.now() };
    ctx.st.payees.push(p);
    ctx.audit("PAYEE_ADDED", `${p.name} (${maskAccount(p.account)})`);
    return { ok: true as const, payeeId: p.id };
  });
  return value;
}

export type TransferInput = { payeeId: unknown; amountPaise: unknown; remarks: unknown; pin: unknown };
const MAX_PAISE = 10_00_00_000_00; // ₹10 crore

export async function sendTransfer(session: Session, input: TransferInput, idempotencyKey: string): Promise<{ result: SendResult; effects: Effect[] }> {
  if (typeof input.payeeId !== "string") return { result: { ok: false, error: "Choose a payee." }, effects: [] };
  if (typeof input.amountPaise !== "number" || !Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0 || input.amountPaise > MAX_PAISE)
    return { result: { ok: false, error: "Enter a valid amount." }, effects: [] };
  if (typeof input.pin !== "string" || !/^\d{4}$/.test(input.pin)) return { result: { ok: false, error: "Enter your 4-digit PIN." }, effects: [] };
  const remarks = typeof input.remarks === "string" ? clean(input.remarks, 60) : "";
  const amountPaise = input.amountPaise;
  const payeeId = input.payeeId;

  const idemKey = `idem:${session.sid}:${idempotencyKey}`;
  const prior = await kv().get<SendResult>(idemKey);
  if (prior) return { result: prior, effects: [] };

  const kind = await checkPin(input.pin);
  if (kind === "locked") return { result: { ok: false, error: LOCKED_MSG }, effects: [] };
  if (kind === "wrong") return { result: { ok: false, error: await pinFailure() }, effects: [] };
  await clearPinFailures();
  const duress = session.duress || kind === "duress";

  const { value, effects } = await mutate(async (ctx): Promise<SendResult> => {
    // Checked again under the lock, so two simultaneous taps can't both get through.
    const again = await kv().get<SendResult>(idemKey);
    if (again) return again;
    const st = ctx.st;
    const payee = st.payees.find((p) => p.id === payeeId);
    if (!payee) return { ok: false, error: "Choose a payee." };
    if (st.stopSwitch) {
      ctx.audit("BLOCKED_STOP_SWITCH", `Blocked ${rupees(amountPaise)} to ${payee.name}: Stop Switch is on`);
      return { ok: false, error: "Payments are paused because the Stop Switch is on." };
    }
    if (amountPaise > st.balancePaise) return { ok: false, error: "Not enough balance for this transfer." };

    const now = Date.now();
    const risk = assessRisk({
      amountPaise,
      balancePaise: st.balancePaise,
      payeeAgeMinutes: (now - payee.addedAt) / MIN,
      remarks,
      last24hTransfersPaise: st.transfers.filter((t) => now - t.createdAt < DAY && t.status !== "cancelled").map((t) => t.amountPaise),
      signals: st.signals,
      isDuress: duress,
    });
    const reasons = duress ? [{ code: "DURESS_PIN", label: "They used their secret duress PIN", points: 100 }, ...risk.reasons] : risk.reasons;
    const score = duress ? risk.score + 100 : risk.score;
    const t: Transfer = {
      id: randomId(6),
      ref: referenceNumber(),
      payeeId: payee.id,
      payeeName: payee.name,
      account: payee.account,
      amountPaise,
      remarks,
      createdAt: now,
      status: risk.decision === "ALLOW" ? "completed" : "held",
      duress,
      score,
      suggestStopSwitch: score >= 70,
      reasons,
      resolvedBy: null,
      decision: null,
      decidedVia: null,
      resolvedAt: null,
      tgMessageId: null,
    };
    if (t.status === "completed") st.balancePaise -= amountPaise; // held money never leaves the balance
    st.transfers.unshift(t);
    if (st.transfers.length > 60) st.transfers.length = 60;
    const line = `Ref ${t.ref} ${rupees(amountPaise)} to ${payee.name} (${maskAccount(payee.account)}) score=${score}`;
    ctx.audit(risk.decision === "ALLOW" ? "TRANSFER_SENT" : risk.decision, line);
    if (t.suggestStopSwitch && t.status === "held") ctx.audit("STOP_SWITCH_SUGGESTED", `Ref ${t.ref}: risk is severe, guardian told to suggest the Stop Switch`);
    if (t.status === "held") ctx.effect({ kind: "holdAlert", transferId: t.id });

    // Held and duress responses are byte-for-byte the same shape.
    const result: SendResult = t.status === "completed" ? { ok: true, outcome: "sent", transferId: t.id, ref: t.ref } : { ok: true, outcome: "processing", transferId: t.id, ref: t.ref };
    await kv().set(idemKey, result, 24 * 3600);
    return result;
  });
  return { result: value, effects };
}

export async function setStopSwitch(on: boolean): Promise<{ result: Result<{ stopSwitch: boolean }>; effects: Effect[] }> {
  const { value, effects } = await mutate((ctx) => {
    if (ctx.st.stopSwitch === on) return { ok: true as const, stopSwitch: on };
    ctx.st.stopSwitch = on;
    if (on) {
      let n = 0;
      for (const t of ctx.st.transfers) {
        if (t.status === "held") {
          t.status = "cancelled";
          t.resolvedBy = "stop-switch";
          t.resolvedAt = Date.now();
          ctx.effect({ kind: "outcome", transferId: t.id });
          n++;
        }
      }
      ctx.audit("STOP_SWITCH_ON", `All new transfers blocked; ${n} pending hold(s) cancelled`);
    } else {
      ctx.audit("STOP_SWITCH_OFF", "Payments resumed; guardian notified");
      ctx.effect({
        kind: "toGuardian",
        text:
          "⚠️ SafeHold: the Stop Switch was just turned OFF on their SafeBank account.\n\n" +
          "Scammers often tell victims to do this. If you didn't expect it, call them on a number you trust and stay on the line.",
      });
    }
    return { ok: true as const, stopSwitch: on };
  });
  return { result: value, effects };
}

export async function setSignals(patch: Partial<Record<keyof Signals, unknown>>): Promise<Signals> {
  const { value } = await mutate((ctx) => {
    const s = { ...ctx.st.signals };
    for (const k of ["available", "onCallUnknownNumber", "screenShared", "sideloadedAccessibilityApp"] as const)
      if (typeof patch[k] === "boolean") s[k] = patch[k] as boolean;
    if (typeof patch.callMinutes === "number" && Number.isFinite(patch.callMinutes)) s.callMinutes = Math.max(0, Math.min(600, Math.round(patch.callMinutes)));
    ctx.st.signals = s;
    ctx.audit(
      "SIGNALS_CHANGED",
      s.available
        ? `call=${s.onCallUnknownNumber ? `${s.callMinutes}min unknown` : "none"} screenShared=${s.screenShared} sideloaded=${s.sideloadedAccessibilityApp}`
        : "Device sent no signals",
    );
    return s;
  });
  return value;
}

// ---------------------------------------------------------------- guardian

export function guardianView(st: State): GuardianView {
  return {
    held: st.transfers
      .filter((t) => t.status === "held")
      .map((t) => ({
        id: t.id, ref: t.ref, payeeName: t.payeeName, accountMasked: maskAccount(t.account), amountPaise: t.amountPaise,
        createdAt: t.createdAt, expiresAt: expiresAt(t), duress: t.duress, suggestStopSwitch: t.suggestStopSwitch, reasons: t.reasons,
      })),
    recent: st.transfers
      .filter((t) => t.resolvedBy && t.resolvedAt && Date.now() - t.resolvedAt < DAY)
      .slice(0, 5)
      .map((t) => ({
        id: t.id, payeeName: t.payeeName, amountPaise: t.amountPaise,
        outcome: t.decision ?? (t.status === "expired" ? "expired" : "cancelled"),
      })),
  };
}

export async function decide(transferId: unknown, action: unknown, via: "web" | "telegram"): Promise<{ result: Result; effects: Effect[] }> {
  if (typeof transferId !== "string" || (action !== "approve" && action !== "decline"))
    return { result: { ok: false, error: "Invalid request." }, effects: [] };
  const { value, effects } = await mutate((ctx): Result => {
    const t = ctx.st.transfers.find((x) => x.id === transferId);
    if (!t) return { ok: false, error: "Transfer not found." };
    if (t.status !== "held") return { ok: false, error: "This transfer was already resolved." };
    if (action === "approve" && t.duress) {
      ctx.audit("DURESS_APPROVE_BLOCKED", `Ref ${t.ref}: approve refused, duress holds can only be declined`);
      return { ok: false, error: "A duress hold can only be declined." };
    }
    if (action === "approve") {
      if (t.amountPaise > ctx.st.balancePaise) return { ok: false, error: "Not enough balance to release this transfer." };
      t.status = "completed";
      ctx.st.balancePaise -= t.amountPaise;
    } else {
      t.status = "cancelled";
    }
    t.resolvedBy = "guardian";
    t.decision = action === "approve" ? "approved" : "declined";
    t.decidedVia = via;
    t.resolvedAt = Date.now();
    ctx.audit(action === "approve" ? "GUARDIAN_APPROVED" : "GUARDIAN_DECLINED", `Ref ${t.ref} ${rupees(t.amountPaise)} (via ${via === "telegram" ? "Telegram" : "web"})`);
    ctx.effect({ kind: "outcome", transferId: t.id });
    return { ok: true };
  });
  return { result: value, effects };
}

const LINK_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export async function createLinkCode(botUsername: string | null): Promise<LinkCode> {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const code = Array.from(bytes, (b) => LINK_ALPHABET[b % LINK_ALPHABET.length]).join("");
  const exp = Date.now() + 15 * MIN;
  await kv().set(`link:${code}`, { exp }, 15 * 60);
  const { value: replacesExisting } = await mutate((ctx) => {
    ctx.audit("GUARDIAN_LINK_CODE", ctx.g.chatId ? "Code created to CHANGE the guardian (24-hour wait applies)" : "Code created to link a guardian");
    return ctx.g.chatId !== null;
  });
  return { code, deepLink: botUsername ? `https://t.me/${botUsername}?start=${code}` : null, expiresAt: exp, replacesExisting };
}

/** Telegram /start <code>. First link is immediate; any change waits 24 hours and the current guardian is told now. */
export async function linkGuardianChat(chatId: number, code: string): Promise<{ reply: string; effects: Effect[] }> {
  const key = `link:${code.toUpperCase()}`;
  if (!/^[A-Z0-9]{8}$/i.test(code) || !(await kv().get(key))) {
    return { reply: "That link code is not valid or has expired. Open SafeBank → Payees → Trusted guardian to get a new one.", effects: [] };
  }
  await kv().del(key); // single use
  const { value, effects } = await mutate((ctx) => {
    const g = ctx.g;
    if (g.chatId === chatId) return "You are already the trusted guardian for this account.";
    if (g.chatId === null) {
      ctx.g = { chatId, linkedAt: Date.now(), pending: null };
      ctx.audit("GUARDIAN_LINKED", "Guardian linked on Telegram");
      return "✅ Linked. You are now the trusted guardian. If a risky transfer is held, you'll get a message here with Approve and Decline buttons.";
    }
    const effectiveAt = Date.now() + GUARDIAN_CHANGE_HOURS * 3600_000;
    ctx.g = { ...g, pending: { chatId, requestedAt: Date.now(), effectiveAt } };
    ctx.audit("GUARDIAN_CHANGE_REQUESTED", `New guardian takes effect in ${GUARDIAN_CHANGE_HOURS} hours; current guardian notified`);
    ctx.effect({
      kind: "toGuardian",
      text:
        "⚠️ SafeHold: someone asked to replace you as the trusted guardian on their SafeBank account.\n\n" +
        `It takes effect in ${GUARDIAN_CHANGE_HOURS} hours. Until then you stay the guardian.\n` +
        "Scammers often coach victims to swap their guardian. If you didn't expect this, call them on a number you trust.",
    });
    return `Request received. For safety, you become the guardian in ${GUARDIAN_CHANGE_HOURS} hours. The current guardian has been told.`;
  });
  return { reply: value, effects };
}

// ---------------------------------------------------------------- staff + demo

export function opsView(st: State): OpsView {
  return {
    balancePaise: st.balancePaise,
    stopSwitch: st.stopSwitch,
    transfers: st.transfers.map((t) => ({
      id: t.id, ref: t.ref, payeeName: t.payeeName, accountMasked: maskAccount(t.account), amountPaise: t.amountPaise,
      createdAt: t.createdAt, expiresAt: expiresAt(t), status: t.status, duress: t.duress, score: t.score,
      suggestStopSwitch: t.suggestStopSwitch, reasons: t.reasons, resolvedBy: t.resolvedBy,
    })),
  };
}

export async function resetDemo(): Promise<void> {
  await withLock("state", async () => {
    await kv().set(STATE_KEY, seedState()); // new epoch signs every customer out (and clears duress sessions)
    await clearAudit();
    await clearPinLock();
    await appendAudit([{ event: "SYSTEM_RESET", detail: "Demo reset: account restored to ₹6,20,000" }]);
  });
}

export async function getTransfer(id: string): Promise<{ t: Transfer | null; g: Guardian }> {
  const { st, g } = await read();
  return { t: st.transfers.find((x) => x.id === id) ?? null, g };
}

export async function setTelegramMessageId(transferId: string, messageId: number): Promise<void> {
  await mutate((ctx) => {
    const t = ctx.st.transfers.find((x) => x.id === transferId);
    if (t) t.tgMessageId = messageId;
  });
}
