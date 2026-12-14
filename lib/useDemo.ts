"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Polls a loader (and reloads at once when any panel changes something).
 * Gives loading / error / data, and pauses while the tab is hidden.
 */
export function usePoll<T>(load: () => Promise<T>, ms = 2000) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef(load);
  ref.current = load;

  const refresh = useCallback(async () => {
    try {
      const v = await ref.current();
      setData(v);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onChange = () => void refresh();
    window.addEventListener("safehold:change", onChange);
    window.addEventListener("storage", onChange);
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, ms);
    return () => {
      window.removeEventListener("safehold:change", onChange);
      window.removeEventListener("storage", onChange);
      clearInterval(t);
    };
  }, [ms, refresh]);

  return { data, error, loading: data === undefined && error === null, refresh };
}

/** Re-render every second for countdowns. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
