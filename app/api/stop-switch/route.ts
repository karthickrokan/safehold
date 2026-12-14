import type { NextRequest } from "next/server";
import { setStopSwitch } from "@/lib/bank";
import { fail, handle, json, limit, readJson, requireSession } from "@/lib/http";
import { runAfter } from "@/lib/telegram";

/** On: blocks all new transfers and cancels pending holds. Off: the guardian is told on Telegram. */
export const POST = handle(async (req: NextRequest) => {
  const s = await requireSession(req, "customer");
  await limit(req, "stop", 20, 60, s.sid);
  const body = await readJson(req);
  if (typeof body.on !== "boolean") return fail(400, "Invalid request.");
  const { result, effects } = await setStopSwitch(body.on);
  runAfter(effects);
  return json(result);
});
