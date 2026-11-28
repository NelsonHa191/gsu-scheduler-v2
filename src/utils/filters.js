// src/utils/filters.js — course search + filters (pure, tested in tests/filters.test.js)
import { courseMeetings, overlaps } from './conflicts';

export const EMPTY_FILTERS = {
  campus: '',            // '' = any
  modes: [],             // ['in-person', 'hybrid', ...]
  levels: [],            // ['Bachelor', ...]
  subject: '',
  days: [],              // allowed meeting days; a section must meet ONLY on these
  after: null,           // minutes — section must start at/after
  before: null,          // minutes — section must end at/before
  credits: [],           // [1, 2, 3, 4] (4 = 4+)
  fits: false,           // hide sections that clash with my classes/events
};

export function activeFilterCount(f) {
  return (f.campus ? 1 : 0) + (f.subject ? 1 : 0) + (f.fits ? 1 : 0) +
    (f.after != null || f.before != null ? 1 : 0) +
    [f.modes, f.levels, f.days, f.credits].filter((a) => a.length).length;
}

function matchesQuery(c, q) {
  if (!q) return true;
  const compact = q.replace(/\s+/g, '');
  return (
    c.code.toLowerCase().includes(q) ||
    c.code.replace(' ', '').toLowerCase().includes(compact) ||
    (c.title && c.title.toLowerCase().includes(q)) ||
    c.id.includes(q) ||
    (c.instructor && c.instructor.toLowerCase().includes(q))
  );
}

/**
 * @param courses   all sections
 * @param query     search text
 * @param f         filters (see EMPTY_FILTERS)
 * @param busy      meetings already on the schedule (for `fits`)
 * @param limit     stop after this many (+1 so callers can show "100+")
 */
export function filterCourses(courses, query, f, busy = [], limit = Infinity) {
  const q = (query || '').toLowerCase().trim();
  const modes = new Set(f.modes), levels = new Set(f.levels), days = new Set(f.days), credits = new Set(f.credits);
  const out = [];
  for (const c of courses) {
    if (f.campus && c.campus !== f.campus) continue;
    if (modes.size && !modes.has(c.mode)) continue;
    if (levels.size && !levels.has(c.level)) continue;
    if (f.subject && c.subject !== f.subject) continue;
    if (credits.size && !credits.has(Math.min(c.hours, 4))) continue;

    const allDays = c.lab?.days?.length ? [...c.days, ...c.lab.days] : c.days;
    if (days.size && !allDays.every((d) => days.has(d))) continue;

    if (c.meets === 'timed') {
      if (f.after != null && c.start < f.after) continue;
      if (f.before != null && c.end > f.before) continue;
    }
    if (f.fits && busy.length) {
      const ms = courseMeetings(c);
      if (ms.some((m) => busy.some((b) => b.ownerId !== c.id && overlaps(m, b)))) continue;
    }
    if (!matchesQuery(c, q)) continue;
    out.push(c);
    if (out.length > limit) break;
  }
  return out;
}
