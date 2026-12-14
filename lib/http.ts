import { NextResponse, type NextRequest } from "next/server";
import { sessionValid } from "./bank";
import { ConfigError, demoMode } from "./env";
import { rateLimit } from "./ratelimit";
import { COOKIE, readSession, type Role, type Session } from "./session";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): NextResponse {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

export const fail = (status: number, error: string) => json({ ok: false, error }, status);

/** Wrap a handler: plain error messages, never a stack trace. */
export function handle<A extends unknown[]>(fn: (req: NextRequest, ...rest: A) => Promise<Response>) {
  return async (req: NextRequest, ...rest: A): Promise<Response> => {
    try {
      return await fn(req, ...rest);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.message);
      if (e instanceof ConfigError) return fail(503, e.message);
      console.error("request failed:", e instanceof Error ? e.message : "unknown error");
      return fail(500, "Something went wrong. Please try again.");
    }
  };
}

/**
 * Body parsing for browser POSTs. Requires JSON (a cross-site HTML form can't send it) and,
 * when the browser sends an Origin, it must be this site. Together with SameSite=Strict cookies this blocks CSRF.
 */
export async function readJson(req: NextRequest): Promise<Record<string, unknown>> {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin && origin !== `https://${req.headers.get("host")}`) throw new HttpError(403, "Cross-site request blocked.");
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) throw new HttpError(415, "Send JSON.");
  const text = await req.text();
  if (text.length > 4096) throw new HttpError(413, "Request too large.");
  if (!text) return {};
  try {
    const v = JSON.parse(text);
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}

export function clientIp(req: NextRequest): string {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim().slice(0, 64);
}

export async function limit(req: NextRequest, bucket: string, max: number, windowSec = 60, id = clientIp(req)): Promise<void> {
  if (!(await rateLimit(bucket, id, max, windowSec))) throw new HttpError(429, "Too many requests. Please wait a minute and try again.");
}

export async function requireSession(req: NextRequest, role: Role): Promise<Session> {
  const s = await readSession(req.cookies.get(COOKIE[role])?.value, role);
  if (!s) throw new HttpError(401, role === "guardian" ? "Guardian sign-in needed." : "Please sign in.");
  if (role === "customer" && !(await sessionValid(s))) throw new HttpError(401, "Please sign in.");
  return s;
}

export function requireDemo(): void {
  if (!demoMode()) throw new HttpError(404, "Not available.");
}

/** /ops and /audit: open only in demo mode. A real bank would put these behind staff SSO. */
export function requireStaff(): void {
  if (!demoMode()) throw new HttpError(403, "Bank staff sign-in is required. (Staff SSO is not part of this prototype.)");
}

/** For polled reads: null when signed out (a 200, so the browser console stays clean). */
export async function optionalSession(req: NextRequest, role: Role): Promise<Session | null> {
  try {
    return await requireSession(req, role);
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) return null;
    throw e;
  }
}
