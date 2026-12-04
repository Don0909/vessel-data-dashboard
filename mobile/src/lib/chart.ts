import { alertSeries, type AlertSeries } from "@web/lib/alerts";
import type { TripAlert, TripSamples } from "@web/types/data";

export interface Box {
  width: number;
  height: number;
  pad: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Indexes of the readings inside an alert's window. */
export function alertRange(
  t: number[],
  alert: Pick<TripAlert, "startS" | "endS">,
): [number, number] {
  let first = t.findIndex((s) => s >= alert.startS);
  if (first === -1) first = t.length - 1;
  let last = first;
  while (last + 1 < t.length && t[last + 1] <= alert.endS) last += 1;
  return [first, last];
}

/**
 * How long an alert lasted, worded like the generator's messages: every reading in the window
 * counts for one sampling interval, so readings from 13:52:30 to 13:56:30 make "4.5 min".
 */
export function alertDuration(t: number[], alert: Pick<TripAlert, "startS" | "endS">): string {
  const [first, last] = alertRange(t, alert);
  const intervalS = t.length > 1 ? t[1] - t[0] : 30;
  const minutes = Math.round(((last - first + 1) * intervalS) / 6) / 10;
  return `${minutes} min`;
}

/**
 * Fits the track into the box with north up. Longitude is scaled by the cosine of the
 * latitude so the shape is not stretched sideways at 64° N.
 */
export function projectTrack(lat: number[], lon: number[], box: Box): Point[] {
  if (lat.length === 0) return [];
  const midLat = (Math.min(...lat) + Math.max(...lat)) / 2;
  const k = Math.cos((midLat * Math.PI) / 180);
  const xs = lon.map((v) => v * k);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...lat);
  const maxY = Math.max(...lat);
  const spanX = maxX - minX || 1e-9;
  const spanY = maxY - minY || 1e-9;
  const scale = Math.min((box.width - 2 * box.pad) / spanX, (box.height - 2 * box.pad) / spanY);
  const offsetX = (box.width - spanX * scale) / 2;
  const offsetY = (box.height - spanY * scale) / 2;
  return xs.map((x, i) => ({
    x: offsetX + (x - minX) * scale,
    y: box.height - (offsetY + (lat[i] - minY) * scale),
  }));
}

export function toPath(points: Point[]): string {
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
}

export interface SeriesChart {
  series: AlertSeries;
  title: string;
  unit: string;
  values: number[];
  /** Drawn as a dashed line only when the alert's threshold is in the same unit as the chart. */
  limit: number | null;
}

/** The reading behind each kind of alert, as on the trip page of the web console. */
export function chartFor(alert: TripAlert, samples: TripSamples): SeriesChart {
  const series = alertSeries[alert.type];
  switch (series) {
    case "speed":
      return {
        series,
        title: "Speed",
        unit: "kn",
        values: samples.speedKn,
        limit: alert.threshold,
      };
    case "impact":
      return {
        series,
        title: "Impacts",
        unit: "g",
        values: samples.impactG,
        limit: alert.threshold,
      };
    case "roll":
      return {
        series,
        title: "Roll",
        unit: "°",
        values: samples.rollDeg.map(Math.abs),
        limit: alert.threshold,
      };
    case "fuel":
      // Fuel alerts compare against the expected burn, a ratio, so there is no line to draw.
      return { series, title: "Fuel burn", unit: "L/h", values: samples.fuelLph, limit: null };
  }
}

/** Scales a series into the box; the y axis starts at zero and leaves room above the limit. */
export function scaleSeries(
  values: number[],
  limit: number | null,
  box: Box,
): { points: Point[]; yMax: number; y: (v: number) => number } {
  const top = Math.max(...values, limit ?? 0);
  const yMax = top > 0 ? top * 1.1 : 1;
  const x = (i: number) =>
    box.pad + (values.length <= 1 ? 0 : (i * (box.width - 2 * box.pad)) / (values.length - 1));
  const y = (v: number) => box.pad + (box.height - 2 * box.pad) * (1 - v / yMax);
  return { points: values.map((v, i) => ({ x: x(i), y: y(v) })), yMax, y };
}
