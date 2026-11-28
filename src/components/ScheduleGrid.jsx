// src/components/ScheduleGrid.jsx
// Weekly calendar. Classes are fixed; personal events can be
//   • dragged (any day, 15-min snap)   • resized from the top or bottom edge
//   • created by dragging on empty grid • copied/pasted with ⌘/Ctrl+C / ⌘/Ctrl+V
//   • nudged with arrow keys, deleted with Delete/Backspace (with undo)
// Async / no-set-time classes sit in an "All day" row at the top (Teams-style).
import { useEffect, useMemo, useRef, useState } from 'react';
import { DAYS, DAY_SHORT, SNAP, clamp, fmtHour, fmtRange, fmtDuration } from '../utils/time';
import { courseMeetings, eventMeeting, collisionsFor } from '../utils/conflicts';
import { layoutDay, gridBounds, visibleDays, dragResult, createRange, nextDay } from '../utils/layout';
import { getCourseColor, MODE_LABELS } from '../utils/colors';
import { EVENT_COLORS } from '../hooks/useEvents';
import { useToast, WarnIcon } from './Toast';
import { CoursePopover, EventPopover, MOD } from './calendar/Popovers';

const PX = 1.2;            // pixels per minute (72px per hour)
const GUTTER = 56;         // time-label column width
const DRAG_THRESHOLD = 4;  // px before a press becomes a drag

const sameSlot = (a, b) => a && b && a.day === b.day && a.start === b.start && a.end === b.end;
const uniq = (arr) => [...new Set(arr)];

