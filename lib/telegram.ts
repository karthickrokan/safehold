/** Telegram Bot API client and SafeHold's guardian messages. The bot token never leaves the server. */
import { after } from "next/server";
import { expiresAt, getTransfer, setTelegramMessageId, type Effect, type Transfer } from "./bank";
import { telegramConfigured } from "./env";
import { maskAccount, rupees } from "./format";
import { makeCallbackToken } from "./tokens";

type TgResult = { ok: boolean; description?: string; result?: unknown };

async function call(method: string, body: Record<string, unknown>): Promise<TgResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, description: "Telegram is not configured" };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    return (await res.json()) as TgResult;
  } catch {
    return { ok: false, description: "Could not reach Telegram" };
  }
}

export type Button = { text: string; data: string };

export function sendMessage(chatId: number, text: string, buttons: Button[] = []) {
  return call("sendMessage", {
    chat_id: chatId,
    text,
    link_preview_options: { is_disabled: true },
    reply_markup: buttons.length ? { inline_keyboard: [buttons.map((b) => ({ text: b.text, callback_data: b.data }))] } : undefined,
  });
}

/** Editing without reply_markup also removes the buttons. */
export function editMessage(chatId: number, messageId: number, text: string) {
  return call("editMessageText", { chat_id: chatId, message_id: messageId, text, link_preview_options: { is_disabled: true } });
}

export function answerCallback(id: string, text: string) {
  return call("answerCallbackQuery", { callback_query_id: id, text });
}

export function setWebhook(url: string, secret: string) {
  return call("setWebhook", { url, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
}

export function getWebhookInfo() {
  return call("getWebhookInfo", {});
}

export function getBotInfo() {
  return call("getMe", {});
}

const ist = (ms: number) => new Date(ms).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

/** The alert text. Plain text (no Markdown) so payee names can't break formatting. */
export function holdText(t: Transfer): string {
  const reasons = t.reasons.map((r) => `• ${r.label}`).join("\n");
  const head = t.duress
    ? "🚨 Possible digital arrest in progress\n\nThey signed in or confirmed with their secret duress PIN. Someone may be forcing them to pay. Do not approve. Call them on a number you trust."
    : "⏸ SafeHold held a transfer and needs your decision";
  const tail = t.duress
    ? "\n\nReport at cybercrime.gov.in or call 1930"
    : t.suggestStopSwitch
      ? "\n\nRisk is severe. Ask them to turn on the Stop Switch in SafeBank."
      : "";
  return (
    `${head}\n\n${rupees(t.amountPaise)} to ${t.payeeName} (${maskAccount(t.account)})\nRef ${t.ref}\n\n` +
    `Why it was held:\n${reasons}${tail}\n\nIf no one decides, it is cancelled at ${ist(expiresAt(t))} (IST). No money leaves until then.`
  );
}

export function holdButtons(t: Transfer): Button[] {
  const exp = expiresAt(t);
  const decline = { text: "❌ Decline", data: makeCallbackToken("decline", t.id, t.amountPaise, exp) };
  if (t.duress) return [decline]; // a duress hold can never be approved
  return [{ text: "✅ Approve", data: makeCallbackToken("approve", t.id, t.amountPaise, exp) }, decline];
}

export function outcomeLine(t: Transfer): string {
  const when = ist(t.resolvedAt ?? Date.now());
  if (t.decision === "approved") return `✅ Approved ${t.decidedVia === "telegram" ? "by you" : "on the web"} at ${when}. The money was sent.`;
  if (t.decision === "declined") return `❌ Declined ${t.decidedVia === "telegram" ? "by you" : "on the web"} at ${when}. No money left the account.`;
  if (t.resolvedBy === "stop-switch") return `🛑 Cancelled at ${when}: the Stop Switch was turned on. No money left the account.`;
  if (t.status === "expired") return `⌛ Expired at ${when}: no one decided within 60 minutes. No money left the account.`;
  return "";
}

/** Run Telegram side effects. Failures are swallowed: an alert must never break a transfer. */
export async function runEffects(effects: Effect[]): Promise<void> {
  if (!telegramConfigured() || effects.length === 0) return;
  for (const e of effects) {
    try {
      if (e.kind === "toChat") {
        await sendMessage(e.chatId, e.text);
        continue;
      }
      if (e.kind === "toGuardian") {
        const { g } = await getTransfer("");
        if (g.chatId) await sendMessage(g.chatId, e.text);
        continue;
      }
      const { t, g } = await getTransfer(e.transferId);
      if (!t || !g.chatId) continue;
      if (e.kind === "holdAlert") {
        const r = await sendMessage(g.chatId, holdText(t), holdButtons(t));
        const id = (r.result as { message_id?: number } | undefined)?.message_id;
        if (r.ok && id) await setTelegramMessageId(t.id, id);
      } else if (e.kind === "outcome" && t.tgMessageId) {
        await editMessage(g.chatId, t.tgMessageId, `${holdText(t)}\n\n${outcomeLine(t)}`);
      }
    } catch (err) {
      console.error("telegram effect failed:", err instanceof Error ? err.message : "unknown");
    }
  }
}

/** Send alerts after the response, so they can't slow it down (or reveal anything through timing). */
export function runAfter(effects: Effect[]): void {
  if (effects.length === 0) return;
  try {
    after(() => runEffects(effects));
  } catch {
    // Outside a Next.js request (tests, scripts): run in the background.
    void runEffects(effects);
  }
}
