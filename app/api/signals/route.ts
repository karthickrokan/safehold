import type { NextRequest } from "next/server";
import { read, setSignals } from "@/lib/bank";
import { handle, json, limit, readJson, requireDemo } from "@/lib/http";

/**
 * DEMO ONLY. Stands in for the bank's Android safety SDK.
 * In production these signals would come from the SDK, signed on the device (Play Integrity
 * attestation), never from an open endpoint. Disabled unless DEMO_MODE=true.
 */
export const GET = handle(async () => {
  requireDemo();
  const { st } = await read();
  return json({ ok: true, signals: st.signals });
});

export const POST = handle(async (req: NextRequest) => {
  requireDemo();
  await limit(req, "signals", 60);
  const body = await readJson(req);
  return json({ ok: true, signals: await setSignals(body) });
});
