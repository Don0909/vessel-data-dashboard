import { useCallback, useEffect, useRef, useState } from "react";

/** Playback speeds, in minutes of the trip shown per second. */
export const REPLAY_SPEEDS = [1, 4, 16] as const;
export type ReplaySpeed = (typeof REPLAY_SPEEDS)[number];

/**
 * How many readings to move forward after `elapsedS` seconds of wall-clock time,
 * plus the fraction of a reading carried over to the next frame.
 */
export function advance(
  carry: number,
  elapsedS: number,
  speed: ReplaySpeed,
  intervalS: number,
): { steps: number; carry: number } {
  const readings = carry + (elapsedS * speed * 60) / intervalS;
  const steps = Math.floor(readings);
  return { steps, carry: readings - steps };
}

/**
 * Plays a trip back: `index` moves through the readings while `playing`. Seeking
 * pauses, and playing again from the last reading starts over.
 */
export function useReplay(length: number, intervalS: number) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<ReplaySpeed>(4);
  const indexRef = useRef(0);
  const last = Math.max(0, length - 1);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      const step = advance(carry, (now - previous) / 1000, speed, intervalS);
      previous = now;
      carry = step.carry;
      if (step.steps > 0) {
        const next = Math.min(last, indexRef.current + step.steps);
        indexRef.current = next;
        setIndex(next);
        if (next >= last) {
          setPlaying(false);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, intervalS, last]);

  const seek = useCallback(
    (to: number) => {
      const clamped = Math.max(0, Math.min(last, Math.round(to)));
      indexRef.current = clamped;
      setIndex(clamped);
      setPlaying(false);
    },
    [last],
  );

  const toggle = useCallback(() => {
    if (!playing && indexRef.current >= last) {
      indexRef.current = 0;
      setIndex(0);
    }
    setPlaying(!playing);
  }, [playing, last]);

  return { index, playing, speed, setSpeed, seek, toggle };
}
