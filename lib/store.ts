import { Redis } from "@upstash/redis";

/**
 * Tiny key-value layer: Upstash Redis in production, in-memory for local runs and tests.
 * Only the handful of commands SafeHold needs.
 */
export interface KV {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSec?: number): Promise<void>;
  /** Set only if the key does not exist. Returns true if it was set. */
  setNX(key: string, value: unknown, ttlSec: number): Promise<boolean>;
  del(key: string): Promise<void>;
  /** Increment a counter; the TTL is applied when the counter is created. */
  incr(key: string, ttlSec: number): Promise<number>;
  ttl(key: string): Promise<number>;
  rpush(key: string, value: unknown): Promise<void>;
  lrange<T>(key: string, start: number, stop: number): Promise<T[]>;
  lset(key: string, index: number, value: unknown): Promise<void>;
}

function redisEnv() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

export function storageMode(): "redis" | "memory" {
  return redisEnv() ? "redis" : "memory";
}

function redisKV(r: Redis): KV {
  return {
    get: async <T,>(k: string) => ((await r.get<T>(k)) ?? null),
    set: async (k, v, ttl) => {
      if (ttl) await r.set(k, v, { ex: ttl });
      else await r.set(k, v);
    },
    setNX: async (k, v, ttl) => (await r.set(k, v, { nx: true, ex: ttl })) === "OK",
    del: async (k) => {
      await r.del(k);
    },
    incr: async (k, ttl) => {
      const n = await r.incr(k);
      if (n === 1) await r.expire(k, ttl);
      return n;
    },
    ttl: async (k) => r.ttl(k),
    rpush: async (k, v) => {
      await r.rpush(k, v);
    },
    lrange: async <T,>(k: string, a: number, b: number) => (await r.lrange<T>(k, a, b)) ?? [],
    lset: async (k, i, v) => {
      await r.lset(k, i, v);
    },
  };
}

type MemItem = { v: unknown; exp: number | null };

/** In-memory store with the same semantics (including expiry), for local dev and tests. */
export function memoryKV(): KV {
  const mem = new Map<string, MemItem>();
  const live = (k: string): MemItem | undefined => {
    const it = mem.get(k);
    if (!it) return undefined;
    if (it.exp !== null && Date.now() >= it.exp) {
      mem.delete(k);
      return undefined;
    }
    return it;
  };
  const exp = (ttl?: number) => (ttl ? Date.now() + ttl * 1000 : null);
  const list = (k: string): unknown[] => {
    const it = live(k);
    return it && Array.isArray(it.v) ? (it.v as unknown[]) : [];
  };
  return {
    get: async <T,>(k: string) => {
      const it = live(k);
      return it ? (structuredClone(it.v) as T) : null;
    },
    set: async (k, v, ttl) => {
      mem.set(k, { v: structuredClone(v), exp: exp(ttl) });
    },
    setNX: async (k, v, ttl) => {
      if (live(k)) return false;
      mem.set(k, { v: structuredClone(v), exp: exp(ttl) });
      return true;
    },
    del: async (k) => {
      mem.delete(k);
    },
    incr: async (k, ttl) => {
      const it = live(k);
      const n = (typeof it?.v === "number" ? it.v : 0) + 1;
      mem.set(k, { v: n, exp: it ? it.exp : exp(ttl) });
      return n;
    },
    ttl: async (k) => {
      const it = live(k);
      if (!it) return -2;
      return it.exp === null ? -1 : Math.ceil((it.exp - Date.now()) / 1000);
    },
    rpush: async (k, v) => {
      const l = list(k);
      l.push(structuredClone(v));
      mem.set(k, { v: l, exp: null });
    },
    lrange: async <T,>(k: string, a: number, b: number) => {
      const l = list(k);
      const n = l.length;
      const s = a < 0 ? Math.max(0, n + a) : a;
      const e = b < 0 ? n + b : Math.min(b, n - 1);
      return structuredClone(l.slice(s, e + 1)) as T[];
    },
    lset: async (k, i, v) => {
      const l = list(k);
      if (i < 0 || i >= l.length) throw new Error("index out of range");
      l[i] = structuredClone(v);
    },
  };
}

const g = globalThis as unknown as { __safeholdKV?: KV };

export function kv(): KV {
  if (g.__safeholdKV) return g.__safeholdKV;
  const env = redisEnv();
  g.__safeholdKV = env ? redisKV(new Redis(env)) : memoryKV();
  return g.__safeholdKV;
}

/** Tests only: start from an empty in-memory store. */
export function __resetMemoryStore(): void {
  g.__safeholdKV = memoryKV();
}

/** A short mutual-exclusion lock so concurrent requests can't interleave writes. */
export async function withLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const key = `lock:${name}`;
  // Prefixed so the Upstash client never auto-parses it as a number (which would break the release check).
  const token = `lk_${Math.random().toString(36).slice(2)}`;
  const deadline = Date.now() + 8000;
  while (!(await kv().setNX(key, token, 10))) {
    if (Date.now() > deadline) throw new Error("Busy, please try again");
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 40));
  }
  try {
    return await fn();
  } finally {
    if ((await kv().get<string>(key)) === token) await kv().del(key);
  }
}
