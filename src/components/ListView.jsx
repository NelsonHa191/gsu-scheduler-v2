// src/components/ListView.jsx
import { useMemo } from 'react';
import { getCourseColor, LEVEL_COLORS } from '../utils/colors';
import { timeToMinutes } from '../utils/conflicts';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_SHORT = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' };

function fmt(t) {
  if (!t || t === 'TBA') return 'TBA';
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 || 12;
  return `${hh}:${String(m).padStart(2, '0')} ${ampm}`;
}

export default function ListView({ schedule, events = [] }) {
  // Build a flat list of (day, item) pairs then group
  const grouped = useMemo(() => {
    const result = {};

    // Courses — expand across all their days
    for (const course of schedule.selected) {
      const days = course.days?.length ? course.days : ['TBA'];
      for (const day of days) {
        if (!result[day]) result[day] = [];
        result[day].push({ ...course, _day: day, _type: 'course' });
      }
    }

    // Custom events
    for (const ev of events) {
      const days = ev.days?.length ? ev.days : ['TBA'];
      for (const day of days) {
        if (!result[day]) result[day] = [];
        result[day].push({ ...ev, _day: day, _type: 'event' });
      }
    }

    // Sort each day by start time
    for (const day of Object.keys(result)) {
      result[day].sort((a, b) => {
        const at = timeToMinutes(a.startingTime) ?? 9999;
        const bt = timeToMinutes(b.startingTime) ?? 9999;
        return at - bt;
      });
    }

    return result;
  }, [schedule.selected, events]);

  const orderedDays = [...DAYS, 'TBA'].filter((d) => grouped[d]?.length);
  const isEmpty = schedule.selected.length === 0 && events.length === 0;

  if (isEmpty) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3" style={{ background: 'var(--bg)' }}>
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-md)' }}
        >
          <svg className="w-8 h-8" style={{ color: 'var(--text-faint)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.25}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
          </svg>
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>No courses added yet</p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-faint)' }}>Add courses from the sidebar to see them here</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto thin-scroll p-5" style={{ background: 'var(--bg)' }}>
      <div className="max-w-3xl mx-auto space-y-5">
        {orderedDays.map((day) => (
          <section key={day}>
            {/* Day header */}
            <div className="flex items-center gap-3 mb-2">
              <div
                className="flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest"
                style={{ background: 'var(--primary)', color: 'var(--primary-fg)', letterSpacing: '0.1em' }}
              >
                {DAY_SHORT[day] ?? day}
              </div>
              <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
              <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
                {grouped[day].length} item{grouped[day].length !== 1 ? 's' : ''}
              </span>
            </div>

            {/* Items */}
            <div className="space-y-2">
              {grouped[day].map((item, idx) =>
                item._type === 'course'
                  ? <CourseRow key={item.id + day + idx} course={item} hasConflict={schedule.conflicts.has(item.id)} onRemove={() => schedule.remove(item.id)} />
                  : <EventRow key={item.id + day + idx} event={item} />
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function CourseRow({ course, hasConflict, onRemove }) {
  const color = getCourseColor(course.subject);
  const lc = LEVEL_COLORS[course.level] || LEVEL_COLORS['Bachelor'];

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl border transition-all"
      style={{
        background: 'var(--bg-card)',
        borderColor: hasConflict ? '#ef444440' : 'var(--border)',
        borderLeft: `3px solid ${hasConflict ? '#ef4444' : color.bg}`,
        boxShadow: 'var(--shadow)',
      }}
    >
      {/* Time block */}
      <div className="shrink-0 text-right" style={{ minWidth: 80 }}>
        {course.startingTime && course.startingTime !== 'TBA' ? (
          <>
            <p className="text-xs font-bold" style={{ color: 'var(--text)', fontFamily: 'JetBrains Mono, monospace' }}>
              {fmt(course.startingTime)}
            </p>
            <p className="text-xs" style={{ color: 'var(--text-faint)', fontFamily: 'JetBrains Mono, monospace' }}>
              {fmt(course.endingTime)}
            </p>
          </>
        ) : (
          <p className="text-xs font-medium" style={{ color: 'var(--text-faint)' }}>TBA</p>
        )}
      </div>

      {/* Divider */}
      <div className="w-px self-stretch" style={{ background: 'var(--border)' }} />

      {/* Course info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <span className="text-xs font-bold" style={{ color: color.bg, fontFamily: 'JetBrains Mono, monospace' }}>
            {course.code}
          </span>
          <span
            className="text-xs px-1.5 py-0.5 rounded-full font-medium"
            style={{ background: lc.dot + '22', color: lc.dot, fontSize: 10 }}
          >
            {course.level}
          </span>
          {hasConflict && (
            <span className="text-xs px-1.5 py-0.5 rounded-full font-medium" style={{ background: '#ef444418', color: '#ef4444', fontSize: 10 }}>
              ⚠ Conflict
            </span>
          )}
        </div>
        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
          {course.title}
        </p>
        <div className="flex items-center gap-3 mt-0.5 flex-wrap">
          {course.instructor && (
            <span className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
              {course.instructor.replace(/,$/, '')}
            </span>
          )}
          {course.building && (
            <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
              {course.building} {course.room}
            </span>
          )}
        </div>
      </div>

      {/* Right meta */}
      <div className="shrink-0 flex flex-col items-end gap-1.5">
        <span
          className="text-xs font-medium px-2 py-0.5 rounded-full"
          style={{ background: 'var(--bg-hover)', color: 'var(--text-muted)' }}
        >
          CRN {course.id}
        </span>
        <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
          {course.hours} cr
        </span>
      </div>

      {/* Remove */}
      <button
        onClick={onRemove}
        className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
        style={{ color: 'var(--text-faint)' }}
        onMouseEnter={(e) => { e.currentTarget.style.background = '#ef444420'; e.currentTarget.style.color = '#ef4444'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-faint)'; }}
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

function EventRow({ event }) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl border"
      style={{
        background: 'var(--bg-card)',
        borderColor: 'var(--border)',
        borderLeft: `3px solid ${event.color || '#6366f1'}`,
        boxShadow: 'var(--shadow)',
      }}
    >
      <div className="shrink-0 text-right" style={{ minWidth: 80 }}>
        <p className="text-xs font-bold" style={{ color: 'var(--text)', fontFamily: 'JetBrains Mono, monospace' }}>
          {fmt(event.startingTime)}
        </p>
        <p className="text-xs" style={{ color: 'var(--text-faint)', fontFamily: 'JetBrains Mono, monospace' }}>
          {fmt(event.endingTime)}
        </p>
      </div>
      <div className="w-px self-stretch" style={{ background: 'var(--border)' }} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{event.title}</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Personal event</p>
      </div>
    </div>
  );
}
