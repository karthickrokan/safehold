/** Shapes shared by the browser and the server. Both lib/api.ts and lib/mockApi.ts return exactly these. */
import type { Reason, Signals } from "./risk";
export type { Reason, Signals };

export type Fail = { ok: false; error: string };
export type Ok<T = object> = { ok: true } & T;
export type Result<T = object> = Ok<T> | Fail;

/** What the customer may see. Held and duress-held transfers are indistinguishable: both are "processing". */
export type CustomerStatus = "sent" | "processing" | "cancelled" | "expired";
export type CustomerTransfer = {
  id: string;
  ref: string;
  payeeName: string;
  accountMasked: string;
  amountPaise: number;
  createdAt: number;
  status: CustomerStatus;
};
export type CustomerPayee = { id: string; name: string; accountMasked: string; addedAt: number };
export type CustomerView = {
  balancePaise: number;
  stopSwitch: boolean;
  payees: CustomerPayee[];
  transfers: CustomerTransfer[];
  guardian: { linked: boolean; pendingChangeAt: number | null };
};

export type SendResult =
  | { ok: true; outcome: "sent"; transferId: string; ref: string }
  | { ok: true; outcome: "processing"; transferId: string; ref: string }
  | Fail;

export type GuardianAlert = {
  id: string;
  ref: string;
  payeeName: string;
  accountMasked: string;
  amountPaise: number;
  createdAt: number;
  expiresAt: number;
  duress: boolean;
  suggestStopSwitch: boolean;
  reasons: Reason[];
};
export type GuardianView = {
  held: GuardianAlert[];
  recent: { id: string; payeeName: string; amountPaise: number; outcome: "approved" | "declined" | "expired" | "cancelled" }[];
};

/** Bank staff (fraud desk) view. */
export type StaffStatus = "completed" | "held" | "cancelled" | "expired";
export type StaffTransfer = {
  id: string;
  ref: string;
  payeeName: string;
  accountMasked: string;
  amountPaise: number;
  createdAt: number;
  expiresAt: number;
  status: StaffStatus;
  duress: boolean;
  score: number;
  suggestStopSwitch: boolean;
  reasons: Reason[];
  resolvedBy: "guardian" | "timeout" | "stop-switch" | null;
};
export type OpsView = { balancePaise: number; stopSwitch: boolean; transfers: StaffTransfer[] };

export type AuditEntry = { n: number; ts: number; event: string; detail: string; prevHash: string; hash: string; sig: string };
export type AuditVerify = { ok: true; count: number } | { ok: false; badAt: number; count: number };

export type AppConfig = { mock: boolean; demoMode: boolean; telegram: boolean; storage: "redis" | "memory" | "browser"; botUsername: string | null };

export type LinkCode = { code: string; deepLink: string | null; expiresAt: number; replacesExisting: boolean };

export const HOLD_MINUTES = 60;
export const GUARDIAN_CHANGE_HOURS = 24;
