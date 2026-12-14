import type { NextRequest } from "next/server";
import { decide, getTransfer, linkGuardianChat } from "@/lib/bank";
import { safeEqual } from "@/lib/crypto";
import { telegramConfigured } from "@/lib/env";
import { fail, handle, json } from "@/lib/http";
import { answerCallback, runAfter, sendMessage } from "@/lib/telegram";
import { checkCallbackToken, consumeCallbackToken } from "@/lib/tokens";

type Update = {
  message?: { chat?: { id?: number; type?: string }; text?: string };
  callback_query?: { id?: string; data?: string; message?: { chat?: { id?: number } } };
};

const REASON_TEXT = {
  malformed: "This button is not valid.",
  altered: "This button is not valid.",
  expired: "This request has expired.",
  reused: "This button was already used.",
} as const;

export const POST = handle(async (req: NextRequest) => {
  if (!telegramConfigured()) return fail(404, "Not available.");
  // Only Telegram knows this secret (we gave it to Telegram in setWebhook).
  const given = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!safeEqual(given, process.env.TELEGRAM_WEBHOOK_SECRET as string)) return fail(401, "Unauthorized.");

  const raw = await req.text();
  if (raw.length > 20_000) return fail(413, "Too large.");
  let u: Update;
  try {
    u = JSON.parse(raw) as Update;
  } catch {
    return fail(400, "Invalid JSON.");
  }

  const msg = u.message;
  if (msg?.text && typeof msg.chat?.id === "number") {
    const chatId = msg.chat.id;
    const m = /^\/start(?:@\w+)?(?:\s+([A-Za-z0-9]{1,32}))?/.exec(msg.text.trim());
    if (m) {
      if (msg.chat.type !== "private") {
        await sendMessage(chatId, "Please message me in a private chat to become a guardian.");
      } else if (!m[1]) {
        await sendMessage(chatId, "Hi! I'm the SafeHold guardian bot.\n\nTo link, open SafeBank → Payees → Trusted guardian, get a code, then send:\n/start YOURCODE");
      } else {
        const { reply, effects } = await linkGuardianChat(chatId, m[1]);
        await sendMessage(chatId, reply);
        runAfter(effects);
      }
    }
    return json({ ok: true });
  }

  const cq = u.callback_query;
  if (cq?.id && typeof cq.data === "string") {
    const fromChat = cq.message?.chat?.id;
    const { g } = await getTransfer("");
    // Button presses count only from the registered guardian chat.
    if (!g.chatId || fromChat !== g.chatId) {
      await answerCallback(cq.id, "Only the registered guardian can decide.");
      return json({ ok: true });
    }
    const tid = /^[ad]([A-Za-z0-9_-]{4,20})\./.exec(cq.data)?.[1] ?? "";
    const { t } = await getTransfer(tid);
    const check = checkCallbackToken(cq.data, (id) => (t && t.id === id ? t.amountPaise : null));
    if (!check.ok) {
      await answerCallback(cq.id, REASON_TEXT[check.reason]);
      return json({ ok: true });
    }
    if (!(await consumeCallbackToken(cq.data))) {
      await answerCallback(cq.id, REASON_TEXT.reused);
      return json({ ok: true });
    }
    const { result, effects } = await decide(check.transferId, check.action, "telegram");
    await answerCallback(cq.id, result.ok ? (check.action === "approve" ? "Approved. The money was sent." : "Declined. No money left the account.") : result.error);
    runAfter(effects); // edits the message to show the outcome and removes the buttons
    return json({ ok: true });
  }

  return json({ ok: true });
});
