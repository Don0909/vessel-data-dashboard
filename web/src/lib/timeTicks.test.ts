import { describe, expect, it } from "vitest";
import { formatClock } from "./format";
import { nearestIndex, timeTicks } from "./timeTicks";

const clocks = (departure: string, ticks: number[]) => ticks.map((s) => formatClock(departure, s));

describe("timeTicks", () => {
  it("lands on round clock times for a short trip", () => {
    const departure = "2026-11-18T08:05:00Z";
    expect(clocks(departure, timeTicks(departure, 39 * 60, 6))).toEqual([
      "08:10",
      "08:20",
      "08:30",
      "08:40",
    ]);
  });

  it("uses a longer step for a long trip", () => {
    const departure = "2026-11-03T10:07:00Z";
    expect(clocks(departure, timeTicks(departure, 216 * 60, 5))).toEqual([
      "11:00",
      "12:00",
      "13:00",
    ]);
  });

  it("never returns more ticks than asked", () => {
    for (const minutes of [10, 39, 95, 216, 600]) {
      expect(timeTicks("2026-11-01T05:31:30Z", minutes * 60, 4).length).toBeLessThanOrEqual(4);
    }
  });
});

describe("nearestIndex", () => {
  it("rounds to the closest reading and stays inside the series", () => {
    expect(nearestIndex(44, 30, 10)).toBe(1);
    expect(nearestIndex(46, 30, 10)).toBe(2);
    expect(nearestIndex(-20, 30, 10)).toBe(0);
    expect(nearestIndex(9999, 30, 10)).toBe(9);
  });
});
