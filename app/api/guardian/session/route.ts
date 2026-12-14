import type { NextRequest } from "next/server";
import { mutate } from "@/lib/bank";
import { safeEqual } from "@/lib/crypto";
import { requireEnv } from "@/lib/env";
import { clientIp, fail, handle, json, limit, readJson } from "@/lib/http";
import { COOKIE, cookieHeader, createSession, destroySession, readSession } from "@/lib/session";
import { kv } from "@/lib/store";

/** Guardian sign-in with GUARDIAN_CODE. Separate from the customer session. */
export const POST = handle(async (req: NextRequest) => {
  await limit(req, "gcode", 10);
  const ip = clientIp(req);
  const failKey = `gfail:${ip}`;
  if (((await kv().get<number>(failKey)) ?? 0) >= 5) return fail(429, "Too many wrong codes. Try again in 15 minutes.");
  const body = await readJson(req);
  const code = typeof body.code === "string" ? body.code.trim().slice(0, 64) : "";
  if (!code || !safeEqual(code, requireEnv("GUARDIAN_CODE", 4))) {
    await kv().incr(failKey, 15 * 60);
    await mutate((ctx) => ctx.audit("GUARDIAN_SIGNIN_FAILED", "Wrong guardian code"));
    return fail(401, "That guardian code is not right.");
  }
  await kv().del(failKey);
  const { cookie } = await createSession("guardian");
  await mutate((ctx) => ctx.audit("GUARDIAN_SIGNIN", "Guardian signed in on the web"));
  return json({ ok: true }, 200, { "set-cookie": cookieHeader("guardian", cookie) });
});

export const GET = handle(async (req: NextRequest) => {
  const s = await readSession(req.cookies.get(COOKIE.guardian)?.value, "guardian");
  return json({ ok: true, signedIn: !!s });
});

export const DELETE = handle(async (req: NextRequest) => {
  await readJson(req);
  await destroySession(req.cookies.get(COOKIE.guardian)?.value);
  return json({ ok: true }, 200, { "set-cookie": cookieHeader("guardian", "", 0) });
});
