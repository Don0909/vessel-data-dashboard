// Shapes of the JSON files written by generator/vessel_data/export.py.

export interface Vessel {
  id: string;
  name: string;
  type: string;
  homePort: string;
  cruiseSpeedKn: number;
  maxSpeedKn: number;
}

export type SeaState = "calm" | "moderate" | "rough";
export type Severity = "warning" | "critical";
export type AlertType = "overspeed" | "heavy_roll" | "fuel_spike" | "high_fuel_use" | "impact";

export interface TripSummary {
  id: string;
  vesselId: string;
  routeId: string;
  routeName: string;
  fromPort: string;
  toPort: string;
  departure: string;
  arrival: string;
  durationMin: number;
  distanceNm: number;
  avgSpeedKn: number;
  maxSpeedKn: number;
  fuelL: number;
  fuelPerNm: number;
  /** Fuel burned ÷ fuel the reference curve expects at the speeds sailed: 1.0 is a healthy boat. */
  efficiency: number;
  seaState: SeaState;
  /** Speed guidance for this vessel in this trip's seas. */
  safeSpeedKn: number;
  maxImpactG: number;
  /** Readings at or over the impact limit. */
  impactsOverLimit: number;
  alertCount: Record<Severity, number>;
  alerts: { type: AlertType; severity: Severity }[];
}

export interface TripAlert {
  id: string;
  type: AlertType;
  severity: Severity;
  startS: number;
  endS: number;
  start: string;
  end: string;
  peak: number;
  threshold: number;
  unit: string;
  message: string;
}

/** One row of alerts.json: a trip alert with the trip and vessel it belongs to. */
export interface FleetAlert extends TripAlert {
  tripId: string;
  vesselId: string;
}

export interface TripSamples {
  t: number[];
  lat: number[];
  lon: number[];
  speedKn: number[];
  fuelLph: number[];
  rpm: number[];
  pitchDeg: number[];
  rollDeg: number[];
  /** Peak vertical acceleration in each 30-second window, in g. */
  impactG: number[];
  /** Course over ground, 0 = north. */
  headingDeg: number[];
}

export interface TripDetail {
  trip: TripSummary;
  samples: TripSamples;
  alerts: TripAlert[];
}

/** fleet-tracks.json: every trip's track (a point every 5 minutes) and every hard hit. */
export interface FleetTracks {
  tracks: { tripId: string; vesselId: string; coords: [number, number][] }[];
  impacts: { tripId: string; vesselId: string; lon: number; lat: number; g: number; t: number }[];
}

/** One vessel in maintenance.json: its fuel efficiency trend and, if it needs a check, why. */
export interface VesselMaintenance {
  vesselId: string;
  /** Median of fuel burned ÷ expected fuel in the first week. */
  baselineEfficiency: number;
  /** Daily median efficiency ÷ baseline: 1.08 means 8 % more fuel than normal. */
  daily: { date: string; ratio: number }[];
  alert: {
    type: "efficiency_trend";
    severity: Severity;
    since: string;
    worseByPct: number;
    perWeekPct: number;
    message: string;
  } | null;
}

/** One block of days in weekly.json; the last one is nine days long. */
export interface WeekRange {
  number: number;
  start: string;
  end: string;
  days: number;
}

export interface WeekNumbers {
  trips: number;
  /** Share of the readings under way more than 1 kn above the safe speed; null with no trips. */
  overSafePct: number | null;
  /** Readings of 3 g or more. */
  hardHits: number;
}

/** A clear change between the first and second half of the month, written by the generator. */
export interface WeeklyFinding {
  vesselId: string;
  overSafePctBefore: number;
  overSafePctAfter: number;
  hardHitsBefore: number;
  hardHitsAfter: number;
  message: string;
}

export interface Weekly {
  weeks: WeekRange[];
  fleet: WeekNumbers[];
  vessels: { vesselId: string; weeks: WeekNumbers[] }[];
  findings: WeeklyFinding[];
}

export interface DatasetMeta {
  seed: number;
  periodStart: string;
  periodEnd: string;
  sampleIntervalS: number;
  rules: {
    overspeedMinS: number;
    rollLimitDeg: number;
    rollMinS: number;
    fuelRatioLimit: number;
    fuelWindowS: number;
    fuelMinS: number;
    highFuelRatio: number;
    impactLimitG: number;
    impactCriticalG: number;
    safeSpeedFactor: Record<SeaState, number>;
    efficiencyLimitPct: number;
    efficiencyCriticalPct: number;
    efficiencyWindowDays: number;
    efficiencyMinDaysOver: number;
  };
}
