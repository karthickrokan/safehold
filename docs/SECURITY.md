# SafeHold threat model

SafeHold's attacker is unusual: in a digital-arrest scam, **the person holding the phone is the real customer, with the real PIN and the real device.** Device binding, OTPs and passwords all pass. The attacker controls the *customer's decisions* (by fear, on a video call) and often watches the *customer's screen*. So SafeHold assumes:

- the scammer can see everything on the customer's screen, and can tell the customer what to tap;
- the scammer cannot see the guardian's phone, the bank's server or the bank's staff tools;
- an insider at the bank may try to change records afterwards;
- anything sent over the internet can be replayed, forged or brute-forced unless it's protected.

Every control below is implemented in this repo and covered by a test in `tests/` unless marked *production note*.

## Summary

| # | Attack | SafeHold control | Where | Test |
|---|---|---|---|---|
| 1 | Scammer watching the screen | Silent hold: held and duress-held transfers look identical to the customer ("Transfer processing", same reference format, same response) | `lib/bank.ts` `customerView`, `sendTransfer`; `components/BankPhone.tsx` | `held and duress-held transfers give identical responses…` |
| 2a | Coaching: swap the guardian | New guardian waits 24 h; current guardian warned on Telegram at once; link codes single-use, 15-min expiry | `linkGuardianChat`, `createLinkCode` | `guardian change waits 24 hours`, `link codes work once` |
| 2b | Coaching: turn off the Stop Switch | Turning it off alerts the guardian; turning it on cancels holds and blocks all transfers on the server | `setStopSwitch` | `Stop Switch` |
| 2c | Coaching: "approve it yourself" | Guardian decisions need a separate guardian session; a customer session is rejected; duress holds can't be approved by anyone | `app/api/guardian/decide`, `decide` | `a customer session can't call guardian decide`, `a duress hold can never be approved` |
| 3 | Stolen / unlocked phone | PIN needed to sign in and again to confirm each transfer; 30-min server sessions; signed httpOnly cookies; risk scoring still applies; Stop Switch | `lib/session.ts`, `app/api/session` | `session and PIN` tests |
| 4 | Insider edits the logs | Append-only, SHA-256 hash chain + Ed25519 signature per entry; server re-verifies chain and every signature | `lib/audit.ts` | `audit log` tests |
| 5 | Forged / replayed Telegram button presses | Inline buttons (not links) with HMAC tokens bound to transfer, action, amount and expiry; single use; webhook secret header; only the registered guardian chat | `lib/tokens.ts`, `app/api/telegram/webhook` | `Telegram button tokens`, `Telegram webhook` |
| 6 | Brute-forcing the PIN (or guardian code) | scrypt-hashed PINs, constant-time compare, 5 wrong PINs → 15-min lock; IP rate limits on login, transfers, decisions; guardian code: 5 wrong → 15-min block | `lib/ratelimit.ts`, `lib/crypto.ts` | `locks sign-in for 15 minutes after 5 wrong PINs` |
| 7 | Leaked keys | No secrets in code or git; separate keys per purpose; server refuses to run without them; bot token server-only; rotation steps | `lib/env.ts`, `.gitignore`, README | secret scan before every push |

---

## 1. A scammer watching the screen

**Attack.** The scammer shares the victim's screen (or watches over a video call). If the app shows "⚠️ This looks like a scam, transfer blocked", the scammer says "that's the bank's fraud team, they're part of it, try again with a smaller amount / another bank / cash". The warning backfires.

**Controls.**
- A risky transfer and a duress transfer both return **HTTP 200** with exactly `{ok, outcome: "processing", transferId, ref}`, the same keys, values and status as each other. The screen says only *"Transfer processing / This usually completes within an hour."* The words "flagged", "verification" and "for your protection" never appear.
- The customer API (`/api/me`) never returns a score, reasons, a duress marker or a "held" status. Held transfers appear as `processing`. The test checks the JSON doesn't contain `duress|score|reason|flag|verification|protection`.
- Every transfer (sent, held, duress) gets a **12-digit reference number** in the same format. If the scammer demands a "UTR" as proof, the victim can show one.
- **Timing:** both kinds of hold run the same code path. The Telegram alert is sent with `after()` from `next/server`, *after* the response, so a slow Telegram call can't make a held transfer slower than a sent one. Both PIN hashes are always checked, so the duress PIN can't be detected by timing.
- **Duress PIN.** The victim can signal "I'm being coerced" without the scammer seeing anything. Signing in with `4321` silently marks the *server-side* session as duress (the cookie holds only a random id + HMAC), so every transfer in that session becomes a duress hold.
- Held money never leaves the balance, so the balance doesn't reveal the hold either.

**Residual risk.** A scammer who waits more than an hour sees "could not be completed". By then the guardian has called the victim, and the scammer has lost the money window. That's the point.

## 2. A scammer coaching the victim

The victim will do whatever they're told, including changing settings. So every setting that weakens protection is **slow or loud**.

- **Swapping the guardian (2a).** The first guardian links instantly. Any later change becomes *pending for 24 hours*, and the **current** guardian immediately gets a Telegram warning: "someone asked to replace you… scammers often coach victims to swap their guardian." Scam calls rarely last 24 hours; the current guardian gets a full day to call. Link codes are 8 characters from a 32-symbol alphabet, single use, and expire in 15 minutes.
- **Turning off the Stop Switch (2b).** Turning it *on* is instant and cancels all pending holds (fail safe). Turning it *off* works, but sends the guardian "⚠️ the Stop Switch was just turned OFF… call them on a number you trust."
- **"Just approve it from your own phone" (2c).** Approving needs a guardian session (`GUARDIAN_CODE`) or the guardian's registered Telegram chat. `/api/guardian/decide` rejects a customer cookie with 401, even if its value is copied into the guardian cookie name, because sessions are role-bound on the server. A duress hold can only ever be declined; any approve attempt is refused and logged as `DURESS_APPROVE_BLOCKED`.
- **"Turn off the signals."** If the phone sends no safety signals at all, that alone adds +15 (fail closed).

*Production note:* the guardian code would be replaced by the guardian's own bank login or a verified phone number; the 24-hour wait would also cover removing a guardian.

## 3. A stolen phone

- A PIN is needed to sign in **and** to confirm every transfer. PINs are stored only as salted **scrypt** hashes and compared in constant time.
- Sessions live on the server (Redis, 30-minute expiry). The cookie is `httpOnly; Secure; SameSite=Strict` and contains only `id.HMAC(id)`. It can't be forged or edited, and JavaScript can't read it.
- **Reset demo** rotates a session epoch, which signs every customer out.
- A thief still faces the same risk engine (new payee, large share of balance…), and the real owner or guardian can turn on the Stop Switch.
- Double-tap or replayed transfer requests are de-duplicated by an **idempotency key**, checked again under a lock, so a request is executed at most once.

## 4. An insider editing the logs

- Each entry is `{n, ts, event, detail, prevHash, hash, sig}`, where `hash = SHA-256(prevHash + canonical(n, ts, event, detail))` and `sig = Ed25519(hash)`.
- Entries are only ever appended (Redis `RPUSH`). `GET /api/audit/verify` recomputes every hash link and checks every signature, and returns `{ok: true}` or `{ok: false, badAt: n}`.
- An insider with database access who edits a row breaks the hash. If they also recompute the hash, the **signature** fails, because they don't have the private key (it lives only in the server's environment). The test forges a signature on an otherwise valid chain and is caught.
- The demo's **Simulate insider edit** changes an amount in the database directly, without re-signing, and the page turns red at that entry.
- Logs mask account numbers (`XXXX1234`) and never contain PINs, tokens or codes. A scrub step masks any long digit run except labelled reference numbers.

*Production note:* keep the signing key in an HSM/KMS, publish the public key, and periodically anchor the latest hash somewhere the insider can't reach (a regulator, a second bank, a transparency log), so deleting the *tail* of the log is also detectable.

## 5. Forged or replayed Telegram button presses

- **Buttons, not links.** Telegram fetches links to build previews, which could "click" an approve link on its own. SafeHold uses inline keyboard buttons (`callback_data`), which are only sent when a human taps them.
- **Token** (≤ 64 bytes): `<a|d><transferId>.<expiry>.<HMAC-SHA256(action|transferId|amountPaise|expiry) truncated to 128 bits>`. Changing the action, the transfer, the amount or the expiry breaks the MAC. Expired tokens are rejected. A token is **burned** in Redis on first use (`SET NX`), so replays get "This button was already used." The approve and decline tokens are different, and once either is used the hold is resolved, so the other is useless.
- **Webhook authentication:** Telegram sends the `X-Telegram-Bot-Api-Secret-Token` header we registered; anything without it (or with a wrong value) gets 401. The comparison is constant-time.
- **Only the guardian:** presses from any chat other than the registered guardian chat are refused ("Only the registered guardian can decide."). `/start` linking works only in private chats.
- After a decision, the message is **edited** to show the outcome and the buttons are removed.

## 6. Brute-forcing the PIN

- 4-digit PINs give 10,000 options, so attempts must be capped. **5 wrong PINs** (at sign-in or transfer confirmation) **lock the account for 15 minutes**, even for the correct PIN. The counter is in Redis, so it holds across servers.
- Rate limits (in Redis): sign-in 10/min per IP; guardian code 10/min per IP plus a 5-wrong-codes 15-minute block; payees, transfers 10/min per session; guardian decisions 20/min per session; Stop Switch 20/min per session; setup 5 per 15 min per IP.
- scrypt makes offline guessing slow even if the hashes leak.
- Errors are plain text ("Wrong PIN. 3 tries left."); stack traces are never returned.

## 7. Leaked keys

- **Nothing secret is in the repo.** `.env.local` is gitignored, only `.env.example` (blank values) is committed, and a secret scan runs before every push.
- **Separate keys:** `APP_SECRET` (cookies + button HMACs, each with its own derived sub-key), `AUDIT_SIGNING_KEY` (audit signatures), `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_BOT_TOKEN`, `GUARDIAN_CODE`, and the Upstash credentials. Leaking one doesn't reveal the others.
- **Fail closed:** if a required secret is missing, the API answers "Server is not configured yet" instead of running with a default.
- The bot token is used only in server-side `fetch` calls and is never logged or sent to the browser. `/setup` takes `APP_SECRET` in a POST body, never a URL.
- **If a key leaks:** generate a new one (README Step 3), replace it in Vercel, redeploy. For the bot token, use @BotFather `/revoke`, then re-run `/setup`.

## Web-platform hardening

- **Headers** (all routes): `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `connect-src 'self'`), `Strict-Transport-Security` (2 years, preload), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, mic, location, payment off), `Cross-Origin-Opener-Policy: same-origin`. The `X-Powered-By` header is removed.
- **CSRF:** `SameSite=Strict` cookies, plus every browser POST must be JSON (an HTML form can't send it) and, if an `Origin` header is present, it must be this site.
- **Input checks:** amounts must be whole paise between 1 and ₹10 crore; account numbers 6–18 digits; notes ≤ 60 characters with control characters stripped; bodies ≤ 4 KB. **The browser never sends a score, a risk flag or which PIN was used.** Extra fields such as `score` or `duress` are ignored (tested).
- **Demo-only endpoints** (`/api/signals`, `/api/demo/*`) return 404 unless `DEMO_MODE=true`; `/ops` and `/audit` APIs return 403 without it.

## Known limits (honest list)

- One shared demo account; anyone with the live link can use it. That's intentional for judging.
- Phone signals come from an open demo endpoint. In production they would come from the bank's SDK with Play Integrity attestation (see `SIGNALS.md`).
- `'unsafe-inline'` is allowed for scripts because Next.js hydration needs it; a nonce-based CSP is the next step.
- The guardian web sign-in uses one shared code; production would use the guardian's own identity.
