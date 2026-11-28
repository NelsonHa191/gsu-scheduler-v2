import { describe, it, expect } from 'vitest';
import { dragResult, createRange, layoutDay, gridBounds, visibleDays, nextDay } from '../src/utils/layout';
import { findConflicts, courseMeetings, collisionsFor, eventMeeting } from '../src/utils/conflicts';
import { snap, fmtTime, fmtRange } from '../src/utils/time';
import { migrateLegacy } from '../src/hooks/useEvents';
import { buildICal } from '../src/utils/exportIcal';

const MIN = 7 * 60, MAX = 21 * 60;
const ev = (id, day, start, end) => ({ id, title: id, day, start, end, color: '#000' });
const course = (id, days, start, end, extra = {}) => ({
  id, code: `C ${id}`, subject: 'C', title: 'T', meets: 'timed', days, start, end, lab: null, ...extra,
});

describe('snap + formatting', () => {
  it('snaps to 15 minutes', () => {
    expect(snap(487)).toBe(480);
    expect(snap(488)).toBe(495);
    expect(snap(-7)).toBe(-0);
  });
  it('formats times', () => {
    expect(fmtTime(0)).toBe('12:00 AM');
    expect(fmtTime(750)).toBe('12:30 PM');
    expect(fmtTime(870, { compact: true })).toBe('2:30p');
    expect(fmtTime(840, { compact: true })).toBe('2p');
    expect(fmtRange(null, 600)).toBe('Time TBA');
  });
});

describe('dragResult — move', () => {
  const orig = { day: 'Monday', start: 600, end: 660 };
  it('moves by whole 15-min steps, keeping duration', () => {
    // grabbed 20 min into the block, pointer now at 11:27 → start 11:07 → snaps to 11:00
    const r = dragResult({ mode: 'move', orig, pointerMins: 687, grabOffset: 20, min: MIN, max: MAX });
    expect(r).toEqual({ day: 'Monday', start: 660, end: 720 });
  });
  it('moves to another day', () => {
    const r = dragResult({ mode: 'move', orig, pointerMins: 620, grabOffset: 20, targetDay: 'Thursday', min: MIN, max: MAX });
    expect(r).toEqual({ day: 'Thursday', start: 600, end: 660 });
  });
  it('clamps inside the grid', () => {
    expect(dragResult({ mode: 'move', orig, pointerMins: 100, grabOffset: 0, min: MIN, max: MAX }).start).toBe(MIN);
    expect(dragResult({ mode: 'move', orig, pointerMins: 2000, grabOffset: 0, min: MIN, max: MAX })).toMatchObject({ start: MAX - 60, end: MAX });
  });
});

describe('dragResult — resize', () => {
  const orig = { day: 'Tuesday', start: 600, end: 660 };
  it('extends the bottom edge in 15-min steps', () => {
    expect(dragResult({ mode: 'resize-end', orig, pointerMins: 703, min: MIN, max: MAX })).toEqual({ day: 'Tuesday', start: 600, end: 705 });
  });
  it('extends the top edge upward', () => {
    expect(dragResult({ mode: 'resize-start', orig, pointerMins: 552, min: MIN, max: MAX })).toEqual({ day: 'Tuesday', start: 555, end: 660 });
  });
  it('never collapses below 15 minutes', () => {
    expect(dragResult({ mode: 'resize-end', orig, pointerMins: 500, min: MIN, max: MAX }).end).toBe(615);
    expect(dragResult({ mode: 'resize-start', orig, pointerMins: 900, min: MIN, max: MAX }).start).toBe(645);
  });
  it('ignores the target day while resizing', () => {
    expect(dragResult({ mode: 'resize-end', orig, pointerMins: 700, targetDay: 'Friday', min: MIN, max: MAX }).day).toBe('Tuesday');
  });
});

describe('createRange', () => {
  it('drags down from the anchor', () => expect(createRange(607, 668, MIN, MAX)).toEqual({ start: 600, end: 675 }));
  it('drags up from the anchor', () => expect(createRange(607, 552, MIN, MAX)).toEqual({ start: 555, end: 615 }));
  it('has a 15-min minimum', () => expect(createRange(600, 600, MIN, MAX)).toEqual({ start: 600, end: 615 }));
});

