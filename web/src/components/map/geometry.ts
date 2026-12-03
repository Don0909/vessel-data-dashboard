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
