"use client";
import { useState } from "react";

export default function PinPad({ title, onDone, busy = false }: { title: string; onDone: (pin: string) => void; busy?: boolean }) {
  const [pin, setPin] = useState("");
  const press = (d: string) => {
    if (busy) return;
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) setTimeout(() => { onDone(next); setPin(""); }, 120);
  };
  return (
    <div className="text-center">
      <p className="mb-5 min-h-10 text-sm font-medium text-[#3d4a5c]" role="status" aria-live="polite">{busy ? "Checking…" : title}</p>
      <div className="mb-7 flex justify-center gap-3" aria-label={`${pin.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 border-[#13294b] ${i < pin.length ? "bg-[#13294b]" : ""}`} />
        ))}
      </div>
      <div className="mx-auto grid max-w-[15rem] grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k, i) =>
          k === "" ? <span key={i} /> : (
            <button key={i} type="button" disabled={busy} aria-label={k === "⌫" ? "Delete digit" : k}
              onClick={() => (k === "⌫" ? setPin(pin.slice(0, -1)) : press(k))}
              className="h-14 rounded-2xl border border-[#d9dde3] bg-white text-xl font-semibold text-[#13294b] active:scale-95 disabled:opacity-60">{k}</button>
          ))}
      </div>
    </div>
  );
}
