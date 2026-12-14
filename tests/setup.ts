import crypto from "node:crypto";
import { beforeEach, vi } from "vitest";
import { __resetMemoryStore } from "../lib/store";

// Throwaway secrets generated per test run. Never real ones.
process.env.APP_SECRET = crypto.randomBytes(32).toString("hex");
process.env.AUDIT_SIGNING_KEY = crypto.generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "der" }).toString("base64");
process.env.GUARDIAN_CODE = "test-guardian-code";
process.env.DEMO_MODE = "true";
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
delete process.env.KV_REST_API_URL;
delete process.env.KV_REST_API_TOKEN;
delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.TELEGRAM_WEBHOOK_SECRET;

beforeEach(() => {
  __resetMemoryStore();
  vi.useRealTimers();
});
