import type { TripSummary, Vessel, VesselMaintenance } from "@web/types/data";
import { fleetSummary, formatAge } from "./fleet";

const vessel = (id: string, name: string): Vessel =>
  ({ id, name, type: "Whale watching boat", homePort: "Reykjavík" }) as Vessel;

const trip = (vesselId: string, impactsOverLimit: number): TripSummary =>
  ({
    vesselId,
    departure: "2026-11-02T09:00:00Z",
    durationMin: 60,
    distanceNm: 10,
    fuelL: 50,
    fuelPerNm: 5,
    impactsOverLimit,
    alertCount: { warning: 0, critical: 0 },
  }) as TripSummary;

const maintenance = (vesselId: string, severity: "warning" | "critical" | null) =>
  ({
    vesselId,
    alert:
      severity === null
        ? null
        : { type: "efficiency_trend", severity, message: `${vesselId} burns more fuel` },
  }) as VesselMaintenance;

describe("fleetSummary", () => {
  const vessels = [vessel("hafdis", "Hafdís"), vessel("lundi", "Lundi"), vessel("kria", "Kría")];
  const trips = [trip("hafdis", 1), trip("lundi", 4), trip("lundi", 2)];

  it("keeps the vessel order and counts trips and hard hits per vessel", () => {
    const summary = fleetSummary(vessels, trips, []);
    expect(summary.rows.map((r) => [r.vessel.name, r.trips, r.hardHits])).toEqual([
      ["Hafdís", 1, 1],
      ["Lundi", 2, 6],
      ["Kría", 0, 0],
    ]);
    expect(summary.totals).toMatchObject({ trips: 3, hardHits: 7, fuelL: 150 });
  });

  it("marks the vessels the maintenance rule flags, critical first", () => {
    const summary = fleetSummary(vessels, trips, [
      maintenance("hafdis", "warning"),
      maintenance("lundi", null),
      maintenance("kria", "critical"),
    ]);
    expect(summary.rows.map((r) => r.check?.severity ?? "ok")).toEqual([
      "warning",
      "ok",
      "critical",
    ]);
    expect(summary.checks.map((c) => c.vessel.name)).toEqual(["Kría", "Hafdís"]);
  });
});

describe("formatAge", () => {
  const hour = 60 * 60 * 1000;
  it.each([
    [0, "just now"],
    [5 * 60 * 1000, "5 min ago"],
    [2 * hour, "2 h ago"],
    [3 * 24 * hour, "3 days ago"],
  ])("says %d ms is %s", (age, text) => {
    expect(formatAge(10 * 24 * hour - age, 10 * 24 * hour)).toBe(text);
  });
});
