import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { trips, vessels } from "../test/fixtures";
import { TripsPage } from "./TripsPage";

function LocationSpy() {
  return <output data-testid="location">{useLocation().search}</output>;
}

function renderPage(url = "/trips", tripList = trips) {
  vi.stubGlobal(
    "fetch",
    vi.fn((requested: string) => {
      const body = requested.endsWith("vessels.json") ? vessels : tripList;
      return Promise.resolve(
        new Response(JSON.stringify(body), {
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
        <TripsPage />
        <LocationSpy />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("TripsPage", () => {
  it("lists every trip, newest first", async () => {
    renderPage();
    expect(await screen.findByText("Showing 4 of 4 trips")).toBeInTheDocument();
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("18 Nov");
  });

  it("starts from the filters in the URL", async () => {
    renderPage("/trips?vessel=kria&alerts=only");
    expect(await screen.findByText("Showing 1 of 4 trips")).toBeInTheDocument();
    expect(screen.getByLabelText("Vessel")).toHaveValue("kria");
    expect(screen.getByLabelText("Only trips with alerts")).toBeChecked();
  });

  it("writes filter changes to the URL and can clear them", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Showing 4 of 4 trips");

    await user.selectOptions(screen.getByLabelText("Vessel"), "hafdis");
    await user.selectOptions(screen.getByLabelText("Sort by"), "fuel");
    expect(screen.getByTestId("location")).toHaveTextContent("?vessel=hafdis&sort=fuel");
    expect(screen.getByText("Showing 2 of 4 trips")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByTestId("location")).toBeEmptyDOMElement();
  });

  it("explains when nothing matches and offers to clear the filters", async () => {
    const quiet = trips.map((t) => ({ ...t, alerts: [], alertCount: { warning: 0, critical: 0 } }));
    renderPage("/trips?alerts=only", quiet);
    expect(
      await screen.findByText("No trips match these filters.", { exact: false }),
    ).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: "Clear filters" })[1]);
    expect(screen.getByText("Showing 4 of 4 trips")).toBeInTheDocument();
  });
});
