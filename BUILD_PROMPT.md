# SafeHold — final build prompt (backend + clarity pass)

You are a senior full-stack engineer and security engineer. Get SafeHold ready to submit for the HackZ'26 online screening round. Work directly in this project, run everything, and check it yourself. Don't stop at a plan or a mockup.

## 0. Context
- Hackathon: HackZ'26 (CEG Anna University; Temenos and IBM). Security must be a meaningful part of every solution. Track: FinTech, Fraud & Financial Security. The online round picks the top 20 teams. Submission is due Dec 14, 2026.
- Team: two beginners. You do the building. Anything I have to do myself, explain in plain, click-by-click steps.
- Judges mainly watch a 3-minute video, and may open the live link and the GitHub repo. Every choice should make the demo clearer and the security real.
- SafeHold in one line: a safety layer for bank transfers that spots "digital arrest" scams, where fake police or CBI officers keep a victim on a video call and make them send money. It quietly holds the transfer and asks a trusted guardian to approve or decline.

## 1. Rules you must not break
1. The stack is fixed: Next.js (App Router, TypeScript), Tailwind, Upstash Redis (with an in-memory fallback for local dev and tests), the Telegram Bot API, Vercel and Vitest. Do NOT add Supabase, Firebase, Prisma, any SQL database, an auth provider or ML. If any document mentions Supabase, RLS or "reversal logic", ignore it. SafeHold doesn't use them.
2. If the project already exists (look for lib/mockApi.ts and the pages /bank, /simulator, /guardian, /ops and /audit), build on it. Don't start over. The UI stays frozen until Phase 3. Keep the dark neon theme (#0a0f0a background, #9eff3f accent) everywhere except the customer phone screen.
3. The customer must never be able to tell that a transfer was flagged. For a risky hold AND a duress hold, the bank app shows exactly "Transfer processing" and "This usually completes within an hour." Never write "for your protection", "verification" or "flagged". Held and duress-held transfers must give the same screen, the same API response shape, the same status code and a similar response time. Send Telegram alerts with `after()` from next/server, so the alert can't make the response slower.
4. No secret may go in the code, in git or in the chat. That covers the Telegram bot token, the webhook secret, the Upstash URL and token, APP_SECRET, GUARDIAN_CODE and the Ed25519 private key. They live only in .env.local (gitignored) and in Vercel's environment variables. Commit only .env.example, with blank values. Never ask me to paste a key into the chat; tell me exactly where to put it.
5. Store money as whole paise (integers). All risk scoring happens on the server. The browser never sends a score, a risk flag, or which kind of PIN was used.
6. Keep the scope tight. If a task can't be finished and tested before the next phase, don't start it. Out of scope: Activity, Security or Profile tabs; a light theme for the whole app; switching between bank brands; a live QR demo with a judge; ML; SMS; a real bank integration.

## 2. Phase 1 — Real backend behind the existing functions (UI unchanged)
- Create lib/api.ts. It must export the same functions as lib/mockApi.ts, with the same names, arguments and return types (getMe, addPayee, sendTransfer, getHeld, decide, getAudit, setSignals, setStopSwitch, plus any other function a page uses). They call the API routes with fetch().
- Create one switch file, lib/client.ts. If NEXT_PUBLIC_MOCK_MODE is "true" it uses mockApi; otherwise it uses api. Pages import only from lib/client.ts. The whole demo must still work in mock mode, as a fallback.
- API routes. Check every input, return plain error messages and never show stack traces.
  - POST /api/session: PIN login.
    - Store the PINs as scrypt hashes (demo PINs: 1234 normal, 4321 duress) and compare them in constant time.
    - After 5 wrong attempts, lock login for 15 minutes (a counter in Redis).
    - On success, set a signed session cookie that is httpOnly, Secure and SameSite=Strict.
    - A login with the duress PIN quietly marks the session as duress on the server, so every transfer in that session becomes a duress hold.
  - GET /api/me.
  - POST /api/payees.
  - POST /api/transfers, with an idempotency key so a double tap doesn't send twice.
  - POST /api/stop-switch.
  - POST /api/signals, enabled only when DEMO_MODE=true. In production, the bank's device SDK would sign these signals; say so in the docs.
  - POST /api/guardian/decide. It needs a guardian session, created by entering GUARDIAN_CODE once. This is separate from the customer session, so a customer can never approve their own hold.
  - POST /api/telegram/webhook.
  - GET /api/audit and GET /api/audit/verify.
  - POST /api/demo/tamper and POST /api/demo/reset, enabled only when DEMO_MODE=true.
  - With DEMO_MODE on, /ops and /audit can be viewed without logging in, labelled "Bank staff view (open for the demo)".
