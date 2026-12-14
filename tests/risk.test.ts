import { describe, expect, it } from "vitest";
import { assessRisk, type RiskInput } from "../lib/risk";

const calm: RiskInput = {
  amountPaise: 1_000_00,
  balancePaise: 6_20_000_00,
  payeeAgeMinutes: 100_000,
  remarks: "groceries",
  last24hTransfersPaise: [],
  signals: { available: true, onCallUnknownNumber: false, callMinutes: 0, screenShared: false, sideloadedAccessibilityApp: false },
  isDuress: false,
};
const sig = (p: Partial<NonNullable<RiskInput["signals"]>>) => ({ ...calm.signals!, ...p });
const codes = (i: Partial<RiskInput>) => assessRisk({ ...calm, ...i }).reasons.map((r) => `${r.code}:${r.points}`);

describe("risk rules (each one alone)", () => {
  it("a calm transfer scores 0 and is allowed", () => {
    expect(assessRisk(calm)).toMatchObject({ score: 0, decision: "ALLOW", suggestStopSwitch: false });
  });
  it("unknown call over 20 minutes: +30 (exactly 20 is not enough)", () => {
    expect(codes({ signals: sig({ onCallUnknownNumber: true, callMinutes: 21 }) })).toEqual(["LONG_UNKNOWN_CALL:30"]);
    expect(codes({ signals: sig({ onCallUnknownNumber: true, callMinutes: 20 }) })).toEqual([]);
    expect(codes({ signals: sig({ onCallUnknownNumber: false, callMinutes: 90 }) })).toEqual([]);
  });
  it("screen being shared: +25", () => {
    expect(codes({ signals: sig({ screenShared: true }) })).toEqual(["SCREEN_SHARED:25"]);
  });
  it("sideloaded app with accessibility access: +25", () => {
    expect(codes({ signals: sig({ sideloadedAccessibilityApp: true }) })).toEqual(["SIDELOADED_CONTROL_APP:25"]);
  });
  it("payee added less than 10 minutes ago: +20", () => {
    expect(codes({ payeeAgeMinutes: 9.9 })).toEqual(["NEW_PAYEE:20"]);
    expect(codes({ payeeAgeMinutes: 10 })).toEqual([]);
  });
  it("amount more than 50% of the balance: +15", () => {
    expect(codes({ amountPaise: 3_10_001_00 })).toEqual(["LARGE_SHARE:15"]);
    expect(codes({ amountPaise: 3_10_000_00 })).toEqual([]);
  });
  it("scam words in the note: +20", () => {
    for (const note of ["RBI verification", "cbi case", "Police clearance", "safe account", "customs duty", "court fee"])
      expect(codes({ remarks: note })).toEqual(["SCAM_WORDS:20"]);
    expect(codes({ remarks: "rent for december" })).toEqual([]);
  });
  it("3+ transfers just under ₹50,000 in 24 hours: +20", () => {
    expect(codes({ amountPaise: 49_500_00, last24hTransfersPaise: [49_000_00, 48_000_00] })).toEqual(["THRESHOLD_SPLITTING:20"]);
    expect(codes({ amountPaise: 49_500_00, last24hTransfersPaise: [49_000_00] })).toEqual([]);
  });
  it("no device signals: +15 (fail closed)", () => {
    expect(codes({ signals: null })).toEqual(["NO_SIGNALS:15"]);
    expect(codes({ signals: sig({ available: false, screenShared: true }) })).toEqual(["NO_SIGNALS:15"]);
  });
});

describe("thresholds", () => {
  it("30 or more holds for the guardian", () => {
    expect(assessRisk({ ...calm, signals: sig({ onCallUnknownNumber: true, callMinutes: 35 }) })).toMatchObject({ score: 30, decision: "HOLD_GUARDIAN", suggestStopSwitch: false });
    expect(assessRisk({ ...calm, signals: sig({ screenShared: true }) })).toMatchObject({ score: 25, decision: "ALLOW" });
  });
  it("70 or more also suggests the Stop Switch", () => {
    const r = assessRisk({ ...calm, signals: sig({ onCallUnknownNumber: true, callMinutes: 35, screenShared: true }), payeeAgeMinutes: 1 });
    expect(r).toMatchObject({ score: 75, decision: "HOLD_GUARDIAN", suggestStopSwitch: true });
  });
  it("duress always gives DURESS_HOLD, even with no other signal", () => {
    expect(assessRisk({ ...calm, isDuress: true }).decision).toBe("DURESS_HOLD");
  });
});
