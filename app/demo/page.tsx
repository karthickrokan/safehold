import BankPhone from "@/components/BankPhone";
import GuardianPhone from "@/components/GuardianPhone";
import PageHeader from "@/components/PageHeader";
import ScenarioControls from "@/components/ScenarioControls";

export const metadata = { title: "Live demo · SafeHold" };

export default function Demo() {
  return (
    <div>
      <PageHeader tag="live demo · both phones are real" title="One scam," accent="two screens.">
        A held transfer looks perfectly normal to the scammer on the left, and raises the alarm for the guardian on the right.
      </PageHeader>
      <ScenarioControls compact />
      <div className="mt-10 grid gap-12 md:grid-cols-2 md:gap-8">
        <div>
          <p className="mb-4 flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[.16em] text-white/50"><span className="h-1.5 w-1.5 rounded-full bg-white/40" />What the scammer sees</p>
          <BankPhone />
          <p className="mt-4 text-center text-[13px] text-2">Demo PINs: <span className="font-mono text-white/80">1234</span> normal · <span className="font-mono text-white/80">4321</span> under pressure</p>
        </div>
        <div>
          <p className="mb-4 flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[.16em] text-[var(--accent)]"><span className="live-dot" />What the guardian sees</p>
          <GuardianPhone />
          <p className="mt-4 text-center text-[13px] text-2">The same alert also arrives on the guardian&apos;s Telegram.</p>
        </div>
      </div>
    </div>
  );
}
