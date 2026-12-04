import { statsByVessel, totals, type Totals } from "@web/lib/fleetStats";
import type { Severity, TripSummary, Vessel, VesselMaintenance } from "@web/types/data";

export interface VesselRow {
  vessel: Vessel;
  trips: number;
  hardHits: number;
  /** "Check hull" when the maintenance rule flags a slow rise in fuel use, as on the web. */
  check: { severity: Severity; message: string } | null;
}

export interface FleetSummary {
  totals: Totals;
  rows: VesselRow[];
  checks: { vessel: Vessel; severity: Severity; message: string }[];
}

/** The phone's fleet screen: the web console's figures, cut down to what fits in one column. */
export function fleetSummary(
  vessels: Vessel[],
  trips: TripSummary[],
  maintenance: VesselMaintenance[],
): FleetSummary {
  const alertOf = (id: string) => maintenance.find((m) => m.vesselId === id)?.alert ?? null;
  const rows = statsByVessel(vessels, trips).map((s) => {
    const alert = alertOf(s.vessel.id);
    return {
      vessel: s.vessel,
      trips: s.trips,
      hardHits: s.hardHits,
      check: alert ? { severity: alert.severity, message: alert.message } : null,
    };
  });
  const checks = rows.flatMap((r) => (r.check ? [{ vessel: r.vessel, ...r.check }] : []));
  // Critical checks first, so the most urgent one is at the top of the screen.
  checks.sort((a, b) => Number(b.severity === "critical") - Number(a.severity === "critical"));
  return { totals: totals(trips), rows, checks };
}

/** "Data from 2 h ago" for the offline banner. */
export function formatAge(savedAt: number, now: number): string {
  const minutes = Math.max(0, Math.round((now - savedAt) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}
