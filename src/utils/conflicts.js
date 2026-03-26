// src/utils/conflicts.js

export function timeToMinutes(timeStr) {
  if (!timeStr || timeStr === 'TBA' || timeStr === 'N/A') return null;
  const parts = timeStr.split(':');
  if (parts.length < 2) return null;
  const h = parseInt(parts[0]);
  const m = parseInt(parts[1]);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

export function coursesConflict(a, b) {
  if (!a.days?.length || !b.days?.length) return false;
  const sharedDays = a.days.filter((d) => b.days.includes(d));
  if (sharedDays.length === 0) return false;

  const aStart = timeToMinutes(a.startingTime);
  const aEnd = timeToMinutes(a.endingTime);
  const bStart = timeToMinutes(b.startingTime);
  const bEnd = timeToMinutes(b.endingTime);

  if (!aStart || !bStart || !aEnd || !bEnd) return false;

  return aStart < bEnd && bStart < aEnd;
}

export function findConflicts(selected) {
  const conflicts = new Set();
  for (let i = 0; i < selected.length; i++) {
    for (let j = i + 1; j < selected.length; j++) {
      if (coursesConflict(selected[i], selected[j])) {
        conflicts.add(selected[i].id);
        conflicts.add(selected[j].id);
      }
    }
  }
  return conflicts;
}
