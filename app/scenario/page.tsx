import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import ScenarioControls from "@/components/ScenarioControls";

export const metadata = { title: "Scam scenario · SafeHold" };

export default function Scenario() {
  return (
    <div>
      <PageHeader tag="phone signals · simulated sdk" title="Stage the" accent="scam.">
        This page stands in for the bank&apos;s Android safety SDK. Turn signals on, then send a transfer in the bank app.
      </PageHeader>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_.8fr]">
        <ScenarioControls />
        <aside className="panel rounded-2xl p-6 lg:sticky lg:top-24">
          <p className="eyebrow">What SafeHold receives</p>
          <p className="mt-3 text-sm text-2">Only yes/no signals and a call length. Never the call audio, messages or what is on the screen.</p>
          <ol className="mt-6 space-y-4 text-sm">
            {["Turn on the digital-arrest scenario", "Open the bank app and send money", "Watch the guardian get the alert"].map((s, i) => (
              <li key={s} className="flex gap-3"><span className="flex h-6 w-6 flex-none items-center justify-center rounded-full border border-[var(--line-accent)] font-mono text-[11px] text-[var(--accent)]">{i + 1}</span><span className="pt-0.5 text-white/80">{s}</span></li>
            ))}
          </ol>
          <div className="mt-7 flex flex-wrap gap-2">
            <Link href="/bank" className="btn btn-ghost">Open bank app</Link>
            <Link href="/demo" className="btn btn-primary">Live demo</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
