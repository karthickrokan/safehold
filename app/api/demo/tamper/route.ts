import type { NextRequest } from "next/server";
import { tamperAudit } from "@/lib/audit";
import { handle, json, limit, readJson, requireDemo } from "@/lib/http";

/** DEMO ONLY: simulates an insider editing an old log entry straight in the database. */
export const POST = handle(async (req: NextRequest) => {
  requireDemo();
  await limit(req, "demo", 20);
  await readJson(req);
  return json({ ok: true, edited: await tamperAudit() });
});
