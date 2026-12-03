import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { hardestHit } from "./helpers.ts";

// Automated checks find only part of the problems, but they catch regressions:
// missing names, broken roles, contrast below WCAG AA.
async function check(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // The map canvas and its controls come from MapLibre; the page around them is ours.
    .exclude(".maplibregl-map")
    .analyze();
  const found = results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`,
  );
  expect(found).toEqual([]);
}

for (const path of ["/", "/trips", "/alerts", "/live"]) {
  test(`accessibility: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check(page);
  });
}

test("accessibility: trip replay and helm", async ({ page, request }) => {
  const hit = await hardestHit(request);
  await page.goto(`/trips/${hit.tripId}?alert=${hit.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await check(page);

  await page.goto(`/helm/${hit.tripId}`);
  await expect(page.getByRole("status")).toBeVisible();
  await check(page);
});
