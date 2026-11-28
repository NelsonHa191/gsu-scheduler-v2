import { describe, it, expect } from 'vitest';
import { decodePolyline, indexWalkData, planDay } from '../src/utils/walking';

// Known vector from Google's polyline docs
it('decodes an encoded polyline', () => {
  expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
});

const walk = indexWalkData({
  buildings: [
    { id: 'a', name: 'A', lat: 0, lng: 0 },
    { id: 'b', name: 'B', lat: 0, lng: 1 },
    { id: 'c', name: 'C', lat: 1, lng: 1 },
  ],
  seconds: [[0, 400, 900], [400, 0, 300], [900, 300, 0]],   // a→b 6:40 (7 min), b→c 5 min, a→c 15 min
  meters: [[0, 500, 1100], [500, 0, 400], [1100, 400, 0]],
  routes: { 'a|b': '_p~iF~ps|U_ulLnnqC', 'a|c': '', 'b|c': '' },
});

const course = (id, start, end, buildingId, extra = {}) => ({
  id, code: `C ${id}`, mode: 'in-person', meets: 'timed', days: ['Monday'], start, end,
  building: buildingId?.toUpperCase(), buildingId, room: '101', lab: null, ...extra,
});

describe('indexWalkData.leg', () => {
  it('reverses the stored path for the opposite direction', () => {
    const ab = walk.leg('a', 'b'), ba = walk.leg('b', 'a');
    expect(ba.path).toEqual([...ab.path].reverse());
    expect(walk.leg('a', 'a').seconds).toBe(0);
    expect(walk.leg('a', 'zzz')).toBe(null);
  });
});

describe('planDay', () => {
  it('orders stops by time and grades each transition', () => {
    const plan = planDay([
      course('3', 700, 760, 'c'),           // 11:40
      course('1', 540, 600, 'a'),           // 9:00–10:00
      course('2', 610, 690, 'b'),           // 10:10 — 10-min gap, 7-min walk → ok (3 min spare)
    ], 'Monday', walk);
    expect(plan.stops.map((s) => s.course.id)).toEqual(['1', '2', '3']);
    expect(plan.legs.map((l) => [l.gapMin, l.walkMin, l.status])).toEqual([[10, 7, 'ok'], [10, 5, 'ok']]);
    expect(plan.summary).toMatchObject({ walkMin: 12, meters: 900, late: 0 });
  });

  it('flags tight, late and same-building transitions', () => {
    const plan = planDay([
      course('1', 540, 600, 'a'),
      course('2', 605, 650, 'b'),   // 5-min gap, 7-min walk → late
      course('3', 657, 700, 'c'),   // 7-min gap, 5-min walk → tight (< 3 spare)
      course('4', 700, 760, 'c'),   // same building
    ], 'Monday', walk);
    expect(plan.legs.map((l) => l.status)).toEqual(['late', 'tight', 'same']);
    expect(plan.summary).toMatchObject({ late: 1, tight: 1 });
  });

  it('includes labs and sets aside online / off-map / unknown rooms', () => {
    const plan = planDay([
      course('1', 540, 600, 'a', { lab: { days: ['Monday'], start: 620, end: 700, buildingId: 'b', room: 'L1' } }),
      course('2', 800, 850, null, { mode: 'online-sync', building: null }),
      course('3', 900, 950, 'zoo-atlanta', { building: 'Zoo Atlanta' }),
      course('4', 960, 990, null, { building: null }),
      course('5', 540, 600, 'a', { days: ['Tuesday'] }),          // other day — ignored
    ], 'Monday', walk);
    expect(plan.stops.map((s) => `${s.course.id}:${s.meeting.kind}`)).toEqual(['1:course', '1:lab']);
    expect(plan.other.map((o) => o.reason)).toEqual(['online', 'off-map', 'no-room']);
  });
});
