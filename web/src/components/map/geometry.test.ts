import { describe, expect, it } from "vitest";
import { makeDetail } from "../../test/fixtures";
import {
  alertSegments,
  boundsOf,
  impactLevel,
  impactStops,
  levelRuns,
  progressAlong,
  projectFlat,
  trackCoords,
  trackPaint,
} from "./geometry";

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

  it("measures progress along the track from 0 to 1", () => {
    const progress = progressAlong(trackCoords(samples));
    expect(progress[0]).toBe(0);
    expect(progress[5]).toBe(1);
    expect(progress[1]).toBeCloseTo(0.2); // evenly spaced fixture
  });

  it("sorts impacts into three levels around the limit", () => {
    expect([1.9, 2.0, 2.99, 3.0, 4.2].map((g) => impactLevel(g, 3))).toEqual([
      "low",
      "raised",
      "raised",
      "over",
      "over",
    ]);
  });

  it("adds a colour stop only where the impact level changes", () => {
    const progress = [0, 0.25, 0.5, 0.5, 0.75, 1];
    const impacts = [0.4, 0.5, 2.4, 3.6, 0.6, 0.5];
    // The two readings at 0.5 (boat not moving) keep the later level, so stops stay increasing.
    expect(impactStops(progress, impacts, 3)).toEqual([
      [0, "low"],
      [0.5, "over"],
      [0.75, "low"],
    ]);
  });

  describe("trackPaint", () => {
    const colour = { low: "blue", raised: "orange", over: "red" };

    it("paints a trip that never changes level in one colour, as most trips are", () => {
      expect(trackPaint([[0, "low"]], colour)).toEqual({ "line-color": "blue" });
      expect(trackPaint([], colour)).toEqual({ "line-color": "blue" });
    });

    it("changes colour along the line where the level changes", () => {
      expect(
        trackPaint(
          [
            [0, "low"],
            [0.5, "over"],
            [0.75, "low"],
          ],
          colour,
        ),
      ).toEqual({
        "line-gradient": ["step", ["line-progress"], "blue", 0.5, "red", 0.75, "blue"],
      });
    });
  });

  describe("levelRuns", () => {
    const coords: [number, number][] = [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
    ];

    it("cuts the track where the level changes, sharing the boundary point", () => {
      expect(levelRuns(coords, [1, 1, 3.4, 3.2, 0.5], 3)).toEqual([
        {
          level: "low",
          coords: [
            [0, 0],
            [1, 0],
          ],
        },
        {
          level: "over",
          coords: [
            [1, 0],
            [2, 0],
            [3, 0],
          ],
        },
        {
          level: "low",
          coords: [
            [3, 0],
            [4, 0],
          ],
        },
      ]);
    });

    it("keeps a calm track in one run, and drops a track too short to draw", () => {
      expect(levelRuns(coords, [1, 1, 1, 1, 1], 3)).toHaveLength(1);
      expect(levelRuns([[0, 0]], [1], 3)).toEqual([]);
    });
  });
});
