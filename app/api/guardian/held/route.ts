import type { NextRequest } from "next/server";
import { guardianView, read } from "@/lib/bank";
import { handle, json, optionalSession } from "@/lib/http";
import { runAfter } from "@/lib/telegram";

/** guardian: null = guardian not signed in. */
export const GET = handle(async (req: NextRequest) => {
  if (!(await optionalSession(req, "guardian"))) return json({ ok: true, guardian: null });
  const { st, effects } = await read();
  runAfter(effects);
  return json({ ok: true, guardian: guardianView(st) });
});
