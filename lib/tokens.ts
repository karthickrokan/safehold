import { hmac, safeEqual } from "./crypto";
import { kv } from "./store";

/**
 * Telegram inline-button tokens (callback_data, max 64 bytes).
 * Format: <a|d><transferId>.<expiry base36>.<mac>
 * mac = HMAC-SHA256(action | transferId | amountPaise | expiry), truncated to 128 bits.
 * Single use: the mac is burned in Redis the first time it is accepted.
 */
export type Action = "approve" | "decline";

function mac(act: string, tid: string, amountPaise: number, exp: number): string {
  return hmac("tg-callback", `${act}|${tid}|${amountPaise}|${exp}`).subarray(0, 16).toString("base64url");
}

export function makeCallbackToken(action: Action, transferId: string, amountPaise: number, expiresAtMs: number): string {
  const act = action === "approve" ? "a" : "d";
  const exp = Math.floor(expiresAtMs / 1000);
  const token = `${act}${transferId}.${exp.toString(36)}.${mac(act, transferId, amountPaise, exp)}`;
  if (Buffer.byteLength(token) > 64) throw new Error("callback token too long");
  return token;
}

export type TokenCheck = { ok: true; action: Action; transferId: string } | { ok: false; reason: "malformed" | "altered" | "expired" | "reused" };

/** Pure check (no side effects). `amountOf` looks up the transfer's real amount. */
export function checkCallbackToken(data: string, amountOf: (transferId: string) => number | null): TokenCheck {
  const m = /^([ad])([A-Za-z0-9_-]{4,20})\.([0-9a-z]{1,10})\.([A-Za-z0-9_-]{22})$/.exec(data ?? "");
  if (!m) return { ok: false, reason: "malformed" };
  const [, act, tid, exp36, given] = m;
  const exp = parseInt(exp36, 36);
  const amount = amountOf(tid);
  if (amount === null || !safeEqual(mac(act, tid, amount, exp), given)) return { ok: false, reason: "altered" };
  if (Date.now() / 1000 > exp) return { ok: false, reason: "expired" };
  return { ok: true, action: act === "a" ? "approve" : "decline", transferId: tid };
}

/** Burn the token. Returns false if it was already used. */
export async function consumeCallbackToken(data: string): Promise<boolean> {
  const sig = data.slice(-22);
  return kv().setNX(`cbused:${sig}`, 1, 3 * 3600);
}
