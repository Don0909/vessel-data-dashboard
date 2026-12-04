import { expect, test } from "@playwright/test";

// Most trips stay at one impact level from start to finish. The track used to be drawn with a
// colour step that MapLibre rejected for those trips, so the line was missing on 412 of 430.
test("a calm trip draws its track without map errors", async ({ page, request }) => {
  const trips = (await (await request.get("/data/trips.json")).json()) as {
    id: string;
    maxImpactG: number;
  }[];
  const calm = trips.find((t) => t.maxImpactG < 2);
  expect(calm, "seed 42 has calm trips").toBeDefined();

  const mapErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /layers?\.|line-|maplibre/i.test(message.text())) {
      mapErrors.push(message.text());
    }
  });

  await page.goto(`/trips/${calm!.id}`);
  const map = page.getByRole("region", { name: /3D map of the trip track/ });
  await expect(map.locator("canvas")).toBeVisible();
  // Give the style time to load and the layers time to be added.
  await page.waitForTimeout(3000);
  expect(mapErrors).toEqual([]);
});
