import BankPhone from "@/components/BankPhone";
import PageHeader from "@/components/PageHeader";

export const metadata = { title: "Bank app · SafeHold" };

const notes = [
  ["Sign in", "Enter the PIN on the keypad. Five wrong tries lock sign-in for 15 minutes."],
  ["Under pressure", "The second PIN signs in exactly the same way, and silently tells the guardian."],
  ["Stop Switch", "Blocks every outgoing transfer, checked on the server."],
];

export default function Bank() {
  return (
    <div>
      <PageHeader tag="customer · safebank app" title="Log in to" accent="SafeBank.">
        The customer&apos;s own banking app. SafeHold runs quietly behind it, and a held transfer only ever says &ldquo;processing&rdquo;.
      </PageHeader>
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_auto_1fr]">
        <ul className="stagger order-2 space-y-3 lg:order-1">
          {notes.map(([t, d]) => (
            <li key={t} className="panel lift rounded-2xl p-5"><p className="font-medium">{t}</p><p className="mt-1 text-[13px] text-2">{d}</p></li>
          ))}
        </ul>
        <div className="order-1 lg:order-2 lg:w-[370px]">
          <BankPhone />
          <p className="mt-4 text-center text-[13px] text-2">Demo PINs: <span className="font-mono text-white/80">1234</span> normal · <span className="font-mono text-white/80">4321</span> under pressure</p>
        </div>
        <div className="order-3 hidden lg:block" />
      </div>
    </div>
  );
}
