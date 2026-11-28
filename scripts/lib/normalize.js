// scripts/lib/normalize.js
// Turns one raw section record (as produced by the scraper/CSV converter) into
// the clean shape the app reads. Pure + idempotent-safe: used by convert.js and clean.js.

const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const EMPTY = new Set(['', 'N/A', 'NA', 'None', 'TBA', 'Not Applicable', 'null']);
const blank = (v) => v == null || EMPTY.has(String(v).trim());
const tidy = (v) => (blank(v) ? null : String(v).replace(/\s+/g, ' ').trim());

// ─── Time ────────────────────────────────────────────────────────
/** "8:00" | "08:00" → 480; anything unparseable → null */
export function parseMinutes(t) {
  if (blank(t)) return null;
  const m = String(t).trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function normDays(days) {
  const list = Array.isArray(days)
    ? days
    : blank(days) ? [] : String(days).split(',');
  const set = new Set(list.map((d) => String(d).trim()).filter((d) => DAY_ORDER.includes(d)));
  return DAY_ORDER.filter((d) => set.has(d));
}

// ─── Campus ──────────────────────────────────────────────────────
export function campusGroup(raw) {
  const c = (raw || '').toLowerCase();
  if (c === 'atlanta') return 'Atlanta';
  if (c.startsWith('online') || c.includes('onmyline')) return 'Online';
  for (const name of ['Alpharetta', 'Clarkston', 'Decatur', 'Dunwoody', 'Newton']) {
    if (c.startsWith(name.toLowerCase())) return name;
  }
  if (c.startsWith('off') || c.includes('academy') || c.includes('foreign')) return 'Off-Campus';
  return 'Other';
}

// ─── Delivery mode + tags (from the comma-joined classType) ──────
export function parseClassType(raw) {
  const parts = (raw || '').split(',').map((s) => s.trim()).filter(Boolean);
  const has = (s) => parts.includes(s);
  let mode = 'other';
  if (has('Hybrid')) mode = 'hybrid';
  else if (has('Face to Face')) mode = 'in-person';
  else if (has('Online Synchronous')) mode = 'online-sync';
  else if (has('Online Asynchronous')) mode = 'online-async';

  const tags = [];
  if (has('No Cost')) tags.push('No-cost materials');
  if (has('Low Cost')) tags.push('Low-cost materials');
  if (parts.some((p) => p.startsWith('Learning Community'))) tags.push('Learning Community');
  return { mode, tags };
}

// ─── Building ────────────────────────────────────────────────────
export function cleanBuilding(raw) {
  const b = tidy(raw);
  if (!b || b.toLowerCase() === 'online') return null;
  return b.replace(/\s+BO(R)?(\s*#\d+)?$/i, '').trim();
}
export const buildingId = (name) =>
  name ? name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : null;

// ─── Title case ──────────────────────────────────────────────────
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'vs', 'with', 'via']);
const UPPER = new Set([
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'AC', 'CTW', 'TV', 'GIS', 'CJ', 'ECE', 'AAS', 'LPN', 'DPT', 'US', 'USA', 'HS', 'NT', 'KH', 'CIS',
  'ESL', 'STEM', 'HIV', 'AIDS', 'GPS', 'UX', 'UI', 'AI', 'API', 'SQL', 'IT', 'HR', 'EMS', 'RN',
  'MBA', 'CPA', 'ESOL', 'ELL', 'ASL', 'UN', 'EU', 'DNA', 'RNA', 'MRI', 'PE', 'K', 'GSU', 'BSN', 'MSN',
]);
const SPECIAL = { PHD: 'PhD', MS: 'MS', MA: 'MA', BS: 'BS', BA: 'BA', 'E-COMMERCE': 'E-Commerce' };

export function titleCase(raw) {
  const s = tidy(raw);
  if (!s) return s;
  // Already mixed case? leave it alone.
  if (s !== s.toUpperCase()) return s;
  let first = true;
  return s.replace(/[A-Za-z0-9'’.]+/g, (word, offset) => {
    const up = word.toUpperCase();
    const prev = s[offset - 1];
    const afterBreak = first || prev === ':' || prev === '-' || prev === '/' || prev === '(';
    first = false;
    if (SPECIAL[up]) return SPECIAL[up];
    if (/^([A-Za-z]\.){2,}$/.test(word)) return up; // U.S., A.I.
    if (UPPER.has(up.replace(/\.$/, ''))) return up;
    const lower = word.toLowerCase();
    if (!afterBreak && SMALL.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}

// ─── Instructor ──────────────────────────────────────────────────
function cleanInstructor(raw) {
  const s = tidy(raw);
  return s ? s.replace(/,\s*$/, '') : null;
}

// ─── Main ────────────────────────────────────────────────────────
/**
 * Raw record fields accepted (either scraper JSON or CSV row names):
 * id, subject, courseNumber, hours, title, instructor|primaryInstructor, building, room,
 * campus, days, startingTime, endingTime, classType, stability, level, lab{...} | labDay/labTime...
 */
export function normalizeSection(r) {
  const days = normDays(r.days);
  const start = parseMinutes(r.startingTime);
  const end = parseMinutes(r.endingTime);
  const timed = start != null && end != null && end > start;
  const { mode, tags } = parseClassType(r.classType);
  const building = cleanBuilding(r.building);

  // "meets": timed → on the grid; tba → has days but no time; async → no fixed meeting at all
  const meets = timed && days.length ? 'timed' : days.length ? 'tba' : 'async';

  const rawLab = r.lab ?? (blank(r.labDay) ? null : {
    day: r.labDay, building: r.labBuilding, room: r.labRoom,
    startingTime: r.labStartingTime, endingTime: r.labEndingTime,
  });
  let lab = null;
  if (rawLab) {
    const ls = parseMinutes(rawLab.startingTime), le = parseMinutes(rawLab.endingTime);
    const labDays = normDays(rawLab.days ?? rawLab.day);
    const lb = cleanBuilding(rawLab.building);
    lab = {
      days: labDays,
      start: ls != null && le != null && le > ls ? ls : null,
      end: ls != null && le != null && le > ls ? le : null,
      building: lb,
      buildingId: buildingId(lb),
      room: tidy(rawLab.room),
      online: (rawLab.building || '').trim().toLowerCase() === 'online',
    };
  }

  return {
    id: String(r.id).trim(),
    subject: tidy(r.subject),
    courseNumber: tidy(r.courseNumber),
    code: `${tidy(r.subject)} ${tidy(r.courseNumber)}`,
    title: titleCase(r.title),
    hours: Number.parseInt(r.hours, 10) || 0,
    instructor: cleanInstructor(r.instructor ?? r.primaryInstructor),
    level: tidy(r.level),
    campus: campusGroup(r.campus),
    campusRaw: tidy(r.campus),
    mode,
    tags,
    meets,
    days,
    start: meets === 'timed' ? start : null,
    end: meets === 'timed' ? end : null,
    building,
    buildingId: buildingId(building),
    room: tidy(r.room),
    unstable: (r.stability || '').toLowerCase() === 'unstable',
    lab,
  };
}

export const CAMPUS_ORDER = ['Atlanta', 'Online', 'Alpharetta', 'Clarkston', 'Decatur', 'Dunwoody', 'Newton', 'Off-Campus', 'Other'];
