import { kv } from "./store";

/** Fixed-window rate limit. Returns true if the request is allowed. */
export async function rateLimit(bucket: string, id: string, max: number, windowSec: number): Promise<boolean> {
  const win = Math.floor(Date.now() / 1000 / windowSec);
  const n = await kv().incr(`rl:${bucket}:${id}:${win}`, windowSec + 5);
  return n <= max;
}

// ---- PIN lockout: 5 wrong PINs lock the account for 15 minutes ----
export const MAX_PIN_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;
const FAIL_KEY = "pin:fails";
const LOCK_KEY = "pin:locked";

export async function pinLocked(): Promise<boolean> {
  return (await kv().get(LOCK_KEY)) !== null;
}

export async function recordPinFailure(): Promise<{ locked: boolean; left: number }> {
  const n = await kv().incr(FAIL_KEY, LOCK_MINUTES * 60);
  if (n >= MAX_PIN_ATTEMPTS) {
    await kv().set(LOCK_KEY, 1, LOCK_MINUTES * 60);
    await kv().del(FAIL_KEY);
    return { locked: true, left: 0 };
  }
  return { locked: false, left: MAX_PIN_ATTEMPTS - n };
}

export async function clearPinFailures(): Promise<void> {
  await kv().del(FAIL_KEY);
}

export async function clearPinLock(): Promise<void> {
  await kv().del(FAIL_KEY);
  await kv().del(LOCK_KEY);
}
