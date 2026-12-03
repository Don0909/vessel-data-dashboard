import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { advance, useReplay } from "./useReplay";

describe("advance", () => {
  it("moves one minute of the trip per second at 1×", () => {
    // 30-second readings: one second of playback is two readings.
    expect(advance(0, 1, 1, 30)).toEqual({ steps: 2, carry: 0 });
  });

  it("keeps the part of a reading that is left over", () => {
    const first = advance(0, 0.2, 1, 30); // 0.4 of a reading
    expect(first.steps).toBe(0);
    const second = advance(first.carry, 0.4, 1, 30); // 0.4 + 0.8
    expect(second.steps).toBe(1);
    expect(second.carry).toBeCloseTo(0.2);
  });

  it("goes sixteen times as fast at 16×", () => {
    expect(advance(0, 1, 16, 30).steps).toBe(32);
  });
});

describe("useReplay", () => {
  it("seeks inside the trip and pauses", () => {
    const { result } = renderHook(() => useReplay(10, 30));
    act(() => result.current.toggle());
    expect(result.current.playing).toBe(true);
    act(() => result.current.seek(42));
    expect(result.current.index).toBe(9);
    expect(result.current.playing).toBe(false);
    act(() => result.current.seek(-3));
    expect(result.current.index).toBe(0);
  });

  it("starts over when played from the last reading", () => {
    const { result } = renderHook(() => useReplay(10, 30));
    act(() => result.current.seek(9));
    act(() => result.current.toggle());
    expect(result.current.index).toBe(0);
    expect(result.current.playing).toBe(true);
  });
});
