// src/utils/layout.js — pure calendar geometry (no DOM).
import { DAYS, WEEKDAYS, SNAP, snap, clamp } from './time';

/**
 * Assign side-by-side columns to overlapping meetings in one day.
 * Columns are computed per overlap *cluster*, so one clash at 9 AM doesn't
 * squeeze an unrelated 3 PM block to half width.
 * @returns same items with { col, cols }
 */
export function layoutDay(items) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out = [];
  let cluster = [], colEnds = [], clusterEnd = -Infinity;

  const flush = () => {
    const cols = colEnds.length;
    for (const it of cluster) out.push({ ...it, cols });
    cluster = []; colEnds = []; clusterEnd = -Infinity;
  };

  for (const it of sorted) {
    if (it.start >= clusterEnd) flush();
    let col = colEnds.findIndex((end) => end <= it.start);
    if (col === -1) { col = colEnds.length; colEnds.push(it.end); } else colEnds[col] = it.end;
    cluster.push({ ...it, col });
    clusterEnd = Math.max(clusterEnd, it.end);
  }
  flush();
  return out;
}

/** Visible hour range: 7 AM–9 PM by default, stretched to fit anything earlier/later. */
export function gridBounds(meetings, { startHour = 7, endHour = 21 } = {}) {
  let lo = startHour, hi = endHour;
  for (const m of meetings) {
    lo = Math.min(lo, Math.floor(m.start / 60));
    hi = Math.max(hi, Math.ceil(m.end / 60));
  }
  return { startHour: clamp(lo, 0, 23), endHour: clamp(hi, 1, 24) };
}

/** Mon–Fri always; Sat/Sun only when something lands on them. */
export function visibleDays(dayList) {
  const used = new Set(dayList);
  return DAYS.filter((d) => WEEKDAYS.includes(d) || used.has(d));
}

/**
 * Where a dragged event lands.
 * mode: 'move' | 'resize-start' | 'resize-end'
 * pointerMins: minutes-of-day under the pointer (unsnapped)
 * grabOffset:  for 'move', minutes between event start and where it was grabbed
 * targetDay:   day column under the pointer (move only; null = stay)
 * min/max:     grid bounds in minutes
 */
export function dragResult({ mode, orig, pointerMins, grabOffset = 0, targetDay = null, min, max }) {
  const dur = orig.end - orig.start;
  if (mode === 'move') {
    const start = clamp(snap(pointerMins - grabOffset), min, max - dur);
    return { day: targetDay || orig.day, start, end: start + dur };
  }
  if (mode === 'resize-start') {
    const start = clamp(snap(pointerMins), min, orig.end - SNAP);
    return { day: orig.day, start, end: orig.end };
  }
  const end = clamp(snap(pointerMins), orig.start + SNAP, max);
  return { day: orig.day, start: orig.start, end };
}

/** New event from dragging across empty grid: anchor → pointer, at least 15 min. */
export function createRange(anchorMins, pointerMins, min, max) {
  const a = clamp(Math.floor(anchorMins / SNAP) * SNAP, min, max - SNAP);
  const b = clamp(snap(pointerMins), min, max);
  if (b > a) return { start: a, end: Math.max(b, a + SNAP) };
  if (b < a) return { start: b, end: a + SNAP };
  return { start: a, end: a + SNAP };
}

/** Day to paste into when nothing is hovered: the next visible day after `day` (wraps). */
export function nextDay(day, days) {
  const i = days.indexOf(day);
  return days[(i + 1) % days.length];
}
