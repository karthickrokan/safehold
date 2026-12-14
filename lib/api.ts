/**
 * Real backend client: the same functions, names and return types as lib/mockApi.ts,
 * implemented with fetch() against the API routes. Pages import from lib/client.ts, never from here.
 */
import type {
  AppConfig, AuditEntry, AuditVerify, CustomerView, GuardianView, LinkCode, OpsView, Result, SendResult, Signals,
} from "./types";

const OFFLINE = "Can't reach SafeHold right now. Check your connection and try again.";

function changed() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("safehold:change"));
}

async function call<T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T & { ok: boolean; error?: string; status: number }> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: method === "GET" ? headers : { "content-type": "application/json", ...headers },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    });
  } catch {
    return { ok: false, error: OFFLINE, status: 0 } as T & { ok: boolean; error?: string; status: number };
  }
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    data = { ok: false, error: "Unexpected response from the server." };
  }
  if (method !== "GET" && res.ok) changed();
  return { ...data, ok: res.ok && data.ok !== false, status: res.status } as T & { ok: boolean; error?: string; status: number };
}

const asResult = <T extends object>(r: { ok: boolean; error?: string } & T): Result<T> =>
  r.ok ? (r as unknown as Result<T>) : { ok: false, error: r.error ?? "Something went wrong." };

/** Throws on failure so the page can show an error state. */
function must<T>(r: { ok: boolean; error?: string }, pick: () => T): T {
  if (!r.ok) throw new Error(r.error ?? OFFLINE);
  return pick();
}

export async function getConfig(): Promise<AppConfig> {
  const r = await call<{ config: AppConfig }>("GET", "/api/config");
  return must(r, () => r.config);
}

// ---------- customer ----------
export async function login(pin: string): Promise<Result> {
  return asResult(await call("POST", "/api/session", { pin }));
}

export async function logout(): Promise<void> {
  await call("DELETE", "/api/session");
}

/** null = signed out. */
export async function getMe(): Promise<CustomerView | null> {
  const r = await call<{ me: CustomerView | null }>("GET", "/api/me");
  return must(r, () => r.me);
}

export async function addPayee(name: string, account: string): Promise<Result<{ payeeId: string }>> {
  return asResult(await call<{ payeeId: string }>("POST", "/api/payees", { name, account }));
}

export async function sendTransfer(input: { payeeId: string; amountPaise: number; remarks: string; pin: string }, idempotencyKey: string): Promise<SendResult> {
  const r = await call<{ outcome: "sent" | "processing"; transferId: string; ref: string }>("POST", "/api/transfers", input, { "idempotency-key": idempotencyKey });
  if (!r.ok) return { ok: false, error: r.error ?? "Something went wrong." };
  return { ok: true, outcome: r.outcome, transferId: r.transferId, ref: r.ref };
}

export async function setStopSwitch(on: boolean): Promise<Result<{ stopSwitch: boolean }>> {
  return asResult(await call<{ stopSwitch: boolean }>("POST", "/api/stop-switch", { on }));
}

export async function createGuardianLink(): Promise<Result<{ link: LinkCode }>> {
  return asResult(await call<{ link: LinkCode }>("POST", "/api/guardian/link"));
}

// ---------- guardian ----------
export async function guardianLogin(code: string): Promise<Result> {
  return asResult(await call("POST", "/api/guardian/session", { code }));
}

export async function guardianLogout(): Promise<void> {
  await call("DELETE", "/api/guardian/session");
}

/** null = guardian not signed in. */
export async function getHeld(): Promise<GuardianView | null> {
  const r = await call<{ guardian: GuardianView | null }>("GET", "/api/guardian/held");
  return must(r, () => r.guardian);
}

export async function decide(transferId: string, action: "approve" | "decline"): Promise<Result> {
  return asResult(await call("POST", "/api/guardian/decide", { transferId, action }));
}

// ---------- bank staff ----------
export async function getOps(): Promise<OpsView> {
  const r = await call<{ ops: OpsView }>("GET", "/api/ops");
  return must(r, () => r.ops);
}

export async function getAudit(): Promise<AuditEntry[]> {
  const r = await call<{ entries: AuditEntry[] }>("GET", "/api/audit");
  return must(r, () => r.entries);
}

export async function verifyAudit(): Promise<AuditVerify> {
  const r = await call<AuditVerify>("GET", "/api/audit/verify");
  if (r.status !== 200) throw new Error(r.error ?? OFFLINE);
  return r.ok ? { ok: true, count: (r as { count: number }).count } : { ok: false, badAt: (r as unknown as { badAt: number }).badAt, count: (r as { count: number }).count };
}

// ---------- demo ----------
export async function tamperAudit(): Promise<Result> {
  return asResult(await call("POST", "/api/demo/tamper"));
}

export async function resetDemo(): Promise<Result> {
  return asResult(await call("POST", "/api/demo/reset"));
}

export async function getSignals(): Promise<Signals> {
  const r = await call<{ signals: Signals }>("GET", "/api/signals");
  return must(r, () => r.signals);
}

export async function setSignals(patch: Partial<Signals>): Promise<Result<{ signals: Signals }>> {
  return asResult(await call<{ signals: Signals }>("POST", "/api/signals", patch));
}
