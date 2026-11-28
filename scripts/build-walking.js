// scripts/build-walking.js
// Usage: npm run build-walking
// Precomputes walking time, distance and the route line between every pair of
// Atlanta campus buildings, so the app never calls a routing API at runtime.
//
// Routing: OSRM foot profile on routing.openstreetmap.de (FOSSGIS, free; please be polite —
// this script makes 1 table request + one request per building pair, ~1 per second).
// Output: public/data/atlanta-walk.json

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'scripts', 'data', 'atlanta-buildings.json');
const OUT = path.join(ROOT, 'public', 'data', 'atlanta-walk.json');
const BASE = 'https://routing.openstreetmap.de/routed-foot';
const DELAY_MS = 1100;
const HEADERS = { 'User-Agent': 'gsu-scheduler-build/1.0 (student project)' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, tries = 4) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.ok) return await res.json();
      if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      if (i === tries) throw err;
    }
    await sleep(2000 * i);
  }
  throw new Error(`Failed: ${url}`);
}

const { buildings } = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const coord = (b) => `${b.lng},${b.lat}`;

// Reuse already-fetched routes when re-running (only changed/new pairs are requested).
let previous = { routes: {}, buildings: [] };
if (fs.existsSync(OUT)) {
  try { previous = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* start fresh */ }
}
const prevPos = new Map(previous.buildings.map((b) => [b.id, `${b.lat},${b.lng}`]));
const unchanged = (b) => prevPos.get(b.id) === `${b.lat},${b.lng}`;

console.log(`🚶 ${buildings.length} buildings → table request`);
const table = await getJSON(`${BASE}/table/v1/foot/${buildings.map(coord).join(';')}?annotations=duration,distance`);
if (table.code !== 'Ok') throw new Error(`Table failed: ${table.code}`);

const routes = {};
const pairs = [];
for (let i = 0; i < buildings.length; i++) {
  for (let j = i + 1; j < buildings.length; j++) pairs.push([buildings[i], buildings[j]]);
}

let fetched = 0, reused = 0;
for (const [a, b] of pairs) {
  const key = `${a.id}|${b.id}`;
  if (previous.routes[key] && unchanged(a) && unchanged(b)) {
    routes[key] = previous.routes[key];
    reused++;
    continue;
  }
  const r = await getJSON(`${BASE}/route/v1/foot/${coord(a)};${coord(b)}?overview=full&geometries=polyline`);
  if (r.code !== 'Ok' || !r.routes?.length) throw new Error(`Route failed ${key}: ${r.code}`);
  routes[key] = r.routes[0].geometry; // encoded polyline (precision 5), a → b
  fetched++;
  if (fetched % 25 === 0) console.log(`  ${fetched + reused}/${pairs.length}`);
  await sleep(DELAY_MS);
}

const round = (m) => m.map((row) => row.map((v) => (v == null ? null : Math.round(v))));
const out = {
  generated: new Date().toISOString(),
  source: 'OSRM foot profile via routing.openstreetmap.de · map data © OpenStreetMap contributors (ODbL)',
  buildings: buildings.map(({ id, name, short, lat, lng, address }) => ({ id, name, short, lat, lng, address })),
  seconds: round(table.durations),
  meters: round(table.distances),
  routes,
};
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`✓ ${pairs.length} routes (${fetched} fetched, ${reused} reused) → ${path.relative(ROOT, OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
