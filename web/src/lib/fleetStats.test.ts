import { describe, expect, it } from "vitest";
import { trips, vessels } from "../test/fixtures";
import { efficiencyByVessel, median, statsByVessel, totals } from "./fleetStats";

describe("median", () => {
  it("handles odd, even and empty lists", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBe(0);
  });
});

describe("totals", () => {
  it("adds up trips, distance, fuel and alerts", () => {
    const sum = totals(trips);
    expect(sum.trips).toBe(4);
    expect(sum.distanceNm).toBe(66);
    expect(sum.fuelL).toBe(478);
    expect(sum.critical).toBe(1);
    expect(sum.warning).toBe(1);
    expect(sum.tripsWithAlerts).toBe(2);
  });
});

describe("statsByVessel", () => {
  it("keeps the vessel order and finds the latest trip", () => {
    const [kria, hafdis] = statsByVessel(vessels, trips);
    expect(kria.vessel.id).toBe("kria");
    expect(kria.trips).toBe(2);
    expect(kria.fuelPerNm).toBe(13);
    expect(kria.lastTrip?.id).toBe("20261104-kria-1");
    expect(hafdis.lastTrip?.id).toBe("20261118-hafdis-1");
  });

  it("copes with a vessel without trips", () => {
    const [kria] = statsByVessel(vessels, []);
    expect(kria.trips).toBe(0);
    expect(kria.fuelPerNm).toBe(0);
    expect(kria.lastTrip).toBeNull();
  });
});

describe("efficiencyByVessel", () => {
  it("compares each trip with its own vessel's median", () => {
    const [kria] = efficiencyByVessel(vessels, trips);
    // Kría: the median of 1.4 and 1.0 is 1.2.
    expect(kria.points.map((p) => p.ratio)).toEqual([1.4 / 1.2, 1.0 / 1.2]);
  });
});
