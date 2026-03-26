// src/utils/colors.js

const PALETTE = [
  { bg: '#3b82f6', dark: '#2563eb', text: '#fff' }, // blue
  { bg: '#8b5cf6', dark: '#7c3aed', text: '#fff' }, // violet
  { bg: '#10b981', dark: '#059669', text: '#fff' }, // emerald
  { bg: '#f59e0b', dark: '#d97706', text: '#fff' }, // amber
  { bg: '#ef4444', dark: '#dc2626', text: '#fff' }, // red
  { bg: '#06b6d4', dark: '#0891b2', text: '#fff' }, // cyan
  { bg: '#f97316', dark: '#ea580c', text: '#fff' }, // orange
  { bg: '#ec4899', dark: '#db2777', text: '#fff' }, // pink
  { bg: '#14b8a6', dark: '#0d9488', text: '#fff' }, // teal
  { bg: '#6366f1', dark: '#4f46e5', text: '#fff' }, // indigo
];

function hashStr(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getCourseColor(subject) {
  const index = hashStr(subject || '') % PALETTE.length;
  return PALETTE[index];
}

export const LEVEL_COLORS = {
  Bachelor: {
    bg: 'bg-blue-100 dark:bg-blue-900/30',
    text: 'text-blue-700 dark:text-blue-400',
    dot: '#3b82f6',
  },
  Associates: {
    bg: 'bg-violet-100 dark:bg-violet-900/30',
    text: 'text-violet-700 dark:text-violet-400',
    dot: '#8b5cf6',
  },
  Graduates: {
    bg: 'bg-emerald-100 dark:bg-emerald-900/30',
    text: 'text-emerald-700 dark:text-emerald-400',
    dot: '#10b981',
  },
  Law: {
    bg: 'bg-amber-100 dark:bg-amber-900/30',
    text: 'text-amber-700 dark:text-amber-400',
    dot: '#f59e0b',
  },
};
