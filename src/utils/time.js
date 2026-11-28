// src/utils/time.js — all times in the app are minutes since midnight (480 = 8:00 AM).

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAY_SHORT = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' };
export const WEEKDAYS = DAYS.slice(0, 5);
export const SNAP = 15;

export const isTime = (m) => typeof m === 'number' && Number.isFinite(m);

export function snap(mins, step = SNAP) {
  return Math.round(mins / step) * step;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** 870 → "2:30 PM" ; compact → "2:30p" */
export function fmtTime(mins, { compact = false } = {}) {
  if (!isTime(mins)) return 'TBA';
  const h = Math.floor(mins / 60), m = mins % 60;
  const hh = h % 12 || 12;
  const mm = String(m).padStart(2, '0');
  if (compact) return `${hh}${m ? `:${mm}` : ''}${h >= 12 ? 'p' : 'a'}`;
  return `${hh}:${mm} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function fmtRange(start, end, opts) {
  if (!isTime(start) || !isTime(end)) return 'Time TBA';
  return `${fmtTime(start, opts)} – ${fmtTime(end, opts)}`;
}

export function fmtHour(h) {
  return `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function fmtDuration(mins) {
  const h = Math.floor(mins / 60), m = mins % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** "13:05" → 785 (used for form inputs) */
export function parseHHMM(str) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(str || '');
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** 785 → "13:05" (for <input type="time">) */
export function toHHMM(mins) {
  if (!isTime(mins)) return '';
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}
