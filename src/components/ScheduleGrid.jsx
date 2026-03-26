// src/components/ScheduleGrid.jsx
import { useMemo, useEffect, useRef, useState, useCallback } from 'react';
import { getCourseColor } from '../utils/colors';
import { timeToMinutes } from '../utils/conflicts';

const DAYS        = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const DAY_SHORT   = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const START_HOUR  = 7;
const END_HOUR    = 21;
const PX_PER_MIN  = 1.4;
const GRID_HEIGHT = (END_HOUR - START_HOUR) * 60 * PX_PER_MIN;
const HOUR_HEIGHT = 60 * PX_PER_MIN;
const SNAP_MINS   = 15;
const HOURS       = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

const PICKER_COLORS = [
  '#3b82f6','#6366f1','#8b5cf6','#a855f7',
  '#ec4899','#ef4444','#f97316','#f59e0b',
  '#eab308','#84cc16','#22c55e','#10b981',
  '#14b8a6','#06b6d4','#0ea5e9','#64748b',
];

// ─── Time helpers ─────────────────────────────────────────────────
function formatHour(h) {
  return `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}`;
}
function formatTime12(t) {
  if (!t || t === 'TBA') return 'TBA';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}
function topFromTime(t) {
  const mins = timeToMinutes(t);
  return mins === null ? null : (mins - START_HOUR * 60) * PX_PER_MIN;
}
function heightFromDuration(s, e) {
  const sm = timeToMinutes(s), em = timeToMinutes(e);
  return sm === null || em === null ? 0 : Math.max((em - sm) * PX_PER_MIN, 20);
}
function minsToTimeStr(totalMins) {
  const clamped = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60 - SNAP_MINS, totalMins));
  return `${Math.floor(clamped / 60)}:${String(clamped % 60).padStart(2, '0')}`;
}
function snap(mins) {
  return Math.round(mins / SNAP_MINS) * SNAP_MINS;
}

// ─── Layout (overlap columns) ────────────────────────────────────
function layoutDay(events) {
  if (!events.length) return [];
  const sorted = [...events].sort(
    (a, b) => (timeToMinutes(a.startingTime) || 0) - (timeToMinutes(b.startingTime) || 0)
  );
  const placed = [], columns = [];
  for (const ev of sorted) {
    const start = timeToMinutes(ev.startingTime) || 0;
    const end   = timeToMinutes(ev.endingTime)   || 0;
    let col = 0;
    while (placed.find(
      (p) => p.col === col &&
        (timeToMinutes(p.startingTime) || 0) < end &&
        (timeToMinutes(p.endingTime)   || 0) > start
    )) col++;
    placed.push({ ...ev, col });
    if (!columns[col]) columns[col] = [];
    columns[col].push(ev);
  }
  return placed.map((ev) => ({ ...ev, totalCols: columns.length }));
}

