import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { vessels } from "../test/fixtures";
import type { FleetAlert } from "../types/data";
import { AlertsPage } from "./AlertsPage";

const base = {
  startS: 60,
  endS: 120,
  end: "2026-11-02T08:07:00Z",
  threshold: 3,
  unit: "g",
  peak: 3.4,
};

const alerts: FleetAlert[] = [
  {
    ...base,
    id: "20261120-hafdis-1-1",
    tripId: "20261120-hafdis-1",
    vesselId: "hafdis",
    type: "impact",
    severity: "critical",
    start: "2026-11-20T10:30:00Z",
    message: "Impact of 4.2 g, over the 3 g limit (3 hits in 2.5 min).",
  },
  {
    ...base,
    id: "20261102-kria-1-1",
    tripId: "20261102-kria-1",
    vesselId: "kria",
    type: "high_fuel_use",
    severity: "warning",
    start: "2026-11-02T08:05:00Z",
    message: "Used 14.0 L per nautical mile.",
  },
];

function Location() {
  return <p data-testid="location">{useLocation().search}</p>;
}

function renderPage(url = "/alerts") {
  vi.stubGlobal(
    "fetch",
    vi.fn((requested: string) => {
      const files: Record<string, unknown> = { "vessels.json": vessels, "alerts.json": alerts };
      const name = requested.replace(/^.*\/data\//, "");
      return Promise.resolve(
        new Response(JSON.stringify(files[name]), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <AlertsPage />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AlertsPage", () => {
  it("lists every alert, newest first, each linking to its moment", async () => {
    renderPage();
    expect(
      await screen.findByText("2 alerts this month, 1 of them critical.", { exact: false }),
    ).toBeInTheDocument();
    const links = within(screen.getByRole("list")).getAllByRole("link");
    expect(links[0]).toHaveAttribute("href", "/trips/20261120-hafdis-1?alert=20261120-hafdis-1-1");
    expect(links[0]).toHaveTextContent("Replay");
    // A whole-trip alert has no moment: it opens the trip.
    expect(links[1]).toHaveAttribute("href", "/trips/20261102-kria-1");
  });

  it("keeps the filters in the URL", async () => {
    const user = userEvent.setup();
    renderPage("/alerts?severity=critical");
    expect(await screen.findByText("Showing 1 of 2 alerts")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Alert"), "impact");
    expect(screen.getByTestId("location")).toHaveTextContent("?type=impact&severity=critical");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("Showing 2 of 2 alerts")).toBeInTheDocument();
  });
});
