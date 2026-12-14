import { afterEach, describe, expect, it, vi } from "vitest";
import { call, cookieOf } from "./helpers";
import * as session from "../app/api/session/route";
import * as me from "../app/api/me/route";
import * as payees from "../app/api/payees/route";
import * as transfers from "../app/api/transfers/route";
import * as stop from "../app/api/stop-switch/route";
import * as signals from "../app/api/signals/route";
import * as gsession from "../app/api/guardian/session/route";
import * as held from "../app/api/guardian/held/route";
import * as gdecide from "../app/api/guardian/decide/route";
import * as audit from "../app/api/audit/route";
import * as verify from "../app/api/audit/verify/route";
import * as tamper from "../app/api/demo/tamper/route";
import * as reset from "../app/api/demo/reset/route";
import * as webhook from "../app/api/telegram/webhook/route";
import { linkGuardianChat, read } from "../lib/bank";
import { kv } from "../lib/store";
import { checkCallbackToken, consumeCallbackToken, makeCallbackToken } from "../lib/tokens";
import { readAudit, verifyChain } from "../lib/audit";

const MIN = 60_000;
let keyN = 0;
const idem = () => `test-key-${++keyN}-${Date.now()}`;

async function loginCustomer(pin = "1234") {
  const r = await call(session.POST, "/api/session", { body: { pin } });
  expect(r.status).toBe(200);
  return cookieOf(r.setCookie);
}
async function loginGuardian() {
  const r = await call(gsession.POST, "/api/guardian/session", { body: { code: "test-guardian-code" } });
  expect(r.status).toBe(200);
  return cookieOf(r.setCookie);
}
async function scamOn() {
  await call(signals.POST, "/api/signals", { body: { onCallUnknownNumber: true, callMinutes: 35, screenShared: true } });
}
async function addSharma(cookie: string) {
  const r = await call(payees.POST, "/api/payees", { cookie, body: { name: "Mr. Sharma (CBI officer)", account: "99887766554433" } });
  expect(r.status).toBe(200);
  return r.json.payeeId as string;
}
async function send(cookie: string, payeeId: string, amountPaise: number, remarks = "", pin = "1234", key = idem()) {
  return call(transfers.POST, "/api/transfers", { cookie, headers: { "idempotency-key": key }, body: { payeeId, amountPaise, remarks, pin } });
}

afterEach(() => vi.unstubAllGlobals());

describe("session and PIN", () => {
  it("sets an httpOnly, Secure, SameSite=Strict cookie and never echoes the PIN", async () => {
    const r = await call(session.POST, "/api/session", { body: { pin: "1234" } });
    expect(r.setCookie).toMatch(/HttpOnly/);
    expect(r.setCookie).toMatch(/Secure/);
    expect(r.setCookie).toMatch(/SameSite=Strict/);
    expect(r.text).not.toContain("1234");
  });

  it("normal and duress PIN sign-ins return the identical response", async () => {
    const a = await call(session.POST, "/api/session", { body: { pin: "1234" } });
    const b = await call(session.POST, "/api/session", { body: { pin: "4321" } });
    expect(a.status).toBe(b.status);
    expect(a.text).toBe(b.text);
  });

  it("locks sign-in for 15 minutes after 5 wrong PINs, even for the right PIN", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-12T10:00:00Z"));
    for (let i = 1; i <= 4; i++) {
      const r = await call(session.POST, "/api/session", { body: { pin: "0000" } });
      expect(r.status).toBe(401);
      expect(r.json.error).toContain(`${5 - i} `);
    }
    const fifth = await call(session.POST, "/api/session", { body: { pin: "0000" } });
    expect(fifth.json.error).toMatch(/15 minutes/);
    const right = await call(session.POST, "/api/session", { body: { pin: "1234" } });
    expect(right.status).toBe(401);
    expect(right.json.error).toMatch(/15 minutes/);
    vi.setSystemTime(new Date("2026-12-12T10:16:00Z"));
    expect((await call(session.POST, "/api/session", { body: { pin: "1234" } })).status).toBe(200);
  });

  it("rejects requests without a valid session, and forged cookies", async () => {
    expect((await call(me.GET, "/api/me", { method: "GET" })).json.me).toBeNull();
    expect((await call(me.GET, "/api/me", { method: "GET", cookie: "sh_cust=abc.def" })).json.me).toBeNull();
    expect((await call(payees.POST, "/api/payees", { cookie: "sh_cust=abc.def", body: { name: "X Y", account: "1234567" } })).status).toBe(401);
  });

  it("blocks cross-site POSTs and non-JSON bodies", async () => {
    const x = await call(session.POST, "/api/session", { body: { pin: "1234" }, headers: { origin: "https://evil.example" } });
    expect(x.status).toBe(403);
    const r = await call(session.POST, "/api/session", { headers: { "content-type": "application/x-www-form-urlencoded" } });
    expect(r.status).toBe(415);
  });

  it("returns plain error messages, never stack traces", async () => {
    const c = await loginCustomer();
    const r = await call(transfers.POST, "/api/transfers", { cookie: c, headers: { "idempotency-key": idem(), "content-type": "application/json" } });
    expect(r.text).not.toMatch(/at \w+ \(|node_modules|Error:/);
  });
});

