// src/utils/conflicts.js
// Everything that occupies time on the grid is a "meeting":
//   { key, ownerId, kind: 'course'|'lab'|'event', day, start, end, label }
// A course expands into one meeting per lecture day plus one per lab day.

import { isTime, DAYS } from './time';

export function courseMeetings(course) {
  const out = [];
  if (course.meets === 'timed') {
    for (const day of course.days) {
      out.push({
        key: `${course.id}:${day}`, ownerId: course.id, kind: 'course',
        day, start: course.start, end: course.end, label: course.code,
      });
    }
  }
  const lab = course.lab;
  if (lab && isTime(lab.start) && isTime(lab.end)) {
    for (const day of lab.days) {
      out.push({
        key: `${course.id}:lab:${day}`, ownerId: course.id, kind: 'lab',
        day, start: lab.start, end: lab.end, label: `${course.code} Lab`,
      });
    }
  }
  return out;
}

export function eventMeeting(ev) {
  return {
    key: ev.id, ownerId: ev.id, kind: 'event',
    day: ev.day, start: ev.start, end: ev.end, label: ev.title || 'Untitled event',
  };
}

export function allMeetings(courses = [], events = []) {
  return [...courses.flatMap(courseMeetings), ...events.map(eventMeeting)];
}

export const overlaps = (a, b) =>
  a.day === b.day && a.start < b.end && b.start < a.end;

/** Meetings in `others` that the candidate would collide with (ignores its own owner). */
export function collisionsFor(candidate, others) {
  return others.filter((m) => m.ownerId !== candidate.ownerId && overlaps(candidate, m));
}

/**
 * @returns {{ pairs: Array<{a, b, day, start, end}>, ids: Set<string>, keys: Set<string> }}
 *   ids  = owner ids (course CRN or event id) involved in any conflict
 *   keys = individual meeting keys involved (so only the clashing day lights up)
 */
export function findConflicts(courses = [], events = []) {
  const meetings = allMeetings(courses, events);
  const byDay = new Map();
  for (const m of meetings) {
    if (!byDay.has(m.day)) byDay.set(m.day, []);
    byDay.get(m.day).push(m);
  }
  const pairs = [], ids = new Set(), keys = new Set();
  for (const day of DAYS) {
    const list = (byDay.get(day) || []).sort((a, b) => a.start - b.start);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length && list[j].start < list[i].end; j++) {
        const a = list[i], b = list[j];
        if (a.ownerId === b.ownerId) continue;
        pairs.push({ a, b, day, start: Math.max(a.start, b.start), end: Math.min(a.end, b.end) });
        ids.add(a.ownerId); ids.add(b.ownerId);
        keys.add(a.key); keys.add(b.key);
      }
    }
  }
  return { pairs, ids, keys };
}
