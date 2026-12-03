// Draws public/og.png, the picture shown when the demo link is shared (1200 x 630).
// Needs the dev server running: node scripts/make-og-card.mjs http://localhost:5173/
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
const NM = new URL("../node_modules", import.meta.url).pathname;
const URL_TO_SHOOT = process.argv[2] ?? "http://localhost:5173/";
const OUT = new URL("../public/og.png", import.meta.url).pathname;
const b = await chromium.launch();
const shot = await b.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 });
await shot.addInitScript(() => localStorage.setItem("logn:tour-hidden", "1"));
await shot.goto(URL_TO_SHOOT);
const map = shot.locator("section[aria-labelledby=map-title] .maplibregl-map");
await map.waitFor({ timeout: 20000 });
await shot.waitForTimeout(9000);
await map.screenshot({ path: "/tmp/og-map.png" });
const img = readFileSync("/tmp/og-map.png").toString("base64");
const inter = readFileSync(
  NM + "/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
).toString("base64");
const html = `<!doctype html><html><head><meta charset=utf-8><style>
@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter}) format('woff2');font-weight:100 900}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#051230;font-family:Inter;color:#e6eaeb;position:relative;overflow:hidden}
.map{position:absolute;right:0;top:0;width:760px;height:630px;background:url(data:image/png;base64,${img}) center/cover}
.fade{position:absolute;right:0;top:0;width:760px;height:630px;background:linear-gradient(90deg,#051230 0%,rgba(5,18,48,.85) 22%,rgba(5,18,48,0) 55%)}
.text{position:absolute;left:64px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center;gap:22px}
.brand{display:flex;align-items:center;gap:14px;font-size:28px;font-weight:700}
.brand small{font-size:18px;font-weight:500;color:#8a9bb5}
h1{font-size:54px;line-height:1.08;font-weight:800;letter-spacing:-.02em}
h1 span{color:#97acc8}
p{font-size:22px;line-height:1.45;color:#b6bfc1}
.tags{display:flex;gap:10px;flex-wrap:wrap}
.tags b{font-size:16px;font-weight:600;padding:6px 12px;border-radius:999px;background:#112650;color:#97acc8}
.note{font-size:15px;color:#8a9bb5}
.bar{position:absolute;left:0;bottom:0;width:100%;height:8px;background:linear-gradient(90deg,#97acc8,#00978d 50%,#f68c50)}
</style></head><body>
<div class=map></div><div class=fade></div>
<div class=text>
<div class=brand><svg width=40 height=40 viewBox='0 0 24 24'><rect width=24 height=24 rx=6 fill='#112650'/><path d='M5 15c2.5-2 4.5-2 7 0s4.5 2 7 0' fill=none stroke='#97acc8' stroke-width=2 /><path d='M5 10c2.5-2 4.5-2 7 0s4.5 2 7 0' fill=none stroke='#8a9bb5' stroke-width=2 /></svg>Logn <small>Fleet console</small></div>
<h1>A month at sea,<br><span>hit by hit.</span></h1>
<p>3D fleet map, trip replay, a helm view and alerts that explain themselves, from simulated vessel data off Reykjavík.</p>
<div class=tags><b>React + TypeScript</b><b>MapLibre GL</b><b>Python</b></div>
<div class=note>Portfolio demo · every vessel and reading is simulated</div>
</div><div class=bar></div></body></html>`;
writeFileSync("/tmp/og-card.html", html);
const card = await b.newPage({ viewport: { width: 1200, height: 630 } });
await card.goto("file:///tmp/og-card.html");
await card.waitForTimeout(500);
await card.screenshot({ path: OUT });
await b.close();
console.log("ok");
