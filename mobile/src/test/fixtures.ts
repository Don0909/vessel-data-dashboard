import type {
  FleetAlert,
  TripDetail,
  TripSummary,
  Vessel,
  VesselMaintenance,
} from "@web/types/data";

export const vessels: Vessel[] = [
  {
    id: "lundi",
    name: "Lundi",
    type: "Rigid inflatable boat",
    homePort: "Reykjavík",
    cruiseSpeedKn: 24,
    maxSpeedKn: 30,
  },
  {
    id: "solveig",
    name: "Sólveig",
    type: "Fishing vessel",
    homePort: "Keflavík",
    cruiseSpeedKn: 9,
    maxSpeedKn: 11,
  },
];

const trip = (id: string, vesselId: string, impactsOverLimit: number): TripSummary =>
  ({
    id,
    vesselId,
    routeId: "rvk-islands",
    routeName: "Island coast tour",
    fromPort: "Reykjavík",
    toPort: "Reykjavík",
    departure: "2026-11-30T13:37:00Z",
    arrival: "2026-11-30T14:40:00Z",
    durationMin: 63,
    distanceNm: 20,
    avgSpeedKn: 19,
    maxSpeedKn: 32.8,
    fuelL: 120,
    fuelPerNm: 6,
    efficiency: 1,
    seaState: "calm",
    safeSpeedKn: 28.5,
    maxImpactG: 2.1,
    impactsOverLimit,
    alertCount: { warning: 0, critical: 1 },
    alerts: [],
  }) as TripSummary;

export const trips: TripSummary[] = [
  trip("20261130-lundi-2", "lundi", 3),
  trip("t2", "solveig", 0),
];

export const maintenance: VesselMaintenance[] = [
  { vesselId: "lundi", baselineEfficiency: 1, daily: [], alert: null },
  {
    vesselId: "solveig",
    baselineEfficiency: 1,
    daily: [],
    alert: {
      type: "efficiency_trend",
      severity: "warning",
      since: "2026-11-20",
      worseByPct: 8,
      perWeekPct: 3.5,
      message: "Sólveig burns 8 % more fuel than at the start of the month.",
    },
  },
];

export const alerts: FleetAlert[] = [
  {
    id: "20261130-lundi-2-1",
    type: "overspeed",
    severity: "critical",
    startS: 60,
    endS: 120,
    start: "2026-11-30T13:52:30Z",
    end: "2026-11-30T13:56:30Z",
    peak: 32.8,
    threshold: 30,
    unit: "kn",
    message: "Speed reached 32.8 kn, over the 30 kn limit for 4.5 min.",
    tripId: "20261130-lundi-2",
    vesselId: "lundi",
  },
  {
    id: "t2-1",
    type: "impact",
    severity: "warning",
    startS: 0,
    endS: 30,
    start: "2026-11-29T09:05:00Z",
    end: "2026-11-29T09:05:30Z",
    peak: 3.6,
    threshold: 3,
    unit: "g",
    message: "Impact of 3.6 g, over the 3 g limit.",
    tripId: "t2",
    vesselId: "solveig",
  },
];

export const tripDetail: TripDetail = {
  trip: trips[0],
  alerts: [alerts[0]],
  samples: {
    t: [0, 30, 60, 90, 120, 150],
    lat: [64.15, 64.16, 64.17, 64.18, 64.17, 64.15],
    lon: [-21.95, -21.9, -21.85, -21.8, -21.75, -21.95],
    speedKn: [5, 20, 31, 32.8, 31, 8],
    fuelLph: [10, 40, 80, 90, 80, 12],
    rpm: [800, 1800, 2600, 2700, 2600, 900],
    pitchDeg: [0, 1, 2, 2, 1, 0],
    rollDeg: [0, 2, -3, 4, -2, 0],
    impactG: [1, 1.2, 2.1, 1.9, 1.4, 1],
    headingDeg: [0, 45, 60, 80, 120, 200],
  },
};

/** What each data file returns in screen tests. */
export const files: Record<string, unknown> = {
  "vessels.json": vessels,
  "trips.json": trips,
  "maintenance.json": maintenance,
  "alerts.json": alerts,
  "trips/20261130-lundi-2.json": tripDetail,
};
