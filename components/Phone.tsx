/** Phone frame. "bank" = the calm SafeBank customer app (light); "dark" = SafeHold's own neon look. */
export default function Phone({
  children, title, tone = "dark", label,
}: { children: React.ReactNode; title: React.ReactNode; tone?: "dark" | "bank"; label?: string }) {
  const bank = tone === "bank";
  return (
    <section aria-label={label ?? (typeof title === "string" ? title : "Phone")} className="relative mx-auto w-full max-w-[370px] rise">
      <div aria-hidden="true" className={`pointer-events-none absolute -inset-8 -z-10 rounded-[3rem] blur-3xl ${bank ? "bg-[radial-gradient(circle,rgba(120,160,255,.12),transparent_65%)]" : "bg-[radial-gradient(circle,rgba(183,255,53,.16),transparent_65%)]"}`} />
      <div className={`rounded-[2.6rem] border border-white/[.12] bg-gradient-to-b from-[#1d211c] to-[#0b0d0b] p-[7px] shadow-[inset_0_1px_0_rgba(255,255,255,.12),0_40px_100px_-30px_rgba(0,0,0,.95)] ${bank ? "bank" : ""}`}>
        <div className="overflow-hidden rounded-[2.1rem]">
          <div className={`flex min-h-12 items-center px-5 py-3 text-sm font-semibold ${bank ? "bg-[#13294b] text-white" : "border-b border-[var(--line)] bg-[#0b0f0a] text-white"}`}>{title}</div>
          <div className={`h-[470px] overflow-y-auto p-5 ${bank ? "bg-[#f4f5f7] text-[#13294b]" : "bg-[radial-gradient(120%_60%_at_50%_0%,rgba(183,255,53,.06),transparent_60%),#080b07]"}`}>{children}</div>
        </div>
      </div>
    </section>
  );
}
