import type { TripSummary, Vessel } from "../types/data";

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export interface Totals {
  trips: number;
  distanceNm: number;
  fuelL: number;
  hours: number;
  critical: number;
  warning: number;
  tripsWithAlerts: number;
  /** Readings at or over the impact limit. */
  hardHits: number;
}

export function totals(trips: TripSummary[]): Totals {
  return trips.reduce<Totals>(
    (sum, trip) => ({
      trips: sum.trips + 1,
      distanceNm: sum.distanceNm + trip.distanceNm,
      fuelL: sum.fuelL + trip.fuelL,
      hours: sum.hours + trip.durationMin / 60,
      critical: sum.critical + trip.alertCount.critical,
      warning: sum.warning + trip.alertCount.warning,
      tripsWithAlerts:
        sum.tripsWithAlerts + (trip.alertCount.critical + trip.alertCount.warning > 0 ? 1 : 0),
      hardHits: sum.hardHits + trip.impactsOverLimit,
    }),
    {
      trips: 0,
      distanceNm: 0,
      fuelL: 0,
      hours: 0,
      critical: 0,
      warning: 0,
      tripsWithAlerts: 0,
      hardHits: 0,
    },
  );
}

export interface VesselStats extends Totals {
  vessel: Vessel;
  fuelPerNm: number;
  medianFuelPerNm: number;
  lastTrip: TripSummary | null;
}

/** One row per vessel, in the order of the vessels file. */
export function statsByVessel(vessels: Vessel[], trips: TripSummary[]): VesselStats[] {
  return vessels.map((vessel) => {
    const own = trips.filter((t) => t.vesselId === vessel.id);
    const sum = totals(own);
    const lastTrip = own.reduce<TripSummary | null>(
      (latest, t) => (latest === null || t.departure > latest.departure ? t : latest),
      null,
    );
    return {
      ...sum,
      vessel,
      fuelPerNm: sum.distanceNm > 0 ? sum.fuelL / sum.distanceNm : 0,
      medianFuelPerNm: median(own.map((t) => t.fuelPerNm)),
      lastTrip,
    };
  });
}

export interface EfficiencyPoint {
  trip: TripSummary;
  /** Efficiency divided by the vessel's median efficiency: 1 is a usual trip. */
  ratio: number;
}

/**
 * Each trip's fuel use compared with what is normal for its own vessel, with speed taken
 * out: efficiency is fuel burned against what the boat should need at the speeds sailed.
 */
export function efficiencyByVessel(
  vessels: Vessel[],
  trips: TripSummary[],
): { vessel: Vessel; points: EfficiencyPoint[] }[] {
  return vessels.map((vessel) => {
    const own = trips.filter((t) => t.vesselId === vessel.id);
    const typical = median(own.map((t) => t.efficiency));
    return {
      vessel,
      points: own.map((trip) => ({ trip, ratio: typical > 0 ? trip.efficiency / typical : 0 })),
    };
  });
}

export function hasAlerts(trip: TripSummary): boolean {
  return trip.alertCount.critical + trip.alertCount.warning > 0;
}

/** A ratio to the usual value as a signed percentage: 1.38 becomes "+38%". */
export function percentVsUsual(ratio: number): string {
  const pct = Math.round((ratio - 1) * 100);
  if (pct === 0) return "usual";
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`;
}
