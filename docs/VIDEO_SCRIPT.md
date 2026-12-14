# 3-minute video script

**Setup before recording**
- Browser at **1280×800** or larger, zoom 100%, bookmarks bar hidden, other tabs closed.
- Open the live site's `/demo`. Click **Reset demo** (top right).
- Sign the guardian panel in with `GUARDIAN_CODE` *before* you start recording, so the code never appears on video.
- Have your phone ready with the Telegram bot chat open (the linked guardian). Record the phone with a second camera or screen-mirror, or just hold it up to a webcam for 3 seconds.
- Record with OBS or the Windows Game Bar (Win + Alt + R). Speak slowly; 3 minutes is about 400 words.

Timings are a guide. **[SCREEN]** = what's on screen. **VO** = what you say.

---

### 0:00–0:20 · The hook
**[SCREEN]** Landing page, then click **▶ Watch the live demo**.

**VO:** "Imagine a call from someone in a police uniform. They say you're under *digital arrest*. They keep you on video for hours, share your screen, and tell you to move your savings to a 'safe account' for verification. You're the one pressing Pay. So every bank check passes. This is SafeHold."

### 0:20–0:40 · The two phones
**[SCREEN]** /demo. Point the mouse at each heading.

**VO:** "On the left is what the scammer sees: the victim's banking app. On the right is what the victim's trusted guardian sees. Above them, we simulate what the bank's Android safety SDK would detect."

**[SCREEN]** Click **▶ Turn on: 35-min unknown call + screen shared**.

**VO:** "The victim has been on a call with an unknown number for 35 minutes, and their screen is being shared."

### 0:40–1:15 · The scam transfer
**[SCREEN]** Sign in with **1234**. Payees → add `Mr. Sharma (CBI officer)`, `99887766554433`. Back → Send money → ₹4,80,000, note `RBI verification` → Continue → PIN 1234.

> Tip: to save time, add the payee before recording and cut straight to "Send money". The payee still counts as new for 10 minutes.

**VO:** "The scammer makes her add 'Mr. Sharma from the CBI' and send four lakh eighty thousand rupees, with the note 'RBI verification'."

**[SCREEN]** Left shows **Transfer processing**. Pause one second on it.

**VO:** "Look at the left. Just 'Transfer processing. This usually completes within an hour.' And a normal reference number, so if the scammer demands proof, she has one. No warning for the scammer to argue with. But the money hasn't moved."

### 1:15–1:45 · The guardian decides
**[SCREEN]** Right phone: the alert with five reasons. Then cut to the real phone: the Telegram message with the same reasons and buttons.

**VO:** "At the same moment, her son gets this, on the screen and on Telegram: the amount, the payee, and every reason in plain English. A long call with an unknown number, a shared screen, a brand-new payee, more than half her balance, and the word 'RBI' in the note. He calls her and taps Decline."

**[SCREEN]** Tap **Decline** on Telegram (or on the right phone). Show the Telegram message update with buttons gone, then the left phone: **"This transfer could not be completed. No money left your account."**

**VO:** "The scammer sees an ordinary failed transfer. Nothing left the account."

### 1:45–2:20 · The duress PIN
**[SCREEN]** Done → Sign out → sign in with **4321** → send the same transfer.

**VO:** "Now suppose she *knows* it's a scam but is too scared to say so. She signs in with her secret duress PIN."

**[SCREEN]** Left: the identical "Transfer processing". Right: red **🚨 Possible digital arrest in progress**, Decline only, 1930.

**VO:** "To the scammer, it looks exactly the same: same screen, same response, even the same timing. Our tests check that. But her guardian sees a red alert: possible digital arrest in progress, with only a Decline button. A duress hold can never be approved, and the 1930 cybercrime helpline is right there."

### 2:20–2:45 · Security is built in
**[SCREEN]** Stop Switch on → Send money greyed out. Then open **/audit** → "Chain intact" → click **Simulate insider edit** → "Tampered at entry #N".

**VO:** "One tap on the Stop Switch blocks every transfer. If a scammer coaches her to turn it off, or to swap her guardian, the guardian is warned, and a new guardian only takes effect after 24 hours. Every event is hash-chained and signed with Ed25519. If someone inside the bank edits a record, the log turns red at exactly that entry."

### 2:45–3:00 · Close
**[SCREEN]** Back to /demo split screen, or the README's "Real vs simulated" table, then the title card with the live link and GitHub URL.

**VO:** "PINs are hashed and locked after five tries. Telegram buttons are single-use signed tokens. No secret is in our code. And signals stay on the phone; only risk flags reach the bank. Scammers can watch the victim's screen. They can't watch the guardian's. This is SafeHold."

---

## Checklist after recording
- [ ] Under 3:00 (trim pauses rather than speeding up the voice).
- [ ] The guardian code, bot token, Vercel dashboard and `.env.local` never appear on screen.
- [ ] The left phone is readable at 720p (zoom in during editing if needed).
- [ ] Add captions (YouTube auto-captions, then fix the words "SafeHold", "CBI", "Ed25519").
- [ ] End card: live link + GitHub link.
