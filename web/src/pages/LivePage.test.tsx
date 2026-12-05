import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeDetail, trips, vessels } from "../test/fixtures";
import type { FleetAlert } from "../types/data";
import { LivePage } from "./LivePage";

const meta = {
  periodStart: "2026-11-01T00:00:00Z",
  periodEnd: "2026-12-01T00:00:00Z",
  sampleIntervalS: 30,
  rules: { impactLimitG: 3 },
};

const detail = makeDetail(); // Kría, 2 Nov from 08:05

const alerts: FleetAlert[] = [
  {
    id: `${detail.trip.id}-1`,
    tripId: detail.trip.id,
    vesselId: "kria",
    type: "overspeed",
    severity: "critical",
    startS: 60,
    endS: 120,
    start: "2026-11-02T08:06:00Z",
    end: "2026-11-02T08:07:00Z",
    peak: 24,
    threshold: 22,
    unit: "kn",
    message: "Speed reached 24.0 kn, over the 22 kn limit for 1 min.",
  },
];

function renderAt(realTime: string, path = "/live") {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(realTime));
  vi.stubGlobal(
    "fetch",
    vi.fn((requested: string) => {
      const files: Record<string, unknown> = {
        "vessels.json": vessels,
        "trips.json": trips,
        "meta.json": meta,
        "alerts.json": alerts,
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
      <MemoryRouter initialEntries={[path]}>
        <LivePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => sessionStorage.clear());

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("LivePage", () => {
  it("plays today's date and time in the month: boats out and alerts so far", async () => {
    renderAt("2026-12-02T08:20:00Z"); // becomes 2 Nov, 08:20
    expect(await screen.findByRole("heading", { name: /^Live/ })).toBeInTheDocument();
    expect(screen.getByText(/plays Mon 2 Nov as if it were today/)).toBeInTheDocument();

    const atSea = screen.getByRole("region", { name: /At sea now/ });
    const helm = await within(atSea).findByRole("link", { name: "Kría" });
    expect(helm).toHaveAttribute("href", `/helm/${detail.trip.id}?live=1`);

    const log = screen.getByRole("log");
    expect(within(log).getByText("08:06 · Kría")).toBeInTheDocument();
    expect(within(log).getByRole("link", { name: "Replay" })).toHaveAttribute(
      "href",
      `/trips/${detail.trip.id}?alert=${detail.trip.id}-1`,
    );
  });

  it("offers to skip ahead when the whole fleet is in port", async () => {
    renderAt("2026-12-02T23:00:00Z");
    expect(await screen.findByText("The whole fleet is in port.")).toBeInTheDocument();
    expect(screen.getByText(/Next out: Kría at 08:03 on Wed 4 Nov/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Skip to Kría's departure" }));
    const saved = JSON.parse(sessionStorage.getItem("logn:live-clock") ?? "{}");
    expect(saved.anchorSim).toBe(Date.parse("2026-11-04T08:03:00Z") - 20_000);
  });

  it("selects a boat from the list: its card, the helm link, and Escape or × to clear it", async () => {
    const user = userEvent.setup();
    renderAt("2026-12-02T08:20:00Z");
    const atSea = await screen.findByRole("region", { name: /At sea now/ });
    const show = await within(atSea).findByRole("button", { name: "Show on the map" });
    expect(show).toHaveAttribute("aria-pressed", "false");

    await user.click(show);
    const card = screen.getByRole("region", { name: "Kría" });
    expect(within(card).getByRole("link", { name: "Open the helm view" })).toHaveAttribute(
      "href",
      `/helm/${detail.trip.id}?live=1`,
    );
    expect(within(card).getByText(/Hardest hit so far/)).toBeInTheDocument();
    expect(within(atSea).getByRole("button", { name: "Shown on the map" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Kría" })).not.toBeInTheDocument();

    await user.click(within(atSea).getByRole("button", { name: "Show on the map" }));
    await user.click(screen.getByRole("button", { name: "Clear the selection" }));
    expect(screen.queryByRole("region", { name: "Kría" })).not.toBeInTheDocument();
  });

  it("opens with a boat selected from the address", async () => {
    renderAt("2026-12-02T08:20:00Z", `/live?boat=${detail.trip.id}`);
    expect(await screen.findByRole("region", { name: "Kría" })).toBeInTheDocument();
  });
});
