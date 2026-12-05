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

test("live: selecting a boat on the map shows its card and its route stays on the map", async ({
  page,
  request,
}) => {
  const hit = await hardestHit(request);
  const name = VESSEL_NAMES[hit.vesselId];
  await page.addInitScript((start) => {
    sessionStorage.setItem(
      "logn:live-clock",
      JSON.stringify({ anchorReal: Date.now(), anchorSim: Date.parse(start) + 60_000, rate: 1 }),
    );
  }, hit.start);
  const mapErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /layers?\.|line-|maplibre/i.test(message.text())) {
      mapErrors.push(message.text());
    }
  });

  await page.goto("/live");
  const arrow = page.getByRole("button", { name: `Show ${name}'s route` });
  await expect(arrow).toBeVisible();
  // Near the harbour the arrows overlap and keep moving, so a pointer click can land on the
  // boat next to it; send the click to this boat's button itself.
  await arrow.dispatchEvent("click");
  await expect(arrow).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(new RegExp(`[?&]boat=${hit.tripId}`));

  const card = page.getByRole("region", { name });
  await expect(card.getByRole("link", { name: "Open the helm view" })).toHaveAttribute(
    "href",
    new RegExp(`/helm/${hit.tripId}\\?live=1`),
  );
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  expect(mapErrors).toEqual([]);
});
