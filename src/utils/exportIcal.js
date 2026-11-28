// src/utils/exportIcal.js — weekly recurring .ics for classes, labs and personal events.
import { courseMeetings, eventMeeting } from './conflicts';

const RRULE_DAY = { Monday: 'MO', Tuesday: 'TU', Wednesday: 'WE', Thursday: 'TH', Friday: 'FR', Saturday: 'SA', Sunday: 'SU' };
const JS_DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s ?? '').replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');

function nextWeekday(from, dayName) {
  const diff = (JS_DAY.indexOf(dayName) - from.getDay() + 7) % 7;
  const d = new Date(from);
  d.setDate(from.getDate() + diff);
  return d;
}
const stamp = (date, mins) =>
  `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(Math.floor(mins / 60))}${pad(mins % 60)}00`;

export function buildICal(courses, events = [], semesterLabel = 'GSU Schedule', now = new Date()) {
  const until = new Date(now);
  until.setMonth(until.getMonth() + 4);
  const untilStr = `${until.getFullYear()}${pad(until.getMonth() + 1)}${pad(until.getDate())}T235959Z`;

  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GSU Scheduler//EN', 'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${esc(semesterLabel)}`, 'X-WR-TIMEZONE:America/New_York',
  ];
  const push = (m, summary, description, location) => {
    const date = nextWeekday(now, m.day);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${m.key.replace(/[^a-zA-Z0-9]/g, '-')}-${now.getTime()}@gsuscheduler`,
      `DTSTAMP:${stamp(now, now.getHours() * 60 + now.getMinutes())}`,
      `DTSTART;TZID=America/New_York:${stamp(date, m.start)}`,
      `DTEND;TZID=America/New_York:${stamp(date, m.end)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${RRULE_DAY[m.day]};UNTIL=${untilStr}`,
      `SUMMARY:${esc(summary)}`,
      `DESCRIPTION:${esc(description)}`,
      `LOCATION:${esc(location || 'TBA')}`,
      'END:VEVENT',
    );
  };

  for (const c of courses) {
    for (const m of courseMeetings(c)) {
      const where = m.kind === 'lab' ? c.lab : c;
      push(m, `${m.label} – ${c.title}`, `CRN: ${c.id}\nInstructor: ${c.instructor || 'TBA'}`,
        [where?.building, where?.room].filter(Boolean).join(' '));
    }
  }
  for (const e of events) push(eventMeeting(e), e.title, 'Personal event', '');

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function exportToICal(courses, events, semesterLabel) {
  const blob = new Blob([buildICal(courses, events, semesterLabel)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'gsu-schedule.ics';
  a.click();
  URL.revokeObjectURL(url);
}
