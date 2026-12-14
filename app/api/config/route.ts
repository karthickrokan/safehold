import { demoMode, telegramConfigured } from "@/lib/env";
import { handle, json } from "@/lib/http";
import { kv, storageMode } from "@/lib/store";

export const GET = handle(async () => {
  const botUsername = telegramConfigured() ? await kv().get<string>("tg:botname") : null;
  return json({ ok: true, config: { mock: false, demoMode: demoMode(), telegram: telegramConfigured(), storage: storageMode(), botUsername } });
});