export default function ScheduleGrid({
  courses, events, eventsHook, conflicts,
  colorOverrides = {}, onSetColor, onResetColor, onRemoveCourse,
}) {
  const toast = useToast();
  const scrollRef = useRef(null);
  const headRef = useRef(null);
  const colRefs = useRef({});
  const dragRef = useRef(null);
  const clipboardRef = useRef(null);
  const hoverRef = useRef(null);

  const [drag, setDrag] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [popover, setPopover] = useState(null);   // { type:'event', id, focus } | { type:'course', key }
  const [hoverDay, setHoverDay] = useState(null);
  const [hasClipboard, setHasClipboard] = useState(false);

  // ── Derived meetings / geometry ───────────────────────────────
  const courseMs = useMemo(() => courses.flatMap(courseMeetings), [courses]);
  const eventMs = useMemo(() => events.map(eventMeeting), [events]);
  const allMs = useMemo(() => [...courseMs, ...eventMs], [courseMs, eventMs]);
  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const asyncCourses = courses.filter((c) => c.meets === 'async');
  const tbaCourses = courses.filter((c) => c.meets === 'tba');

  const days = visibleDays([...allMs.map((m) => m.day), ...tbaCourses.flatMap((c) => c.days)]);
  const { startHour, endHour } = gridBounds(allMs);
  const MIN = startHour * 60, MAX = endHour * 60;
  const gridHeight = (MAX - MIN) * PX;
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);

  const colorOf = (course) => colorOverrides[course.id] || getCourseColor(course.subject).bg;

  // Scroll to 8 AM once on mount
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = Math.max(0, (8 * 60 - MIN) * PX - 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Pointer → (day, minutes) ──────────────────────────────────
  const locate = (clientX, clientY) => {
    const cols = days.map((d) => [d, colRefs.current[d]]).filter(([, el]) => el);
    if (!cols.length) return null;
    let hit = null;
    for (const [d, el] of cols) {
      const r = el.getBoundingClientRect();
      if (clientX >= r.left && clientX < r.right) { hit = [d, r]; break; }
    }
    if (!hit) {
      const firstR = cols[0][1].getBoundingClientRect();
      hit = clientX < firstR.left ? [cols[0][0], firstR] : [cols.at(-1)[0], cols.at(-1)[1].getBoundingClientRect()];
    }
    return { day: hit[0], mins: (clientY - hit[1].top) / PX + MIN };
  };

  // ── Conflict feedback ─────────────────────────────────────────
  const othersFor = (ownerId) => allMs.filter((m) => m.ownerId !== ownerId);

  const warnIfConflict = (candidate, title, before = null) => {
    const hits = collisionsFor(candidate, othersFor(candidate.ownerId));
    const prevKeys = new Set(before ? collisionsFor(before, othersFor(before.ownerId)).map((m) => m.key) : []);
    const fresh = hits.filter((m) => !prevKeys.has(m.key));
    if (!fresh.length) return false;
    const start = Math.max(candidate.start, ...fresh.map((m) => m.start));
    const end = Math.min(candidate.end, ...fresh.map((m) => m.end));
    toast({
      tone: 'error',
      message: `“${title}” overlaps ${uniq(fresh.map((m) => m.label)).join(', ')}`,
      detail: `${candidate.day} · ${fmtRange(start, end)} (${fmtDuration(end - start)})`,
      duration: 5000,
    });
    return true;
  };

  const applyChange = (id, patch) => {
    const ev = eventById.get(id);
    if (!ev) return;
    const next = { ...ev, ...patch };
    if (sameSlot(ev, next) && next.title === ev.title && next.color === ev.color) return;
    eventsHook.updateEvent(id, patch);
    if (!sameSlot(ev, next)) warnIfConflict(eventMeeting(next), next.title, eventMeeting(ev));
  };

  const deleteEvent = (id) => {
    const ev = eventById.get(id);
    if (!ev) return;
    eventsHook.removeEvent(id);
    setSelectedId(null); setPopover(null);
    toast({ message: `Deleted “${ev.title}”`, action: { label: 'Undo', onClick: () => eventsHook.restoreEvent(ev) }, duration: 6000 });
  };

  // ── Drag / resize / create ────────────────────────────────────
  const beginEventDrag = (e, ev, mode) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const loc = locate(e.clientX, e.clientY);
    const d = {
      kind: 'event', id: ev.id, mode,
      orig: { day: ev.day, start: ev.start, end: ev.end },
      grabOffset: loc ? loc.mins - ev.start : 0,
      startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
      moved: false, preview: { day: ev.day, start: ev.start, end: ev.end },
    };
    dragRef.current = d; setDrag(d);
    setSelectedId(ev.id);
    if (popover?.id !== ev.id) setPopover(null);
  };

  const beginCreate = (e, day) => {
    if (e.button !== 0 || e.pointerType === 'touch' || e.target !== e.currentTarget) return;
    e.preventDefault();
    const loc = locate(e.clientX, e.clientY);
    if (!loc) return;
    const d = {
      kind: 'create', day, anchor: loc.mins,
      startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
      moved: false, preview: { day, ...createRange(loc.mins, loc.mins, MIN, MAX) },
    };
    dragRef.current = d; setDrag(d);
    setSelectedId(null); setPopover(null);
  };

  const updateFromPointer = (x, y) => {
    const d = dragRef.current;
    if (!d) return;
    d.lastX = x; d.lastY = y;
    if (!d.moved && Math.hypot(x - d.startX, y - d.startY) < DRAG_THRESHOLD) return;
    d.moved = true;
    const loc = locate(x, y);
    if (!loc) return;
    const preview = d.kind === 'create'
      ? { day: d.day, ...createRange(d.anchor, loc.mins, MIN, MAX) }
      : dragResult({
          mode: d.mode, orig: d.orig, pointerMins: loc.mins, grabOffset: d.grabOffset,
          targetDay: d.mode === 'move' ? loc.day : null, min: MIN, max: MAX,
        });
    if (sameSlot(preview, d.preview) && d.rendered) return;
    d.preview = preview; d.rendered = true;
    setDrag({ ...d });
  };

  const finishDrag = () => {
    const d = dragRef.current;
    dragRef.current = null; setDrag(null);
    if (!d) return;
    if (d.kind === 'event') {
      if (!d.moved) { setPopover((p) => (p?.id === d.id ? p : { type: 'event', id: d.id })); return; }
      applyChange(d.id, d.preview);
      return;
    }
    if (!d.moved) return; // plain click on empty grid → just deselects
    const ev = { title: 'New event', type: 'other', color: EVENT_COLORS[0].value, ...d.preview };
    const [id] = eventsHook.addEvents([ev]);
    setSelectedId(id);
    setPopover({ type: 'event', id, focus: true });
    warnIfConflict({ ...eventMeeting({ ...ev, id }) }, ev.title);
  };

  const cancelDrag = () => { dragRef.current = null; setDrag(null); };

  // Latest handlers for the window listeners below
  const handlers = useRef({});
  handlers.current = { updateFromPointer, finishDrag, cancelDrag };

  const dragging = !!drag;
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => handlers.current.updateFromPointer(e.clientX, e.clientY);
    const onUp = () => handlers.current.finishDrag();
    const onCancel = () => handlers.current.cancelDrag();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); handlers.current.cancelDrag(); }
    };
    // Auto-scroll when dragging near the top/bottom edge
    let raf;
    const tick = () => {
      const d = dragRef.current, sc = scrollRef.current;
      if (d?.moved && sc) {
        const r = sc.getBoundingClientRect();
        const top = Math.max(r.top, headRef.current?.getBoundingClientRect().bottom ?? r.top);
        const edge = 36;
        let dy = 0;
        if (d.lastY < top + edge) dy = -Math.min(18, Math.ceil((top + edge - d.lastY) / 3));
        else if (d.lastY > r.bottom - edge) dy = Math.min(18, Math.ceil((d.lastY - (r.bottom - edge)) / 3));
        if (dy) {
          const before = sc.scrollTop;
          sc.scrollTop += dy;
          if (sc.scrollTop !== before) handlers.current.updateFromPointer(d.lastX, d.lastY);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onCancel);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', onCancel);
    };
  }, [dragging]);

  // ── Keyboard: copy / paste / delete / nudge ───────────────────
  const onKeyDown = (e) => {
    if (dragRef.current) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    const sel = selectedId && eventById.get(selectedId);

    if (key === 'escape') {
      if (popover) setPopover(null); else setSelectedId(null);
      return;
    }
    if (mod && key === 'c' && sel) {
      if (window.getSelection()?.toString()) return; // let normal text copy through
      e.preventDefault();
      clipboardRef.current = { ...sel };
      setHasClipboard(true);
      toast({ message: `Copied “${sel.title}”`, detail: `Hover over a day and press ${MOD}+V to paste` });
      return;
    }
    if (mod && key === 'v' && clipboardRef.current) {
      e.preventDefault();
      const clip = clipboardRef.current;
      const day = hoverRef.current?.day || nextDay(clip.day, days);
      const { id: _old, ...rest } = clip;
      const ev = { ...rest, day };
      const [id] = eventsHook.addEvents([ev]);
      clipboardRef.current = { ...clip, day };   // next paste without hover goes to the following day
      setSelectedId(id); setPopover(null);
      if (!warnIfConflict(eventMeeting({ ...ev, id }), ev.title)) {
        toast({ tone: 'success', message: `Pasted “${ev.title}” to ${day}`, detail: fmtRange(ev.start, ev.end) });
      }
      return;
    }
    if (!sel || mod) return;
    if (key === 'delete' || key === 'backspace') { e.preventDefault(); deleteEvent(sel.id); return; }
    if (key === 'arrowup' || key === 'arrowdown') {
      e.preventDefault();
      const dur = sel.end - sel.start;
      const start = clamp(sel.start + (key === 'arrowup' ? -SNAP : SNAP), MIN, MAX - dur);
      applyChange(sel.id, { start, end: start + dur });
      return;
    }
    if (key === 'arrowleft' || key === 'arrowright') {
      e.preventDefault();
      const i = days.indexOf(sel.day) + (key === 'arrowleft' ? -1 : 1);
      if (i >= 0 && i < days.length) applyChange(sel.id, { day: days[i] });
    }
  };
  const keyRef = useRef(onKeyDown);
  keyRef.current = onKeyDown;
  useEffect(() => {
    const h = (e) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // Drop selection if the event disappears
  useEffect(() => {
    if (selectedId && !eventById.has(selectedId)) setSelectedId(null);
    if (popover?.type === 'event' && !eventById.has(popover.id)) setPopover(null);
    if (popover?.type === 'course' && !allMs.some((m) => m.key === popover.key) && !popover.key.startsWith('allday:')) setPopover(null);
  }, [eventById, allMs, selectedId, popover]);

  // ── Hover tracking (for paste target) ─────────────────────────
  const onGridPointerMove = (e) => {
    if (dragRef.current) return;
    const loc = locate(e.clientX, e.clientY);
    hoverRef.current = loc;
    if (loc?.day !== hoverDay) setHoverDay(loc?.day ?? null);
  };
  const onGridPointerLeave = () => { hoverRef.current = null; setHoverDay(null); };

  // ── Per-day render lists (with live drag preview) ─────────────
  const dragPreviewMeeting = drag?.moved
    ? (drag.kind === 'event'
        ? { ...eventMeeting(eventById.get(drag.id) || { id: drag.id }), ...drag.preview }
        : { key: '__new', ownerId: '__new', kind: 'ghost', label: 'New event', ...drag.preview })
    : null;
  const dragHits = dragPreviewMeeting ? collisionsFor(dragPreviewMeeting, othersFor(dragPreviewMeeting.ownerId)) : [];

  const byDay = useMemo(() => {
    const map = Object.fromEntries(days.map((d) => [d, []]));
    for (const m of allMs) {
      if (dragPreviewMeeting && m.key === dragPreviewMeeting.key) continue;
      map[m.day]?.push(m);
    }
    if (dragPreviewMeeting) map[dragPreviewMeeting.day]?.push(dragPreviewMeeting);
    for (const d of days) map[d] = layoutDay(map[d]);
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allMs, days.join(), drag]);

  const isEmpty = !courses.length && !events.length;
  const todayName = DAYS[(new Date().getDay() + 6) % 7];

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className="flex flex-col flex-1 min-h-0" style={{ background: 'var(--bg)' }}>
      <ConflictBar
        pairs={conflicts.pairs}
        onJump={(p) => {
          if (scrollRef.current) scrollRef.current.scrollTo({ top: Math.max(0, (p.start - MIN) * PX - 60), behavior: 'smooth' });
          const ev = [p.a, p.b].find((m) => m.kind === 'event');
          if (ev) setSelectedId(ev.ownerId);
        }}
      />

      <div
        ref={scrollRef}
        className="flex-1 overflow-auto thin-scroll relative cal-scroll"
        data-dragging={dragging && drag.moved ? drag.mode || 'create' : undefined}
      >
        {/* Sticky header: day names + all-day row */}
        <div ref={headRef} className="cal-head">
          <div className="flex" style={{ paddingLeft: GUTTER }}>
            {days.map((day) => (
              <div key={day} className="cal-dayname" data-today={day === todayName}>
                <span>{DAY_SHORT[day]}</span>
                {day === todayName && <span className="cal-today-dot" />}
              </div>
            ))}
          </div>
          <AllDayRow
            days={days}
            asyncCourses={asyncCourses}
            tbaCourses={tbaCourses}
            colorOf={colorOf}
            activeKey={popover?.type === 'course' ? popover.key : null}
            onOpen={(key) => setPopover({ type: 'course', key })}
          />
        </div>

        <div className="flex relative" style={{ height: gridHeight + 24 }}
          onPointerMove={onGridPointerMove} onPointerLeave={onGridPointerLeave}>
          {/* Time labels */}
          <div className="shrink-0 relative" style={{ width: GUTTER }}>
            {hours.map((h) => (
              <div key={h} className="cal-hour-label" style={{ top: (h * 60 - MIN) * PX }}>
                {fmtHour(h % 24)}
              </div>
            ))}
          </div>

          {/* Day columns */}
          <div className="flex-1 flex">
            {days.map((day) => (
              <div
                key={day}
                ref={(el) => { colRefs.current[day] = el; }}
                className="cal-col"
                data-today={day === todayName}
                data-paste-target={hasClipboard && hoverDay === day && !dragging ? true : undefined}
                style={{ height: gridHeight }}
                onPointerDown={(e) => beginCreate(e, day)}
              >
                {hours.slice(0, -1).map((h) => (
                  <div key={h} className="cal-line" style={{ top: (h * 60 - MIN) * PX }}>
                    <div className="cal-half" style={{ top: 30 * PX }} />
                  </div>
                ))}
                {day === todayName && <NowLine min={MIN} max={MAX} />}

                {byDay[day]?.map((m) => {
                  const top = (m.start - MIN) * PX;
                  const height = Math.max((m.end - m.start) * PX, 16);
                  const pos = {
                    top, height,
                    left: `calc(${(m.col / m.cols) * 100}% + 2px)`,
                    width: `calc(${100 / m.cols}% - 4px)`,
                  };
                  const isPreview = dragPreviewMeeting?.key === m.key;

                  if (m.kind === 'ghost') {
                    return (
                      <div key="__new" className="cal-block cal-ghost" data-conflict={dragHits.length > 0 || undefined}
                        style={{ ...pos, '--c': EVENT_COLORS[0].value }}>
                        <p className="cb-title">New event</p>
                        <p className="cb-sub">{fmtRange(m.start, m.end, { compact: true })}</p>
                      </div>
                    );
                  }

                  if (m.kind === 'event') {
                    const ev = eventById.get(m.ownerId);
                    if (!ev) return null;
                    const conflict = isPreview ? dragHits.length > 0 : conflicts.keys.has(m.key);
                    return (
                      <div
                        key={m.key}
                        data-block={m.key}
                        className="cal-block cal-event"
                        data-selected={selectedId === ev.id || undefined}
                        data-dragging={isPreview || undefined}
                        data-conflict={conflict || undefined}
                        style={{ ...pos, '--c': ev.color }}
                        onPointerDown={(e) => beginEventDrag(e, ev, 'move')}
                        title={`${ev.title}\n${fmtRange(m.start, m.end)}`}
                      >
                        <div className="rz rz-top" onPointerDown={(e) => beginEventDrag(e, ev, 'resize-start')} />
                        <p className="cb-title">{ev.title}</p>
                        {height >= 30 && <p className="cb-sub">{fmtRange(m.start, m.end, { compact: true })}</p>}
                        {conflict && <span className="cb-warn"><WarnIcon className="w-3 h-3" /></span>}
                        <div className="rz rz-bottom" onPointerDown={(e) => beginEventDrag(e, ev, 'resize-end')} />
                      </div>
                    );
                  }

                  const course = courseById.get(m.ownerId);
                  if (!course) return null;
                  const conflict = conflicts.keys.has(m.key);
                  const where = m.kind === 'lab' ? course.lab : course;
                  return (
                    <div
                      key={m.key}
                      data-block={m.key}
                      className="cal-block cal-course"
                      data-conflict={conflict || undefined}
                      data-active={popover?.key === m.key || undefined}
                      style={{ ...pos, '--c': colorOf(course) }}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => { setSelectedId(null); setPopover({ type: 'course', key: m.key }); }}
                    >
                      <p className="cb-title">{m.label}</p>
                      {height >= 34 && <p className="cb-sub cb-strong">{course.title}</p>}
                      {height >= 52 && (
                        <p className="cb-sub">
                          {fmtRange(m.start, m.end, { compact: true })}
                          {where?.building ? ` · ${where.building}${where.room ? ` ${where.room}` : ''}` : ''}
                        </p>
                      )}
                      {conflict && <span className="cb-warn"><WarnIcon className="w-3 h-3" /></span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {isEmpty && (
          <div className="cal-empty">
            <p className="cal-empty-title">Your week is empty</p>
            <p className="cal-empty-sub">Add classes from the sidebar, or drag on the grid to create an event.</p>
          </div>
        )}
      </div>

      {/* Live drag readout */}
      {drag?.moved && (
        <div className="drag-pill" data-conflict={dragHits.length > 0 || undefined}>
          {dragHits.length > 0 && <WarnIcon className="w-3.5 h-3.5" />}
          <span>{DAY_SHORT[drag.preview.day]} · {fmtRange(drag.preview.start, drag.preview.end)}</span>
          {dragHits.length > 0 && <span className="opacity-80">· overlaps {uniq(dragHits.map((m) => m.label)).join(', ')}</span>}
          <span className="drag-pill-hint">Esc to cancel</span>
        </div>
      )}

      {/* Popovers */}
      {popover?.type === 'event' && !drag && eventById.get(popover.id) && (
        <EventPopover
          event={eventById.get(popover.id)}
          days={DAYS}
          autoFocus={popover.focus}
          conflictWith={conflicts.withMap.get(popover.id)}
          onChange={(patch) => applyChange(popover.id, patch)}
          onDelete={() => deleteEvent(popover.id)}
          onClose={() => setPopover(null)}
        />
      )}
      {popover?.type === 'course' && (() => {
        const key = popover.key;
        let meeting = allMs.find((m) => m.key === key);
        let course = meeting && courseById.get(meeting.ownerId);
        if (!meeting && key.startsWith('allday:')) {
          course = courseById.get(key.split(':')[1]);
          meeting = course && { key, ownerId: course.id, kind: 'course', day: null, start: null, end: null };
        }
        if (!course) return null;
        return (
          <CoursePopover
            course={course}
            meeting={meeting}
            color={colorOf(course)}
            isOverride={!!colorOverrides[course.id]}
            conflictWith={conflicts.withMap.get(course.id)}
            onSetColor={onSetColor}
            onResetColor={onResetColor}
            onRemove={onRemoveCourse}
            onClose={() => setPopover(null)}
          />
        );
      })()}
    </div>
  );
}

// ─── All-day row (async + time-TBA classes) ───────────────────────
function AllDayRow({ days, asyncCourses, tbaCourses, colorOf, activeKey, onOpen }) {
  if (!asyncCourses.length && !tbaCourses.length) return null;
  const chip = (c, key, sub) => (
    <button key={key} data-block={key} className="allday-chip" data-active={activeKey === key || undefined}
      style={{ '--c': colorOf(c) }} onClick={() => onOpen(key)} title={`${c.code} — ${c.title}`}>
      <span className="allday-code">{c.code}</span>
      <span className="allday-sub">{sub}</span>
    </button>
  );
  return (
    <div className="allday">
      <div className="allday-label" style={{ width: GUTTER }}>All day</div>
      <div className="flex-1 min-w-0">
        {asyncCourses.length > 0 && (
          <div className="allday-span">
            {asyncCourses.map((c) => chip(c, `allday:${c.id}`, c.mode === 'online-async' ? 'Online · anytime' : `${MODE_LABELS[c.mode]} · no set time`))}
          </div>
        )}
        {tbaCourses.length > 0 && (
          <div className="flex">
            {days.map((d) => (
              <div key={d} className="allday-cell">
                {tbaCourses.filter((c) => c.days.includes(d)).map((c) => chip(c, `allday:${c.id}:${d}`, 'Time TBA'))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Conflict bar ─────────────────────────────────────────────────
function ConflictBar({ pairs, onJump }) {
  const [open, setOpen] = useState(true);
  const groups = useMemo(() => {
    const map = new Map();
    for (const p of pairs) {
      const k = [p.a.ownerId + p.a.kind, p.b.ownerId + p.b.kind].sort().join('|');
      if (!map.has(k)) map.set(k, { a: p.a.label, b: p.b.label, items: [] });
      map.get(k).items.push(p);
    }
    return [...map.values()];
  }, [pairs]);
  if (!groups.length) return null;

  return (
    <div className="conflict-bar" role="alert">
      <button className="conflict-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <WarnIcon />
        <span className="font-semibold">
          {groups.length} scheduling conflict{groups.length !== 1 ? 's' : ''}
        </span>
        <span className="conflict-hint">These items overlap — move an event or swap a section.</span>
        <svg className="w-3.5 h-3.5 ml-auto transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'none' }}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><path d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && (
        <ul className="conflict-list">
          {groups.map((g) => (
            <li key={g.a + g.b}>
              <button onClick={() => onJump(g.items[0])}>
                <b>{g.a}</b> overlaps <b>{g.b}</b>
                <span className="conflict-when">
                  {g.items.map((p) => `${DAY_SHORT[p.day]} ${fmtRange(p.start, p.end, { compact: true })}`).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ─── Now line ─────────────────────────────────────────────────────
function NowLine({ min, max }) {
  const [mins, setMins] = useState(() => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); });
  useEffect(() => {
    const id = setInterval(() => { const n = new Date(); setMins(n.getHours() * 60 + n.getMinutes()); }, 30_000);
    return () => clearInterval(id);
  }, []);
  if (mins < min || mins > max) return null;
  return (
    <div className="now-line" style={{ top: (mins - min) * PX }}>
      <span className="now-dot" />
    </div>
  );
}
