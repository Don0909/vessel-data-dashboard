import type { AlertType, FleetAlert, Severity } from "../types/data";
import { alertLabel } from "./alerts";

export const alertSortOptions = {
  newest: "Newest first",
  severity: "Most severe first",
} as const;

export type AlertSortKey = keyof typeof alertSortOptions;

export interface AlertFilters {
  vessel: string | null;
  type: AlertType | null;
  severity: Severity | null;
  sort: AlertSortKey;
}

export const defaultAlertFilters: AlertFilters = {
  vessel: null,
  type: null,
  severity: null,
  sort: "newest",
};

const isType = (v: string | null): v is AlertType => v !== null && Object.hasOwn(alertLabel, v);
const isSeverity = (v: string | null): v is Severity => v === "critical" || v === "warning";
const isSort = (v: string | null): v is AlertSortKey =>
  v !== null && Object.hasOwn(alertSortOptions, v);

/** Reads filters from the URL. Unknown or malformed values fall back to the defaults. */
export function parseAlertFilters(params: URLSearchParams, vesselIds: string[]): AlertFilters {
  const vessel = params.get("vessel");
  const type = params.get("type");
  const severity = params.get("severity");
  const sort = params.get("sort");
  return {
    vessel: vessel !== null && vesselIds.includes(vessel) ? vessel : null,
    type: isType(type) ? type : null,
    severity: isSeverity(severity) ? severity : null,
    sort: isSort(sort) ? sort : "newest",
  };
}

/** Only non-default values go in the URL, so the full list has a clean address. */
export function alertFiltersToParams(filters: AlertFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.vessel !== null) params.set("vessel", filters.vessel);
  if (filters.type !== null) params.set("type", filters.type);
  if (filters.severity !== null) params.set("severity", filters.severity);
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  return params;
}

const rank: Record<Severity, number> = { critical: 0, warning: 1 };
const newestFirst = (a: FleetAlert, b: FleetAlert) => b.start.localeCompare(a.start);

export function applyAlertFilters(alerts: FleetAlert[], filters: AlertFilters): FleetAlert[] {
  const order =
    filters.sort === "severity"
      ? (a: FleetAlert, b: FleetAlert) => rank[a.severity] - rank[b.severity] || newestFirst(a, b)
      : newestFirst;
  return alerts
    .filter((a) => filters.vessel === null || a.vesselId === filters.vessel)
    .filter((a) => filters.type === null || a.type === filters.type)
    .filter((a) => filters.severity === null || a.severity === filters.severity)
    .sort(order);
}

/** Where an alert opens: the replay at the alert, or the trip for whole-trip alerts. */
export function replayLink(alert: FleetAlert): string {
  return alert.type === "high_fuel_use"
    ? `/trips/${alert.tripId}`
    : `/trips/${alert.tripId}?alert=${encodeURIComponent(alert.id)}`;
}
