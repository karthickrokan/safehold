/** Every status has an icon AND a text label, never colour alone. */
import type { CustomerStatus, StaffStatus } from "@/lib/types";

type Any = CustomerStatus | StaffStatus;

const LABEL: Record<Any, string> = {
  sent: "Sent", completed: "Sent", processing: "Processing", held: "Held", cancelled: "Cancelled", expired: "Expired",
};

function Icon({ s }: { s: Any }) {
  const p = { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (s === "sent" || s === "completed") return <svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
  if (s === "processing" || s === "held") return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
  if (s === "expired") return <svg {...p}><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9" /></svg>;
  return <svg {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>;
}

const BANK: Record<Any, string> = {
  sent: "bg-[#e3f1ea] text-[#24573f]", completed: "bg-[#e3f1ea] text-[#24573f]",
  processing: "bg-[#fbf0d6] text-[#7a4f00]", held: "bg-[#fbf0d6] text-[#7a4f00]",
  cancelled: "bg-[#f8e4e4] text-[#8c2424]", expired: "bg-[#e8ebef] text-[#3d4a5c]",
};
const DARK: Record<Any, string> = {
  sent: "bg-green-500/15 text-green-300", completed: "bg-green-500/15 text-green-300",
  processing: "bg-yellow-400/15 text-yellow-200", held: "bg-yellow-400/15 text-yellow-200",
  cancelled: "bg-red-500/15 text-red-300", expired: "bg-white/10 text-white/80",
};

export default function Status({ s, theme = "bank", extra }: { s: Any; theme?: "bank" | "dark"; extra?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${(theme === "bank" ? BANK : DARK)[s]}`}>
      <Icon s={s} />
      {LABEL[s]}
      {extra && <span>· {extra}</span>}
    </span>
  );
}
