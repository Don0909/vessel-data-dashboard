import type { Severity, TripAlert, TripSamples } from "../../types/data";

/** [longitude, latitude], the order map libraries and GeoJSON use. */
export type LonLat = [number, number];
export type Bounds = [LonLat, LonLat]; // [south-west, north-east]

export function trackCoords(
  samples: TripSamples,
  first = 0,
  last = samples.lat.length - 1,
): LonLat[] {
  const coords: LonLat[] = [];
  for (let i = Math.max(0, first); i <= last && i < samples.lat.length; i++) {
    coords.push([samples.lon[i], samples.lat[i]]);
  }
  return coords;
}

export function boundsOf(coords: LonLat[]): Bounds {
  let [west, south] = coords[0];
  let [east, north] = coords[0];
  for (const [lon, lat] of coords) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return [
    [west, south],
    [east, north],
  ];
}

export interface AlertSegment {
  id: string;
  severity: Severity;
  message: string;
  coords: LonLat[];
}

/** The stretch of track each alert covers (at least two points, so it can be drawn). */
export function alertSegments(
  samples: TripSamples,
  alerts: TripAlert[],
  intervalS: number,
): AlertSegment[] {
  return alerts.map((alert) => {
    const first = Math.round(alert.startS / intervalS);
    const last = Math.round(alert.endS / intervalS);
    const end = Math.min(Math.max(last, first + 1), samples.lat.length - 1);
    return {
      id: alert.id,
      severity: alert.severity,
      message: alert.message,
      coords: trackCoords(samples, Math.min(first, end - 1), end),
    };
  });
}

/**
 * Flat projection for the no-WebGL fallback: longitude shrinks with the cosine of
 * the latitude, so at 64° north the track keeps its real shape.
 */
export function projectFlat(coords: LonLat[], width: number, height: number, padding = 16) {
  const [[west, south], [east, north]] = boundsOf(coords);
  const midLat = ((south + north) / 2) * (Math.PI / 180);
  const spanX = Math.max((east - west) * Math.cos(midLat), 1e-6);
  const spanY = Math.max(north - south, 1e-6);
  const scale = Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;
  return (point: LonLat): [number, number] => [
    offsetX + (point[0] - west) * Math.cos(midLat) * scale,
    offsetY + (north - point[1]) * scale,
  ];
}

/** How far along the track each point is, from 0 at the start to 1 at the end. */
export function progressAlong(coords: LonLat[]): number[] {
  const toRad = Math.PI / 180;
  const lengths = [0];
  for (let i = 1; i < coords.length; i++) {
    const [lon1, lat1] = coords[i - 1];
    const [lon2, lat2] = coords[i];
    const dx = (lon2 - lon1) * Math.cos(((lat1 + lat2) / 2) * toRad);
    const dy = lat2 - lat1;
    lengths.push(lengths[i - 1] + Math.hypot(dx, dy));
  }
  const total = lengths[lengths.length - 1];
  return lengths.map((l) => (total > 0 ? l / total : 0));
}

export type ImpactLevel = "low" | "raised" | "over";

/** Below 2 g is normal running, 2 g up to the limit is a warning sign, the limit and above is a hit. */
export function impactLevel(g: number, limit: number): ImpactLevel {
  if (g >= limit) return "over";
  if (g >= limit - 1) return "raised";
  return "low";
}

/**
 * Colour stops for a line coloured by impact level along the track: pairs of
 * [progress, level], one per change of level, in strictly increasing order.
 */
export function impactStops(
  progress: number[],
  impacts: number[],
  limit: number,
): [number, ImpactLevel][] {
  const stops: [number, ImpactLevel][] = [];
  let previous: ImpactLevel | null = null;
  for (let i = 0; i < progress.length; i++) {
    const level = impactLevel(impacts[i], limit);
    if (level === previous) continue;
    const at = progress[i];
    if (stops.length > 0 && at <= stops[stops.length - 1][0]) {
      stops[stops.length - 1] = [stops[stops.length - 1][0], level];
    } else {
      stops.push([at, level]);
    }
    previous = level;
  }
  return stops;
}

/**
 * Paint for the track line. With two or more levels the colour changes along the line
 * (a "step" over line-progress); with one level the whole trip is one colour. MapLibre
 * rejects a step with no stops, and most trips never change level, so that case matters.
 */
export function trackPaint(
  stops: [number, ImpactLevel][],
  colour: Record<ImpactLevel, string>,
): { "line-color": string } | { "line-gradient": unknown[] } {
  if (stops.length <= 1) return { "line-color": colour[stops[0]?.[1] ?? "low"] };
  return {
    "line-gradient": [
      "step",
      ["line-progress"],
      colour[stops[0][1]],
      ...stops.slice(1).flatMap(([at, level]) => [at, colour[level]]),
    ],
  };
}

/**
 * The track cut into runs of one impact level, each drawn as its own line. Neighbouring runs
 * share their boundary point so the line has no gaps. Unlike a line gradient, this works on a
 * line that grows every second, as on the live map.
 */
export function levelRuns(
  coords: LonLat[],
  impacts: number[],
  limit: number,
): { level: ImpactLevel; coords: LonLat[] }[] {
  const runs: { level: ImpactLevel; coords: LonLat[] }[] = [];
  for (let i = 0; i < coords.length; i++) {
    const level = impactLevel(impacts[i] ?? 0, limit);
    const current = runs[runs.length - 1];
    if (current && current.level === level) {
      current.coords.push(coords[i]);
    } else {
      runs.push({
        level,
        coords: current ? [current.coords[current.coords.length - 1], coords[i]] : [coords[i]],
      });
    }
  }
  return runs.filter((r) => r.coords.length >= 2);
}
