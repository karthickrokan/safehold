import type { NextRequest } from "next/server";
import { resetDemo } from "@/lib/bank";
import { handle, json, limit, readJson, requireDemo } from "@/lib/http";

/** DEMO ONLY: restore the demo account. The guardian's Telegram link is kept. */
export const POST = handle(async (req: NextRequest) => {
  requireDemo();
  await limit(req, "demo", 20);
  await readJson(req);
  await resetDemo();
  return json({ ok: true });
});
