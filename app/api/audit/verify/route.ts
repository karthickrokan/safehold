import { readAudit, verifyChain } from "@/lib/audit";
import { handle, json, requireStaff } from "@/lib/http";

/** Re-checks every hash link and every Ed25519 signature. */
export const GET = handle(async () => {
  requireStaff();
  return json(verifyChain(await readAudit()));
});