describe("holds", () => {
  it("₹4,80,000 'RBI verification' to a new payee during a scam call is held; balance doesn't move", async () => {
    const c = await loginCustomer();
    await scamOn();
    const pid = await addSharma(c);
    const r = await send(c, pid, 4_80_000_00, "RBI verification");
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ ok: true, outcome: "processing" });
    expect(r.json.ref).toMatch(/^\d{12}$/);
    const view = (await call(me.GET, "/api/me", { method: "GET", cookie: c })).json.me;
    expect(view.balancePaise).toBe(6_20_000_00);
    expect(view.transfers[0].status).toBe("processing");
    const { st } = await read();
    expect(st.transfers[0].score).toBeGreaterThanOrEqual(70);
  });

  it("held and duress-held transfers give identical responses (shape, status, wording) and similar time", async () => {
    await scamOn();
    const c1 = await loginCustomer("1234");
    const p1 = await addSharma(c1);
    const normal = await send(c1, p1, 4_80_000_00, "RBI verification");
    const c2 = await loginCustomer("4321");
    const duress = await send(c2, p1, 4_80_000_00, "RBI verification");

    expect(normal.status).toBe(duress.status);
    expect(Object.keys(normal.json).sort()).toEqual(Object.keys(duress.json).sort());
    const strip = (j: Record<string, unknown>) => ({ ...j, transferId: "x", ref: "x" });
    expect(strip(normal.json)).toEqual(strip(duress.json));
    expect(normal.setCookie).toBe(duress.setCookie);

    // What the customer's app reads back is also indistinguishable.
    const v = (await call(me.GET, "/api/me", { method: "GET", cookie: c2 })).json.me;
    const [d, n] = v.transfers;
    expect(Object.keys(d).sort()).toEqual(Object.keys(n).sort());
    expect(d.status).toBe("processing");
    expect(n.status).toBe("processing");
    expect(JSON.stringify(v)).not.toMatch(/duress|score|reason|flag|verification|protection/i);
    // Timing: same code path; allow generous slack for the test machine.
    expect(Math.abs(normal.ms - duress.ms)).toBeLessThan(400);
  });

  it("a transfer confirmed with the duress PIN is a duress hold even in a normal session", async () => {
    const c = await loginCustomer("1234");
    const r = await send(c, "p1", 1_000_00, "", "4321");
    expect(r.json.outcome).toBe("processing");
    expect((await read()).st.transfers[0].duress).toBe(true);
  });

  it("a duress hold can never be approved, only declined", async () => {
    const c = await loginCustomer("4321");
    const r = await send(c, "p1", 1_000_00, "rent");
    expect(r.json.outcome).toBe("processing");
    const g = await loginGuardian();
    const list = (await call(held.GET, "/api/guardian/held", { method: "GET", cookie: g })).json.guardian.held;
    expect(list[0].duress).toBe(true);
    const ap = await call(gdecide.POST, "/api/guardian/decide", { cookie: g, body: { transferId: r.json.transferId, action: "approve" } });
    expect(ap.status).toBe(409);
    expect(ap.json.error).toMatch(/only be declined/);
    expect((await read()).st.balancePaise).toBe(6_20_000_00);
    const de = await call(gdecide.POST, "/api/guardian/decide", { cookie: g, body: { transferId: r.json.transferId, action: "decline" } });
    expect(de.status).toBe(200);
    const v = (await call(me.GET, "/api/me", { method: "GET", cookie: c })).json.me;
    expect(v.transfers[0].status).toBe("cancelled");
    expect(v.balancePaise).toBe(6_20_000_00);
  });

  it("a customer session can't call guardian decide (no self-approval)", async () => {
    await scamOn();
    const c = await loginCustomer();
    const r = await send(c, "p1", 4_00_000_00, "RBI");
    const self = await call(gdecide.POST, "/api/guardian/decide", { cookie: c, body: { transferId: r.json.transferId, action: "approve" } });
    expect(self.status).toBe(401);
    // Even pasting the customer cookie value into the guardian cookie name fails.
    const value = c.split("=")[1];
    const forged = await call(gdecide.POST, "/api/guardian/decide", { cookie: `sh_guard=${value}`, body: { transferId: r.json.transferId, action: "approve" } });
    expect(forged.status).toBe(401);
    expect((await read()).st.transfers[0].status).toBe("held");
  });

  it("guardian approval releases the money", async () => {
    await scamOn();
    const c = await loginCustomer();
    const r = await send(c, "p1", 1_00_000_00, "");
    const g = await loginGuardian();
    await call(gdecide.POST, "/api/guardian/decide", { cookie: g, body: { transferId: r.json.transferId, action: "approve" } });
    expect((await read()).st.balancePaise).toBe(5_20_000_00);
  });

  it("holds are cancelled automatically after 60 minutes (checked on read); money never left", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-12T10:00:00Z"));
    await scamOn();
    const c = await loginCustomer();
    await send(c, "p1", 4_00_000_00, "RBI");
    vi.setSystemTime(new Date("2026-12-12T10:59:00Z"));
    expect((await read()).st.transfers[0].status).toBe("held");
    vi.setSystemTime(new Date("2026-12-12T11:00:01Z"));
    const c2 = await loginCustomer();
    const v = (await call(me.GET, "/api/me", { method: "GET", cookie: c2 })).json.me;
    expect(v.transfers[0].status).toBe("expired");
    expect(v.balancePaise).toBe(6_20_000_00);
    expect((await readAudit()).some((e) => e.event === "HOLD_EXPIRED")).toBe(true);
  });
});

