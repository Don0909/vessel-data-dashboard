import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeDetail, vessels } from "../test/fixtures";
import { HelmPage } from "./HelmPage";

const meta = {
  sampleIntervalS: 30,
  rules: { impactLimitG: 3 },
};

function renderHelm() {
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
  // Ask for less motion, so the replay does not start on its own.
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/helm/${detail.trip.id}`]}>
        <Routes>
          <Route path="/helm/:id" element={<HelmPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HelmPage", () => {
  it("shows speed, the safe speed and one message for the skipper", async () => {
    renderHelm();
    await screen.findByRole("slider", { name: "Trip time" });
    expect(screen.getByRole("status")).toHaveTextContent("Within limits.");
    expect(screen.getByText("Safe speed for these seas:")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play the trip" })).toBeInTheDocument();
  });

  it("switches to the alert when the replay reaches it", async () => {
    renderHelm();
    const slider = await screen.findByRole("slider", { name: "Trip time" });
    // Reading 3 is inside the overspeed (60 s to 120 s).
    fireEvent.change(slider, { target: { value: "3" } });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Over the speed limit. Slow down below 22 kn.",
    );
  });

  it("has a day mode for bright light", async () => {
    const user = userEvent.setup();
    renderHelm();
    const button = await screen.findByRole("button", { name: "Day mode" });
    await user.click(button);
    expect(screen.getByRole("button", { name: "Night mode" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
