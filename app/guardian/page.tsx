import GuardianPhone from "@/components/GuardianPhone";
import PageHeader from "@/components/PageHeader";

export const metadata = { title: "Guardian · SafeHold" };

const notes = [
  ["Separate sign-in", "The guardian code is not the customer's PIN, so nobody can approve their own hold."],
  ["One tap to decide", "Approve or decline here or on Telegram. Each Telegram button works only once."],
  ["Fails safe", "If nobody answers within an hour, the transfer cancels and the money stays."],
];

export default function Guardian() {
  return (
    <div>
      <PageHeader tag="guardian · trusted person" title="Someone you trust" accent="decides.">
        When SafeHold holds a transfer, the guardian sees why, and approves or declines it.
      </PageHeader>
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_auto_1fr]">
        <div className="hidden lg:block" />
        <div className="lg:w-[370px]"><GuardianPhone /></div>
        <ul className="stagger space-y-3">
          {notes.map(([t, d]) => (
            <li key={t} className="panel lift rounded-2xl p-5"><p className="font-medium">{t}</p><p className="mt-1 text-[13px] text-2">{d}</p></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
