/** The offline mock (NEXT_PUBLIC_MOCK_MODE=true) follows the same rules as the real backend. */
import { beforeEach, describe, expect, it } from "vitest";

const local = new Map<string, string>();
const sessionMap = new Map<string, string>();
const fakeStorage = (m: Map<string, string>) => ({
  getItem: (k: string) => m.get(k) ?? null,
  setItem: (k: string, v: string) => void m.set(k, v),
  removeItem: (k: string) => void m.delete(k),
});
(globalThis as any).window = { dispatchEvent() {}, addEventListener() {} };
(globalThis as any).localStorage = fakeStorage(local);
(globalThis as any).sessionStorage = fakeStorage(sessionMap);

import * as mock from "../lib/mockApi";

beforeEach(() => { local.clear(); sessionMap.clear(); });

describe("mock fallback", () => {
  it("small transfer with no risk signals is sent", async () => {
    await mock.login("1234");
    expect(await mock.sendTransfer({ payeeId: "p1", amountPaise: 5_000_00, remarks: "rent", pin: "1234" }, "k1")).toMatchObject({ ok: true, outcome: "sent" });
  });

  it("scam scenario holds; customer sees 'processing'; balance unchanged", async () => {
    await mock.login("1234");
    await mock.setSignals({ onCallUnknownNumber: true, callMinutes: 35, screenShared: true });
    const p = await mock.addPayee("Mr. Sharma (CBI officer)", "99887766554433");
    if (!p.ok) throw new Error(p.error);
    const r = await mock.sendTransfer({ payeeId: p.payeeId, amountPaise: 4_80_000_00, remarks: "RBI verification", pin: "1234" }, "k2");
    expect(r).toMatchObject({ ok: true, outcome: "processing" });
    const me = await mock.getMe();
    expect(me?.balancePaise).toBe(6_20_000_00);
    expect(me?.transfers[0].status).toBe("processing");
  });

  it("duress looks identical to the customer and can't be approved", async () => {
    await mock.login("4321");
    const r = await mock.sendTransfer({ payeeId: "p1", amountPaise: 1_000_00, remarks: "", pin: "4321" }, "k3");
    expect(r).toMatchObject({ ok: true, outcome: "processing" });
    await mock.guardianLogin("any");
    const g = await mock.getHeld();
    expect(g?.held[0].duress).toBe(true);
    expect(await mock.decide(g!.held[0].id, "approve")).toMatchObject({ ok: false });
    expect(await mock.decide(g!.held[0].id, "decline")).toMatchObject({ ok: true });
  });

  it("Stop Switch blocks; idempotency; audit tamper detected", async () => {
    await mock.login("1234");
    const a = await mock.sendTransfer({ payeeId: "p1", amountPaise: 100_00, remarks: "", pin: "1234" }, "same");
    const b = await mock.sendTransfer({ payeeId: "p1", amountPaise: 100_00, remarks: "", pin: "1234" }, "same");
    expect(a).toEqual(b);
    await mock.setStopSwitch(true);
    expect(await mock.sendTransfer({ payeeId: "p1", amountPaise: 100_00, remarks: "", pin: "1234" }, "k4")).toMatchObject({ ok: false });
    expect((await mock.verifyAudit()).ok).toBe(true);
    await mock.tamperAudit();
    expect((await mock.verifyAudit()).ok).toBe(false);
  });
});
