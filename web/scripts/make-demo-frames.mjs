// Takes the frames of docs/demo.gif from a running build of the demo, with the phone app
// built next to it. Usage:
//   npm run build && npx vite preview --port 4173      (and the phone app under /mobile/)
//   node scripts/make-demo-frames.mjs http://localhost:4173 /tmp/logn-gif
// It writes NN.png frames (1488 x 722) and frames.txt, a list for ffmpeg's concat demuxer:
//   ffmpeg -f concat -i frames.txt -vf "scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" demo.gif
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:4173").replace(/\/$/, "");
const OUT = process.argv[3] ?? "/tmp/logn-gif";
const VIEW = { width: 1488, height: 722 };
mkdirSync(OUT, { recursive: true });

const frames = [];
async function shot(page, seconds) {
  const name = `${String(frames.length + 1).padStart(2, "0")}.png`;
  await page.mouse.move(VIEW.width - 4, VIEW.height - 4); // keep the cursor out of the picture
  await page.screenshot({ path: `${OUT}/${name}` });
  frames.push({ name, seconds });
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 });
const page = await context.newPage();

const alerts = await (await fetch(`${BASE}/data/alerts.json`)).json();
const hit = alerts
  .filter((a) => a.type === "impact")
  .reduce((best, a) => (a.peak > best.peak ? a : best));

// 1. The fleet overview with the Start here card.
await page.goto(`${BASE}/`);
await page.getByRole("heading", { name: "Fleet overview" }).waitFor();
await page.waitForTimeout(1500);
await shot(page, 2.6);

// 2. Where the fleet sailed: every trip and every hard hit.
await page.evaluate(() => {
  document.querySelector("section[aria-labelledby=map-title]")?.scrollIntoView({ block: "start" });
  window.scrollBy(0, -16);
});
await page.waitForTimeout(9000);
await shot(page, 2.2);

// 3-6. The hardest hit, replayed: the alert, then the boat crossing the impact stretch.
for (const [i, offset] of [null, -90, 0, 120].entries()) {
  const query = offset === null ? `alert=${hit.id}` : `t=${Math.max(0, hit.startS + offset)}`;
  await page.goto(`${BASE}/trips/${hit.tripId}?${query}`);
  await page.locator(".maplibregl-map").waitFor();
  await page.waitForTimeout(i === 0 ? 7000 : 5000);
  await shot(page, i === 0 ? 2.4 : 1.1);
}

// 7. Week by week: what got better.
await page.goto(`${BASE}/`);
await page.getByRole("region", { name: "Week by week" }).scrollIntoViewIfNeeded();
await page.evaluate(() => window.scrollBy(0, -24));
await page.waitForTimeout(1500);
await shot(page, 2.6);

// 8-9. Live on a busy afternoon: every boat's route so far, then one boat selected.
await page.addInitScript(() => {
  sessionStorage.setItem(
    "logn:live-clock",
    JSON.stringify({
      anchorReal: Date.now(),
      anchorSim: Date.parse("2026-11-05T13:40:00Z"),
      rate: 1,
    }),
  );
});
await page.goto(`${BASE}/live`);
await page.locator(".maplibregl-map").waitFor();
await page.waitForTimeout(9000);
await shot(page, 2.2);
await page.getByRole("button", { name: "Show Lundi's route" }).dispatchEvent("click");
await page.waitForTimeout(2500);
await page.evaluate(() => window.scrollTo(0, 0));
await shot(page, 2.8);

// 10-11. The same hit at the helm, at night and in daylight. The helm plays on from ?t=, so
// the pictures are taken as soon as the hit's message is on screen.
await page.goto(`${BASE}/helm/${hit.tripId}?t=${Math.max(0, hit.startS - 30)}`);
await page.getByRole("status").filter({ hasText: "Hard hit" }).waitFor({ timeout: 60000 });
// Pause on the hit so both pictures show the same moment.
await page.getByRole("button", { name: "Pause the replay" }).click();
await page.waitForTimeout(400);
await shot(page, 2.4);
await page.getByRole("button", { name: "Day mode" }).click();
await page.waitForTimeout(600);
await shot(page, 2.4);

// 12. The phone app: the fleet and one alert, side by side.
const phone = await browser.newContext({
  viewport: { width: 375, height: 812 },
  deviceScaleFactor: 1,
});
const p = await phone.newPage();
await p.goto(`${BASE}/mobile/`);
await p.getByText("Needs a check").waitFor({ timeout: 20000 });
await p.waitForTimeout(800);
const fleetShot = (await p.screenshot()).toString("base64");
await p.goto(`${BASE}/mobile/alert?id=${encodeURIComponent(hit.id)}`);
await p.getByText("over the trip").waitFor({ timeout: 20000 });
await p.waitForTimeout(800);
const alertShot = (await p.screenshot()).toString("base64");
await phone.close();
await page.setContent(`<!doctype html><html><body style="margin:0;width:1488px;height:722px;background:#051230;
  display:flex;align-items:center;justify-content:center;gap:56px;font-family:system-ui,sans-serif;color:#e6eaeb">
  <div style="width:360px">
    <p style="font-size:15px;color:#8a9bb5;margin:0 0 8px">Logn Mobile</p>
    <p style="font-size:34px;font-weight:700;line-height:1.15;margin:0">The fleet and its alerts on the manager's phone</p>
    <p style="font-size:17px;color:#b6bfc1;line-height:1.5;margin:16px 0 0">Readable from the last copy when there is no signal.</p>
  </div>
  ${[fleetShot, alertShot]
    .map(
      (s) =>
        `<img src="data:image/png;base64,${s}" style="height:640px;border-radius:28px;border:6px solid #1f3561">`,
    )
    .join("")}
</body></html>`);
await page.waitForTimeout(500);
await shot(page, 3.2);

await browser.close();

// The concat demuxer shows each frame for its duration; the last one is listed twice so
// ffmpeg keeps its duration too.
const list = frames.map((f) => `file '${f.name}'\nduration ${f.seconds}`).join("\n");
writeFileSync(`${OUT}/frames.txt`, `${list}\nfile '${frames.at(-1).name}'\n`);
console.log(`${frames.length} frames in ${OUT}`);
