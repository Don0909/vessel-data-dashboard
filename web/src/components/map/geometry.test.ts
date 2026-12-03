import { describe, expect, it } from "vitest";
import { makeDetail } from "../../test/fixtures";
import { alertSegments, boundsOf, projectFlat, trackCoords } from "./geometry";

describe("map geometry", () => {
  const { samples, alerts } = makeDetail();

  it("turns readings into [lon, lat] pairs", () => {
    const coords = trackCoords(samples);
    expect(coords).toHaveLength(6);
    expect(coords[0]).toEqual([-21.95, 64.15]);
  });

  it("finds the bounds of a track", () => {
    expect(boundsOf(trackCoords(samples))).toEqual([
      [-21.95, 64.15],
      [-21.95, 64.2],
    ]);
  });

  it("cuts the stretch of track an alert covers", () => {
    // The overspeed runs from 60 s to 120 s: readings 2 to 4.
    const [segment] = alertSegments(samples, alerts, 30);
    expect(segment.id).toBe("20261102-kria-1-1");
    expect(segment.coords).toHaveLength(3);
    expect(segment.coords[0][1]).toBeCloseTo(64.17);
  });

  it("draws a one-reading alert as a short line, never a single point", () => {
    const short = [{ ...alerts[0], startS: 150, endS: 150 }];
    expect(alertSegments(samples, short, 30)[0].coords).toHaveLength(2);
  });

  it("keeps north up and the track inside the box", () => {
    const coords = trackCoords(samples);
    const project = projectFlat(coords, 200, 100);
    const [, top] = project(coords[5]); // northernmost
    const [, bottom] = project(coords[0]);
    expect(top).toBeLessThan(bottom);
    for (const point of coords) {
      const [x, y] = project(point);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(200);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
  });
});