describe("Stop Switch", () => {
  it("on: blocks every new transfer and cancels pending holds; off: payments resume", async () => {
    await scamOn();
    const c = await loginCustomer();
    await send(c, "p1", 4_00_000_00, "RBI");
    const on = await call(stop.POST, "/api/stop-switch", { cookie: c, body: { on: true } });
    expect(on.json).toMatchObject({ ok: true, stopSwitch: true });
    expect((await read()).st.transfers[0]).toMatchObject({ status: "cancelled", resolvedBy: "stop-switch" });
    const blocked = await send(c, "p1", 100_00, "");
    expect(blocked.status).toBe(400);
    expect(blocked.json.error).toMatch(/Stop Switch/);
    await call(stop.POST, "/api/stop-switch", { cookie: c, body: { on: false } });
    await call(signals.POST, "/api/signals", { body: { onCallUnknownNumber: false, callMinutes: 0, screenShared: false } });
    expect((await send(c, "p1", 100_00, "")).json.outcome).toBe("sent");
    expect((await readAudit()).map((e) => e.event)).toContain("STOP_SWITCH_OFF");
  });
});

describe("idempotency", () => {
  it("a repeated transfer request (double tap) is sent only once", async () => {
    const c = await loginCustomer();
    const key = idem();
    const [a, b] = await Promise.all([send(c, "p1", 2_000_00, "", "1234", key), send(c, "p1", 2_000_00, "", "1234", key)]);
    const again = await send(c, "p1", 2_000_00, "", "1234", key);
    expect(a.json.transferId).toBe(b.json.transferId);
    expect(again.json.transferId).toBe(a.json.transferId);
    const { st } = await read();
    expect(st.transfers.filter((t) => t.amountPaise === 2_000_00)).toHaveLength(1);
    expect(st.balancePaise).toBe(6_20_000_00 - 2_000_00);
  });

  it("requires an idempotency key", async () => {
    const c = await loginCustomer();
    const r = await call(transfers.POST, "/api/transfers", { cookie: c, body: { payeeId: "p1", amountPaise: 100, remarks: "", pin: "1234" } });
    expect(r.status).toBe(400);
  });
});

