import { readAudit } from "@/lib/audit";
import { auditPublicKeyPem } from "@/lib/crypto";
import { handle, json, requireStaff } from "@/lib/http";

export const GET = handle(async () => {
  requireStaff();
  return json({ ok: true, entries: await readAudit(), publicKey: auditPublicKeyPem() });
});
