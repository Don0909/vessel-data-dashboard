import type { TripSummary } from "../types/data";
import { hasAlerts, median } from "./fleetStats";

export const sortOptions = {
  newest: "Newest first",
  oldest: "Oldest first",
  fuel: "Most fuel vs usual",
  longest: "Longest trips",
} as const;

export type SortKey = keyof typeof sortOptions;

export interface TripFilters {
  vessel: string | null;
  alertsOnly: boolean;
  sort: SortKey;
}

export const defaultFilters: TripFilters = { vessel: null, alertsOnly: false, sort: "newest" };

function isSortKey(value: string | null): value is SortKey {
  return value !== null && Object.hasOwn(sortOptions, value);
}

/** Reads filters from the URL. Unknown or malformed values fall back to the defaults. */
export function parseTripFilters(params: URLSearchParams, vesselIds: string[]): TripFilters {
  const vessel = params.get("vessel");
  const sort = params.get("sort");
  return {
    vessel: vessel !== null && vesselIds.includes(vessel) ? vessel : null,
    alertsOnly: params.get("alerts") === "only",
    sort: isSortKey(sort) ? sort : "newest",
  };
}

/** Only non-default values go in the URL, so a clean list has a clean address. */
export function tripFiltersToParams(filters: TripFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.vessel !== null) params.set("vessel", filters.vessel);
  if (filters.alertsOnly) params.set("alerts", "only");
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  return params;
}

/** Fuel per mile compared with the median of the same vessel: 1 is a usual trip. */
function fuelVsUsual(trips: TripSummary[]): Map<string, number> {
  const medians = new Map<string, number>();
  for (const vesselId of new Set(trips.map((t) => t.vesselId))) {
    medians.set(
      vesselId,
      median(trips.filter((t) => t.vesselId === vesselId).map((t) => t.fuelPerNm)),
    );
  }
  return new Map(trips.map((t) => [t.id, t.fuelPerNm / (medians.get(t.vesselId) || 1)]));
}

const newestFirst = (a: TripSummary, b: TripSummary) => b.departure.localeCompare(a.departure);

export function applyTripFilters(trips: TripSummary[], filters: TripFilters): TripSummary[] {
  const ratio = fuelVsUsual(trips); // from all trips, so filtering never changes what is usual
  const comparators: Record<SortKey, (a: TripSummary, b: TripSummary) => number> = {
    newest: newestFirst,
    oldest: (a, b) => -newestFirst(a, b),
    fuel: (a, b) => ratio.get(b.id)! - ratio.get(a.id)! || newestFirst(a, b),
    longest: (a, b) => b.durationMin - a.durationMin || newestFirst(a, b),
  };
  return trips
    .filter((t) => filters.vessel === null || t.vesselId === filters.vessel)
    .filter((t) => !filters.alertsOnly || hasAlerts(t))
    .sort(comparators[filters.sort]);
}
