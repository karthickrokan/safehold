import type { NextRequest } from "next/server";
import { createLinkCode } from "@/lib/bank";
import { telegramConfigured } from "@/lib/env";
import { fail, handle, json, limit, readJson, requireSession } from "@/lib/http";
import { kv } from "@/lib/store";

/** The customer creates a one-time code; the guardian sends it to the bot with /start. */
export const POST = handle(async (req: NextRequest) => {
  const s = await requireSession(req, "customer");
  await limit(req, "link", 5, 300, s.sid);
  await readJson(req);
  if (!telegramConfigured()) return fail(503, "Telegram is not set up on this server yet.");
  const bot = await kv().get<string>("tg:botname");
  return json({ ok: true, link: await createLinkCode(bot) });
});
