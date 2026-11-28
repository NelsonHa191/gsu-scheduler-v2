import { describe, it, expect } from 'vitest';
import { filterCourses, EMPTY_FILTERS, activeFilterCount } from '../src/utils/filters';

const mk = (id, extra) => ({
  id, code: 'CSC 1301', subject: 'CSC', title: 'Principles of CS I', instructor: 'Lee, Ann', level: 'Bachelor',
  campus: 'Atlanta', mode: 'in-person', meets: 'timed', days: ['Monday', 'Wednesday'], start: 600, end: 675, hours: 4, lab: null,
  ...extra,
});
const F = (patch) => ({ ...EMPTY_FILTERS, ...patch });
const ids = (list) => list.map((c) => c.id);

describe('filterCourses', () => {
  const all = [
    mk('a'),
    mk('b', { days: ['Monday', 'Wednesday', 'Friday'] }),
    mk('c', { meets: 'async', days: [], start: null, end: null, mode: 'online-async', campus: 'Online' }),
    mk('d', { start: 480, end: 555, hours: 3, subject: 'MATH', code: 'MATH 1111', title: 'College Algebra' }),
    mk('e', { start: 1080, end: 1230, lab: { days: ['Friday'], start: 600, end: 700 } }),
  ];

  it('search matches code with or without the space, title, CRN, instructor', () => {
    expect(ids(filterCourses(all, 'csc1301', F({})))).toEqual(['a', 'b', 'c', 'e']);
    expect(ids(filterCourses(all, 'algebra', F({})))).toEqual(['d']);
    expect(ids(filterCourses(all, 'lee', F({})))).toHaveLength(5);
  });
  it('days = must meet ONLY on chosen days (labs included); async always fits', () => {
    expect(ids(filterCourses(all, '', F({ days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'] })))).toEqual(['a', 'c', 'd']);
  });
  it('time window applies to timed sections only', () => {
    expect(ids(filterCourses(all, '', F({ after: 540 })))).toEqual(['a', 'b', 'c', 'e']);
    expect(ids(filterCourses(all, '', F({ before: 1020 })))).toEqual(['a', 'b', 'c', 'd']);
  });
  it('credits with 4 meaning 4+', () => {
    expect(ids(filterCourses(all, '', F({ credits: [3] })))).toEqual(['d']);
    expect(ids(filterCourses(all, '', F({ credits: [4] })))).toHaveLength(4);
  });
  it('subject, campus and mode', () => {
    expect(ids(filterCourses(all, '', F({ subject: 'MATH' })))).toEqual(['d']);
    expect(ids(filterCourses(all, '', F({ campus: 'Online' })))).toEqual(['c']);
    expect(ids(filterCourses(all, '', F({ modes: ['online-async'] })))).toEqual(['c']);
  });
  it('fits my schedule hides sections that clash with busy meetings, including labs', () => {
    const busy = [
      { key: 'work', ownerId: 'work', day: 'Monday', start: 620, end: 700 },
      { key: 'gym', ownerId: 'gym', day: 'Friday', start: 650, end: 660 },
    ];
    expect(ids(filterCourses(all, '', F({ fits: true }), busy))).toEqual(['c', 'd']);
  });
  it('limit stops early (returns limit + 1)', () => {
    expect(filterCourses(all, '', F({ campus: 'Atlanta' }), [], 2)).toHaveLength(3);
  });
  it('counts active filters', () => {
    expect(activeFilterCount(F({}))).toBe(0);
    expect(activeFilterCount(F({ days: ['Monday'], after: 540, before: 900, fits: true }))).toBe(3);
  });
});
