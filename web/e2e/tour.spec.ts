import { expect, test } from "@playwright/test";
import { hardestHit, VESSEL_NAMES } from "./helpers.ts";

test("the tour leads from the fleet to the hardest hit, the helm and the weekly change", async ({
  page,
  request,
}) => {
  const hit = await hardestHit(request);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Fleet overview" })).toBeVisible();
  const tour = page.getByRole("region", { name: /Start here/ });
  await expect(tour).toBeVisible();

  // 1. The replay opens at the alert.
  await tour.getByRole("link", { name: /Replay the hardest hit/ }).click();
  await expect(page).toHaveURL(new RegExp(`/trips/${hit.tripId}\\?alert=${hit.id}`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(VESSEL_NAMES[hit.vesselId]);
  await expect(page.getByText(`Impact of ${hit.peak.toFixed(1)} g`).first()).toBeVisible();

  // 2. The helm view plays up to the hit and says what to do.
  await page.goBack();
  await tour.getByRole("link", { name: /See it from the helm/ }).click();
  await expect(page.getByRole("status")).toContainText(`Hard hit of ${hit.peak.toFixed(1)} g`, {
    timeout: 30_000,
  });

  // 3. The weekly view names what got better.
  await page.goto("/");
  await tour.getByRole("link", { name: /See what got better/ }).click();
  const weekly = page.getByRole("region", { name: "Week by week" });
  await expect(weekly).toBeInViewport();
  await expect(weekly.getByText("Lundi is sailing more safely")).toBeVisible();
});

test("the fleet map draws in 3D", async ({ page }) => {
  await page.goto("/");
  const map = page.getByRole("region", { name: /3D map of the month/ });
  await expect(map.locator("canvas")).toBeVisible();
});

test("the tour can be hidden and stays hidden", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("region", { name: /Start here/ })
    .getByRole("button", { name: "Hide" })
    .click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Show the one-minute tour" })).toBeVisible();
  await expect(page.getByRole("region", { name: /Start here/ })).toHaveCount(0);
});
