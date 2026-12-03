import { expect, test } from "@playwright/test";
import { hardestHit, VESSEL_NAMES } from "./helpers.ts";

test("live: a boat at sea, its alert as it happens, and the helm following the same clock", async ({
  page,
  request,
}) => {
  const hit = await hardestHit(request);
  const name = VESSEL_NAMES[hit.vesselId];
  // Start the simulated clock a few seconds before the hit.
  await page.addInitScript((start) => {
    sessionStorage.setItem(
      "logn:live-clock",
      JSON.stringify({ anchorReal: Date.now(), anchorSim: Date.parse(start) - 5_000, rate: 1 }),
    );
  }, hit.start);

  await page.goto("/live");
  const atSea = page.getByRole("region", { name: /At sea now/ });
  await expect(atSea.getByRole("link", { name })).toBeVisible();
  await expect(page.getByRole("log")).toContainText(name, { timeout: 20_000 });
  await expect(page.getByRole("log")).toContainText(`Impact of ${hit.peak.toFixed(1)} g`);

  await atSea.getByRole("link", { name }).click();
  await expect(page).toHaveURL(new RegExp(`/helm/${hit.tripId}\\?live=1`));
  await expect(page.getByText(/^Live · arrives at/)).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Hard hit");
});

test("live: an empty sea offers to skip to the next departure", async ({ page }) => {
  await page.addInitScript(() => {
    // 23:00 on the 2nd: every boat is in port at night.
    sessionStorage.setItem(
      "logn:live-clock",
      JSON.stringify({
        anchorReal: Date.now(),
        anchorSim: Date.parse("2026-11-02T23:00:00Z"),
        rate: 1,
      }),
    );
  });
  await page.goto("/live");
  await expect(page.getByText("The whole fleet is in port.")).toBeVisible();
  await page.getByRole("button", { name: /^Skip to/ }).click();
  await expect(page.getByRole("region", { name: /At sea now \(1\)/ })).toBeVisible({
    timeout: 30_000,
  });
});
