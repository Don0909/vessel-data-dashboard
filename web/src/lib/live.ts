import type { FleetAlert, TripSamples, TripSummary } from "../types/data";

const DAY_MS = 86_400_000;

/** How much faster than real time the simulated clock can run. */
export const CLOCK_RATES = [1, 10, 60] as const;
export type ClockRate = (typeof CLOCK_RATES)[number];

/**
 * The simulated clock. Logn has no real boats, so the live page replays the month
 * on today's clock: the same day of the month and the same time of day.
 * `anchorSim` was the simulated time at the real moment `anchorReal`.
 */
export interface ClockState {
  anchorReal: number;
  anchorSim: number;
  rate: ClockRate;
}

/** Today's day of the month and time of day, moved into the period (its last day if shorter). */
export function mapToPeriod(realMs: number, periodStartMs: number, periodEndMs: number): number {
  const days = Math.round((periodEndMs - periodStartMs) / DAY_MS);
  const day = Math.min(new Date(realMs).getUTCDate(), days) - 1;
  return periodStartMs + day * DAY_MS + (((realMs % DAY_MS) + DAY_MS) % DAY_MS);
}

/** Simulated time at real time `realMs`; past the end of the period it starts again. */
export function simulatedTime(
  state: ClockState,
  realMs: number,
  periodStartMs: number,
  periodEndMs: number,
): number {
  const raw = state.anchorSim + (realMs - state.anchorReal) * state.rate;
  const length = periodEndMs - periodStartMs;
  return periodStartMs + ((((raw - periodStartMs) % length) + length) % length);
}

export function isAtSea(trip: TripSummary, nowMs: number): boolean {
  return Date.parse(trip.departure) <= nowMs && nowMs < Date.parse(trip.arrival);
}

/** The next trip to leave after `nowMs`, if any is left in the period. */
export function nextDeparture(trips: TripSummary[], nowMs: number): TripSummary | null {
  let next: TripSummary | null = null;
  for (const trip of trips) {
    const at = Date.parse(trip.departure);
    if (at > nowMs && (next === null || at < Date.parse(next.departure))) next = trip;
  }
  return next;
}

export interface LivePosition {
  /** The reading at or just before this moment. */
  index: number;
  lon: number;
  lat: number;
  speedKn: number;
  headingDeg: number;
}

/**
 * Where the boat is `elapsedS` seconds after leaving. Readings come every 30 seconds;
 * in between, the position slides from one to the next so the boat moves smoothly.
 */
export function positionAt(
  samples: TripSamples,
  elapsedS: number,
  intervalS: number,
): LivePosition {
  const last = samples.t.length - 1;
  const exact = Math.max(0, Math.min(last, elapsedS / intervalS));
  const index = Math.floor(exact);
  const next = Math.min(last, index + 1);
  const f = exact - index;
  return {
    index,
    lon: samples.lon[index] + (samples.lon[next] - samples.lon[index]) * f,
    lat: samples.lat[index] + (samples.lat[next] - samples.lat[index]) * f,
    speedKn: samples.speedKn[index],
    headingDeg: samples.headingDeg[index],
  };
}

/**
 * Alerts that have already started, newest first, from the last `windowMs`. Whole-trip
 * fuel alerts are known only when the trip ends, so they are not live events.
 */
export function liveEvents(alerts: FleetAlert[], nowMs: number, windowMs: number): FleetAlert[] {
  return alerts
    .filter((a) => a.type !== "high_fuel_use")
    .filter((a) => {
      const at = Date.parse(a.start);
      return at <= nowMs && at > nowMs - windowMs;
    })
    .sort((a, b) => b.start.localeCompare(a.start));
}

/** Everything the boat has sailed so far: every reading since it left, then where it is now. */
export function sailedSoFar(
  samples: TripSamples,
  position: Pick<LivePosition, "index" | "lon" | "lat">,
): { coords: [number, number][]; impactG: number[] } {
  const coords: [number, number][] = [];
  const impactG: number[] = [];
  for (let i = 0; i <= position.index && i < samples.lat.length; i++) {
    coords.push([samples.lon[i], samples.lat[i]]);
    impactG.push(samples.impactG[i]);
  }
  coords.push([position.lon, position.lat]);
  impactG.push(samples.impactG[Math.min(position.index, samples.impactG.length - 1)] ?? 0);
  return { coords, impactG };
}
