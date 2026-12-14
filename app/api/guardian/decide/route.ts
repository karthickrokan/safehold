import type { NextRequest } from "next/server";
import { decide } from "@/lib/bank";
import { fail, handle, json, limit, readJson, requireSession } from "@/lib/http";
import { runAfter } from "@/lib/telegram";

/** Needs a guardian session. A customer session can't reach this, so nobody approves their own hold. */
export const POST = handle(async (req: NextRequest) => {
  const s = await requireSession(req, "guardian");
  await limit(req, "decide", 20, 60, s.sid);
  const body = await readJson(req);
  const { result, effects } = await decide(body.transferId, body.action, "web");
  runAfter(effects);
  return result.ok ? json(result) : fail(409, result.error);
});
