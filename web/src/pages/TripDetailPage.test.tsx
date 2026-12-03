import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeDetail, vessels } from "../test/fixtures";
import { TripDetailPage } from "./TripDetailPage";

// The 3D map needs WebGL; its geometry has unit tests and the map is checked in the browser.
vi.mock("../components/TripMap", () => ({
  TripMap: ({
    selectedAlertId,
    index,
  }: {
    selectedAlertId: string | null;
    index: number | null;
  }) => <div data-testid="map" data-selected={selectedAlertId ?? ""} data-index={index ?? ""} />,
}));

const meta = {
  sampleIntervalS: 30,
  periodStart: "2026-11-01T00:00:00Z",
  periodEnd: "2026-12-01T00:00:00Z",
  seed: 42,
  rules: { rollLimitDeg: 20, impactLimitG: 3 },
};

function renderAt(url: string) {
  const detail = makeDetail();
  vi.stubGlobal(
    "fetch",
    vi.fn((requested: string) => {
      const files: Record<string, unknown> = {
        "vessels.json": vessels,
        "meta.json": meta,
        [`trips/${detail.trip.id}.json`]: detail,
      };
      const name = requested.replace(/^.*\/data\//, "");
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
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/trips/:id" element={<TripDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("TripDetailPage", () => {
  it("shows the trip, its alerts and one chart per reading", async () => {
    renderAt("/trips/20261102-kria-1");
    expect(
      await screen.findByRole("heading", { name: "Kría: Reykjavík to Akranes" }),
    ).toBeInTheDocument();
    expect(screen.getByText("08:05 to 08:44 · Calm sea · safe speed 21.5 kn")).toBeInTheDocument();

    const alerts = screen.getByRole("region", { name: "Alerts" });
    expect(within(alerts).getByText("Overspeed")).toBeInTheDocument();
    expect(within(alerts).getByText("08:06 to 08:07")).toBeInTheDocument();

    expect(screen.getByRole("img", { name: /^Speed: from 0.0 to 24.0 kn/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^Fuel burn/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^Roll/ })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /^Vertical impacts: from 0.0 to 1.2 g/ }),
    ).toBeInTheDocument();
  });

  it("selects an alert, shows it on the map and jumps the replay to it", async () => {
    const user = userEvent.setup();
    renderAt("/trips/20261102-kria-1");
    const button = await screen.findByRole("button", { name: /Overspeed/ });
    const slider = screen.getByRole("slider", { name: "Trip time" });
    expect(slider).toHaveValue("0");

    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("map")).toHaveAttribute("data-selected", "20261102-kria-1-1");
    // The overspeed starts 60 s in: the third reading.
    expect(slider).toHaveValue("2");
    expect(screen.getByTestId("map")).toHaveAttribute("data-index", "2");

    await user.click(button);
    expect(screen.getByTestId("map")).toHaveAttribute("data-selected", "");
  });

  it("steps through readings with the keyboard and moves the boat on the map", async () => {
    const user = userEvent.setup();
    renderAt("/trips/20261102-kria-1");
    const speed = await screen.findByRole("img", { name: /^Speed/ });

    speed.focus();
    await user.keyboard("{End}");
    expect(screen.getByTestId("map")).toHaveAttribute("data-index", "5");
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByTestId("map")).toHaveAttribute("data-index", "3");
    expect(screen.getAllByText("08:06 · 24.0 kn")[0]).toBeInTheDocument();
  });

  it("opens the replay at the second a link asks for", async () => {
    renderAt("/trips/20261102-kria-1?t=90");
    const slider = await screen.findByRole("slider", { name: "Trip time" });
    expect(slider).toHaveValue("3");
    expect(slider).toHaveAttribute("aria-valuetext", "08:06");
    expect(screen.getByRole("button", { name: "Play the trip" })).toBeInTheDocument();
  });

  it("shows the alert the replay is in on top of the map", async () => {
    renderAt("/trips/20261102-kria-1?alert=20261102-kria-1-1");
    expect(await screen.findByText("Critical · Overspeed")).toBeInTheDocument();
  });

  it("shows a 404 for an unknown or malformed trip", async () => {
    renderAt("/trips/20991231-nobody-1");
    expect(await screen.findByText("There is no trip with this id.")).toBeInTheDocument();
  });

  it("does not request a file for an id that cannot exist", async () => {
    renderAt("/trips/..%2Fmeta");
    expect(await screen.findByText("There is no trip with this id.")).toBeInTheDocument();
    const calls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
    expect(calls.some((url) => url.includes("/trips/"))).toBe(false);
  });
});
