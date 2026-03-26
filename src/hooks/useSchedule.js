// src/hooks/useSchedule.js
import { useState, useEffect, useCallback } from 'react';
import { findConflicts } from '../utils/conflicts';
import { getSharedIds } from '../utils/shareLink';

const STORAGE_KEY = 'gsu_schedule_v2';
const COLORS_KEY  = 'gsu_colors_v1';

export function useSchedule(allCourses) {
  const [selected, setSelected] = useState([]);
  const [loaded, setLoaded] = useState(false);

  // colorOverrides: { [courseId]: hexString }
  const [colorOverrides, setColorOverrides] = useState(() => {
    try { return JSON.parse(localStorage.getItem(COLORS_KEY)) || {}; }
    catch { return {}; }
  });

  // Load from shared link or localStorage on mount
  useEffect(() => {
    if (!allCourses?.length) return;

    const sharedIds = getSharedIds();
    if (sharedIds.length > 0) {
      const courses = sharedIds
        .map((id) => allCourses.find((c) => c.id === id))
        .filter(Boolean);
      setSelected(courses);
      window.history.replaceState(null, '', window.location.pathname);
    } else {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const ids = JSON.parse(stored);
          const courses = ids
            .map((id) => allCourses.find((c) => c.id === id))
            .filter(Boolean);
          setSelected(courses);
        }
      } catch { /* ignore */ }
    }
    setLoaded(true);
  }, [allCourses]);

  // Persist selected IDs
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selected.map((c) => c.id)));
  }, [selected, loaded]);

  // Persist color overrides
  useEffect(() => {
    localStorage.setItem(COLORS_KEY, JSON.stringify(colorOverrides));
  }, [colorOverrides]);

  const add = useCallback((course) => {
    setSelected((prev) => {
      if (prev.find((c) => c.id === course.id)) return prev;
      return [...prev, course];
    });
  }, []);

  const remove = useCallback((courseId) => {
    setSelected((prev) => prev.filter((c) => c.id !== courseId));
  }, []);

  const toggle = useCallback((course) => {
    setSelected((prev) => {
      if (prev.find((c) => c.id === course.id)) return prev.filter((c) => c.id !== course.id);
      return [...prev, course];
    });
  }, []);

  const clear = useCallback(() => {
    setSelected([]);
    setColorOverrides({});
  }, []);

  const isSelected = useCallback(
    (courseId) => selected.some((c) => c.id === courseId),
    [selected]
  );

  const setColor = useCallback((courseId, hex) => {
    setColorOverrides((prev) => ({ ...prev, [courseId]: hex }));
  }, []);

  const resetColor = useCallback((courseId) => {
    setColorOverrides((prev) => {
      const next = { ...prev };
      delete next[courseId];
      return next;
    });
  }, []);

  const conflicts = findConflicts(selected);
  const totalCredits = selected.reduce((sum, c) => sum + (c.hours || 0), 0);

  return {
    selected, add, remove, toggle, clear, isSelected,
    conflicts, totalCredits,
    colorOverrides, setColor, resetColor,
  };
}
