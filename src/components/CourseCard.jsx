// src/components/CourseCard.jsx
import { getCourseColor, LEVEL_COLORS, MODE_LABELS } from '../utils/colors';
import { DAY_SHORT, fmtRange } from '../utils/time';
import { WarnIcon } from './Toast';

export function meetingSummary(c) {
  if (c.meets === 'timed') return `${c.days.map((d) => DAY_SHORT[d]).join(' ')} · ${fmtRange(c.start, c.end, { compact: true })}`;
  if (c.meets === 'tba') return `${c.days.map((d) => DAY_SHORT[d]).join(' ')} · time TBA`;
  return c.mode === 'online-async' ? 'Online · anytime' : 'No set meeting time';
}

export default function CourseCard({ course, isSelected, conflictWith = [], onToggle, colorOverride }) {
  const color = colorOverride || getCourseColor(course.subject).bg;
  const lc = LEVEL_COLORS[course.level] || LEVEL_COLORS.Bachelor;
  const hasConflict = isSelected && conflictWith.length > 0;
  const where = course.building ? `${course.building}${course.room ? ` ${course.room}` : ''}` : null;

  return (
    <button
      type="button"
      onClick={onToggle}
      className="course-card"
      data-selected={isSelected || undefined}
      data-conflict={hasConflict || undefined}
      style={{ '--c': color }}
      aria-pressed={isSelected}
    >
      <span className="course-card-bar" />
      <span className="min-w-0 flex-1 text-left">
        <span className="flex items-center gap-1.5">
          <span className="course-code">{course.code}</span>
          <span className="tag" style={{ '--t': lc.dot }}>{lc.label}</span>
          {course.unstable && <span className="tag" style={{ '--t': '#D97706' }} title="Section may change">Unstable</span>}
        </span>
        <span className="course-title" title={course.title}>{course.title}</span>
        <span className="course-meta">{meetingSummary(course)}</span>
        <span className="course-meta faint">
          {[course.campus === 'Online' ? null : course.campus, course.meets === 'timed' ? MODE_LABELS[course.mode] : null, where].filter(Boolean).join(' · ')}
        </span>
        {course.instructor && <span className="course-meta faint">{course.instructor}</span>}
        {course.lab && (
          <span className="course-meta faint">
            + Lab {course.lab.days.map((d) => DAY_SHORT[d]).join(' ')} {fmtRange(course.lab.start, course.lab.end, { compact: true })}
          </span>
        )}
        {hasConflict && (
          <span className="course-conflict"><WarnIcon className="w-3 h-3 shrink-0" />Overlaps {conflictWith.join(', ')}</span>
        )}
      </span>
      <span className="flex flex-col items-end gap-2 shrink-0">
        <span className="check" data-on={isSelected || undefined}>
          {isSelected && (
            <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
        </span>
        <span className="course-meta faint">{course.hours} cr</span>
      </span>
    </button>
  );
}
