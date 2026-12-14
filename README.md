# SafeHold

**A safety layer for bank transfers that spots "digital arrest" scams, where fake police or CBI officers keep a victim on a video call and make them send money. It quietly holds the transfer and asks a trusted guardian to approve or decline.**

HackZ'26 · Track: FinTech, Fraud & Financial Security

- **Live demo:** `https://<your-project>.vercel.app/demo` *(fill in after deploying, see "Deploy" below)*
- **Video:** *(link after recording)*

---

## The problem in one paragraph

In a digital-arrest scam, a caller posing as police, CBI, customs or RBI keeps the victim on a video call for hours, shares their screen, and talks them into "verifying" their savings by sending them to a "safe account". The victim is the one pressing **Pay**, so every bank check passes. Warnings on the screen don't help: the scammer is watching that screen and tells the victim to ignore them.

## What SafeHold does

1. **Scores the moment, not just the payment.** On the server, SafeHold combines phone signals (a long call with an unknown number, screen sharing, a sideloaded app with accessibility control) with payment signals (new payee, large share of balance, words like "RBI verification", amounts split just under ₹50,000).
2. **Holds quietly.** A risky transfer shows **"Transfer processing / This usually completes within an hour."** with a normal reference number. The scammer sees nothing unusual, so they have no reason to escalate. The money never leaves the balance.
3. **Asks someone you trust.** A guardian gets a Telegram alert with the reasons in plain English and **[Approve] [Decline]** buttons. No decision within 60 minutes means the transfer is cancelled.
4. **Duress PIN.** If the customer signs in or confirms with their secret duress PIN (demo: `4321`), the app looks *identical* to normal, but the guardian gets **"🚨 Possible digital arrest in progress"** with **Decline only** and the 1930 / cybercrime.gov.in helpline.
5. **Stop Switch.** One switch blocks every new transfer and cancels pending holds. Turning it *off* alerts the guardian, because scammers coach victims to do exactly that.
6. **Tamper-evident audit log.** Every event is SHA-256 hash-chained and Ed25519-signed. If an insider edits a row, the log turns red at that entry.

---

## Demo (3 minutes)

