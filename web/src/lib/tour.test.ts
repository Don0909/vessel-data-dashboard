import { describe, expect, it } from "vitest";
import { vessels } from "../test/fixtures";
import type { FleetAlert, VesselMaintenance, Weekly } from "../types/data";
import { tourStops } from "./tour";

function hit(id: string, peak: number, startS = 600): FleetAlert {
  return {
    id,
    tripId: id.replace(/-\d+$/, ""),
    vesselId: "kria",
    type: "impact",
    severity: peak >= 4 ? "critical" : "warning",
    startS,
    endS: startS + 60,
    start: "2026-11-30T08:10:00Z",
    end: "2026-11-30T08:11:00Z",
    peak,
    threshold: 3,
    unit: "g",
    message: "",
  };
}

const wearing: VesselMaintenance = {
  vesselId: "hafdis",
  baselineEfficiency: 1,
  daily: [],
  alert: {
    type: "efficiency_trend",
    severity: "warning",
    since: "2026-11-23",
    worseByPct: 8.3,
    perWeekPct: 3.5,
    message: "",
  },
};

const weekly: Weekly = {
  weeks: [],
  fleet: [],
  vessels: [],
  findings: [
    {
      vesselId: "kria",
      overSafePctBefore: 9,
      overSafePctAfter: 1,
      hardHitsBefore: 19,
      hardHitsAfter: 0,
      message: "",
    },
  ],
};

describe("tourStops", () => {
  it("points at the hardest hit, the helm, the slow problem, the weekly change and live", () => {
    const stops = tourStops(
      [hit("20261101-kria-1-1", 3.4), hit("20261130-kria-1-1", 4.4, 100)],
      [wearing],
      weekly,
      vessels,
    );
    expect(stops.map((s) => s.to)).toEqual([
      "/trips/20261130-kria-1?alert=20261130-kria-1-1",
      "/helm/20261130-kria-1?t=10",
      "#maintenance-title",
      "#weekly-title",
      "/live",
    ]);
    expect(stops[0].detail).toBe("Kría took 4.4 g on Mon 30 Nov.");
    expect(stops[2].detail).toMatch(/^Hafdís burns 8.3 % more fuel/);
    expect(stops[3].detail).toBe(
      "Kría: time above the safe speed fell from 9.0 % to 1.0 %, and hard hits from 19 to 0.",
    );
  });

  it("leaves out stops without data", () => {
    expect(tourStops([], [], undefined, vessels)).toEqual([]);
  });
});