// ─── Color Picker Popover ─────────────────────────────────────────
function ColorPicker({ course, currentColor, onSetColor, onResetColor, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    const t = setTimeout(() => document.addEventListener('mousedown', handler), 50);
    return () => { clearTimeout(t); document.removeEventListener('mousedown', handler); };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute z-50 rounded-2xl border p-3 slide-up"
      style={{
        background: 'var(--bg-card)', borderColor: 'var(--border)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.18)', width: 188,
        top: 0, left: 'calc(100% + 6px)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-2.5">
        <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>Block color</p>
        <button onClick={onClose} className="w-5 h-5 rounded-md flex items-center justify-center"
          style={{ color: 'var(--text-faint)' }}
          onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
          onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
        >
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="grid grid-cols-8 gap-1 mb-2.5">
        {PICKER_COLORS.map((hex) => (
          <button key={hex} onClick={() => { onSetColor(course.id, hex); onClose(); }}
            className="w-5 h-5 rounded-md transition-transform hover:scale-110"
            style={{
              background: hex,
              outline: currentColor === hex ? `2px solid ${hex}` : 'none',
              outlineOffset: 2,
              transform: currentColor === hex ? 'scale(1.15)' : undefined,
            }}
          />
        ))}
      </div>

      <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border mb-2"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-input)' }}>
        <div className="w-4 h-4 rounded shrink-0" style={{ background: currentColor || '#888' }} />
        <input
          type="text" defaultValue={currentColor || ''} placeholder="#3b82f6"
          maxLength={7} className="flex-1 bg-transparent outline-none text-xs font-mono"
          style={{ color: 'var(--text)' }}
          onChange={(e) => { if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) onSetColor(course.id, e.target.value); }}
        />
      </div>

      <button onClick={() => { onResetColor(course.id); onClose(); }}
        className="w-full py-1.5 rounded-lg text-xs font-medium border transition-colors"
        style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
      >
        Reset to default
      </button>
    </div>
  );
}

// ─── Course Block (non-draggable, has color picker) ───────────────
function CourseBlock({ course, col, totalCols, hasConflict, onRemove, colorOverride, onSetColor, onResetColor }) {
  const [hovered, setHovered]       = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const defaultColor = getCourseColor(course.subject);
  const bgColor = hasConflict ? '#ef4444' : (colorOverride || defaultColor.bg);

  const top    = topFromTime(course.startingTime);
  const height = heightFromDuration(course.startingTime, course.endingTime);
  if (top === null || height === 0) return null;

  const widthPct = 100 / totalCols;
  const isShort  = height < 40;

  return (
    <div
      className="absolute rounded-lg overflow-visible cursor-pointer transition-all duration-100 group"
      style={{
        top, height,
        left: `calc(${col * widthPct}% + 2px)`,
        width: `calc(${widthPct}% - 4px)`,
        background: bgColor,
        opacity: hovered ? 1 : 0.9,
        zIndex: pickerOpen ? 30 : hovered ? 10 : 1,
        boxShadow: pickerOpen
          ? `0 0 0 2px white, 0 0 0 4px ${bgColor}, 0 8px 20px rgba(0,0,0,0.2)`
          : hovered ? '0 4px 12px rgba(0,0,0,0.2)' : '0 1px 3px rgba(0,0,0,0.15)',
      }}
      onClick={(e) => { e.stopPropagation(); setPickerOpen((o) => !o); }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={`${course.code} — ${course.title}\n${formatTime12(course.startingTime)}–${formatTime12(course.endingTime)}\n${course.building || ''} ${course.room || ''}`}
    >
      {/* Remove ×  */}
      <button
        className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity z-20"
        onClick={(e) => { e.stopPropagation(); if (onRemove) onRemove(course.id); }}
      >
        <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      {/* Paint icon hint */}
      {!isShort && (
        <div className="absolute bottom-1 right-1 w-4 h-4 opacity-0 group-hover:opacity-60 flex items-center justify-center transition-opacity">
          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
          </svg>
        </div>
      )}

      <div className="p-1.5 h-full flex flex-col justify-start overflow-hidden">
        <p className="text-white font-bold leading-tight truncate" style={{ fontSize: isShort ? 9 : 10 }}>
          {course.code}
        </p>
        {!isShort && (
          <>
            <p className="text-white/80 leading-tight truncate" style={{ fontSize: 9, marginTop: 1 }}>{course.title}</p>
            {height > 55 && (
              <p className="text-white/60 leading-tight truncate mt-auto" style={{ fontSize: 9 }}>
                {formatTime12(course.startingTime)}
              </p>
            )}
          </>
        )}
      </div>

      {pickerOpen && (
        <ColorPicker
          course={course}
          currentColor={colorOverride || defaultColor.bg}
          onSetColor={onSetColor}
          onResetColor={onResetColor}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}

// ─── Event Block (draggable + resizable) ─────────────────────────
function EventBlock({ event, col, totalCols, onRemove, onDragStart, onResizeStart, isDragging, previewStart, previewEnd }) {
  const displayStart = isDragging && previewStart ? previewStart : event.startingTime;
  const displayEnd   = isDragging && previewEnd   ? previewEnd   : event.endingTime;

  const top    = topFromTime(displayStart);
  const height = heightFromDuration(displayStart, displayEnd);
  if (top === null || height === 0) return null;

  const widthPct = 100 / totalCols;
  const isShort  = height < 36;
  const bgColor  = event.color || '#3b82f6';

  return (
    <div
      className="absolute rounded-lg overflow-visible group"
      style={{
        top, height,
        left: `calc(${col * widthPct}% + 2px)`,
        width: `calc(${widthPct}% - 4px)`,
        background: bgColor,
        opacity: isDragging ? 0.85 : 0.92,
        zIndex: isDragging ? 40 : 2,
        cursor: isDragging ? 'grabbing' : 'grab',
        boxShadow: isDragging
          ? '0 8px 24px rgba(0,0,0,0.25)'
          : '0 1px 3px rgba(0,0,0,0.15)',
        transition: isDragging ? 'none' : 'box-shadow 0.1s, opacity 0.1s',
        userSelect: 'none',
      }}
      onMouseDown={(e) => {
        // Bottom 10px = resize handle, rest = move
        const rect  = e.currentTarget.getBoundingClientRect();
        const fromBottom = rect.bottom - e.clientY;
        if (fromBottom <= 10) {
          e.stopPropagation();
          onResizeStart(event, e);
        } else {
          e.stopPropagation();
          onDragStart(event, e);
        }
      }}
      title={`${event.title}\n${formatTime12(event.startingTime)}–${formatTime12(event.endingTime)}\nDrag to move • Drag bottom edge to resize`}
    >
      {/* Remove × */}
      <button
        className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white/20 opacity-0 group-hover:opacity-100 flex items-center justify-center z-20 transition-opacity"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); onRemove(event.id); }}
      >
        <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      {/* Text */}
      <div className="p-1.5 h-full flex flex-col justify-start overflow-hidden pointer-events-none">
        <p className="text-white font-bold leading-tight truncate" style={{ fontSize: isShort ? 9 : 10 }}>
          {event.title}
        </p>
        {!isShort && height > 40 && (
          <p className="text-white/70 leading-tight truncate mt-auto" style={{ fontSize: 9 }}>
            {formatTime12(displayStart)}–{formatTime12(displayEnd)}
          </p>
        )}
      </div>

      {/* Resize handle — bottom strip */}
      <div
        className="absolute bottom-0 left-0 right-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ height: 10, cursor: 'ns-resize' }}
        onMouseDown={(e) => { e.stopPropagation(); onResizeStart(event, e); }}
      >
        <div className="w-6 h-0.5 rounded-full bg-white/60" />
      </div>
    </div>
  );
}

// ─── Now Line ─────────────────────────────────────────────────────
function NowLine() {
  const [top, setTop] = useState(null);
  useEffect(() => {
    const update = () => {
      const now  = new Date();
      const mins = now.getHours() * 60 + now.getMinutes();
      const t    = (mins - START_HOUR * 60) * PX_PER_MIN;
      setTop(t >= 0 && t <= GRID_HEIGHT ? t : null);
    };
    update();
    const id = setInterval(update, 30_000);
    return () => clearInterval(id);
  }, []);

  if (top === null) return null;
  return (
    <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top }}>
      <div className="w-2 h-2 rounded-full bg-red-500 -ml-1 shrink-0" />
      <div className="flex-1 h-px bg-red-500 opacity-80" />
    </div>
  );
}

// ─── Snap tooltip shown during drag ──────────────────────────────
function DragTooltip({ previewStart, previewEnd }) {
  if (!previewStart || !previewEnd) return null;
  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full text-xs font-semibold z-[100] pointer-events-none fade-in"
      style={{ background: 'var(--text)', color: 'var(--bg)', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}
    >
      {formatTime12(previewStart)} – {formatTime12(previewEnd)}
    </div>
  );
}

// ─── Main Grid ────────────────────────────────────────────────────
export default function ScheduleGrid({ schedule, events = [], eventsHook }) {
  const scrollRef  = useRef(null);
  const colRefs    = useRef(DAYS.map(() => null));
  const dragRef    = useRef(null); // raw drag state (no re-render)
  const today      = new Date().getDay();

  const [dragState, setDragState] = useState(null);
  // dragState = { eventId, type:'move'|'resize', previewStart, previewEnd }

  // Scroll to 8am on mount
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = HOUR_HEIGHT * (8 - START_HOUR) - 20;
  }, []);

  // ── Coordinate math ──────────────────────────────────────────
  const clientYToMins = useCallback((clientY, dayIndex) => {
    const colEl = colRefs.current[dayIndex];
    if (!colEl) return null;
    const rect = colEl.getBoundingClientRect();
    const scrollTop = scrollRef.current?.scrollTop ?? 0;
    const pixelY = clientY - rect.top + scrollTop;
    return pixelY / PX_PER_MIN + START_HOUR * 60;
  }, []);

  // ── Drag start (move) ─────────────────────────────────────────
  const handleDragStart = useCallback((event, e) => {
    e.preventDefault();
    const dayIndex = DAYS.indexOf(event.days[0]);
    dragRef.current = {
      type: 'move',
      event,
      dayIndex,
      startClientY: e.clientY,
      origStartMins: timeToMinutes(event.startingTime),
      origEndMins:   timeToMinutes(event.endingTime),
      duration: timeToMinutes(event.endingTime) - timeToMinutes(event.startingTime),
    };
    setDragState({ eventId: event.id, type: 'move', previewStart: event.startingTime, previewEnd: event.endingTime });
  }, []);

  // ── Resize start ──────────────────────────────────────────────
  const handleResizeStart = useCallback((event, e) => {
    e.preventDefault();
    const dayIndex = DAYS.indexOf(event.days[0]);
    dragRef.current = {
      type: 'resize',
      event,
      dayIndex,
      startClientY: e.clientY,
      origEndMins: timeToMinutes(event.endingTime),
      minEndMins:  (timeToMinutes(event.startingTime) || 0) + SNAP_MINS,
    };
    setDragState({ eventId: event.id, type: 'resize', previewStart: event.startingTime, previewEnd: event.endingTime });
  }, []);

  // ── Mouse move ────────────────────────────────────────────────
  const handleMouseMove = useCallback((e) => {
    const d = dragRef.current;
    if (!d) return;

    const deltaPx   = e.clientY - d.startClientY;
    const deltaMins = deltaPx / PX_PER_MIN;

    if (d.type === 'move') {
      const newStartMins = snap(d.origStartMins + deltaMins);
      const newEndMins   = newStartMins + d.duration;
      // Clamp within grid
      const clampedStart = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60 - d.duration, newStartMins));
      const clampedEnd   = clampedStart + d.duration;
      setDragState((prev) => ({
        ...prev,
        previewStart: minsToTimeStr(clampedStart),
        previewEnd:   minsToTimeStr(clampedEnd),
      }));
    } else {
      const newEndMins = snap(d.origEndMins + deltaMins);
      const clamped    = Math.max(d.minEndMins, Math.min(END_HOUR * 60, newEndMins));
      setDragState((prev) => ({
        ...prev,
        previewStart: d.event.startingTime,
        previewEnd:   minsToTimeStr(clamped),
      }));
    }
  }, []);

  // ── Mouse up — commit ─────────────────────────────────────────
  const handleMouseUp = useCallback(() => {
    const d = dragRef.current;
    if (!d || !dragState) { dragRef.current = null; setDragState(null); return; }

    eventsHook?.updateEvent(d.event.id, {
      startingTime: dragState.previewStart,
      endingTime:   dragState.previewEnd,
    });
    dragRef.current = null;
    setDragState(null);
  }, [dragState, eventsHook]);

  // ── Day events (layout) ───────────────────────────────────────
  const dayEvents = useMemo(() => {
    return DAYS.map((day) => {
      const courses = schedule.selected.filter(
        (c) => c.days?.includes(day) && c.startingTime && c.startingTime !== 'TBA'
      );
      // Apply drag preview to the dragged event
      const customEvs = events
        .filter((e) => e.days?.includes(day) && e.startingTime)
        .map((e) => {
          if (dragState && dragState.eventId === e.id) {
            return { ...e, startingTime: dragState.previewStart, endingTime: dragState.previewEnd };
          }
          return e;
        });
      return layoutDay([...courses, ...customEvs]);
    });
  }, [schedule.selected, events, dragState]);

  const isEmpty = schedule.selected.length === 0 && events.length === 0;

  return (
    <div
      className="flex flex-col flex-1 overflow-hidden"
      style={{ background: 'var(--bg)', cursor: dragState ? 'grabbing' : 'default' }}
      onMouseMove={dragState ? handleMouseMove : undefined}
      onMouseUp={dragState ? handleMouseUp : undefined}
      onMouseLeave={dragState ? handleMouseUp : undefined}
    >
      {/* Day headers */}
      <div className="flex border-b shrink-0"
        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', paddingLeft: 52 }}>
        {DAYS.map((day, i) => {
          const isToday = today === i + 1;
          return (
            <div key={day} className="flex-1 flex items-center justify-center py-2.5 gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: isToday ? 'var(--primary)' : 'var(--text-faint)', letterSpacing: '0.1em' }}>
                {DAY_SHORT[i]}
              </span>
              {isToday && <div className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--primary)' }} />}
            </div>
          );
        })}
      </div>

      {/* Scrollable grid */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto thin-scroll relative" style={{ overflowX: 'hidden' }}>
        <div className="flex" style={{ height: GRID_HEIGHT + 40 }}>

          {/* Time labels */}
          <div className="shrink-0 relative" style={{ width: 52 }}>
            {HOURS.map((h) => (
              <div key={h} className="absolute flex items-start justify-end pr-2"
                style={{ top: (h - START_HOUR) * HOUR_HEIGHT - 7, height: HOUR_HEIGHT, width: '100%' }}>
                <span className="text-xs leading-none"
                  style={{ color: 'var(--text-faint)', fontVariantNumeric: 'tabular-nums' }}>
                  {formatHour(h)}
                </span>
              </div>
            ))}
          </div>

          {/* Day columns */}
          <div className="flex-1 flex">
            {DAYS.map((day, di) => {
              const isToday = today === di + 1;
              const evts    = dayEvents[di];
              return (
                <div
                  key={day}
                  ref={(el) => { colRefs.current[di] = el; }}
                  className="flex-1 relative border-l"
                  style={{
                    borderColor: 'var(--border)',
                    background: isToday ? 'color-mix(in srgb, var(--primary) 3%, transparent)' : 'transparent',
                  }}
                >
                  {/* Hour lines */}
                  {HOURS.map((h) => (
                    <div key={h} className="absolute left-0 right-0 border-t"
                      style={{ top: (h - START_HOUR) * HOUR_HEIGHT, borderColor: 'var(--border)', opacity: 0.6 }} />
                  ))}
                  {/* 15-min tick marks (subtle) */}
                  {HOURS.slice(0, -1).flatMap((h) => [15, 30, 45].map((m) => (
                    <div key={`${h}-${m}`} className="absolute left-0 right-0 border-t"
                      style={{
                        top: (h - START_HOUR) * HOUR_HEIGHT + m * PX_PER_MIN,
                        borderColor: 'var(--border)',
                        borderStyle: m === 30 ? 'dashed' : 'solid',
                        opacity: m === 30 ? 0.3 : 0.12,
                      }} />
                  )))}

                  {isToday && <NowLine />}

                  {/* Blocks */}
                  {evts.map((ev) =>
                    ev.isCustomEvent ? (
                      <EventBlock
                        key={ev.id + day}
                        event={ev}
                        col={ev.col}
                        totalCols={ev.totalCols}
                        onRemove={eventsHook?.removeEvent || (() => {})}
                        onDragStart={handleDragStart}
                        onResizeStart={handleResizeStart}
                        isDragging={dragState?.eventId === ev.id}
                        previewStart={dragState?.eventId === ev.id ? dragState.previewStart : null}
                        previewEnd={dragState?.eventId === ev.id ? dragState.previewEnd : null}
                      />
                    ) : (
                      <CourseBlock
                        key={ev.id + day}
                        course={ev}
                        col={ev.col}
                        totalCols={ev.totalCols}
                        hasConflict={schedule.conflicts.has(ev.id)}
                        onRemove={schedule.remove}
                        colorOverride={schedule.colorOverrides?.[ev.id]}
                        onSetColor={schedule.setColor}
                        onResetColor={schedule.resetColor}
                      />
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Empty state */}
        {isEmpty && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none gap-3">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-md)' }}>
              <svg className="w-8 h-8" style={{ color: 'var(--text-faint)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.25}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>Your schedule is empty</p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-faint)' }}>Search for courses in the sidebar and add them here</p>
            </div>
          </div>
        )}
      </div>

      {/* Drag tooltip */}
      {dragState && <DragTooltip previewStart={dragState.previewStart} previewEnd={dragState.previewEnd} />}
    </div>
  );
}
