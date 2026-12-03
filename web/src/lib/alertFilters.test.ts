import { describe, expect, it } from "vitest";
import type { FleetAlert } from "../types/data";
import {
  alertFiltersToParams,
  applyAlertFilters,
  defaultAlertFilters,
  parseAlertFilters,
  replayLink,
} from "./alertFilters";

const ids = ["kria", "hafdis"];

function alert(overrides: Partial<FleetAlert>): FleetAlert {
  return {
    id: "20261102-kria-1-1",
    tripId: "20261102-kria-1",
    vesselId: "kria",
    type: "impact",
    severity: "warning",
    startS: 60,
    endS: 120,
    start: "2026-11-02T08:06:00Z",
    end: "2026-11-02T08:07:00Z",
    peak: 3.4,
    threshold: 3,
    unit: "g",
    message: "Impact of 3.4 g.",
    ...overrides,
  };
}

const alerts = [
  alert({ id: "a", start: "2026-11-02T08:06:00Z" }),
  alert({ id: "b", start: "2026-11-20T10:00:00Z", severity: "critical", vesselId: "hafdis" }),
  alert({ id: "c", start: "2026-11-25T09:00:00Z", type: "overspeed" }),
];

describe("alert filters", () => {
  it("reads valid filters from the URL and ignores the rest", () => {
    const params = new URLSearchParams("vessel=hafdis&type=impact&severity=critical&sort=severity");
    expect(parseAlertFilters(params, ids)).toEqual({
      vessel: "hafdis",
      type: "impact",
      severity: "critical",
      sort: "severity",
    });
    const junk = new URLSearchParams("vessel=nope&type=toString&severity=loud&sort=x");
    expect(parseAlertFilters(junk, ids)).toEqual(defaultAlertFilters);
  });

  it("writes only what is not the default", () => {
    expect(alertFiltersToParams(defaultAlertFilters).toString()).toBe("");
    expect(alertFiltersToParams({ ...defaultAlertFilters, type: "impact" }).toString()).toBe(
      "type=impact",
    );
  });

  it("filters and sorts", () => {
    expect(applyAlertFilters(alerts, defaultAlertFilters).map((a) => a.id)).toEqual([
      "c",
      "b",
      "a",
    ]);
    expect(
      applyAlertFilters(alerts, { ...defaultAlertFilters, sort: "severity" }).map((a) => a.id),
    ).toEqual(["b", "c", "a"]);
    expect(
      applyAlertFilters(alerts, { ...defaultAlertFilters, vessel: "kria", type: "impact" }).map(
        (a) => a.id,
      ),
    ).toEqual(["a"]);
  });

  it("links an alert to its moment in the replay", () => {
    expect(replayLink(alerts[0])).toBe("/trips/20261102-kria-1?alert=a");
    expect(replayLink(alert({ type: "high_fuel_use" }))).toBe("/trips/20261102-kria-1");
  });
});
