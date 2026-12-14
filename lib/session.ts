import { hmac, randomId, safeEqual } from "./crypto";
import { kv } from "./store";

/**
 * Sessions live on the server (Redis). The cookie holds only "<id>.<hmac>", so the browser
 * can't read or change anything, including whether the session is a duress session.
 */
export type Role = "customer" | "guardian";
export type Session = { sid: string; role: Role; duress: boolean; epoch: string; exp: number };

export const COOKIE: Record<Role, string> = { customer: "sh_cust", guardian: "sh_guard" };
export const SESSION_TTL: Record<Role, number> = { customer: 30 * 60, guardian: 12 * 3600 };

const sign = (sid: string) => hmac("session-cookie", sid).subarray(0, 18).toString("base64url");

export async function createSession(role: Role, opts: { duress?: boolean; epoch?: string } = {}): Promise<{ cookie: string; session: Session }> {
  const sid = randomId(18);
  const session: Session = { sid, role, duress: !!opts.duress, epoch: opts.epoch ?? "", exp: Date.now() + SESSION_TTL[role] * 1000 };
  await kv().set(`sess:${sid}`, session, SESSION_TTL[role]);
  return { cookie: `${sid}.${sign(sid)}`, session };
}

export async function readSession(cookieValue: string | undefined, role: Role): Promise<Session | null> {
  if (!cookieValue) return null;
  const [sid, mac] = cookieValue.split(".");
  if (!sid || !mac || !safeEqual(sign(sid), mac)) return null;
  const s = await kv().get<Session>(`sess:${sid}`);
  if (!s || s.role !== role || s.exp < Date.now()) return null;
  return s;
}

export async function destroySession(cookieValue: string | undefined): Promise<void> {
  const sid = cookieValue?.split(".")[0];
  if (sid) await kv().del(`sess:${sid}`);
}

export function cookieHeader(role: Role, value: string, maxAgeSec = SESSION_TTL[role]): string {
  return `${COOKIE[role]}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAgeSec}`;
}
