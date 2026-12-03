import { useCallback, useEffect, useState } from "react";
import { mapToPeriod, simulatedTime, type ClockRate, type ClockState } from "../lib/live";

const STORAGE_KEY = "logn:live-clock";
const TICK_MS = 250;

function load(): ClockState | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as ClockState | null;
    return saved && typeof saved.anchorReal === "number" ? saved : null;
  } catch {
    return null;
  }
}

function save(state: ClockState | null) {
  try {
    if (state) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Without storage the clock still works; it just resets between pages.
  }
}

/**
 * The simulated "now" of the live page, updated four times a second. Changes to the
 * clock (speed, a skip ahead) are kept for the browser tab, so the helm view opened
 * from the live page follows the same clock.
 */
export function useLiveClock(periodStart: string, periodEnd: string, enabled = true) {
  const startMs = Date.parse(periodStart);
  const endMs = Date.parse(periodEnd);
  const [state, setState] = useState<ClockState>(
    () =>
      load() ?? {
        anchorReal: Date.now(),
        anchorSim: mapToPeriod(Date.now(), startMs, endMs),
        rate: 1,
      },
  );
  const [real, setReal] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => setReal(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [enabled]);

  const now = simulatedTime(state, real, startMs, endMs);

  const update = useCallback(
    (change: (current: number) => Partial<ClockState>) => {
      setState((previous) => {
        const at = Date.now();
        const current = simulatedTime(previous, at, startMs, endMs);
        const next = { ...previous, anchorReal: at, anchorSim: current, ...change(current) };
        save(next);
        return next;
      });
    },
    [startMs, endMs],
  );

  const setRate = useCallback((rate: ClockRate) => update(() => ({ rate })), [update]);
  const jumpTo = useCallback((simMs: number) => update(() => ({ anchorSim: simMs })), [update]);
  const reset = useCallback(() => {
    save(null);
    const at = Date.now();
    setState({ anchorReal: at, anchorSim: mapToPeriod(at, startMs, endMs), rate: 1 });
  }, [startMs, endMs]);

  return { now, rate: state.rate, setRate, jumpTo, reset };
}
