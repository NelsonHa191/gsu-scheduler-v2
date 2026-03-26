// src/components/CourseCard.jsx
import { getCourseColor, LEVEL_COLORS } from '../utils/colors';

export default function CourseCard({ course, isSelected, hasConflict, onToggle, colorOverride }) {
  const defaultColor = getCourseColor(course.subject);
  const activeColor  = hasConflict ? '#ef4444' : (colorOverride || defaultColor.bg);
  const lc           = LEVEL_COLORS[course.level] || LEVEL_COLORS['Bachelor'];

  return (
    <div
      onClick={onToggle}
      className="group mx-2 my-1 p-3 rounded-xl border cursor-pointer transition-all duration-150 select-none"
      style={{
        background: isSelected
          ? activeColor + '14'
          : hasConflict
          ? '#ef444410'
          : 'var(--bg-card)',
        borderColor: isSelected
          ? activeColor + '60'
          : hasConflict
          ? '#ef444430'
          : 'var(--border)',
      }}
      onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = 'var(--bg-hover)'; }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = isSelected
          ? activeColor + '14'
          : hasConflict ? '#ef444410' : 'var(--bg-card)';
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex gap-2.5 min-w-0">
          {/* Color bar */}
          <div
            className="w-1 rounded-full shrink-0 mt-0.5"
            style={{ background: activeColor, minHeight: 36 }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span
                className="text-xs font-bold font-mono tracking-tight shrink-0"
                style={{ color: activeColor }}
              >
                {course.code}
              </span>
              <span
                className="text-xs px-1.5 py-0.5 rounded-full font-medium shrink-0"
                style={{ background: lc.bg.replace('bg-',''), color: lc.dot, fontSize: 10 }}
              >
                {course.level}
              </span>
            </div>
            <p
              className="text-xs font-semibold leading-tight truncate"
              style={{ color: 'var(--text)', maxWidth: 180 }}
              title={course.title}
            >
              {course.title}
            </p>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              {course.days?.length > 0 && (
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {course.days.map((d) => d.slice(0, 3)).join('/')}
                </span>
              )}
              {course.startingTime && course.startingTime !== 'TBA' && (
                <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
                  {formatTime(course.startingTime)}–{formatTime(course.endingTime)}
                </span>
              )}
              {course.campus && (
                <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
                  · {course.campus.replace('Online - Atl US (Mand. Fees)', 'Online')}
                </span>
              )}
            </div>
            {course.instructor && (
              <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-faint)' }}>
                {course.instructor.replace(/,$/, '')}
              </p>
            )}
          </div>
        </div>

        {/* Toggle + credits */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <button
            className="w-5 h-5 rounded-full flex items-center justify-center border-2 transition-all"
            style={{
              borderColor: hasConflict ? '#ef4444' : isSelected ? activeColor : 'var(--border-strong)',
              background:   isSelected ? activeColor : 'transparent',
            }}
          >
            {isSelected && (
              <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
          <span className="text-xs font-medium" style={{ color: 'var(--text-faint)' }}>
            {course.hours}cr
          </span>
        </div>
      </div>

      {hasConflict && (
        <div className="mt-2 flex items-center gap-1 text-xs text-red-500 dark:text-red-400">
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          Time conflict
        </div>
      )}
    </div>
  );
}

function formatTime(t) {
  if (!t || t === 'TBA') return 'TBA';
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${ampm}`;
}
