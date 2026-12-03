import type { APIRequestContext } from "@playwright/test";

interface ImpactAlert {
  id: string;
  tripId: string;
  vesselId: string;
  type: string;
  peak: number;
  start: string;
}

/** The hardest hit of the month, read from the same data the app uses. */
export async function hardestHit(request: APIRequestContext): Promise<ImpactAlert> {
  const alerts = (await (await request.get("/data/alerts.json")).json()) as ImpactAlert[];
  return alerts
    .filter((a) => a.type === "impact")
    .reduce((best, a) => (a.peak > best.peak ? a : best));
}

export const VESSEL_NAMES: Record<string, string> = {
  kria: "Kría",
  hafdis: "Hafdís",
  sula: "Súla",
  lundi: "Lundi",
  teista: "Teista",
  solveig: "Sólveig",
  skarfur: "Skarfur",
  mavur: "Mávur",
};