describe("input checks", () => {
  it("rejects fractional paise, negative amounts and amounts above the balance", async () => {
    const c = await loginCustomer();
    expect((await send(c, "p1", 10.5, "")).status).toBe(400);
    expect((await send(c, "p1", -100, "")).status).toBe(400);
    expect((await send(c, "p1", 7_00_000_00, "")).json.error).toMatch(/balance/);
  });
  it("the browser can't send a risk score or a duress flag", async () => {
    await scamOn();
    const c = await loginCustomer();
    const r = await call(transfers.POST, "/api/transfers", {
      cookie: c, headers: { "idempotency-key": idem() },
      body: { payeeId: "p1", amountPaise: 4_00_000_00, remarks: "RBI", pin: "1234", score: 0, duress: false, decision: "ALLOW" },
    });
    expect(r.json.outcome).toBe("processing");
  });
});

describe("guardian change waits 24 hours", () => {
  it("first link is immediate; a new guardian takes effect only after 24h and the current one is told now", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-12T10:00:00Z"));
    await kv().set("link:AAAABBBB", { exp: 0 }, 900);
    await linkGuardianChat(111, "AAAABBBB");
    expect((await read()).g.chatId).toBe(111);

    await kv().set("link:CCCCDDDD", { exp: 0 }, 900);
    const { effects } = await linkGuardianChat(222, "CCCCDDDD");
    expect(effects).toContainEqual(expect.objectContaining({ kind: "toGuardian" })); // the current guardian is warned
    let g = (await read()).g;
    expect(g.chatId).toBe(111);
    expect(g.pending?.chatId).toBe(222);

    vi.setSystemTime(new Date("2026-12-13T09:59:00Z"));
    expect((await read()).g.chatId).toBe(111);
    vi.setSystemTime(new Date("2026-12-13T10:00:01Z"));
    g = (await read()).g;
    expect(g.chatId).toBe(222);
    expect(g.pending).toBeNull();
  });

  it("link codes work once", async () => {
    await kv().set("link:EEEEFFFF", { exp: 0 }, 900);
    await linkGuardianChat(111, "EEEEFFFF");
    const again = await linkGuardianChat(333, "EEEEFFFF");
    expect(again.reply).toMatch(/not valid/);
    expect((await read()).g.chatId).toBe(111);
  });
});

describe("Telegram button tokens (HMAC, single use)", () => {
  const exp = () => Date.now() + 60 * MIN;
  it("fits in 64 bytes and verifies", async () => {
    const tok = makeCallbackToken("approve", "AbC123xy", 4_80_000_00, exp());
    expect(Buffer.byteLength(tok)).toBeLessThanOrEqual(64);
    expect(checkCallbackToken(tok, () => 4_80_000_00)).toEqual({ ok: true, action: "approve", transferId: "AbC123xy" });
  });
  it("rejects an altered token (action, transfer, amount or mac changed)", () => {
    const tok = makeCallbackToken("decline", "AbC123xy", 100_00, exp());
    expect(checkCallbackToken("a" + tok.slice(1), () => 100_00)).toMatchObject({ ok: false, reason: "altered" });
    expect(checkCallbackToken(tok, () => 999_00)).toMatchObject({ ok: false, reason: "altered" });
    expect(checkCallbackToken(tok.replace("AbC123xy", "ZZZ123xy"), () => 100_00)).toMatchObject({ ok: false, reason: "altered" });
    const flipped = tok.slice(0, -1) + (tok.endsWith("A") ? "B" : "A");
    expect(checkCallbackToken(flipped, () => 100_00)).toMatchObject({ ok: false, reason: "altered" });
  });
  it("rejects an expired token", () => {
    const tok = makeCallbackToken("approve", "AbC123xy", 100_00, Date.now() - 1000);
    expect(checkCallbackToken(tok, () => 100_00)).toMatchObject({ ok: false, reason: "expired" });
  });
  it("rejects a reused token", async () => {
    const tok = makeCallbackToken("approve", "AbC123xy", 100_00, exp());
    expect(await consumeCallbackToken(tok)).toBe(true);
    expect(await consumeCallbackToken(tok)).toBe(false);
  });
});

