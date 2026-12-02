import { describe, expect, it } from "vitest";
import { formatClock, formatDate, formatDateTime, formatDuration, formatNumber } from "./format";

describe("format helpers", () => {
  it("shows durations in hours and minutes", () => {
    expect(formatDuration(35)).toBe("35 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(216)).toBe("3 h 36 min");
  });

  it("shows Iceland time, which is UTC", () => {
    expect(formatDateTime("2026-11-30T13:03:00Z")).toBe("30 Nov, 13:03");
    expect(formatDate("2026-11-30T13:03:00Z")).toBe("Mon 30 Nov");
  });

  it("adds an offset in seconds to the departure time", () => {
    expect(formatClock("2026-11-18T09:24:00Z", 930)).toBe("09:39");
  });

  it("groups thousands and fixes decimals", () => {
    expect(formatNumber(1234.5, 1)).toBe("1,234.5");
    expect(formatNumber(7)).toBe("7");
  });
});