- Risk engine: keep the rules in lib/risk.ts exactly as they are.
  - Call with an unknown number for more than 20 minutes: +30
  - Screen being shared: +25
  - Sideloaded app with accessibility access: +25
  - Payee added less than 10 minutes ago: +20
  - Amount is more than 50% of the balance: +15
  - Scam words in the note: +20
  - 3 or more transfers just under ₹50,000 within 24 hours: +20
  - No device signals received: +15 (fail closed)
  - A score of 30 or more holds the transfer for the guardian. A score of 70 or more also suggests the Stop Switch. The duress PIN gives DURESS_HOLD, which the guardian can only decline, never approve.
- A hold is cancelled automatically after 60 minutes. Check for this on every read; a Vercel cron job is optional. Held money never leaves the balance.
- Stop Switch: turning it on blocks all new transfers and cancels pending holds. Turning it off sends the guardian a Telegram notice, because a scammer may coach the victim to switch it off.
- Every transfer (sent, held or duress) gets a reference number in the same format, shown the same way. If the scammer demands a "UTR" as proof of payment, the victim can show one and nothing looks different. When a hold is declined or expires, the customer sees: "This transfer could not be completed. No money left your account."
- Changing the guardian takes 24 hours to come into effect, and the current guardian is told on Telegram straight away. This stops a scammer coaching the victim to swap in a new guardian.
- Audit log:
  - Append-only. Each entry is {n, ts, event, detail, prevHash, hash, sig}, where hash = SHA-256(prevHash + the entry in canonical form) and sig = Ed25519 signature of hash.
  - The verify endpoint checks the chain and every signature, and returns {ok: true} or {ok: false, badAt}.
  - Mask account numbers (XXXX1234). Never log PINs or tokens.
- Security headers: CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy and Permissions-Policy. Add rate limits on login, transfers and guardian decisions.

## 3. Phase 2 — Telegram and deploy
- Telegram alerts use inline keyboard buttons (callback_data), NOT plain links. Telegram opens links to build previews, which could trigger an approve or decline link by itself. The callback_data must be 64 bytes or less: put in a short HMAC token that works only once and is tied to the transfer ID, the action, the amount and an expiry time. Reject tokens that are reused, expired or altered.
- Webhook: check the X-Telegram-Bot-Api-Secret-Token header, and accept button presses only from the registered guardian chat. After a decision, edit the message to show the outcome and remove the buttons.
- A normal hold message shows the amount, the masked payee, the reasons in plain English, and [Approve] and [Decline] buttons.
- A duress message starts "🚨 Possible digital arrest in progress", lists the reasons, has only a [Decline] button, and adds "Report at cybercrime.gov.in or call 1930".
- Add a one-time /api/telegram/setup route, protected by APP_SECRET, that registers the webhook. Add a /start handler that links the guardian's chat using a link code.
- Give me step-by-step instructions for each of these:
  1. Create the bot with @BotFather.
  2. Create a free Upstash Redis database.
  3. Generate APP_SECRET and the Ed25519 key (give me the exact command).
  4. Deploy to Vercel.
  5. Add the environment variables.
  6. Run the setup route.
  7. Link the guardian chat.
  Then I'll test it on my phone.

