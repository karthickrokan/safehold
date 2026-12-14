export default function StaffBanner() {
  return (
    <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/[.02] px-3 py-1 font-mono text-[11px] text-white/50">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10l9-6 9 6M5 10v9M19 10v9M9 10v9M15 10v9M3 21h18" /></svg>
      Bank staff view · open for the demo
    </p>
  );
}
