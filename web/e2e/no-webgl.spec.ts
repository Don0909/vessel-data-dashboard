import { expect, test } from "@playwright/test";
import { hardestHit } from "./helpers.ts";

// This project runs Chromium with WebGL switched off, like an old or locked-down browser.

test("without WebGL every page still works, with a flat track or a list instead of the map", async ({
  page,
  request,
}) => {
  const hit = await hardestHit(request);
  await page.goto("/");
  await expect(
    page.getByText("This browser cannot show the 3D map. Every alert is listed below."),
  ).toBeVisible();

  await page.goto(`/trips/${hit.tripId}?alert=${hit.id}`);
  await expect(
    page.getByText("This browser cannot show the 3D map, so the track is drawn flat."),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: /Trip track, drawn flat/ })).toBeVisible();

  await page.goto("/live");
  await expect(page.getByText(/This browser cannot show the 3D map/)).toBeVisible();
});