describe("Telegram webhook", () => {
  function telegramOn() {
    process.env.TELEGRAM_BOT_TOKEN = "123:test-token-not-real";
    process.env.TELEGRAM_WEBHOOK_SECRET = "test_webhook_secret_123";
    const sent: { url: string; body: Record<string, unknown> }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      sent.push({ url, body: JSON.parse(String(init.body)) });
      return new Response(JSON.stringify({ ok: true, result: { message_id: 42 } }));
    }));
    return sent;
  }
  afterEach(() => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_WEBHOOK_SECRET;
  });

  it("rejects a call without the secret header (or with a wrong one)", async () => {
    telegramOn();
    expect((await call(webhook.POST, "/api/telegram/webhook", { body: { update_id: 1 } })).status).toBe(401);
    expect((await call(webhook.POST, "/api/telegram/webhook", { body: { update_id: 1 }, headers: { "x-telegram-bot-api-secret-token": "wrong" } })).status).toBe(401);
  });

  it("accepts a button press only from the guardian chat, once, then edits the message", async () => {
    const sent = telegramOn();
    const H = { "x-telegram-bot-api-secret-token": "test_webhook_secret_123" };
    await kv().set("link:GGGGHHHH", { exp: 0 }, 900);
    await linkGuardianChat(555, "GGGGHHHH");
    await scamOn();
    const c = await loginCustomer();
    const r = await send(c, "p1", 4_00_000_00, "RBI");
    const t = (await read()).st.transfers[0];
    const tok = makeCallbackToken("decline", t.id, t.amountPaise, t.createdAt + 60 * MIN);
    const press = (chat: number, id: string) =>
      call(webhook.POST, "/api/telegram/webhook", { headers: H, body: { callback_query: { id, data: tok, message: { chat: { id: chat } } } } });

    await press(999, "cq1"); // a stranger's chat
    expect((await read()).st.transfers[0].status).toBe("held");
    await press(555, "cq2");
    expect((await read()).st.transfers[0].status).toBe("cancelled");
    await press(555, "cq3"); // replay
    const answers = sent.filter((s) => s.url.endsWith("/answerCallbackQuery")).map((s) => s.body.text);
    expect(answers).toEqual(["Only the registered guardian can decide.", "Declined. No money left the account.", "This button was already used."]);
    await new Promise((res) => setTimeout(res, 50));
    expect(r.json.outcome).toBe("processing");
  });
});

describe("audit log", () => {
  it("chain and every Ed25519 signature verify; an insider edit is caught at the right entry", async () => {
    const c = await loginCustomer();
    await send(c, "p1", 1_000_00, "");
    const ok = await call(verify.GET, "/api/audit/verify", { method: "GET" });
    expect(ok.json.ok).toBe(true);
    const t = await call(tamper.POST, "/api/demo/tamper", { body: {} });
    const bad = await call(verify.GET, "/api/audit/verify", { method: "GET" });
    expect(bad.json).toMatchObject({ ok: false, badAt: t.json.edited });
  });

  it("detects a forged signature even when the hash chain is recomputed", async () => {
    const c = await loginCustomer();
    await send(c, "p1", 1_000_00, "");
    const entries = await readAudit();
    entries[0] = { ...entries[0], sig: Buffer.alloc(64).toString("base64") };
    expect(verifyChain(entries)).toMatchObject({ ok: false, badAt: 1 });
  });

  it("entries have {n, ts, event, detail, prevHash, hash, sig}, mask accounts and never contain PINs", async () => {
    const c = await loginCustomer();
    await addSharma(c);
    await send(c, "p1", 1_000_00, "");
    const r = await call(audit.GET, "/api/audit", { method: "GET" });
    const entries = r.json.entries as Record<string, unknown>[];
    expect(Object.keys(entries[0]).sort()).toEqual(["detail", "event", "hash", "n", "prevHash", "sig", "ts"]);
    const all = JSON.stringify(entries);
    expect(all).toContain("XXXX4433");
    expect(all).not.toContain("99887766554433");
    const details = entries.map((e) => String(e.detail)).join("\n");
    expect(details).not.toMatch(/\b(1234|4321)\b/); // PINs never logged (masked accounts are XXXX####)
  });

  it("demo reset keeps a valid chain and signs everyone out", async () => {
    const c = await loginCustomer();
    await call(reset.POST, "/api/demo/reset", { body: {} });
    expect((await call(me.GET, "/api/me", { method: "GET", cookie: c })).json.me).toBeNull();
    expect((await call(verify.GET, "/api/audit/verify", { method: "GET" })).json.ok).toBe(true);
  });
});

describe("demo-only endpoints", () => {
  it("are off unless DEMO_MODE=true", async () => {
    process.env.DEMO_MODE = "false";
    try {
      expect((await call(signals.POST, "/api/signals", { body: { screenShared: true } })).status).toBe(404);
      expect((await call(tamper.POST, "/api/demo/tamper", { body: {} })).status).toBe(404);
      expect((await call(audit.GET, "/api/audit", { method: "GET" })).status).toBe(403);
    } finally {
      process.env.DEMO_MODE = "true";
    }
  });
});
