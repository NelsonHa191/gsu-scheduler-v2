// src/components/ListView.jsx — agenda by day; no-set-time classes at the top.
import { useMemo } from 'react';
import { getCourseColor, MODE_LABELS } from '../utils/colors';
import { courseMeetings, eventMeeting } from '../utils/conflicts';
import { DAYS, fmtTime } from '../utils/time';
import { meetingSummary } from './CourseCard';
import { WarnIcon } from './Toast';

export default function ListView({ schedule, events = [] }) {
  const courseById = useMemo(() => new Map(schedule.selected.map((c) => [c.id, c])), [schedule.selected]);
  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const byDay = useMemo(() => {
    const map = {};
    const all = [...schedule.selected.flatMap(courseMeetings), ...events.map(eventMeeting)];
    for (const m of all) (map[m.day] ||= []).push(m);
    for (const d of Object.keys(map)) map[d].sort((a, b) => a.start - b.start);
    return map;
  }, [schedule.selected, events]);

  const unscheduled = schedule.selected.filter((c) => c.meets !== 'timed');
  const colorOf = (c) => schedule.colorOverrides?.[c.id] || getCourseColor(c.subject).bg;

  if (!schedule.selected.length && !events.length) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="empty">
          <p className="empty-title">Nothing here yet</p>
          <p className="empty-sub">Add classes or events to see your week as a list.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto thin-scroll">
      <div className="agenda">
        {unscheduled.length > 0 && (
          <section>
            <h3 className="agenda-day">No set time</h3>
            {unscheduled.map((c) => (
              <div key={c.id} className="agenda-row" style={{ '--c': colorOf(c) }}>
                <div className="agenda-time">—</div>
                <div className="agenda-body">
                  <p className="agenda-title"><span className="course-code">{c.code}</span> {c.title}</p>
                  <p className="course-meta">{meetingSummary(c)} · CRN {c.id} · {c.hours} cr</p>
                </div>
              </div>
            ))}
          </section>
        )}
        {DAYS.filter((d) => byDay[d]).map((day) => (
          <section key={day}>
            <h3 className="agenda-day">{day}</h3>
            {byDay[day].map((m) => {
              const conflictWith = schedule.conflictWith(m.ownerId);
              const course = courseById.get(m.ownerId);
              const ev = eventById.get(m.ownerId);
              const where = course && (m.kind === 'lab' ? course.lab : course);
              return (
                <div key={m.key} className="agenda-row" style={{ '--c': course ? colorOf(course) : ev?.color }}>
                  <div className="agenda-time">{fmtTime(m.start)}<span>{fmtTime(m.end)}</span></div>
                  <div className="agenda-body">
                    <p className="agenda-title">
                      {course ? <><span className="course-code">{m.label}</span> {course.title}</> : ev?.title}
                    </p>
                    <p className="course-meta">
                      {course
                        ? [MODE_LABELS[course.mode], where?.building && `${where.building} ${where.room || ''}`.trim(), course.instructor, `CRN ${course.id}`].filter(Boolean).join(' · ')
                        : 'Personal event'}
                    </p>
                    {conflictWith.length > 0 && (
                      <p className="course-conflict"><WarnIcon className="w-3 h-3 shrink-0" />Overlaps {conflictWith.join(', ')}</p>
                    )}
                  </div>
                  {course && <button className="icon-btn" onClick={() => schedule.remove(course.id)} aria-label={`Remove ${course.code}`}>×</button>}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
