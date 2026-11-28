// src/hooks/useEvents.js
// Personal events. Each event is ONE block on ONE day:
//   { id, title, type, day, start, end, color }   (start/end = minutes since midnight)
// Creating "Mon/Wed 2–3pm" makes two events, so each can be dragged independently.
import { useState, useEffect, useCallback } from 'react';
import { parseHHMM } from '../utils/time';

const STORAGE_KEY = 'gsu_events_v2';
const LEGACY_KEY  = 'gsu_events_v1';

export const EVENT_COLORS = [
  { label: 'GSU Blue', value: '#0039A6' },
  { label: 'Sky',      value: '#2D7FF9' },
  { label: 'Teal',     value: '#0F9D8C' },
  { label: 'Green',    value: '#2F9E44' },
  { label: 'Amber',    value: '#D97706' },
  { label: 'Red',      value: '#D9363E' },
  { label: 'Pink',     value: '#C2417F' },
  { label: 'Purple',   value: '#7048E8' },
];

export const EVENT_TYPES = [
  { value: 'club',  label: 'Club / Org' },
  { value: 'work',  label: 'Work' },
  { value: 'study', label: 'Study' },
  { value: 'gym',   label: 'Gym' },
  { value: 'other', label: 'Other' },
];

export function makeId() {
  return 'ev_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** v1 stored { days: [...], startingTime: "9:00", endingTime: "10:00" } — split per day. */
export function migrateLegacy(list) {
  if (!Array.isArray(list)) return [];
  return list.flatMap((e) => {
    const start = parseHHMM(e.startingTime), end = parseHHMM(e.endingTime);
    if (start == null || end == null || end <= start) return [];
    return (e.days || []).map((day, i) => ({
      id: i === 0 ? e.id : makeId(),
      title: e.title || 'Untitled event',
      type: e.type || 'other',
      day, start, end,
      color: e.color || EVENT_COLORS[0].value,
    }));
  });
}

function load() {
  try {
    const v2 = localStorage.getItem(STORAGE_KEY);
    if (v2) return JSON.parse(v2);
    const v1 = localStorage.getItem(LEGACY_KEY);
    if (v1) return migrateLegacy(JSON.parse(v1));
  } catch { /* fall through */ }
  return [];
}

export function useEvents() {
  const [events, setEvents] = useState(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  }, [events]);

  /** Add one or more events; returns the new ids. */
  const addEvents = useCallback((list) => {
    const withIds = list.map((e) => ({ ...e, id: makeId() }));
    setEvents((prev) => [...prev, ...withIds]);
    return withIds.map((e) => e.id);
  }, []);

  const updateEvent = useCallback((id, patch) => {
    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }, []);

  const removeEvent = useCallback((id) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  /** Put a deleted event back (for undo). */
  const restoreEvent = useCallback((ev) => {
    setEvents((prev) => (prev.some((e) => e.id === ev.id) ? prev : [...prev, ev]));
  }, []);

  return { events, addEvents, updateEvent, removeEvent, restoreEvent };
}
