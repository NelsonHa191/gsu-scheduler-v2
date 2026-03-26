// src/utils/exportIcal.js

const DAY_TO_RRULE = {
  Monday: 'MO',
  Tuesday: 'TU',
  Wednesday: 'WE',
  Thursday: 'TH',
  Friday: 'FR',
  Saturday: 'SA',
  Sunday: 'SU',
};

// Next occurrence of a weekday from a date
function nextWeekday(date, dayName) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const target = days.indexOf(dayName);
  const current = date.getDay();
  const diff = (target - current + 7) % 7 || 7;
  const next = new Date(date);
  next.setDate(date.getDate() + diff);
  return next;
}

function formatDTSTART(date, timeStr) {
  if (!timeStr || timeStr === 'TBA') return null;
  const [h, m] = timeStr.split(':').map(Number);
  const d = new Date(date);
  d.setHours(h, m, 0, 0);
  return formatDateTime(d);
}

function formatDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}00`
  );
}

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}@gsuscheduler`;
}

export function exportToICal(courses, semesterLabel = 'Spring Semester') {
  const now = new Date();
  // Semester end: ~4 months from now
  const end = new Date(now);
  end.setMonth(end.getMonth() + 4);
  const endStr = `${end.getFullYear()}${String(end.getMonth() + 1).padStart(2, '0')}${String(end.getDate()).padStart(2, '0')}`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GSU Scheduler//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${semesterLabel}`,
    'X-WR-TIMEZONE:America/New_York',
  ];

  for (const course of courses) {
    if (!course.days?.length || course.startingTime === 'TBA') continue;

    for (const day of course.days) {
      const startDate = nextWeekday(now, day);
      const dtstart = formatDTSTART(startDate, course.startingTime);
      const dtend = formatDTSTART(startDate, course.endingTime);
      if (!dtstart || !dtend) continue;

      const rruleDays = course.days.map((d) => DAY_TO_RRULE[d]).filter(Boolean).join(',');

      lines.push(
        'BEGIN:VEVENT',
        `UID:${uid()}`,
        `DTSTART;TZID=America/New_York:${dtstart}`,
        `DTEND;TZID=America/New_York:${dtend}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${rruleDays};UNTIL=${endStr}T235959Z`,
        `SUMMARY:${course.code} - ${course.title}`,
        `DESCRIPTION:CRN: ${course.id}\\nInstructor: ${course.instructor || 'TBA'}\\nType: ${course.classType}`,
        `LOCATION:${[course.building, course.room].filter(Boolean).join(' ') || 'TBA'}`,
        'END:VEVENT'
      );

      break; // One event per course with RRULE covering all days
    }
  }

  lines.push('END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'gsu-schedule.ics';
  a.click();
  URL.revokeObjectURL(url);
}
