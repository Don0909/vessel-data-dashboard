// Fails the build when the first page load gets too heavy.
// Run after `npm run build`: node scripts/check-size.mjs
//
// "First load" is what index.html asks for before any page opens: the entry script,
// the scripts it preloads and the style sheets. The 3D map library is far larger
// than the rest of the app, so it must stay out of the first load and arrive only
// with a page that shows a map.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const DIST = new URL("../dist/", import.meta.url);
const BUDGET_KB = { js: 130, css: 20 }; // gzipped
// Chunk names come from the modules in them: the map code lives in useMapLibre-*.js.
const MUST_BE_LAZY = /maplibre/i;

const html = readFileSync(new URL("index.html", DIST), "utf8");
const files = [...html.matchAll(/(?:src|href)="([^"]+\.(js|css))"/g)].map((m) => ({
  path: m[1].replace(/^.*\/assets\//, "assets/"),
  kind: m[2],
}));

const totals = { js: 0, css: 0 };
const problems = [];
for (const file of files) {
  const bytes = readFileSync(new URL(file.path, DIST));
  const kb = gzipSync(bytes, { level: 9 }).length / 1024;
  totals[file.kind] += kb;
  console.log(`${file.kind.padEnd(3)} ${kb.toFixed(1).padStart(7)} kB gzip  ${file.path}`);
  if (MUST_BE_LAZY.test(file.path)) {
    problems.push(`${file.path} is map code: it should load only with a page that shows a map.`);
  }
}

for (const kind of ["js", "css"]) {
  const line = `First load ${kind}: ${totals[kind].toFixed(1)} kB gzip (budget ${BUDGET_KB[kind]} kB)`;
  console.log(line);
  if (totals[kind] > BUDGET_KB[kind]) problems.push(`${line}: over budget.`);
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
