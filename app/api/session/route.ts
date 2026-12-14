import type { NextRequest } from "next/server";
import { login } from "@/lib/bank";
import { fail, handle, json, limit, readJson } from "@/lib/http";
import { COOKIE, cookieHeader, createSession, destroySession } from "@/lib/session";

/** PIN sign-in. A duress PIN signs in normally; the session is quietly marked as duress on the server. */
export const POST = handle(async (req: NextRequest) => {
  await limit(req, "login", 10);
  const body = await readJson(req);
  if (typeof body.pin !== "string" || !/^\d{4}$/.test(body.pin)) return fail(400, "Enter your 4-digit PIN.");
  const r = await login(body.pin);
  if (!r.ok) return fail(401, r.error);
  const { cookie } = await createSession("customer", { duress: r.duress, epoch: r.epoch });
  // The response is identical for both PINs.
  return json({ ok: true }, 200, { "set-cookie": cookieHeader("customer", cookie) });
});

export const DELETE = handle(async (req: NextRequest) => {
  await readJson(req);
  await destroySession(req.cookies.get(COOKIE.customer)?.value);
  return json({ ok: true }, 200, { "set-cookie": cookieHeader("customer", "", 0) });
});
