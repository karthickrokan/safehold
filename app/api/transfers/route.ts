import type { NextRequest } from "next/server";
import { sendTransfer } from "@/lib/bank";
import { fail, handle, json, limit, readJson, requireSession } from "@/lib/http";
import { runAfter } from "@/lib/telegram";

/**
 * Send money. The response for a normal hold and a duress hold is identical
 * (same shape, same 200 status, same code path); alerts go out after the response.
 */
export const POST = handle(async (req: NextRequest) => {
  const s = await requireSession(req, "customer");
  await limit(req, "transfers", 10, 60, s.sid);
  const key = req.headers.get("idempotency-key") ?? "";
  if (!/^[A-Za-z0-9-]{8,64}$/.test(key)) return fail(400, "Missing idempotency key.");
  const body = await readJson(req);
  const { result, effects } = await sendTransfer(s, { payeeId: body.payeeId, amountPaise: body.amountPaise, remarks: body.remarks, pin: body.pin }, key);
  runAfter(effects);
  return result.ok ? json(result) : fail(400, result.error);
});
