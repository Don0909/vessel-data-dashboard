import type { TripAlert, TripSamples } from "@web/types/data";
import { alertDuration, alertRange, chartFor, projectTrack, scaleSeries, toPath } from "./chart";

const box = { width: 200, height: 100, pad: 10 };

describe("alertRange", () => {
  const t = [0, 30, 60, 90, 120, 150];

  it("returns the readings inside the alert window", () => {
    expect(alertRange(t, { startS: 60, endS: 120 })).toEqual([2, 4]);
  });

  it("keeps at least one reading for a window between two readings", () => {
    expect(alertRange(t, { startS: 70, endS: 80 })).toEqual([3, 3]);
  });
});

describe("projectTrack", () => {
  it("keeps north up and the whole track inside the padding", () => {
    const points = projectTrack([64.1, 64.2, 64.15], [-22.0, -22.0, -21.8], box);
    const ys = points.map((p) => p.y);
    // The northernmost reading is drawn highest.
    expect(ys[1]).toBeLessThan(ys[0]);
    for (const p of points) {
      expect(p.x).toBeGreaterThanOrEqual(box.pad - 1e-6);
      expect(p.x).toBeLessThanOrEqual(box.width - box.pad + 1e-6);
      expect(p.y).toBeGreaterThanOrEqual(box.pad - 1e-6);
      expect(p.y).toBeLessThanOrEqual(box.height - box.pad + 1e-6);
    }
  });

  it("does not divide by zero for a boat that never moved", () => {
    const points = projectTrack([64.1, 64.1], [-22, -22], box);
    expect(points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
  });
});

describe("alertDuration", () => {
  it("counts one sampling interval per reading, like the alert messages", () => {
    // Readings at 930 s to 1170 s are nine readings of 30 s: "4.5 min".
    const t = Array.from({ length: 60 }, (_, i) => i * 30);
    expect(alertDuration(t, { startS: 930, endS: 1170 })).toBe("4.5 min");
    expect(alertDuration(t, { startS: 60, endS: 60 })).toBe("0.5 min");
  });
});

describe("toPath", () => {
  it("writes an SVG path", () => {
    expect(
      toPath([
        { x: 1, y: 2 },
        { x: 3.25, y: 4 },
      ]),
    ).toBe("M1.0,2.0 L3.3,4.0");
  });
});

describe("chartFor", () => {
  const samples = {
    speedKn: [10, 31],
    impactG: [1, 3.6],
    rollDeg: [-26, 4],
    fuelLph: [40, 90],
  } as TripSamples;
  const alert = (type: TripAlert["type"], threshold: number) => ({ type, threshold }) as TripAlert;

  it("draws the limit for speed, impact and roll alerts", () => {
    expect(chartFor(alert("overspeed", 30), samples)).toMatchObject({
      title: "Speed",
      unit: "kn",
      values: [10, 31],
      limit: 30,
    });
    expect(chartFor(alert("impact", 3), samples)).toMatchObject({ unit: "g", limit: 3 });
    expect(chartFor(alert("heavy_roll", 20), samples)).toMatchObject({
      values: [26, 4],
      limit: 20,
    });
  });

  it("draws no limit for fuel alerts, whose threshold is a ratio", () => {
    expect(chartFor(alert("fuel_spike", 1.5), samples)).toMatchObject({
      title: "Fuel burn",
      unit: "L/h",
      limit: null,
    });
  });
});

describe("scaleSeries", () => {
  it("starts at zero and leaves room above the highest of the values and the limit", () => {
    const { points, yMax, y } = scaleSeries([0, 20], 30, box);
    expect(yMax).toBeCloseTo(33);
    expect(points[0]).toEqual({ x: 10, y: 90 });
    expect(points[1].x).toBe(190);
    expect(y(30)).toBeLessThan(y(20));
  });
});
