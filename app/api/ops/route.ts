import { opsView, read } from "@/lib/bank";
import { handle, json, requireStaff } from "@/lib/http";
import { runAfter } from "@/lib/telegram";

export const GET = handle(async () => {
  requireStaff();
  const { st, effects } = await read();
  runAfter(effects);
  return json({ ok: true, ops: opsView(st) });
});
