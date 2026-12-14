/**
 * SafeHold risk engine: scores signs that the real customer is being coerced.
 * Pure function, no I/O, so it is easy to test and to explain to a regulator.
 */

export type Signals = {
  available: boolean; // false = the device sent nothing (treated as medium risk: fail-closed)
  onCallUnknownNumber: boolean;
  callMinutes: number;
  screenShared: boolean;
  sideloadedAccessibilityApp: boolean;
};

export type RiskInput = {
  amountPaise: number;
  balancePaise: number;
  payeeAgeMinutes: number;
  remarks: string;
  last24hTransfersPaise: number[];
  signals: Signals | null;
  isDuress: boolean;
};

export type Reason = { code: string; label: string; points: number };
export type Decision = "ALLOW" | "HOLD_GUARDIAN" | "DURESS_HOLD";
export type RiskResult = { score: number; decision: Decision; suggestStopSwitch: boolean; reasons: Reason[] };

export const HOLD_THRESHOLD = 30;
export const SEVERE_THRESHOLD = 70;
const SPLIT_LIMIT_PAISE = 50_000 * 100;
const SCAM_WORDS = /\b(rbi|cbi|police|verification|verify|safe account|customs|narcotics|court|arrest|enforcement)/i;

export function assessRisk(input: RiskInput): RiskResult {
  const reasons: Reason[] = [];
  const add = (code: string, label: string, points: number) => reasons.push({ code, label, points });
  const s = input.signals;

  if (!s || !s.available) {
    add("NO_SIGNALS", "Phone safety signals were not received", 15);
  } else {
    if (s.onCallUnknownNumber && s.callMinutes > 20)
      add("LONG_UNKNOWN_CALL", `On a call with an unknown number for ${s.callMinutes} minutes`, 30);
    if (s.screenShared) add("SCREEN_SHARED", "The phone screen is being shared or recorded", 25);
    if (s.sideloadedAccessibilityApp)
      add("SIDELOADED_CONTROL_APP", "An app from outside the Play Store can control this phone", 25);
  }

  if (input.payeeAgeMinutes < 10) add("NEW_PAYEE", "This payee was added just minutes ago", 20);

  if (input.balancePaise > 0 && input.amountPaise > input.balancePaise * 0.5)
    add("LARGE_SHARE", "This sends more than half of the account balance", 15);

  if (SCAM_WORDS.test(input.remarks)) add("SCAM_WORDS", "The note mentions police, RBI or 'verification'", 20);

  const nearLimit = [...input.last24hTransfersPaise, input.amountPaise].filter(
    (a) => a >= SPLIT_LIMIT_PAISE * 0.8 && a <= SPLIT_LIMIT_PAISE,
  );
  if (nearLimit.length >= 3) add("THRESHOLD_SPLITTING", "Several payments just under ₹50,000 today", 20);

  const score = reasons.reduce((t, r) => t + r.points, 0);

  let decision: Decision = score >= HOLD_THRESHOLD ? "HOLD_GUARDIAN" : "ALLOW";
  if (input.isDuress) decision = "DURESS_HOLD";

  return { score, decision, suggestStopSwitch: score >= SEVERE_THRESHOLD, reasons };
}