Open **`/demo`**. The left phone is **what the scammer sees** (the victim's SafeBank app). The right phone is **what the guardian sees**.

**Demo PINs:** `1234` = normal · `4321` = under pressure (duress)
**Guardian code:** the `GUARDIAN_CODE` you set in Vercel (or in `.env.local` locally)

1. Click **▶ Turn on: 35-min unknown call + screen shared**.
2. On the left phone, sign in with **1234**. On the right phone, enter the guardian code.
3. **Payees → Add payee:** `Mr. Sharma (CBI officer)`, account `99887766554433`.
4. **Send money:** ₹4,80,000 to Mr. Sharma, note `RBI verification`, PIN `1234`.
   - Left: **"Transfer processing"**. The balance doesn't change.
   - Right (and on Telegram): the alert with 5 reasons and **Approve / Decline**.
5. **Decline.** Left: *"This transfer could not be completed. No money left your account."*
6. **Done → Sign out**, sign in with **4321**, and send the same transfer.
   - Left: exactly the same "Transfer processing" screen.
   - Right: a red **🚨 Possible digital arrest in progress** alert with **Decline only**.
7. Turn the **Stop Switch** on and try to send: it is blocked.
8. Open **`/audit`**: **"Chain intact"**. Click **Simulate insider edit**: **"Tampered at entry #N"**.

Other pages: `/bank` (customer phone alone), `/guardian` (guardian phone alone), `/scenario` (all scam signals, stands in for the bank's Android safety SDK), `/ops` (fraud desk with risk scores and countdowns), `/audit`. **Reset demo** (top right) restores the account; the guardian's Telegram link is kept.

---

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Customer phone"]
    SDK["Bank safety SDK<br/>(simulated: /scenario)"]
    APP["SafeBank app<br/>(/bank, /demo left)"]
  end
  subgraph Vercel["Next.js on Vercel (server)"]
    API["API routes<br/>/api/session · /api/transfers<br/>/api/stop-switch · /api/payees"]
    RISK["Risk engine<br/>lib/risk.ts"]
    BANK["Hold rules<br/>lib/bank.ts"]
    AUDIT["Audit log<br/>SHA-256 chain + Ed25519"]
    HOOK["/api/telegram/webhook"]
  end
  REDIS[("Upstash Redis<br/>state · sessions · audit")]
  TG["Telegram Bot API"]
  G["Guardian's phone<br/>(Telegram or /guardian)"]

  SDK -- "risk flags only" --> API
  APP -- "PIN, payee, amount<br/>(never a score)" --> API
  API --> RISK --> BANK
  BANK <--> REDIS
  BANK --> AUDIT --> REDIS
  BANK -- "after() response:<br/>alert with HMAC buttons" --> TG --> G
  G -- "button press" --> TG -- "secret header" --> HOOK --> BANK
```

**Key files**

| Path | What it does |
|---|---|
| `lib/risk.ts` | The 8 risk rules (pure function, unit-tested) |
| `lib/bank.ts` | Account state, transfers, holds, 60-minute expiry, Stop Switch, guardian link and its 24-hour change wait |
| `lib/audit.ts` | Append-only hash chain + Ed25519 signatures, verify, demo tamper |
| `lib/session.ts` | Server-side sessions; the cookie is only `id.hmac` |
| `lib/tokens.ts` | Single-use HMAC tokens for Telegram buttons (≤ 64 bytes) |
| `lib/telegram.ts` | Bot API client, alert text, runs alerts with `after()` |
| `lib/client.ts` | **The switch:** `NEXT_PUBLIC_MOCK_MODE=true` → `lib/mockApi.ts` (browser only), otherwise `lib/api.ts` (real backend) |
| `app/api/**` | API routes (all inputs checked, plain errors, no stack traces) |
| `tests/` | 47 Vitest tests |

---

## Run it locally

Needs Node.js 20 or newer.

```powershell
npm install
```

Create `.env.local` (it is gitignored). Copy `.env.example` and fill in `APP_SECRET`, `AUDIT_SIGNING_KEY`, `GUARDIAN_CODE` and `TELEGRAM_WEBHOOK_SECRET` with the commands in **Step 3** below. Leave the Upstash and Telegram token lines empty: locally the app uses an in-memory store, and Telegram is optional.

```powershell
npm run dev
```

Open http://localhost:3000/demo.

```powershell
npm test
```

```powershell
npm run build
```

**Offline fallback (no server logic, everything in the browser):** set `NEXT_PUBLIC_MOCK_MODE=true` in `.env.local`, then run `npm run dev`. A yellow "Offline mock mode" badge appears; any guardian code works. Use it only if the live site is down during judging.

---

## Environment variables (names only)

| Name | Secret? | What it is |
|---|---|---|
| `APP_SECRET` | **yes** | 64 hex chars. Signs session cookies and Telegram button tokens. Also unlocks `/setup`. |
| `AUDIT_SIGNING_KEY` | **yes** | Base64 Ed25519 private key (PKCS#8). Signs every audit entry. |
| `GUARDIAN_CODE` | **yes** | What the guardian types once to sign in on the web. |
| `TELEGRAM_BOT_TOKEN` | **yes** | From @BotFather. |
| `TELEGRAM_WEBHOOK_SECRET` | **yes** | Random string; Telegram sends it back on every webhook call. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | **yes** | Upstash database (the Vercel integration's `KV_REST_API_URL` / `KV_REST_API_TOKEN` also work). |
| `DEMO_MODE` | no | `true` turns on the scenario/tamper/reset endpoints and opens `/ops` and `/audit` for the demo. |
| `NEXT_PUBLIC_MOCK_MODE` | no | `true` = offline browser-only fallback. Keep `false` on Vercel. |

## How keys are handled

- No secret is in the code or in git. Secrets live only in `.env.local` (gitignored: `.env*.local`) and in Vercel → Settings → Environment Variables. Only `.env.example`, with blank values, is committed.
- If a required secret is missing, the server refuses to work ("Server is not configured yet: X is missing") instead of falling back to a weak default.
- The bot token is used only on the server. The browser never sees it, and it is never logged.
- `/setup` sends `APP_SECRET` in a POST body, never in a URL, so it can't end up in logs or browser history.
- The audit signing key is separate from `APP_SECRET`, so leaking one doesn't break the other. Rotate either by replacing it in Vercel and redeploying. (Rotating the audit key makes older entries fail verification. That's expected; reset the demo log afterwards.)

## Real vs simulated

| Part | In this prototype | In production |
|---|---|---|
| Risk engine, holds, 60-min expiry, Stop Switch | **Real** (server-side, tested) | Same logic inside the bank's payment pipeline |
| Duress PIN, identical customer screens | **Real** | Same |
| PIN storage and lockout, sessions, rate limits | **Real** (scrypt, Redis) | Bank's existing auth + HSM |
| Telegram guardian alerts and buttons | **Real** (Bot API, HMAC single-use tokens) | Telegram, WhatsApp Business or in-app push |
| Audit log | **Real** (SHA-256 chain, Ed25519) | Same, with the key in an HSM/KMS and the chain head anchored externally |
| Phone signals (call, screen share, sideloaded app) | **Simulated** on `/scenario` | Bank's Android SDK, signed with Play Integrity (see `docs/SIGNALS.md`) |
| Bank account, balance, payees | **Simulated** (one demo account) | Core banking system |
| Money movement / UPI / IMPS | **Simulated** (12-digit reference only) | Real rails; a hold = delaying the debit instruction |
| Fraud desk and audit pages | Open for the demo (`DEMO_MODE`) | Behind bank staff SSO |

More: [`docs/SECURITY.md`](docs/SECURITY.md) (threat model) · [`docs/SIGNALS.md`](docs/SIGNALS.md) (Android signals) · [`docs/PRIVACY.md`](docs/PRIVACY.md) (DPDP Act 2023) · [`docs/DECK_NOTES.md`](docs/DECK_NOTES.md) · [`docs/VIDEO_SCRIPT.md`](docs/VIDEO_SCRIPT.md)

---

## Deploy: step by step

You'll do this once. It takes about 30 minutes. **Never paste a key into a chat, an issue or a commit.** Keys go only into Vercel's Environment Variables screen and your own `.env.local`.

### Step 1: Create the Telegram bot (@BotFather)

1. On your phone, open Telegram and search for **@BotFather** (blue tick).
2. Tap **Start**, then send `/newbot`.
3. Send a display name, e.g. `SafeHold Guardian`.
4. Send a username ending in `bot`, e.g. `safehold_yourteam_bot`.
5. BotFather replies with a **token** like `123456:ABC…`. This is `TELEGRAM_BOT_TOKEN`. Keep that chat open; you'll copy the token into Vercel in Step 5.

### Step 2: Create a free Upstash Redis database

Easiest way, from inside Vercel (do this after Step 4 creates the project):

1. Vercel → your project → **Storage** tab → **Create Database** → **Upstash for Redis** (under Marketplace) → **Continue**.
2. Pick the **Free** plan and the region **Mumbai (ap-south-1)** → **Create**. This matters for speed: `vercel.json` runs SafeHold's server in Mumbai (`bom1`), and each transfer makes several Redis calls, so the two must be close. If Mumbai isn't offered, pick **Singapore** and change `bom1` to `sin1` in `vercel.json`.
3. **Connect** it to the project (all environments). Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you; SafeHold reads those automatically.

*(Alternative: go to console.upstash.com → Create Database → Free. Then copy the **REST URL** and **REST Token** from the database page into Vercel as `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.)*

### Step 3: Generate APP_SECRET, the Ed25519 key and the other secrets

In a terminal in this folder (PowerShell is fine), run each command and copy its output straight into Vercel (Step 5). Don't save the output anywhere else.

`APP_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`AUDIT_SIGNING_KEY` (Ed25519 private key, one line of base64):

```powershell
node -e "console.log(require('crypto').generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'der'}).toString('base64'))"
```

`TELEGRAM_WEBHOOK_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

`GUARDIAN_CODE` (or make up your own, 8+ characters):

```powershell
node -e "console.log(require('crypto').randomBytes(6).toString('base64url'))"
```

### Step 4: Deploy to Vercel

1. Push this folder to a **new GitHub repository** (github.com → **New** → name `safehold` → **Create**), then follow GitHub's "push an existing repository" commands. The code is already committed locally.
2. Go to **vercel.com** → sign in with GitHub → **Add New… → Project** → **Import** the `safehold` repository.
3. Framework preset: **Next.js** (auto-detected). Don't change the build settings.
4. Before clicking Deploy, open **Environment Variables** and do Step 5. Then click **Deploy**.

### Step 5: Add the environment variables

In Vercel → Project → **Settings → Environment Variables**, add each one (Environment: **Production, Preview, Development**):

| Key | Value |
|---|---|
| `APP_SECRET` | from Step 3 |
| `AUDIT_SIGNING_KEY` | from Step 3 |
| `GUARDIAN_CODE` | from Step 3 |
| `TELEGRAM_BOT_TOKEN` | from Step 1 |
| `TELEGRAM_WEBHOOK_SECRET` | from Step 3 |
| `DEMO_MODE` | `true` |
| `NEXT_PUBLIC_MOCK_MODE` | `false` |

(The Upstash variables are added by Step 2.) After adding or changing variables, go to **Deployments → ⋯ on the latest → Redeploy**, because variables apply only to new deployments.

### Step 6: Run the setup route (connect Telegram)

1. Open `https://<your-project>.vercel.app/setup`.
2. Paste your `APP_SECRET` and click **Register webhook**.
3. You should see: *"Done. Bot @yourbot now sends updates to https://…/api/telegram/webhook."*
   - "Wrong APP_SECRET": copy it again from Vercel (no spaces).
   - "Server is not configured yet: X is missing": add X in Step 5 and redeploy.

### Step 7: Link the guardian chat

1. Open `https://<your-project>.vercel.app/bank` and sign in with **1234**.
2. Tap **Payees** → scroll to **Trusted guardian** → **Link a guardian**. A code appears, plus an **Open in Telegram** link.
3. On the guardian's phone, tap **Open in Telegram** → **Start**. Or send `/start CODE` to your bot. The code works once and expires in 15 minutes.
4. The bot replies **"✅ Linked."** From now on every held transfer reaches that phone with buttons.

Any later change of guardian waits **24 hours**, and the current guardian is told straight away. That's deliberate: it stops a scammer coaching the victim into linking the scammer's Telegram.

### Step 8: Test on your phone

Do the 8 demo steps above on the live site. The alert should arrive on Telegram within a second or two. Tap **Decline**: the message updates to show the outcome and the buttons disappear. The bank phone shows "could not be completed".

### Check the security headers

Open https://securityheaders.com, enter your Vercel URL, and click **Scan**. You should see CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy and Permissions-Policy all present.
