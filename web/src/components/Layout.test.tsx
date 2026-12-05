import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { Layout } from "./Layout";

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="*" element={<p>Page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("Layout", () => {
  it("says the product and the data are not real", () => {
    renderAt("/");
    expect(screen.getByRole("note")).toHaveTextContent(
      "Logn is not a real product, and every vessel, trip and reading is simulated.",
    );
  });

  it("links to the related booking app project in a new tab", () => {
    renderAt("/");
    const link = within(screen.getByRole("contentinfo")).getByRole("link", {
      name: "Iceland Excursions, a booking app",
    });
    expect(link).toHaveAttribute(
      "href",
      "https://don0909.github.io/reservas-excursiones-islandia/operator",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  });

  it("links to the phone app", () => {
    renderAt("/");
    const link = within(screen.getByRole("contentinfo")).getByRole("link", { name: "Logn Mobile" });
    expect(link).toHaveAttribute("href", "https://don0909.github.io/vessel-data-dashboard/mobile/");
  });

  it("marks the current section in every navigation", () => {
    renderAt("/trips");
    // The sidebar (wide screens) and the top bar (phones) are both in the page; CSS shows one.
    const navs = screen.getAllByRole("navigation", { name: "Main" });
    expect(navs).toHaveLength(2);
    for (const nav of navs) {
      expect(within(nav).getByRole("link", { name: "Trips" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(within(nav).getByRole("link", { name: "Fleet" })).not.toHaveAttribute("aria-current");
    }
  });
});
