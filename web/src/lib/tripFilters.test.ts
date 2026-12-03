import { describe, expect, it } from "vitest";
import { trips } from "../test/fixtures";
import {
  applyTripFilters,
  defaultFilters,
  parseTripFilters,
  tripFiltersToParams,
} from "./tripFilters";

const ids = ["kria", "hafdis"];

describe("parseTripFilters", () => {
  it("reads every filter from the URL", () => {
    const params = new URLSearchParams("vessel=hafdis&alerts=only&sort=fuel");
    expect(parseTripFilters(params, ids)).toEqual({
      vessel: "hafdis",
      alertsOnly: true,
      sort: "fuel",
    });
  });

  it("ignores unknown vessels and sort orders", () => {
    const params = new URLSearchParams("vessel=titanic&alerts=yes&sort=random");
    expect(parseTripFilters(params, ids)).toEqual(defaultFilters);
  });

  it("does not treat inherited object keys as sort orders", () => {
    expect(parseTripFilters(new URLSearchParams("sort=toString"), ids).sort).toBe("newest");
  });
});

describe("tripFiltersToParams", () => {
  it("leaves defaults out of the URL", () => {
    expect(tripFiltersToParams(defaultFilters).toString()).toBe("");
  });

  it("round-trips through the URL", () => {
    const filters = { vessel: "kria", alertsOnly: true, sort: "oldest" as const };
    expect(parseTripFilters(tripFiltersToParams(filters), ids)).toEqual(filters);
  });
});

describe("applyTripFilters", () => {
  it("filters by vessel and alerts", () => {
    const result = applyTripFilters(trips, { ...defaultFilters, vessel: "kria", alertsOnly: true });
    expect(result.map((t) => t.id)).toEqual(["20261104-kria-1"]);
  });

  it("sorts newest first by default and can sort by fuel use", () => {
    expect(applyTripFilters(trips, defaultFilters)[0].id).toBe("20261118-hafdis-1");
    // Kría at 1.4 against its median of 1.2 is the most unusual; each vessel is
    // compared with its own usual, whatever its absolute numbers.
    expect(applyTripFilters(trips, { ...defaultFilters, sort: "fuel" })[0].id).toBe(
      "20261104-kria-1",
    );
    const hafdisOnly = trips
      .filter((t) => t.vesselId === "hafdis")
      .map((t) => ({ ...t, efficiency: t.efficiency * 4 }));
    expect(
      applyTripFilters([...hafdisOnly, ...trips.filter((t) => t.vesselId === "kria")], {
        ...defaultFilters,
        sort: "fuel",
      })[0].id,
    ).toBe("20261104-kria-1");
    expect(applyTripFilters(trips, { ...defaultFilters, sort: "oldest" })[0].id).toBe(
      "20261102-kria-1",
    );
  });

  it("does not change the list it was given", () => {
    const copy = [...trips];
    applyTripFilters(trips, { ...defaultFilters, sort: "oldest" });
    expect(trips).toEqual(copy);
  });
});
