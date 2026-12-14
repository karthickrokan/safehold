import type { NextRequest } from "next/server";
import { customerView, read } from "@/lib/bank";
import { handle, json, optionalSession } from "@/lib/http";
import { runAfter } from "@/lib/telegram";

/** me: null = signed out. */
export const GET = handle(async (req: NextRequest) => {
  if (!(await optionalSession(req, "customer"))) return json({ ok: true, me: null });
  const { st, g, effects } = await read();
  runAfter(effects);
  return json({ ok: true, me: customerView(st, g) });
});
