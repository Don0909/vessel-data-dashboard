import type { FleetAlert, Vessel, VesselMaintenance, Weekly } from "../types/data";
import { formatDate, formatNumber } from "./format";

export interface TourStop {
  title: string;
  detail: string;
  /** A route in the app, or "#id" for a section of the fleet page. */
  to: string;
}

/** Seconds of the trip shown before a hit, so the helm view opens with the boat on its way. */
export const HELM_LEAD_S = 90;

/**
 * The guided first look, built from the data so it always points at real moments:
 * the hardest hit, the same moment at the helm, the slow problem, the weekly change and
 * the live view.
 * Stops whose data is missing are left out.
 */
export function tourStops(
  alerts: FleetAlert[],
  maintenance: VesselMaintenance[],
  weekly: Weekly | undefined,
  vessels: Vessel[],
): TourStop[] {
  const name = (id: string) => vessels.find((v) => v.id === id)?.name ?? id;
  const stops: TourStop[] = [];

  const hardest = alerts
    .filter((a) => a.type === "impact")
    .reduce<FleetAlert | null>((best, a) => (best === null || a.peak > best.peak ? a : best), null);
  if (hardest) {
    stops.push({
      title: "Replay the hardest hit",
      detail: `${name(hardest.vesselId)} took ${formatNumber(hardest.peak, 1)} g on ${formatDate(hardest.start)}.`,
      to: `/trips/${hardest.tripId}?alert=${hardest.id}`,
    });
    stops.push({
      title: "See it from the helm",
      detail: "The same moment as the skipper would see it: speed, guidance and one clear message.",
      to: `/helm/${hardest.tripId}?t=${Math.max(0, hardest.startS - HELM_LEAD_S)}`,
    });
  }

  const wearing = maintenance.find((m) => m.alert !== null);
  if (wearing?.alert) {
    stops.push({
      title: "Catch a slow problem",
      detail: `${name(wearing.vesselId)} burns ${formatNumber(wearing.alert.worseByPct, 1)} % more fuel than in its first week. No single trip shows it.`,
      to: "#maintenance-title",
    });
  }

  const finding = weekly?.findings[0];
  if (finding) {
    stops.push({
      title: "See what got better",
      detail: `${name(finding.vesselId)}: time above the safe speed fell from ${formatNumber(finding.overSafePctBefore, 1)} % to ${formatNumber(finding.overSafePctAfter, 1)} %, and hard hits from ${finding.hardHitsBefore} to ${finding.hardHitsAfter}.`,
      to: "#weekly-title",
    });
  }

  if (stops.length > 0) {
    stops.push({
      title: "Watch the fleet live",
      detail:
        "Today's clock, this month's boats: readings every 30 seconds, alerts as they happen.",
      to: "/live",
    });
  }
  return stops;
}
