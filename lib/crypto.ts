import crypto from "node:crypto";
import { requireEnv } from "./env";

/** Derive an independent key per purpose from the single APP_SECRET. */
function derive(label: string): Buffer {
  return crypto.createHmac("sha256", requireEnv("APP_SECRET", 32)).update(`safehold:${label}`).digest();
}

export function randomId(bytes = 9): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

/** 12-digit reference number, same format for every transfer (sent, held or duress). */
export function referenceNumber(): string {
  let s = String(crypto.randomInt(1, 10));
  while (s.length < 12) s += String(crypto.randomInt(0, 10));
  return s;
}

export function sha256Hex(s: string): string {
  return crypto.createHash("sha256").update(s).digest("hex");
}

export function hmac(label: string, data: string): Buffer {
  return crypto.createHmac("sha256", derive(label)).update(data).digest();
}

export function safeEqual(a: string, b: string): boolean {
  const ab = crypto.createHash("sha256").update(a).digest();
  const bb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ab, bb) && a.length === b.length;
}

/** PINs and codes are stored as salted scrypt hashes, never in plain text. */
export function hashSecret(value: string, salt = crypto.randomBytes(16).toString("hex")): string {
  const h = crypto.scryptSync(value, salt, 32).toString("hex");
  return `${salt}:${h}`;
}

/** Constant-time check. Always does the full scrypt work, even for malformed input. */
export function checkSecret(value: string, stored: string): boolean {
  const [salt, h] = stored.split(":");
  const candidate = crypto.scryptSync(value, salt || "x", 32);
  const ref = Buffer.from(h || "", "hex");
  if (ref.length !== candidate.length) return false;
  return crypto.timingSafeEqual(candidate, ref);
}

// ---- Ed25519 signing for the audit log ----
// AUDIT_SIGNING_KEY = base64 of a PKCS#8 DER Ed25519 private key (see README for the command).
let keyCache: { raw: string; priv: crypto.KeyObject; pub: crypto.KeyObject } | null = null;

function auditKeys() {
  const raw = requireEnv("AUDIT_SIGNING_KEY", 40);
  if (!keyCache || keyCache.raw !== raw) {
    const priv = crypto.createPrivateKey({ key: Buffer.from(raw, "base64"), format: "der", type: "pkcs8" });
    if (priv.asymmetricKeyType !== "ed25519") throw new Error("AUDIT_SIGNING_KEY must be an Ed25519 key");
    keyCache = { raw, priv, pub: crypto.createPublicKey(priv) };
  }
  return keyCache;
}

export function signHash(hashHex: string): string {
  return crypto.sign(null, Buffer.from(hashHex, "hex"), auditKeys().priv).toString("base64");
}

export function verifyHashSig(hashHex: string, sigB64: string): boolean {
  try {
    return crypto.verify(null, Buffer.from(hashHex, "hex"), auditKeys().pub, Buffer.from(sigB64, "base64"));
  } catch {
    return false;
  }
}

export function auditPublicKeyPem(): string {
  return auditKeys().pub.export({ type: "spki", format: "pem" }).toString();
}
