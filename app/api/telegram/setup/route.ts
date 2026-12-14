import type { NextRequest } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { requireEnv } from "@/lib/env";
import { fail, handle, json, limit, readJson } from "@/lib/http";
import { kv } from "@/lib/store";
import { getBotInfo, getWebhookInfo, setWebhook } from "@/lib/telegram";

/** One-time: registers this site's webhook with Telegram. Protected by APP_SECRET (sent in the body, never the URL). */
export const POST = handle(async (req: NextRequest) => {
  await limit(req, "setup", 5, 900);
  const body = await readJson(req);
  if (typeof body.secret !== "string" || !safeEqual(body.secret.trim(), requireEnv("APP_SECRET", 32))) return fail(401, "Wrong APP_SECRET.");
  requireEnv("TELEGRAM_BOT_TOKEN");
  const hookSecret = requireEnv("TELEGRAM_WEBHOOK_SECRET", 16);
  if (!/^[A-Za-z0-9_-]{16,256}$/.test(hookSecret)) return fail(400, "TELEGRAM_WEBHOOK_SECRET may only use letters, numbers, _ and -.");

  const me = await getBotInfo();
  if (!me.ok) return fail(502, "Telegram rejected the bot token. Check TELEGRAM_BOT_TOKEN.");
  const username = (me.result as { username?: string }).username ?? null;
  if (username) await kv().set("tg:botname", username);

  const url = `${new URL(req.url).origin}/api/telegram/webhook`;
  if (!url.startsWith("https://")) return fail(400, "Telegram needs an https address. Run this on your Vercel site, not localhost.");
  const r = await setWebhook(url, hookSecret);
  if (!r.ok) return fail(502, `Telegram said: ${r.description ?? "error"}`);
  const info = await getWebhookInfo();
  return json({ ok: true, bot: username, webhook: url, pending: (info.result as { pending_update_count?: number })?.pending_update_count ?? 0 });
});
