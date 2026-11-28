// src/utils/colors.js
// Course colors are picked by subject so the same subject always gets the same hue.
// Blocks are drawn as a soft tint of the color + a solid left edge (see .cal-block in index.css).

export const PALETTE = [
  '#0039A6', // GSU blue
  '#2D7FF9', // sky
  '#0F9D8C', // teal
  '#2F9E44', // green
  '#D97706', // amber
  '#D9363E', // red
  '#C2417F', // pink
  '#7048E8', // purple
  '#0B7285', // cyan
  '#A35F00', // brown
];

function hashStr(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  return hash;
}

/** @returns {{ bg: string }} — kept as an object for backwards compatibility */
export function getCourseColor(subject) {
  return { bg: PALETTE[hashStr(subject || '') % PALETTE.length] };
}

export const LEVEL_COLORS = {
  Bachelor:   { dot: '#0039A6', label: 'Undergrad' },
  Associates: { dot: '#7048E8', label: 'Associate' },
  Graduates:  { dot: '#0F9D8C', label: 'Graduate' },
  Law:        { dot: '#D97706', label: 'Law' },
};

export const MODE_LABELS = {
  'in-person':    'In person',
  'hybrid':       'Hybrid',
  'online-sync':  'Online · live',
  'online-async': 'Online · anytime',
  'other':        'Other',
};
