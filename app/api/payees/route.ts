import type { NextRequest } from "next/server";
import { addPayee } from "@/lib/bank";
import { fail, handle, json, limit, readJson, requireSession } from "@/lib/http";

export const POST = handle(async (req: NextRequest) => {
  const s = await requireSession(req, "customer");
  await limit(req, "payees", 10, 60, s.sid);
  const body = await readJson(req);
  const r = await addPayee(body.name, body.account);
  return r.ok ? json(r) : fail(400, r.error);
});
