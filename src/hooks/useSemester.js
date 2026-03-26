// src/hooks/useSemester.js
import { useState, useEffect, useCallback } from 'react';

export function useSemester() {
  const [semesters, setSemesters] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingSemesters, setLoadingSemesters] = useState(true);

  // Load semester registry once
  useEffect(() => {
    fetch('./data/semesters.json')
      .then((r) => r.json())
      .then((data) => {
        setSemesters(data);
        setLoadingSemesters(false);
      })
      .catch(() => {
        // Fallback: try the old courses.json directly
        setSemesters([{ id: 'default', label: 'Current Semester', file: 'data/courses.json' }]);
        setLoadingSemesters(false);
      });
  }, []);

  // Load courses whenever active semester changes
  useEffect(() => {
    if (!semesters.length) return;
    const sem = semesters[activeIndex];
    if (!sem) return;

    setLoadingCourses(true);
    setCourses([]);

    fetch(`./${sem.file}`)
      .then((r) => r.json())
      .then((data) => {
        setCourses(data);
        setLoadingCourses(false);
      })
      .catch(() => {
        setCourses([]);
        setLoadingCourses(false);
      });
  }, [semesters, activeIndex]);

  const activeSemester = semesters[activeIndex] ?? null;
  const canGoPrev = activeIndex < semesters.length - 1;
  const canGoNext = activeIndex > 0;

  const goPrev = useCallback(() => {
    if (canGoPrev) setActiveIndex((i) => i + 1);
  }, [canGoPrev]);

  const goNext = useCallback(() => {
    if (canGoNext) setActiveIndex((i) => i - 1);
  }, [canGoNext]);

  const goTo = useCallback((index) => {
    if (index >= 0 && index < semesters.length) setActiveIndex(index);
  }, [semesters.length]);

  return {
    semesters,
    activeIndex,
    activeSemester,
    courses,
    loadingCourses,
    loadingSemesters,
    canGoPrev,
    canGoNext,
    goPrev,
    goNext,
    goTo,
  };
}