## 4. Phase 3 — Make the demo clear (40 minutes at most)
Goal: someone seeing the demo for the first time understands the duress moment within 5 seconds.
1. Add a /demo page called "Live demo". This is the main shot for the video. It shows the customer phone and the guardian phone side by side, labelled "What the scammer sees" and "What the guardian sees", with compact scenario controls above them. The guardian panel uses the same guardian session (enter GUARDIAN_CODE once). On the landing page, make "Watch the live demo" the main button.
2. Rename "Simulator" to "Scam scenario". Move it to /scenario and redirect /simulator there. Subtitle: "Stands in for the bank's Android safety SDK."
3. Put the demo PINs in a caption outside the phone frame, never inside the bank app: "Demo PINs: 1234 = normal · 4321 = under pressure".
4. Add one line to the landing page: "Digital arrest: scammers pose as police or CBI on a video call, keep you on screen for hours, and make you transfer your savings."
5. Restyle the customer phone screen only, as a plain, calm app for a made-up bank called "SafeBank": light neutral background, deep navy, muted green and amber. Everything else keeps the dark neon look, which is SafeHold's own. The bank's home screen shows the balance, Send money (the main button), Payees, the Stop Switch, a small "Protection on" label, and the 3 most recent transfers.
6. From accessibility guidelines, add only these:
   - Every status has a text label and an icon, never colour alone (Sent / Processing / Cancelled / Expired).
   - Tap targets are at least 44px.
   - Colour contrast meets WCAG AA.
   - Keyboard focus is visible.
   - Pages have loading, empty and error states.
Keep the held-transfer wording from rule 3 exactly.

## 5. Phase 4 — Check everything yourself
- Write Vitest tests for each of these:
  - every risk rule
  - held and duress responses are identical
  - a duress hold can't be approved
  - a customer session can't call guardian decide
  - an HMAC token that is reused, expired or altered is rejected
  - a webhook call without the secret header is rejected
  - the PIN lockout
  - the Stop Switch
  - the 60-minute expiry
  - the 24-hour wait for a guardian change
  - audit chain and signature checks, including catching tampering
  - a repeated transfer request is sent only once
- `npm run build` finishes with no errors. Run `npm audit` and fix anything high or critical.
- Open the app in a real browser and click through the whole demo:
  1. Turn the scenario on (35-minute unknown call, screen shared).
  2. Add the payee "Mr. Sharma (CBI officer)".
  3. Send ₹4,80,000 with the note "RBI verification". The bank shows "Transfer processing" and the balance doesn't change.
  4. The guardian gets the alert with the reasons. Decline it; the customer sees "could not be completed".
  5. Repeat with PIN 4321. The customer screen is identical, and the guardian gets the red duress alert with Decline only.
  6. On the audit page, "Chain intact" turns into "Tampered at entry #N" after "Simulate insider edit".
  7. With the Stop Switch on, a transfer is blocked.
  Take a screenshot of every page and fix anything broken or ugly.
- Scan for secrets before every push (gitleaks if available, otherwise search the code for tokens and keys). Confirm every .env file is gitignored. Check the security headers on the deployed site.
- Run the app once with NEXT_PUBLIC_MOCK_MODE=true and confirm the fallback still works.

## 6. Phase 5 — Documents for the submission
- README.md:
  - what SafeHold is
  - the live link
  - demo steps and PINs
  - an architecture diagram in Mermaid
  - how to run it locally
  - the environment variable names (no values)
  - how keys are handled
  - a "Real vs simulated" table
- docs/SECURITY.md: the threat model. List each attack with the SafeHold control that stops it:
  - a scammer watching the screen
  - a scammer coaching the victim (swapping the guardian, turning off the Stop Switch)
  - a stolen phone
  - an insider editing the logs
  - forged or replayed Telegram button presses
  - brute-forcing the PIN
  - leaked keys
- docs/SIGNALS.md: for each simulated signal, the real Android feature a bank SDK would use: call state, screen-recording detection (added in Android 15), enabled accessibility services and the app's install source, and Play Integrity. Check these against the official Android documentation and mark anything uncertain.
- docs/PRIVACY.md: India's DPDP Act 2023 (explicit consent, signals checked on the phone, only risk flags sent to the bank, collecting as little data as possible, how long data is kept). Also cover how normal transfers held by mistake are handled: the guardian approves in one tap, holds last 60 minutes at most, and the thresholds can be adjusted.
- docs/DECK_NOTES.md: content for each slide of a 10–12 slide deck.
- docs/VIDEO_SCRIPT.md: a 3-minute script built around the /demo split screen.

## 7. Done means
- The live Vercel link works.
- A real Telegram alert reaches the guardian's phone, and its buttons work.
- The duress flow looks exactly the same as a normal hold on the customer screen.
- Tampering with the audit log turns it red.
- All tests pass and the build is clean.
- There are no secrets in the repo.
- The mock fallback works.
- README and docs are written.

When you finish, give me: the live link, what you checked, anything left undone, and the exact steps I still need to do.
