import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { trips, vessels } from "../test/fixtures";
import type { DatasetMeta, VesselMaintenance } from "../types/data";
import { FleetPage } from "./FleetPage";

const meta: DatasetMeta = {
  seed: 42,
  periodStart: "2026-11-01T00:00:00Z",
  periodEnd: "2026-12-01T00:00:00Z",
  sampleIntervalS: 30,
  rules: {
    overspeedMinS: 120,
    rollLimitDeg: 20,
    rollMinS: 60,
    fuelRatioLimit: 1.5,
    fuelWindowS: 300,
    fuelMinS: 120,
    highFuelRatio: 1.3,
    impactLimitG: 3,
    impactCriticalG: 4,
    safeSpeedFactor: { calm: 1.2, moderate: 1, rough: 0.75 },
    efficiencyLimitPct: 6,
    efficiencyCriticalPct: 10,
    efficiencyWindowDays: 10,
    efficiencyMinDaysOver: 3,
  },
};

const healthy: VesselMaintenance[] = [
  {
    vesselId: "kria",
    baselineEfficiency: 1,
    daily: [{ date: "2026-11-02", ratio: 1 }],
    alert: null,
  },
];

const wearing: VesselMaintenance[] = [
  {
    vesselId: "hafdis",
    baselineEfficiency: 1.01,
    daily: [
      { date: "2026-11-02", ratio: 1 },
      { date: "2026-11-18", ratio: 1.08 },
    ],
    alert: {
      type: "efficiency_trend",
      severity: "warning",
      since: "2026-11-23",
      worseByPct: 8.3,
      perWeekPct: 3.5,
      message: "Hafdís burns 8 % more fuel than at the start of the month for the same speeds.",
    },
  },
];

function serve(files: Record<string, unknown>) {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      const name = url.replace(/^.*\/data\//, "");
      return Promise.resolve(
        name in files
          ? new Response(JSON.stringify(files[name]), {
              status: 200,
              headers: { "content-type": "application/json" },
            })
          : new Response("", { status: 404 }),
      );
    }),
  );
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <FleetPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FleetPage", () => {
  it("shows totals, one row per vessel and the trips with alerts", async () => {
    serve({
      "vessels.json": vessels,
      "trips.json": trips,
      "meta.json": meta,
      "maintenance.json": healthy,
    });
    renderPage();

    expect(await screen.findByRole("heading", { name: "Fleet overview" })).toBeInTheDocument();
    expect(screen.getByText("66 nm")).toBeInTheDocument();
    expect(screen.getByText("1 critical · 1 warning")).toBeInTheDocument();

    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByRole("link", { name: "Kría" })).toHaveAttribute(
      "href",
      "/trips?vessel=kria",
    );

    const attention = screen.getByRole("region", { name: "Trips with alerts" });
    expect(within(attention).getByText("Heavy roll")).toBeInTheDocument();
    expect(within(attention).getByText("High fuel use")).toBeInTheDocument();
  });

  it("links every trip dot in the chart and marks the unusual ones", async () => {
    serve({
      "vessels.json": vessels,
      "trips.json": trips,
      "meta.json": meta,
      "maintenance.json": healthy,
    });
    renderPage();

    const chart = await screen.findByRole("group", { name: /fuel per nautical mile/i });
    expect(within(chart).getAllByRole("link")).toHaveLength(trips.length);
    // Kría: 15 L/nm against a median of 13 is +15%, under the +30% alert line.
    expect(
      within(chart).getByRole("link", { name: /Kría, Wed 4 Nov: 15.0 litres.*\+15%/ }),
    ).toBeInTheDocument();
  });

  it("says when every vessel burns fuel as usual", async () => {
    serve({
      "vessels.json": vessels,
      "trips.json": trips,
      "meta.json": meta,
      "maintenance.json": healthy,
    });
    renderPage();
    const fine = await screen.findByRole("region", { name: "Maintenance" });
    expect(fine).toHaveTextContent("Every vessel burns fuel as it did at the start of the month.");
  });

  it("names a vessel whose efficiency keeps getting worse", async () => {
    serve({
      "vessels.json": vessels,
      "trips.json": trips,
      "meta.json": meta,
      "maintenance.json": wearing,
    });
    renderPage();
    const section = await screen.findByRole("region", { name: "Maintenance" });
    expect(within(section).getByText("Hafdís: check hull and propeller")).toBeInTheDocument();
    expect(within(section).getByText("Over the limit since Mon 23 Nov")).toBeInTheDocument();
    expect(within(section).getByText("Warning")).toBeInTheDocument();

    const row = within(screen.getByRole("table")).getByRole("row", { name: /Hafdís/ });
    expect(within(row).getByText("Check hull")).toBeInTheDocument();
    expect(
      within(row).getByRole("img", { name: /Hafdís: fuel efficiency \+8.0 %/ }),
    ).toBeInTheDocument();
  });

  it("offers to retry when the data cannot be loaded", async () => {
    serve({});
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/not found/i);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
