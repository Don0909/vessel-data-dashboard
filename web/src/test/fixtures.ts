import type { TripDetail, TripSummary, Vessel } from "../types/data";

export const vessels: Vessel[] = [
  {
    id: "kria",
    name: "Kría",
    type: "Passenger boat",
    homePort: "Reykjavík",
    cruiseSpeedKn: 18,
    maxSpeedKn: 22,
  },
  {
    id: "hafdis",
    name: "Hafdís",
    type: "Whale watching boat",
    homePort: "Reykjavík",
    cruiseSpeedKn: 10,
    maxSpeedKn: 14,
  },
];

export function makeTrip(overrides: Partial<TripSummary> = {}): TripSummary {
  return {
    id: "20261102-kria-1",
    vesselId: "kria",
    routeId: "rvk-akr",
    routeName: "Reykjavík to Akranes",
    fromPort: "Reykjavík",
    toPort: "Akranes",
    departure: "2026-11-02T08:05:00Z",
    arrival: "2026-11-02T08:44:00Z",
    durationMin: 39,
    distanceNm: 10,
    avgSpeedKn: 15.4,
    maxSpeedKn: 18.9,
    fuelL: 110,
    fuelPerNm: 11,
    efficiency: 1.0,
    seaState: "calm",
    safeSpeedKn: 21.5,
    maxImpactG: 1.2,
    impactsOverLimit: 0,
    alertCount: { warning: 0, critical: 0 },
    alerts: [],
    ...overrides,
  };
}

export const trips: TripSummary[] = [
  makeTrip({
    id: "20261118-hafdis-1",
    vesselId: "hafdis",
    routeId: "rvk-whales",
    routeName: "Whale watching, Faxaflói",
    toPort: "Reykjavík",
    departure: "2026-11-18T10:04:00Z",
    arrival: "2026-11-18T13:40:00Z",
    durationMin: 216,
    distanceNm: 23,
    fuelL: 110,
    fuelPerNm: 4.8,
    efficiency: 1.02,
    seaState: "rough",
    alertCount: { warning: 0, critical: 1 },
    alerts: [{ type: "heavy_roll", severity: "critical" }],
  }),
  makeTrip({
    id: "20261110-hafdis-1",
    vesselId: "hafdis",
    routeId: "rvk-whales",
    routeName: "Whale watching, Faxaflói",
    toPort: "Reykjavík",
    departure: "2026-11-10T13:02:00Z",
    distanceNm: 23,
    durationMin: 210,
    fuelL: 108,
    fuelPerNm: 4.7,
    efficiency: 0.98,
  }),
  makeTrip({
    id: "20261104-kria-1",
    departure: "2026-11-04T08:03:00Z",
    fuelL: 150,
    fuelPerNm: 15,
    efficiency: 1.4,
    alertCount: { warning: 1, critical: 0 },
    alerts: [{ type: "high_fuel_use", severity: "warning" }],
  }),
  makeTrip(),
];

export function makeDetail(): TripDetail {
  const n = 6;
  return {
    trip: makeTrip({
      alertCount: { warning: 0, critical: 1 },
      alerts: [{ type: "overspeed", severity: "critical" }],
      maxSpeedKn: 24,
    }),
    samples: {
      t: [0, 30, 60, 90, 120, 150],
      lat: Array.from({ length: n }, (_, i) => 64.15 + i * 0.01),
      lon: Array.from({ length: n }, () => -21.95),
      speedKn: [0, 5, 18, 24, 18, 0],
      fuelLph: [10, 14, 180, 300, 180, 10],
      rpm: [650, 900, 1900, 2300, 1900, 650],
      pitchDeg: [0, 1, -1, 2, 0, 0],
      rollDeg: [0, 2, -3, 4, -2, 0],
      impactG: [0, 0.3, 0.8, 1.2, 0.7, 0],
      headingDeg: [0, 0, 0, 0, 0, 0],
    },
    alerts: [
      {
        id: "20261102-kria-1-1",
        type: "overspeed",
        severity: "critical",
        startS: 60,
        endS: 120,
        start: "2026-11-02T08:06:00Z",
        end: "2026-11-02T08:07:00Z",
        peak: 24,
        threshold: 22,
        unit: "kn",
        message: "Speed reached 24.0 kn, over the 22 kn limit for 2 min.",
      },
    ],
  };
}
