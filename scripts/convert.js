// scripts/convert.js
// Usage: node scripts/convert.js <path/to/file.csv> [--semester "Fall 2023"]
// Output: data/raw/<semester-id>.raw.json (untouched) → public/data/<semester-id>.json (clean)
//         + updates public/data/semesters.json

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { cleanSemester } from './clean.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'public', 'data');
const SEMESTERS_FILE = path.join(DATA_DIR, 'semesters.json');
const RAW_DIR = path.join(__dirname, '..', 'data', 'raw');

// ─── Args ──────────────────────────────────────────────────────
const args = process.argv.slice(2);
const csvPath = args.find((a) => !a.startsWith('--'));
const semesterFlagIdx = args.indexOf('--semester');
const semesterLabel = semesterFlagIdx !== -1 ? args[semesterFlagIdx + 1] : null;

if (!csvPath) {
  console.error('Usage: node scripts/convert.js <file.csv> [--semester "Fall 2023"]');
  process.exit(1);
}

// ─── Infer semester label from filename if not provided ─────────
function inferSemester(filePath) {
  const name = path.basename(filePath, path.extname(filePath)).toLowerCase();
  const seasons = ['spring', 'summer', 'fall', 'winter'];
  const yearMatch = name.match(/\d{4}/);
  const year = yearMatch ? yearMatch[0] : new Date().getFullYear();
  const season = seasons.find((s) => name.includes(s));
  if (season) {
    return `${season.charAt(0).toUpperCase() + season.slice(1)} ${year}`;
  }
  return `Semester ${Date.now()}`;
}

function toId(label) {
  return label.toLowerCase().replace(/\s+/g, '-');
}

// ─── CSV Parser ────────────────────────────────────────────────
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCSV(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const headers = parseCSVLine(lines[0]);
  return lines.slice(1).filter((l) => l.trim()).map((line) => {
    const values = parseCSVLine(line);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = values[i] !== undefined ? values[i] : ''; });
    return obj;
  });
}

const VALID_LEVELS = ['Bachelor', 'Associates', 'Graduates', 'Law'];

// ─── Run ───────────────────────────────────────────────────────
const label = semesterLabel || inferSemester(csvPath);
const id = toId(label);

console.log(`📚 Semester: ${label}`);
console.log(`📄 Reading:  ${csvPath}`);

const rows = parseCSV(fs.readFileSync(csvPath, 'utf8')).filter(
  (r) => r.id && VALID_LEVELS.includes(r.level)
);

// Keep the untouched rows in data/raw (not shipped), then build the clean app file from them.
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.writeFileSync(path.join(RAW_DIR, `${id}.raw.json`), JSON.stringify(rows));
cleanSemester(id);

// ─── Update semesters.json ─────────────────────────────────────
let semesters = [];
if (fs.existsSync(SEMESTERS_FILE)) {
  try { semesters = JSON.parse(fs.readFileSync(SEMESTERS_FILE, 'utf8')); } catch {}
}

const existing = semesters.findIndex((s) => s.id === id);
const entry = { id, label, file: `data/${id}.json` };

if (existing !== -1) {
  semesters[existing] = entry;
  console.log(`↻ Updated existing semester entry: ${label}`);
} else {
  semesters.push(entry);
  console.log(`+ Registered new semester: ${label}`);
}

// Sort: newest first by year, then Fall > Summer > Spring
const SEASON_ORDER = { fall: 0, summer: 1, spring: 2, winter: 3 };
semesters.sort((a, b) => {
  const [as, ay] = a.label.toLowerCase().split(' ');
  const [bs, by] = b.label.toLowerCase().split(' ');
  if (by !== ay) return parseInt(by) - parseInt(ay);
  return (SEASON_ORDER[as] ?? 9) - (SEASON_ORDER[bs] ?? 9);
});

fs.writeFileSync(SEMESTERS_FILE, JSON.stringify(semesters, null, 2));
console.log(`✓ semesters.json updated (${semesters.length} total)`);
console.log('\nAll done! Run `npm run build` to bundle the changes.');
