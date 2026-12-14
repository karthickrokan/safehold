import Link from "next/link";
import HomeMotion from "@/components/HomeMotion";
import Aurora from "@/components/landing/Aurora";
import HoldFlow from "@/components/landing/HoldFlow";
import RiskPlayground from "@/components/landing/RiskPlayground";

/* ---------- Phone screens for the scroll story ---------- */

function CallScreen() {
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#161a22] to-[#0a0c10] p-5 text-white">
      <div className="flex items-center justify-between rounded-full bg-red-600/90 px-3 py-1.5 font-mono text-[10px]">
        <span>● screen sharing</span><span>35:12</span>
      </div>
      <div className="mt-12 flex flex-col items-center text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-white/5 font-mono text-xs tracking-widest text-white/70">CBI</div>
        <p className="mt-4 text-base font-medium">"CBI Officer"</p>
        <p className="font-mono text-[10px] text-white/40">+91 9•••• ••••• · unknown</p>
        <p className="mt-6 rounded-lg border border-white/10 px-3 py-2 text-[11px] text-white/60">"Do not disconnect. You are under digital arrest."</p>
      </div>
      <div className="mt-auto space-y-1.5 font-mono text-[10px]">
        {["call.unknown · 35 min", "screen.shared · true"].map((s) => (
          <div key={s} className="flex items-center gap-2 rounded-lg border border-[#b7ff35]/25 bg-[#b7ff35]/[.07] px-2.5 py-1.5 text-[#d8ffad]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#b7ff35]" />signal: {s}
          </div>
        ))}
      </div>
    </div>
  );
}

function PayScreen() {
  return (
    <div className="flex h-full flex-col bg-[#f4f6fb] p-5 text-slate-900">
      <p className="text-xs font-semibold text-blue-700">SafeBank</p>
      <p className="mt-8 text-[11px] text-slate-500">Sending to</p>
      <p className="text-sm font-medium">Meena Stores · XXXX5678</p>
      <p className="mt-6 text-[11px] text-slate-500">Amount</p>
      <p className="text-4xl font-semibold tracking-tight">₹2,50,000</p>
      <div className="mt-10 flex justify-center gap-3">{[0, 1, 2, 3].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-slate-900" />)}</div>
      <p className="mt-2 text-center text-[10px] text-slate-400">PIN entered</p>
      <div className="mt-auto rounded-xl bg-blue-700 py-3 text-center text-sm font-medium text-white">Pay now</div>
    </div>
  );
}

function ProcessingScreen() {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-[#f4f6fb] p-6 text-center text-slate-900">
      <div className="h-12 w-12 animate-spin rounded-full border-[3px] border-slate-200 border-t-blue-700 motion-reduce:animate-none" />
      <p className="mt-6 text-lg font-semibold">Transfer processing</p>
      <p className="mt-1 text-[13px] text-slate-500">This usually completes within an hour.</p>
      <p className="mt-6 font-mono text-[10px] text-slate-400">Ref 368963975724</p>
    </div>
  );
}

function GuardianScreen() {
  return (
    <div className="flex h-full flex-col bg-[#0e1621] p-4 text-white">
      <p className="font-mono text-[10px] text-sky-300">SafeHold Bot · Telegram</p>
      <div className="mt-4 rounded-2xl rounded-tl-sm border border-red-500/40 bg-[#240d0d] p-4">
        <p className="text-[13px] font-semibold text-red-200">Transfer on hold</p>
        <p className="mt-1 text-3xl font-semibold tracking-tight">₹2,50,000</p>
        <p className="text-[11px] text-white/50">To Meena Stores</p>
        <ul className="mt-3 space-y-1 text-[11px] text-white/75">
          <li>· On a call with an unknown number for 35 min</li>
          <li>· The phone screen is being shared</li>
        </ul>
        <p className="mt-3 font-mono text-[10px] text-white/40">auto-cancels in 59:47</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] font-medium">
        <span className="rounded-lg bg-white/10 py-2.5 text-center">Approve</span>
        <span className="rounded-lg bg-[#d32f2f] py-2.5 text-center">Decline</span>
      </div>
    </div>
  );
}

const story = [
  { k: "01", t: "The call", d: "A \"CBI officer\" keeps the victim on video for hours and makes them share their screen.", S: CallScreen },
  { k: "02", t: "The payment", d: "Terrified, they open their bank app and send their savings. To the scammer, it looks routine.", S: PayScreen },
  { k: "03", t: "The quiet hold", d: "SafeHold reads the signals and holds the money on the server. The screen only says \"processing\".", S: ProcessingScreen },
  { k: "04", t: "The guardian", d: "Someone they trust gets the alert on Telegram and declines. No answer in an hour? It cancels itself.", S: GuardianScreen },
];

