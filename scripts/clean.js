// scripts/clean.js
// Usage: node scripts/clean.js            (cleans every data/raw/*.raw.json)
//        node scripts/clean.js spring-2023
// Reads the untouched scrape in data/raw/<id>.raw.json and writes the
// app-ready file to public/data/<id>.json. Safe to re-run any time.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { normalizeSection, CAMPUS_ORDER } from './lib/normalize.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const OUT_DIR = path.join(ROOT, 'public', 'data');

export function cleanSemester(id) {
  const rawFile = path.join(RAW_DIR, `${id}.raw.json`);
  const raw = JSON.parse(fs.readFileSync(rawFile, 'utf8'));
  const seen = new Set();
  const sections = [];
  for (const r of raw) {
    if (!r.id || seen.has(String(r.id))) continue;
    seen.add(String(r.id));
    sections.push(normalizeSection(r));
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, `${id}.json`), JSON.stringify(sections));

  const count = (key) => sections.reduce((m, s) => ((m[s[key]] = (m[s[key]] || 0) + 1), m), {});
  const campus = count('campus');
  console.log(`✓ ${id}: ${sections.length} sections (${raw.length - sections.length} dupes dropped)`);
  console.log('  campus:', CAMPUS_ORDER.filter((c) => campus[c]).map((c) => `${c} ${campus[c]}`).join(', '));
  console.log('  meets: ', JSON.stringify(count('meets')));
  console.log('  mode:  ', JSON.stringify(count('mode')));
  return sections;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = process.argv[2];
  const ids = only
    ? [only]
    : fs.readdirSync(RAW_DIR).filter((f) => f.endsWith('.raw.json')).map((f) => f.replace('.raw.json', ''));
  if (!ids.length) {
    console.error(`No raw files in ${RAW_DIR}`);
    process.exit(1);
  }
  ids.forEach(cleanSemester);
}
