// src/components/calendar/Popovers.jsx
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DAY_SHORT, fmtRange, fmtDuration, toHHMM, parseHHMM } from '../../utils/time';
import { PALETTE, MODE_LABELS } from '../../utils/colors';
import { EVENT_COLORS } from '../../hooks/useEvents';
import { WarnIcon } from '../Toast';

export const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

/** Floating panel anchored beside a grid block (found by data-block attribute). */
export function Popover({ anchorKey, onClose, children, width = 272 }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);

  useLayoutEffect(() => {
    const place = () => {
      const el = document.querySelector(`[data-block="${CSS.escape(anchorKey)}"]`);
      if (!el || !ref.current) return;
      const r = el.getBoundingClientRect();
      const h = ref.current.offsetHeight;
      const vw = window.innerWidth, vh = window.innerHeight;
      let left = r.right + 8;
      if (left + width > vw - 8) left = r.left - width - 8;
      if (left < 8) left = Math.min(vw - width - 8, Math.max(8, r.left));
      const top = Math.min(Math.max(8, r.top), vh - h - 8);
      setPos({ left, top });
    };
    place();
    window.addEventListener('resize', place);
    document.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', place, true);
    };
  }, [anchorKey, width]);

  useEffect(() => {
    const onDown = (e) => {
      if (ref.current?.contains(e.target)) return;
      if (e.target.closest?.(`[data-block="${CSS.escape(anchorKey)}"]`)) return;
      onClose();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [anchorKey, onClose]);

  return createPortal(
    <div
      ref={ref}
      className="popover"
      style={{ width, left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {children}
    </div>,
    document.body,
  );
}

function ConflictNote({ withLabels }) {
  if (!withLabels?.length) return null;
  return (
    <div className="conflict-note">
      <WarnIcon className="w-3.5 h-3.5 shrink-0 mt-px" />
      <span>Overlaps {withLabels.join(', ')}</span>
    </div>
  );
}

function when(course, meeting) {
  if (meeting.kind === 'lab') return `${course.lab.days.map((d) => DAY_SHORT[d]).join(', ')} · ${fmtRange(meeting.start, meeting.end)}`;
  if (course.meets === 'timed') return `${course.days.map((d) => DAY_SHORT[d]).join(', ')} · ${fmtRange(course.start, course.end)}`;
  if (course.meets === 'tba') return `${course.days.map((d) => DAY_SHORT[d]).join(', ')} · time TBA`;
  return course.mode === 'online-async' ? 'Online — no set meeting time' : 'No set meeting time';
}

// ─── Course ─────────────────────────────────────────────────────
export function CoursePopover({ course, meeting, color, isOverride, conflictWith, onSetColor, onResetColor, onRemove, onClose }) {
  const where = meeting.kind === 'lab' ? course.lab : course;
  return (
    <Popover anchorKey={meeting.key} onClose={onClose}>
      <div className="pop-head">
        <span className="pop-swatch" style={{ background: color }} />
        <div className="min-w-0">
          <p className="pop-kicker">{course.code}{meeting.kind === 'lab' ? ' · Lab' : ''} · CRN {course.id}</p>
          <p className="pop-title">{course.title}</p>
        </div>
      </div>
      <dl className="pop-meta">
        <dt>When</dt><dd>{when(course, meeting)}</dd>
        <dt>Where</dt><dd>{where?.building ? `${where.building}${where.room ? ` ${where.room}` : ''}` : 'Not listed'}</dd>
        <dt>Instructor</dt><dd>{course.instructor || 'TBA'}</dd>
        <dt>Format</dt><dd>{MODE_LABELS[course.mode]} · {course.hours} cr</dd>
      </dl>
      <ConflictNote withLabels={conflictWith} />
      <p className="pop-label">Color</p>
      <div className="swatches">
        {PALETTE.map((hex) => (
          <button key={hex} className="swatch" data-active={hex === color} style={{ background: hex }}
            onClick={() => onSetColor(course.id, hex)} aria-label={`Color ${hex}`} />
        ))}
      </div>
      <div className="pop-actions">
        {isOverride && <button className="btn-ghost" onClick={() => onResetColor(course.id)}>Reset color</button>}
        <button className="btn-danger ml-auto" onClick={() => { onRemove(course.id); onClose(); }}>Remove class</button>
      </div>
      <p className="pop-hint">Classes are fixed — only your own events can be moved.</p>
    </Popover>
  );
}

// ─── Event ──────────────────────────────────────────────────────
export function EventPopover({ event, days, conflictWith, autoFocus, onChange, onDelete, onClose }) {
  const [title, setTitle] = useState(event.title);
  const inputRef = useRef(null);
  useEffect(() => setTitle(event.title), [event.id, event.title]);
  useEffect(() => {
    if (autoFocus) { inputRef.current?.focus(); inputRef.current?.select(); }
  }, [autoFocus, event.id]);

  const commitTitle = () => {
    const t = title.trim() || 'Untitled event';
    if (t !== event.title) onChange({ title: t });
  };
  const setTime = (field, value) => {
    const m = parseHHMM(value);
    if (m == null) return;
    if (field === 'start' && m < event.end) onChange({ start: m });
    if (field === 'end' && m > event.start) onChange({ end: m });
  };

  return (
    <Popover anchorKey={event.id} onClose={() => { commitTitle(); onClose(); }}>
      <input
        ref={inputRef}
        className="pop-input"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commitTitle}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { commitTitle(); e.currentTarget.blur(); if (e.key === 'Escape') onClose(); } e.stopPropagation(); }}
        placeholder="Event title"
        aria-label="Event title"
      />
      <div className="pop-row">
        <select className="pop-select" value={event.day} onChange={(e) => onChange({ day: e.target.value })} aria-label="Day">
          {days.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <div className="pop-row">
        <input type="time" step={900} className="pop-select" value={toHHMM(event.start)} onChange={(e) => setTime('start', e.target.value)} aria-label="Start time" />
        <span className="text-xs" style={{ color: 'var(--text-faint)' }}>to</span>
        <input type="time" step={900} className="pop-select" value={toHHMM(event.end)} onChange={(e) => setTime('end', e.target.value)} aria-label="End time" />
      </div>
      <p className="pop-sub">{fmtDuration(event.end - event.start)}</p>
      <ConflictNote withLabels={conflictWith} />
      <p className="pop-label">Color</p>
      <div className="swatches">
        {EVENT_COLORS.map((c) => (
          <button key={c.value} className="swatch" data-active={c.value === event.color} style={{ background: c.value }}
            onClick={() => onChange({ color: c.value })} aria-label={c.label} title={c.label} />
        ))}
      </div>
      <div className="pop-actions">
        <button className="btn-danger ml-auto" onClick={onDelete}>Delete</button>
      </div>
      <p className="pop-hint">
        <kbd>{MOD}</kbd><kbd>C</kbd> copy · hover a day + <kbd>{MOD}</kbd><kbd>V</kbd> paste · <kbd>↑</kbd><kbd>↓</kbd> 15 min · <kbd>←</kbd><kbd>→</kbd> day · <kbd>Del</kbd>
      </p>
    </Popover>
  );
}
