# Privacy: SafeHold and India's DPDP Act 2023

SafeHold reads sensitive context (calls, screen sharing, installed apps) to protect people. That only works if customers trust it. This page explains how SafeHold is designed to fit the **Digital Personal Data Protection Act, 2023** ("DPDP Act"), and how it treats normal transfers that get held by mistake.

> This is a design note by a student team, not legal advice. Section numbers refer to the DPDP Act, 2023 as we read it. Points marked ⚠ should be checked with the bank's legal team, especially against the DPDP Rules, which take effect in phases.

## Roles

| DPDP term | In SafeHold |
|---|---|
| Data Principal | The bank customer, and the guardian (whose Telegram chat id is stored) |
| Data Fiduciary | The bank. SafeHold is a feature of the bank's app and payment system. |
| Data Processor | Hosting / storage vendors acting for the bank (in this prototype: Vercel, Upstash, Telegram for message delivery) |

## 1. Explicit consent (Sections 5 and 6)

Consent under the Act must be free, specific, informed, unconditional and unambiguous, given by a clear affirmative action, and preceded by a notice that says what is collected and why.

**How SafeHold asks:**
- SafeHold is **off until the customer turns it on.** A one-screen notice (English + the customer's language) explains, in plain words, that while a payment is being made the app checks: whether you're on a long call, whether your screen is shared, and whether an app from outside the Play Store can control your phone. Only yes/no results go to the bank; no numbers, contacts or screen contents.
- Separate, specific consent for each part: (a) safety signals, (b) adding a guardian, (c) the duress PIN. No bundling, and banking still works if the customer says no.
- **Withdrawing is as easy as giving** (Section 6(4)): one switch in settings. ⚠ Proposed for production (the prototype has no "SafeHold off" switch yet): switching SafeHold *off* follows the same 24-hour delay as changing a guardian, and the guardian is told. Otherwise a scammer would simply coach the victim to switch it off. This needs legal review against the "as easy as giving consent" requirement; the customer is told about the delay up front in the notice.
- **The guardian consents too**: they link themselves by sending `/start CODE` to the bot, and the bot's first message explains what they will receive. They can stop at any time by blocking the bot.

## 2. Signals checked on the phone

The bank's SDK reads the raw signals **on the device** and turns them into flags before anything leaves the phone:

| Raw data on the phone (never sent) | What the bank receives |
|---|---|
| Call state, call duration, (possibly) whether the number is in contacts | `onCallUnknownNumber: true/false`, `callMinutes: 35` |
| Screen recording / capture state | `screenShared: true/false` |
| List of enabled accessibility services and their install sources | `sideloadedAccessibilityApp: true/false` |
| — | Play Integrity token proving the flags came from the genuine app |

Where possible, use the **Play Integrity `appAccessRiskVerdict`** instead of listing apps ourselves: Google tells the bank "an unknown app may be controlling the device" without the bank ever seeing the user's app list. (See `SIGNALS.md`.)

## 3. Only risk flags go to the bank: collecting as little as possible

**Purpose limitation and minimisation (Sections 4–6).** Signals are used for one purpose only: deciding whether to hold *this* transfer. They are not used for marketing, credit scoring or profiling.

What the prototype stores (see `lib/bank.ts`):
- the current flags (overwritten on every change, no history);
- per held transfer: the score and the **reason labels** ("On a call with an unknown number for 35 minutes"), because the guardian and the fraud desk need to see *why*;
- the guardian's Telegram chat id (to deliver alerts);
- an audit log with **masked** account numbers (`XXXX1234`). It never contains PINs, tokens, phone numbers, contacts or screen contents.

What it never stores: the scammer's phone number, call recordings, contact names, screenshots, the user's app list, location.

## 4. How long data is kept (storage limitation, Section 8(7))

Personal data should be erased once its purpose is served or consent is withdrawn, unless law requires keeping it.

| Data | In this prototype | Proposed production policy |
|---|---|---|
| Live signal flags | Overwritten on every change | Discarded once the transfer is decided |
| Sessions | 30 minutes (customer), 12 hours (guardian) | Same |
| Guardian link codes | 15 minutes, single use | Same |
| Telegram button tokens (used marker) | 3 hours | Same |
| Idempotency records | 24 hours | Same |
| Transfers + reasons | Last 60 transfers | Kept as the bank's transaction record for the period banking law requires ⚠ (RBI / PMLA retention periods apply to transaction records, not to raw signals) |
| Audit log | Until demo reset | Kept for the regulatory period, then deleted. Masked fields only |
| Guardian chat id | Until replaced | Deleted when the guardian is removed or consent is withdrawn |

## 5. Rights of the customer and guardian (Sections 11–14)

- **Access:** the customer can see every transfer, its status and reference number under "Recent transfers". The *reasons* are deliberately not shown in the app while a hold is open, because a scammer may be watching. In production, a "Why was this held?" screen would appear only *after* the hold is resolved.
- **Correction / erasure:** remove a guardian, switch SafeHold off (with the 24-hour safety delay above), delete stored reasons once the retention period ends.
- **Grievance redressal:** through the bank's existing grievance officer; the guardian can also report through the bot.
- **Security safeguards (Section 8(5)) and breach notice (Section 8(6)):** see `SECURITY.md`: encrypted transport (HSTS), hashed PINs, signed audit log, separate secrets, rate limits. A breach would be reported to the Data Protection Board and affected users as the Act requires.

## 6. Normal transfers held by mistake (false positives)

Some honest payments will look risky, e.g. a son on a long phone call with his father while paying a large hospital bill to a newly added payee. SafeHold is designed so a false positive costs **minutes, not money**:

1. **The guardian approves in one tap.** The alert shows the amount, the payee and the reasons in plain English. If it's genuine (the guardian can simply call the customer), **Approve** releases it immediately.
2. **Holds last 60 minutes at most.** If nobody decides, the transfer is cancelled automatically and the customer sees *"This transfer could not be completed. No money left your account."* The money never left the balance, so nothing has to be reversed. The customer can simply send it again later.
3. **Most transfers are never held.** A normal payment to an existing payee, without a long unknown call or screen sharing, scores 0–15 and goes through instantly. The 8 rules are additive, and a hold needs **30+ points** (e.g. two strong signals together).
4. **The thresholds can be adjusted.** `HOLD_THRESHOLD` (30) and `SEVERE_THRESHOLD` (70), and every rule's points, are constants in `lib/risk.ts`, covered by unit tests. A bank can tune them per customer segment (e.g. stricter for senior citizens) and track the false-positive rate on the fraud desk.
5. **No customer is shamed or warned on screen.** A false positive looks like a normal "processing" transfer, so there's no scary message for an honest customer either.
6. **Duress holds are different by design:** they can only be declined, because the customer themselves signalled danger. If the duress PIN was entered by accident, the customer simply signs in again with the normal PIN and repeats the transfer.

## 7. The guardian's own privacy

The guardian sees only what they need to act: amount, masked account, payee name, reasons and a countdown. Not the balance, not other transfers, not the customer's location. Guardian decisions are logged (who, when, via web or Telegram) for accountability.
