// src/hooks/useEvents.js
import { useState, useEffect } from 'react';

const STORAGE_KEY = 'gsu_events_v1';

const EVENT_COLORS = [
  { label: 'Blue',   value: '#3b82f6' },
  { label: 'Violet', value: '#8b5cf6' },
  { label: 'Green',  value: '#10b981' },
  { label: 'Amber',  value: '#f59e0b' },
  { label: 'Red',    value: '#ef4444' },
  { label: 'Pink',   value: '#ec4899' },
  { label: 'Teal',   value: '#14b8a6' },
  { label: 'Orange', value: '#f97316' },
];

export { EVENT_COLORS };

function makeId() {
  return 'ev_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function useEvents() {
  const [events, setEvents] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  }, [events]);

  const addEvent = (ev) => {
    setEvents((prev) => [...prev, { ...ev, id: makeId() }]);
  };

  const removeEvent = (id) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  };

  const updateEvent = (id, patch) => {
    setEvents((prev) => prev.map((e) => e.id === id ? { ...e, ...patch } : e));
  };

  return { events, addEvent, removeEvent, updateEvent };
}
