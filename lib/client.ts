/**
 * The one switch. Pages import only from here.
 * NEXT_PUBLIC_MOCK_MODE=true → offline mock (localStorage). Otherwise → the real backend.
 */
import * as api from "./api";
import * as mock from "./mockApi";

// Compile-time proof that both implementations expose exactly the same functions and types.
const checkSame: typeof api = mock;
void checkSame;

export const MOCK_MODE = process.env.NEXT_PUBLIC_MOCK_MODE === "true";
const impl: typeof api = MOCK_MODE ? mock : api;

export const {
  getConfig, login, logout, getMe, addPayee, sendTransfer, setStopSwitch, createGuardianLink,
  guardianLogin, guardianLogout, getHeld, decide, getOps, getAudit, verifyAudit, tamperAudit, resetDemo, getSignals, setSignals,
} = impl;
