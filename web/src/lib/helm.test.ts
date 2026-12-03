import { describe, expect, it } from "vitest";
import type { TripAlert } from "../types/data";
import { cardinal, helmMessage, recentPeak } from "./helm";

function alert(overrides: Partial<TripAlert>): TripAlert {
  return {
    id: "x",
    type: "impact",
    severity: "warning",
    startS: 600,
    endS: 720,
    start: "",
    end: "",
    peak: 3.4,
    threshold: 3,
    unit: "g",
    message: "",
    ...overrides,
  };
}

describe("helmMessage", () => {
  it("is calm when nothing is wrong", () => {
    expect(helmMessage([], 100, 15, 18)).toEqual({ tone: "ok", text: "Within limits." });
  });

  it("advises when the boat is faster than the safe speed", () => {
    expect(helmMessage([], 100, 19, 18)).toEqual({
      tone: "advice",
      text: "Above the safe speed for these seas. Hold below 18.0 kn.",
    });
  });

  it("shows an active alert instead, and only one: critical first", () => {
    const alerts = [
      alert({ id: "roll", type: "heavy_roll", severity: "warning", peak: 23, startS: 650 }),
      alert({ id: "hit", type: "impact", severity: "critical", peak: 4.2 }),
    ];
    expect(helmMessage(alerts, 660, 21, 18)).toEqual({
      tone: "critical",
      text: "Hard hit of 4.2 g. Slow down below 18.0 kn.",
    });
  });

  it("keeps an alert up for a minute after it ends", () => {
    const alerts = [alert({ type: "overspeed", threshold: 22 })];
    expect(helmMessage(alerts, 780, 20, 18).text).toBe(
      "Over the speed limit. Slow down below 22 kn.",
    );
    expect(helmMessage(alerts, 781, 20, 18).tone).toBe("advice");
  });

  it("never shows whole-trip alerts at the helm", () => {
    const alerts = [alert({ type: "high_fuel_use", startS: 0, endS: 9999 })];
    expect(helmMessage(alerts, 100, 10, 18).tone).toBe("ok");
  });
});

describe("recentPeak", () => {
  it("takes the hardest hit of the last readings", () => {
    const values = [0.5, 4.1, 0.6, 0.7, 0.8, 0.9];
    expect(recentPeak(values, 3)).toBe(4.1);
    expect(recentPeak(values, 5)).toBe(0.9);
    expect(recentPeak(values, 0)).toBe(0.5);
  });
});

describe("cardinal", () => {
  it("names the nearest of eight points", () => {
    expect([0, 44, 46, 180, 312, 359, -90].map(cardinal)).toEqual([
      "N",
      "NE",
      "NE",
      "S",
      "NW",
      "N",
      "W",
    ]);
  });
});
