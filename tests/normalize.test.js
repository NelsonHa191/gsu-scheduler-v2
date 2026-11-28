import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { normalizeSection, titleCase, campusGroup, parseClassType, cleanBuilding } from '../scripts/lib/normalize.js';

describe('normalize helpers', () => {
  it('title-cases while keeping numerals and acronyms', () => {
    expect(titleCase('INTRO TO SCULPTURE')).toBe('Intro to Sculpture');
    expect(titleCase('SURVEY OF U.S. HISTORY')).toBe('Survey of U.S. History');
    expect(titleCase('ANATOMY AND PHYSIOLOGY II')).toBe('Anatomy and Physiology II');
    expect(titleCase('AC: PERCUSSION-GRADUATE II')).toBe('AC: Percussion-Graduate II');
    expect(titleCase('Already Mixed')).toBe('Already Mixed');
  });
  it('groups campuses', () => {
    expect(campusGroup('Atlanta')).toBe('Atlanta');
    expect(campusGroup('Online - Atl US (Mand. Fees)')).toBe('Online');
    expect(campusGroup('Dunwoody -Associates courses')).toBe('Dunwoody');
    expect(campusGroup('Off Campus-Tech & USG Fee only')).toBe('Off-Campus');
  });
  it('splits class type into mode + tags', () => {
    expect(parseClassType('No Cost, Hybrid')).toEqual({ mode: 'hybrid', tags: ['No-cost materials'] });
    expect(parseClassType('Online Asynchronous, Learning Community Block')).toEqual({ mode: 'online-async', tags: ['Learning Community'] });
  });
  it('cleans building names', () => {
    expect(cleanBuilding('Student Center West  BOR #0003')).toBe('Student Center West');
    expect(cleanBuilding('Online')).toBe(null);
  });
});

describe('normalizeSection', () => {
  it('classifies meeting kinds', () => {
    const base = { id: '1', subject: 'CSC', courseNumber: '1301', title: 'X', campus: 'Atlanta', classType: 'Face to Face', level: 'Bachelor' };
    expect(normalizeSection({ ...base, days: ['Monday'], startingTime: '9:30', endingTime: '10:45' })).toMatchObject({ meets: 'timed', start: 570, end: 645 });
    expect(normalizeSection({ ...base, days: [], startingTime: 'TBA', endingTime: 'TBA' })).toMatchObject({ meets: 'async', start: null });
    expect(normalizeSection({ ...base, days: ['Friday'], startingTime: 'N/A', endingTime: 'N/A' })).toMatchObject({ meets: 'tba', days: ['Friday'] });
  });

  it('every section in the shipped data is well-formed', () => {
    const file = new URL('../public/data/spring-2023.json', import.meta.url);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    expect(data.length).toBeGreaterThan(10000);
    const ids = new Set();
    for (const s of data) {
      expect(ids.has(s.id)).toBe(false); ids.add(s.id);
      expect(['timed', 'tba', 'async']).toContain(s.meets);
      if (s.meets === 'timed') {
        expect(s.end).toBeGreaterThan(s.start);
        expect(s.days.length).toBeGreaterThan(0);
      }
      if (s.lab?.start != null) expect(s.lab.end).toBeGreaterThan(s.lab.start);
    }
  });
});
