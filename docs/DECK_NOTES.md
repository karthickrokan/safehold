# Deck notes (11 slides)

Style: SafeHold's dark neon look (#0a0f0a background, #9eff3f accent). One idea per slide, big text, a screenshot wherever possible. Screenshots come from `/demo` at 1280×800.

> **Numbers:** we haven't put any statistics in these notes, because we couldn't verify them tonight. Add **one** sourced figure on slide 2 (e.g. from a PIB press release, the Ministry of Home Affairs / I4C, or RBI's annual report on frauds) and write the source in small text under it. Judges trust one sourced number more than five unsourced ones.

---

### 1. Title
- **SafeHold**: *Every scam ends with a transfer.*
- Subtitle: A safety layer that knows when the person pressing Pay isn't the one really deciding.
- Team name · HackZ'26 · FinTech, Fraud & Financial Security
- Visual: the /demo split screen, scammer phone left, red guardian alert right.

### 2. The problem: digital arrest
- "Scammers pose as police or CBI on a video call, keep you on screen for hours, and make you transfer your savings."
- [One sourced statistic here]
- Visual: a simple timeline: *video call starts → "you're under digital arrest" → screen shared → "verify your savings" → transfer.*
- Speaker note: this is a real, widely reported scam in India; the government's own advice is "there is no such thing as digital arrest".

### 3. Why today's defences fail
- The victim is the real customer: **right phone, right PIN, right OTP.** Every check passes.
- On-screen warnings backfire: **the scammer is watching the screen** and says "ignore that, it's part of the investigation".
- Blocking outright makes the scammer escalate (another bank, cash, gold).
- Key line: *We don't need a smarter warning. We need a warning the scammer can't see.*

### 4. Our idea in one picture
- Three boxes: **Spot** (phone + payment signals) → **Hold quietly** (scammer sees "processing") → **Ask someone you trust** (guardian approves or declines).
- Visual: the architecture diagram from the README (simplified).

### 5. Spot: the risk engine
- Table of the 8 rules with points (call > 20 min +30, screen shared +25, sideloaded control app +25, new payee +20, > 50% of balance +15, scam words +20, splitting under ₹50,000 +20, no signals +15).
- 30+ = hold for guardian; 70+ = also suggest the Stop Switch.
- Every rule is on the server and unit-tested; explainable to a regulator (no black-box ML).

### 6. Hold quietly: what the scammer sees
- Screenshot: SafeBank "Transfer processing / This usually completes within an hour." + reference number.
- Same screen, same API response, same timing for a risky hold *and* a duress hold (tested).
- Money never leaves the balance. Auto-cancelled after 60 minutes: *"No money left your account."*

### 7. The duress PIN
- PIN **4321** looks exactly like 1234 to the scammer.
- The guardian gets: **🚨 Possible digital arrest in progress**, Decline only, "Report at cybercrime.gov.in or call 1930".
- A duress hold can never be approved, by anyone.
- Visual: two identical customer screens, two very different guardian alerts.

### 8. The guardian & the Stop Switch
- Real Telegram alert (screenshot from your phone) with Approve / Decline buttons; after a tap, the message updates and the buttons disappear.
- Stop Switch: one tap blocks every transfer. Turning it *off* alerts the guardian.
- Changing the guardian takes 24 hours, and the current guardian is told at once.
- Line: *Every setting a scammer would coach the victim to change is slow or loud.*

### 9. Security is the product (threat model)
- Table: attack → control (from `docs/SECURITY.md`): screen watcher → silent hold; coaching → 24 h guardian change + Stop Switch alert; stolen phone → scrypt PIN + lockout; insider → hash-chained Ed25519 audit log; forged button presses → single-use HMAC tokens + webhook secret + guardian-chat check; brute force → 5 tries / 15-min lock; leaked keys → env-only, separate keys, fail closed.
- Visual: the audit page turning red, "Tampered at entry #N".

### 10. Privacy & false positives
- DPDP Act 2023: explicit opt-in consent, signals checked **on the phone**, only yes/no flags sent, short retention.
- False positive = a short delay, not a loss: one-tap approve, 60-minute maximum, adjustable thresholds.
- Real vs simulated table (from README): honest about what a bank SDK would replace.

### 11. What's next + ask
- Pilot path: bank SDK with Play Integrity `appAccessRiskVerdict` (detects screen-capturing / controlling apps), plug into UPI / IMPS as a delayed-debit hold, guardian via the bank's own app.
- Built and tested: live demo link, GitHub repo, 47 automated tests.
- QR code to the live `/demo`.
- Closing line: *Scammers can watch the victim's screen. They can't watch the guardian's.*

---

**Optional 12th slide (backup for Q&A):** the full security headers list, rate limits, and the Play Integrity verdict fields from `docs/SIGNALS.md`.
