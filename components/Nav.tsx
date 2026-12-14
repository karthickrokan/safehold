"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MOCK_MODE, resetDemo } from "@/lib/client";

const links = [
  ["/#how", "How it works"], ["/#security", "Security"], ["/scenario", "Scenario"],
  ["/guardian", "Guardian"], ["/ops", "Dashboard"], ["/audit", "Audit"],
];

export default function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const reset = async () => { setResetting(true); await resetDemo(); setResetting(false); };

  return (
    <header className={`sticky top-0 z-50 transition-[background,border-color,backdrop-filter] duration-500 ${scrolled || open ? "border-b border-[var(--line)] bg-[rgba(5,6,5,.72)] backdrop-blur-xl" : "border-b border-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 text-[15px] font-medium tracking-tight">
          <span className="logo-mark" aria-hidden="true" />SafeHold
        </Link>

        <nav aria-label="Main" className="mx-auto hidden items-center lg:flex">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              className={`nav-link flex min-h-11 items-center px-3 text-[13px] transition-colors ${path === href ? "text-white" : "text-white/55 hover:text-white"}`}>
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          {MOCK_MODE && <span className="hidden rounded-full bg-yellow-400/15 px-2 py-1 text-[11px] text-yellow-100 sm:inline">Offline mock mode</span>}
          <button onClick={reset} disabled={resetting} aria-label="Reset demo" title="Reset demo"
            className="flex h-11 w-11 items-center justify-center rounded-full text-white/45 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={resetting ? "animate-spin" : ""} aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
          </button>
          <Link href="/bank" aria-current={path === "/bank" ? "page" : undefined} className="hidden min-h-11 items-center px-3 text-[13px] text-white/70 transition-colors hover:text-white sm:flex">Log in</Link>
          <Link href="/demo" aria-current={path === "/demo" ? "page" : undefined} className="btn btn-primary !py-2 text-[13px]">Get started</Link>
          <button onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Close menu" : "Open menu"}
            className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/5 lg:hidden">
            <span className="relative block h-3 w-4" aria-hidden="true">
              <span className={`absolute left-0 h-px w-4 bg-current transition-transform duration-300 ${open ? "top-1.5 rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 top-1.5 h-px w-4 bg-current transition-opacity duration-200 ${open ? "opacity-0" : ""}`} />
              <span className={`absolute left-0 h-px w-4 bg-current transition-transform duration-300 ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
            </span>
          </button>
        </div>
      </div>

      <div id="mobile-nav" className={`grid overflow-hidden transition-[grid-template-rows] duration-500 [transition-timing-function:var(--ease)] lg:hidden ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <nav aria-label="Mobile" className="min-h-0">
          <ul className="mx-auto max-w-6xl px-4 pb-5 pt-1">
            {[["/bank", "Log in · Bank app"], ...links].map(([href, label]) => (
              <li key={href}>
                <Link href={href} tabIndex={open ? 0 : -1} className="flex min-h-12 items-center justify-between border-b border-[var(--line)] text-[15px] text-white/80 hover:text-white">
                  {label}<span className="text-white/30">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
