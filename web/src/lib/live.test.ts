import { describe, expect, it } from "vitest";
import { makeDetail, makeTrip } from "../test/fixtures";
import type { FleetAlert } from "../types/data";
import {
  isAtSea,
  liveEvents,
  mapToPeriod,
  nextDeparture,
  positionAt,
  sailedSoFar,
  simulatedTime,
} from "./live";

const START = Date.parse("2026-11-01T00:00:00Z");
const END = Date.parse("2026-12-01T00:00:00Z");
const at = (iso: string) => Date.parse(iso);

describe("mapToPeriod", () => {
  it("keeps the day of the month and the time of day", () => {
    expect(mapToPeriod(at("2026-12-03T14:05:09Z"), START, END)).toBe(at("2026-11-03T14:05:09Z"));
  });

  it("uses the last day when the month is shorter", () => {
    expect(mapToPeriod(at("2027-01-31T06:00:00Z"), START, END)).toBe(at("2026-11-30T06:00:00Z"));
  });
});

describe("simulatedTime", () => {
  const state = { anchorReal: 1_000, anchorSim: at("2026-11-03T14:00:00Z"), rate: 10 as const };

  it("runs at the clock's rate from the anchor", () => {
    expect(simulatedTime(state, 1_000 + 6_000, START, END)).toBe(at("2026-11-03T14:01:00Z"));
  });

  it("starts the month again after its end", () => {
    const late = { ...state, anchorSim: at("2026-11-30T23:59:00Z"), rate: 1 as const };
    expect(simulatedTime(late, 1_000 + 120_000, START, END)).toBe(at("2026-11-01T00:01:00Z"));
  });
});

describe("trips at sea", () => {
  const trip = makeTrip(); // 08:05 to 08:44 on 2 Nov
  const later = makeTrip({ id: "later", departure: "2026-11-02T12:00:00Z" });

  it("knows which trips are out and which leaves next", () => {
    expect(isAtSea(trip, at("2026-11-02T08:30:00Z"))).toBe(true);
    expect(isAtSea(trip, at("2026-11-02T08:44:00Z"))).toBe(false);
    expect(nextDeparture([later, trip], at("2026-11-02T07:00:00Z"))?.id).toBe(trip.id);
    expect(nextDeparture([later, trip], at("2026-11-02T09:00:00Z"))?.id).toBe("later");
    expect(nextDeparture([later, trip], at("2026-11-02T13:00:00Z"))).toBeNull();
  });
});

describe("positionAt", () => {
  const { samples } = makeDetail(); // a reading every 30 s, 0.01° of latitude apart

  it("slides between readings and stops at the last one", () => {
    const halfway = positionAt(samples, 45, 30);
    expect(halfway.index).toBe(1);
    expect(halfway.lat).toBeCloseTo(64.165, 6);
    expect(halfway.speedKn).toBe(samples.speedKn[1]);
    expect(positionAt(samples, 9_999, 30).index).toBe(samples.t.length - 1);
  });
});

describe("liveEvents", () => {
  const alert = (id: string, start: string, type: FleetAlert["type"] = "impact"): FleetAlert => ({
    id,
    tripId: "t",
    vesselId: "kria",
    type,
    severity: "warning",
    startS: 0,
    endS: 0,
    start,
    end: start,
    peak: 3.2,
    threshold: 3,
    unit: "g",
    message: "",
  });

  it("lists what has started in the window, newest first, without whole-trip alerts", () => {
    const now = at("2026-11-02T09:00:00Z");
    const events = liveEvents(
      [
        alert("old", "2026-11-02T07:00:00Z"),
        alert("a", "2026-11-02T08:30:00Z"),
        alert("b", "2026-11-02T08:50:00Z"),
        alert("fuel", "2026-11-02T08:55:00Z", "high_fuel_use"),
        alert("future", "2026-11-02T09:10:00Z"),
      ],
      now,
      3_600_000,
    );
    expect(events.map((e) => e.id)).toEqual(["b", "a"]);
  });
});

describe("sailedSoFar", () => {
  it("keeps every reading since departure and ends where the boat is now", () => {
    const { samples } = makeDetail();
    const position = { index: 2, lon: -21.9, lat: 64.2 };
    const sailed = sailedSoFar(samples, position);
    expect(sailed.coords).toEqual([
      [samples.lon[0], samples.lat[0]],
      [samples.lon[1], samples.lat[1]],
      [samples.lon[2], samples.lat[2]],
      [-21.9, 64.2],
    ]);
    expect(sailed.impactG).toEqual([
      samples.impactG[0],
      samples.impactG[1],
      samples.impactG[2],
      samples.impactG[2],
    ]);
  });
});