function Phone({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative mx-auto aspect-[9/18.5] w-[260px] rounded-[2.4rem] border border-white/[.12] bg-[#0b0d0c] p-2 shadow-[0_40px_120px_-30px_rgba(183,255,53,.22),0_30px_60px_-30px_rgba(0,0,0,.9)] ${className}`}>
      <div className="absolute left-1/2 top-3.5 z-10 h-5 w-[72px] -translate-x-1/2 rounded-full bg-black" />
      <div className="relative h-full overflow-hidden rounded-[2rem]">{children}</div>
    </div>
  );
}

/* ---------- Data for the bento ---------- */

const weights: [string, number][] = [
  ["Unknown caller, over 20 min", 30], ["Screen shared or recorded", 25], ["Sideloaded control app", 25],
  ["Payee added minutes ago", 20], ["Note mentions police or RBI", 20], ["Over half the balance", 15],
];

const chain = [
  ["#1", "session.start", "9f2c…a41e"], ["#2", "transfer.held", "3b77…0cd2"],
  ["#3", "guardian.alerted", "e810…5f19"], ["#4", "guardian.declined", "71ad…c3b0"],
];

const real = ["Server-side holds and decisions", "scrypt PIN hashes, 5-try lockout", "Signed, hash-chained audit log", "Telegram bot alerts and buttons", "Redis sessions and rate limits"];
const simulated = ["The bank's core and balances", "Android safety signals (Scenario page)", "The scam call itself"];

const security: [string, string, string][] = [
  ["pin", "Hashed PINs", "scrypt hashes. Both PINs are always checked, so timing never reveals which one matched. Five wrong tries lock sign-in."],
  ["session", "Server-side sessions", "The cookie holds only a signed ID: httpOnly, Secure, SameSite=Strict."],
  ["telegram", "One-time buttons", "Webhook secret checked, presses accepted only from the linked chat, and each button works once."],
  ["guardian", "Slow to change", "Replacing the guardian waits 24 hours and warns the current one first."],
  ["audit", "Signed history", "Every event is hash-chained and Ed25519-signed. One edit breaks the chain."],
  ["money", "Whole paise", "Amounts are integers, never floats. Idempotency keys and a lock stop double-sends."],
  ["headers", "Locked-down pages", "Strict Content-Security-Policy, no framing, HSTS."],
  ["secrets", "No keys in code", "Every key lives only in environment variables, never in git."],
];

const statement = "The scammer controls the victim. SafeHold makes sure they can't control the money.";

/* ---------- Page ---------- */

export default function Home() {
  return (
    <HomeMotion>
      {/* HERO */}
      <section data-a="hero" className="relative isolate">
        <div data-a="aurora" className="pointer-events-none absolute left-1/2 top-[-6rem] -z-10 h-[820px] w-screen -translate-x-1/2 [mask-image:linear-gradient(180deg,#000_55%,transparent)]">
          <div data-a="aurora-in" className="h-full w-full"><Aurora className="h-full w-full" /></div>
        </div>

        <div className="grid items-center gap-12 pb-24 pt-16 lg:grid-cols-[.9fr_1.1fr] lg:pt-24">
          <div>
            <p data-a="intro" className="tag">digital-arrest defence for bank apps</p>
            <h1 data-a="intro" className="mt-6 text-[clamp(2.4rem,4.6vw,4rem)] font-medium leading-[1.02] tracking-[-0.04em]">
              <span className="whitespace-nowrap">Every scam ends</span><br /><span className="whitespace-nowrap">with a <span className="serif-accent text-[1.08em] text-[var(--accent)]">transfer.</span></span>
            </h1>
            <p data-a="intro" className="mt-6 max-w-md text-[17px] leading-relaxed text-white/60">
              Fake police keep victims on video for hours until they send their savings. SafeHold spots the signs, holds the money quietly, and lets someone they trust decide.
            </p>
            <div data-a="intro" className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/demo" className="flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-medium text-black shadow-[0_8px_40px_-8px_rgba(183,255,53,.6)] transition-colors hover:bg-[#c8ff7a]">
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" fill="currentColor" /></svg>
                Watch the demo, 1 minute
              </Link>
              <a href="#playground" className="flex min-h-11 items-center rounded-full border border-white/12 px-5 text-sm text-white/75 transition-colors hover:border-white/30 hover:text-white">Try the risk engine</a>
            </div>
            <p data-a="intro" className="mt-6 font-mono text-[11px] text-white/35">no app install / runs in the browser / offline backup mode</p>
          </div>

          <div data-a="product"><HoldFlow /></div>
        </div>
      </section>

      {/* STATS */}
      <section data-a="reveal" className="grid grid-cols-2 border-y border-white/[.07] md:grid-cols-4">
        {[["60 min", "auto-cancel if no one decides"], ["2 PINs", "one is a silent alarm"], ["24 h", "wait to change a guardian"], ["0", "calls or screens recorded"]].map(([n, l], i) => (
          <div key={n} className={`py-7 md:px-6 ${i ? "md:border-l md:border-white/[.07]" : ""} ${i % 2 ? "border-l border-white/[.07] pl-5 md:pl-6" : ""}`}>
            <p className="text-3xl font-medium tracking-tight">{n}</p>
            <p className="mt-1 text-[13px] text-white/45">{l}</p>
          </div>
        ))}
      </section>

      <div id="how" className="scroll-mt-20">
      {/* PINNED STORY (desktop) */}
      <section data-a="story" className="hidden min-h-screen items-center gap-16 py-16 lg:motion-safe:grid lg:grid-cols-2">
        <div>
          <p className="tag">the attack</p>
          <h2 className="mb-12 mt-5 text-4xl font-medium tracking-[-0.03em]">How a digital arrest <span className="serif-accent text-[var(--accent)]">unfolds.</span></h2>
          <div className="relative pl-8">
            <div className="absolute bottom-2 left-0 top-2 w-px bg-white/10"><div data-a="progress" className="h-full w-full origin-top scale-y-0 bg-[var(--accent)]" /></div>
            <div className="space-y-9">
              {story.map(({ k, t, d }, i) => (
                <div data-a="step" key={k} className="relative">
                  <span data-a="dot" className={`absolute -left-[36px] top-1.5 h-[9px] w-[9px] rounded-full ${i === 0 ? "bg-[var(--accent)]" : "bg-white/25"}`} />
                  <p className="font-mono text-[11px] text-white/40">{k}</p>
                  <h3 className="mt-1 text-2xl font-medium tracking-tight">{t}</h3>
                  <p className="mt-1.5 max-w-sm text-[15px] text-white/55">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div aria-hidden="true">
          <Phone>{story.map(({ k, S }) => <div key={k} data-a="screen" className="absolute inset-0"><S /></div>)}</Phone>
        </div>
      </section>

      {/* STACKED STORY (mobile / reduced motion) */}
      <section className="py-20 lg:motion-safe:hidden">
        <p className="tag">the attack</p>
        <h2 className="mb-10 mt-5 text-3xl font-medium tracking-[-0.03em]">How a digital arrest <span className="serif-accent text-[var(--accent)]">unfolds.</span></h2>
        <div data-a="reveal" className="grid gap-14 md:grid-cols-2">
          {story.map(({ k, t, d, S }) => (
            <div key={k}>
              <p className="font-mono text-[11px] text-white/40">{k}</p>
              <h3 className="mt-1 text-xl font-medium">{t}</h3>
              <p className="mb-6 mt-1.5 text-[15px] text-white/55">{d}</p>
              <Phone><S /></Phone>
            </div>
          ))}
        </div>
      </section>

      </div>

      {/* PLAYGROUND */}
      <section id="playground" className="scroll-mt-24 py-24">
        <div data-a="reveal" className="mb-10 grid gap-6 md:grid-cols-2 md:items-end">
          <div>
            <p className="tag">risk engine</p>
            <h2 className="mt-5 text-4xl font-medium tracking-[-0.03em] md:text-5xl">Score a transfer <span className="serif-accent text-[var(--accent)]">yourself.</span></h2>
          </div>
          <p className="max-w-sm text-[15px] text-white/55 md:justify-self-end">Flip the signals a phone would report and watch the decision change. Anything at 30 or above waits for the guardian.</p>
        </div>
        <div data-a="reveal"><RiskPlayground /></div>
      </section>

      {/* BENTO */}
      <section id="features" className="scroll-mt-20 py-16">
        <div data-a="reveal" className="mb-10">
          <p className="tag">under the hood</p>
          <h2 className="mt-5 max-w-2xl text-4xl font-medium tracking-[-0.03em] md:text-5xl">Built for the moment you <span className="serif-accent text-[var(--accent)]">can't think straight.</span></h2>
        </div>
        <div data-a="reveal" className="grid gap-3 md:grid-cols-3">
          <div data-a="spot" className="spot panel lift rounded-2xl p-6 md:col-span-2">
            <h3 className="font-medium">Signals, not snooping</h3>
            <p className="mt-1 max-w-md text-sm text-white/50">The phone reports yes/no signals. SafeHold never sees calls, messages or the screen.</p>
            <p className="mb-3 mt-6 font-mono text-[10.5px] uppercase tracking-[.14em] text-white/35">Weight per signal</p>
            <ul className="space-y-2.5">
              {weights.map(([l, p]) => (
                <li key={l} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[210px_1fr_32px]">
                  <span className="text-[13px] text-white/75">{l}</span>
                  <span className="order-3 col-span-2 h-1.5 rounded-full bg-white/[.06] sm:order-none sm:col-span-1"><span data-a="bar" className="block h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)]" style={{ width: `${(p / 30) * 100}%` }} /></span>
                  <span className="text-right font-mono text-[12px] text-white/45">+{p}</span>
                </li>
              ))}
            </ul>
          </div>

          <div data-a="spot" className="spot panel lift flex flex-col rounded-2xl p-6">
            <h3 className="font-medium">Two PINs. One silent alarm.</h3>
            <p className="mt-1 text-sm text-white/50">Under pressure, type the other PIN. Nothing looks different to the scammer.</p>
            <div className="mt-auto space-y-2 pt-6 font-mono text-[12px]">
              <div className="flex items-center justify-between rounded-lg border border-white/[.08] px-3 py-2.5"><span className="tracking-[.3em]">••••</span><span className="text-white/45">normal session</span></div>
              <div className="flex items-center justify-between rounded-lg border border-red-500/40 bg-red-500/[.08] px-3 py-2.5"><span className="tracking-[.3em]">••••</span><span className="text-red-300">duress · can't be approved</span></div>
            </div>
          </div>

          <div data-a="spot" className="spot panel lift flex flex-col rounded-2xl p-6">
            <h3 className="font-medium">Tamper-evident audit</h3>
            <p className="mt-1 text-sm text-white/50">Hash-chained, Ed25519-signed. One insider edit breaks the chain.</p>
            <ul className="mt-auto space-y-1 pt-6 font-mono text-[11px]">
              {chain.map(([n, e, h]) => (
                <li key={n} className="grid grid-cols-[24px_1fr_auto] gap-2 text-white/55"><span className="text-white/30">{n}</span><span>{e}</span><span className="text-[var(--accent)]/80">{h}</span></li>
              ))}
              <li className="grid grid-cols-[24px_1fr_auto] gap-2 text-red-300"><span>#5</span><span>edited by insider</span><span>✕ mismatch</span></li>
            </ul>
          </div>

          <div data-a="spot" className="spot panel lift flex flex-col rounded-2xl p-6">
            <h3 className="font-medium">Fails safe</h3>
            <p className="mt-1 text-sm text-white/50">No decision within an hour? The transfer cancels and the money stays.</p>
            <div className="mt-auto flex items-center gap-4 pt-6">
              <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="27" stroke="rgba(255,255,255,.08)" strokeWidth="4" fill="none" />
                <circle cx="32" cy="32" r="27" stroke="var(--accent)" strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="169.6" strokeDashoffset="28" transform="rotate(-90 32 32)" />
              </svg>
              <div className="font-mono"><p className="text-xl text-white">59:47</p><p className="text-[11px] text-white/40">until auto-cancel</p></div>
            </div>
          </div>

          <div data-a="spot" className="spot panel lift flex flex-col rounded-2xl p-6">
            <h3 className="font-medium">Stop Switch</h3>
            <p className="mt-1 text-sm text-white/50">One tap blocks every outgoing transfer, enforced on the server.</p>
            <div className="mt-auto flex items-center justify-between rounded-lg border border-white/[.08] px-3 py-2.5 pt-2.5 font-mono text-[12px]">
              <span className="text-white/60">outgoing transfers</span>
              <span className="flex items-center gap-2 text-red-300">blocked <span className="relative h-5 w-9 rounded-full bg-red-500/80"><span className="absolute right-[3px] top-[3px] h-3.5 w-3.5 rounded-full bg-white" /></span></span>
            </div>
          </div>
        </div>
      </section>

      {/* STATEMENT */}
      <section className="py-28">
        <p data-a="statement" className="max-w-4xl text-[clamp(1.9rem,4vw,3.4rem)] font-medium leading-[1.1] tracking-[-0.035em]">
          {statement.split(" ").map((w, i) => (
            <span key={i} className={w.startsWith("money") ? "serif-accent text-[var(--accent)]" : ""}>{w} </span>
          ))}
        </p>
      </section>

      {/* SECURITY & TRUST */}
      <section id="security" className="scroll-mt-20 py-20">
        <div data-a="reveal" className="mb-10 grid gap-6 md:grid-cols-2 md:items-end">
          <div>
            <p className="tag">security &amp; trust</p>
            <h2 className="mt-5 text-4xl font-medium tracking-[-0.03em] md:text-5xl">Trust nothing the <span className="serif-accent text-[var(--accent)]">browser says.</span></h2>
          </div>
          <p className="max-w-sm text-[15px] text-2 md:justify-self-end">Every decision happens on the server. The phone never sends a score, a risk flag or which PIN was used.</p>
        </div>
        <div data-a="reveal" className="grid gap-px overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-4">
          {security.map(([k, t, d]) => (
            <div key={t} className="group bg-[var(--bg)] p-6 transition-colors duration-500 hover:bg-[#0b0f0a]">
              <p className="font-mono text-[11px] text-[var(--accent)]/80">{k}</p>
              <h3 className="mt-6 font-medium">{t}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-2">{d}</p>
            </div>
          ))}
        </div>
        <div data-a="reveal" className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="panel rounded-2xl p-6">
            <p className="font-mono text-[11px] uppercase tracking-[.14em] text-[var(--accent)]">Real in this prototype</p>
            <ul className="mt-4 space-y-2.5 text-sm text-white/75">{real.map((r) => <li key={r} className="flex gap-3"><span className="text-[var(--accent)]">✓</span>{r}</li>)}</ul>
          </div>
          <div className="panel rounded-2xl p-6">
            <p className="font-mono text-[11px] uppercase tracking-[.14em] text-white/45">Simulated for the demo</p>
            <ul className="mt-4 space-y-2.5 text-sm text-white/60">{simulated.map((r) => <li key={r} className="flex gap-3"><span className="text-white/35">~</span>{r}</li>)}</ul>
          </div>
        </div>
      </section>

      {/* EXPLORE */}
      <section className="py-20">
        <p className="tag mb-8">explore the prototype</p>
        <div data-a="reveal" className="border-t border-white/[.07]">
          {[
            ["/demo", "Live demo", "Both phones side by side"],
            ["/bank", "Bank app", "The customer's SafeBank phone"],
            ["/scenario", "Scam scenario", "Switch the phone signals on and off"],
            ["/guardian", "Guardian", "Approve or decline a held transfer"],
            ["/ops", "Fraud desk", "Every transfer, score and countdown"],
            ["/audit", "Audit log", "Signed, hash-chained, tamper-evident"],
          ].map(([href, t, d], i) => (
            <Link key={href} href={href} className="group flex items-center gap-6 border-b border-white/[.07] py-5">
              <span className="w-8 font-mono text-[11px] text-white/30">0{i + 1}</span>
              <span className="flex-1 text-xl font-medium tracking-tight text-white/85 transition-[color,transform] duration-300 group-hover:translate-x-1.5 group-hover:text-white md:text-2xl">{t}</span>
              <span className="hidden text-sm text-white/40 md:block">{d}</span>
              <span className="text-white/30 transition-colors group-hover:text-[var(--accent)]">→</span>
            </Link>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative isolate overflow-hidden rounded-3xl border border-white/[.08] px-6 py-20 text-center">
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-70 [mask-image:radial-gradient(ellipse_at_center,#000_30%,transparent_75%)]"><Aurora className="h-full w-full" /></div>
        <h2 className="mx-auto max-w-2xl text-[clamp(2rem,4.4vw,3.6rem)] font-medium leading-[1.05] tracking-[-0.04em]">
          Watch it stop a scam <span className="serif-accent text-[var(--accent)]">in real time.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-sm text-white/55">Two phones, one scammer, one guardian. About a minute.</p>
        <Link href="/demo" className="mt-8 inline-flex min-h-11 items-center rounded-full bg-[var(--accent)] px-6 text-sm font-medium text-black shadow-[0_8px_40px_-8px_rgba(183,255,53,.6)] hover:bg-[#c8ff7a]">Start the demo</Link>
      </section>

    </HomeMotion>
  );
}
