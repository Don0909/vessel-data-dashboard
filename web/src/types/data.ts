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
  seaState: SeaState;
  /** Speed guidance for this vessel in this trip's seas. */
  safeSpeedKn: number;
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
}

export interface TripDetail {
  trip: TripSummary;
  samples: TripSamples;
  alerts: TripAlert[];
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
  };
}
