import Link from "next/link";

const cols: [string, [string, string][]][] = [
  ["Product", [["/demo", "Live demo"], ["/#how", "How it works"], ["/#features", "Features"], ["/#security", "Security"]]],
  ["Prototype", [["/bank", "Bank app"], ["/scenario", "Scam scenario"], ["/guardian", "Guardian"]]],
  ["Bank staff", [["/ops", "Fraud desk"], ["/audit", "Audit log"], ["/setup", "Telegram setup"]]],
];

export default function Footer() {
  return (
    <footer className="relative mt-10 border-t border-[var(--line)]">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="flex items-center gap-2 text-[15px] font-medium"><span className="logo-mark" aria-hidden="true" />SafeHold</Link>
          <p className="mt-4 max-w-xs text-sm text-2">A quiet safety layer for bank transfers, built for the moment someone is being coerced into paying.</p>
          <p className="mt-6 flex items-center gap-2 font-mono text-[11px] text-white/40"><span className="live-dot" />HackZ'26 · Fintech, Fraud &amp; Financial Security</p>
        </div>
        {cols.map(([h, links]) => (
          <nav key={h} aria-label={h}>
            <p className="eyebrow mb-4">{h}</p>
            <ul className="space-y-2.5 text-sm">
              {links.map(([href, l]) => <li key={href}><Link href={href} className="text-white/60 transition-colors hover:text-[var(--accent)]">{l}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 border-t border-[var(--line)] px-4 py-6 font-mono text-[11px] text-white/30">
        <span>© 2026 SafeHold prototype</span>
        <span>simulated bank · real security</span>
      </div>
    </footer>
  );
}