describe('layoutDay', () => {
  it('only splits columns inside an overlapping cluster', () => {
    const out = layoutDay([
      { key: 'a', start: 540, end: 600 },
      { key: 'b', start: 570, end: 630 },
      { key: 'c', start: 900, end: 960 }, // unrelated afternoon block
    ]);
    const by = Object.fromEntries(out.map((o) => [o.key, o]));
    expect(by.a).toMatchObject({ col: 0, cols: 2 });
    expect(by.b).toMatchObject({ col: 1, cols: 2 });
    expect(by.c).toMatchObject({ col: 0, cols: 1 });
  });
  it('reuses a freed column', () => {
    const out = layoutDay([
      { key: 'a', start: 540, end: 600 },
      { key: 'b', start: 545, end: 700 },
      { key: 'c', start: 600, end: 650 },
    ]);
    expect(out.find((o) => o.key === 'c').col).toBe(0);
    expect(out.every((o) => o.cols === 2)).toBe(true);
  });
});

describe('grid bounds + days', () => {
  it('stretches for early/late classes', () => {
    expect(gridBounds([{ start: 360, end: 450 }, { start: 1200, end: 1320 }])).toEqual({ startHour: 6, endHour: 22 });
    expect(gridBounds([])).toEqual({ startHour: 7, endHour: 21 });
  });
  it('shows weekends only when used', () => {
    expect(visibleDays(['Monday'])).toHaveLength(5);
    expect(visibleDays(['Saturday'])).toContain('Saturday');
  });
  it('nextDay wraps', () => {
    expect(nextDay('Friday', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'])).toBe('Monday');
  });
});

describe('conflicts', () => {
  it('finds class vs event overlap and names both', () => {
    const { pairs, ids, keys } = findConflicts(
      [course('1', ['Monday', 'Wednesday'], 600, 675)],
      [ev('work', 'Wednesday', 660, 720)],
    );
    expect(pairs).toHaveLength(1);
    expect(pairs[0]).toMatchObject({ day: 'Wednesday', start: 660, end: 675 });
    expect([...ids].sort()).toEqual(['1', 'work']);
    expect(keys.has('1:Wednesday')).toBe(true);
    expect(keys.has('1:Monday')).toBe(false); // only the clashing day lights up
  });
  it('back-to-back is not a conflict', () => {
    expect(findConflicts([course('1', ['Monday'], 600, 660), course('2', ['Monday'], 660, 720)]).pairs).toHaveLength(0);
  });
  it('a class with start at midnight still counts (old bug: 0 was falsy)', () => {
    expect(findConflicts([course('1', ['Monday'], 0, 60)], [ev('e', 'Monday', 30, 90)]).pairs).toHaveLength(1);
  });
  it('labs are meetings too', () => {
    const c = course('1', ['Monday'], 600, 660, { lab: { days: ['Thursday'], start: 900, end: 1020 } });
    expect(courseMeetings(c).map((m) => m.key)).toEqual(['1:Monday', '1:lab:Thursday']);
    expect(findConflicts([c], [ev('gym', 'Thursday', 960, 1000)]).pairs[0].a.kind).toBe('lab');
  });
  it('async/TBA classes never conflict', () => {
    expect(findConflicts([{ ...course('1', [], null, null), meets: 'async' }], [ev('e', 'Monday', 0, 1440)]).pairs).toHaveLength(0);
  });
  it('collisionsFor ignores the item itself', () => {
    const e = ev('e', 'Monday', 600, 660);
    expect(collisionsFor(eventMeeting(e), [eventMeeting(e)])).toHaveLength(0);
  });
});

describe('legacy event migration', () => {
  it('splits a multi-day v1 event into one event per day', () => {
    const out = migrateLegacy([{ id: 'x', title: 'Work', days: ['Monday', 'Wednesday'], startingTime: '9:00', endingTime: '10:30', color: '#f00', isCustomEvent: true }]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ id: 'x', day: 'Monday', start: 540, end: 630, title: 'Work' });
    expect(out[1]).toMatchObject({ day: 'Wednesday', start: 540, end: 630 });
    expect(out[1].id).not.toBe('x');
  });
  it('drops broken events', () => {
    expect(migrateLegacy([{ days: ['Monday'], startingTime: '', endingTime: '10:00' }])).toEqual([]);
  });
});

describe('iCal', () => {
  it('emits one weekly VEVENT per meeting incl. labs and events', () => {
    const c = course('1', ['Monday', 'Wednesday'], 600, 675, { title: 'Calc, I', lab: { days: ['Friday'], start: 540, end: 600 } });
    const ics = buildICal([c], [ev('Gym', 'Tuesday', 1020, 1080)], 'Spring', new Date(2026, 0, 5));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(4);
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=FR');
    expect(ics).toContain('DTSTART;TZID=America/New_York:20260105T100000'); // Mon Jan 5 2026 10:00
    expect(ics).toContain('Calc\\, I'); // commas escaped
  });
});
