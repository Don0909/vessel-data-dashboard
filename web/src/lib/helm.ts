import type { TripAlert } from "../types/data";
import { formatNumber } from "./format";

export type HelmTone = "critical" | "warning" | "advice" | "ok";

export interface HelmMessage {
  tone: HelmTone;
  text: string;
}

const LINGER_S = 60;
const rank = { critical: 0, warning: 1 } as const;

/**
 * The one thing the skipper should read now. A busy helm screen gets ignored, so
 * there is never more than one message: an active alert (critical first, then the
 * newest), else advice about speed, else a calm "within limits".
 */
export function helmMessage(
  alerts: TripAlert[],
  seconds: number,
  speedKn: number,
  safeSpeedKn: number,
): HelmMessage {
  const active = alerts
    .filter((a) => a.type !== "high_fuel_use")
    .filter((a) => a.startS <= seconds && seconds <= a.endS + LINGER_S)
    .sort((a, b) => rank[a.severity] - rank[b.severity] || b.startS - a.startS)[0];
  const safe = `${formatNumber(safeSpeedKn, 1)} kn`;

  if (active) {
    const text: Record<string, string> = {
      impact: `Hard hit of ${formatNumber(active.peak, 1)} g. Slow down below ${safe}.`,
      overspeed: `Over the speed limit. Slow down below ${formatNumber(active.threshold, 0)} kn.`,
      heavy_roll: `Heavy roll of ${formatNumber(active.peak, 0)}°. Change course or speed.`,
      fuel_spike: "Fuel burn far above normal. Check the engine.",
    };
    return { tone: active.severity, text: text[active.type] ?? active.message };
  }
  if (speedKn > safeSpeedKn + 0.5) {
    return { tone: "advice", text: `Above the safe speed for these seas. Hold below ${safe}.` };
  }
  return { tone: "ok", text: "Within limits." };
}

/** The hardest hit in the last `window` readings, up to and including `index`. */
export function recentPeak(values: number[], index: number, window = 4): number {
  const start = Math.max(0, index - window + 1);
  return Math.max(0, ...values.slice(start, index + 1));
}

const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function cardinal(degrees: number): string {
  return POINTS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];
}
