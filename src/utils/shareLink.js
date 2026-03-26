// src/utils/shareLink.js

export function encodeSchedule(courseIds) {
  if (!courseIds.length) return '';
  return btoa(courseIds.join(','));
}

export function decodeSchedule(hash) {
  if (!hash) return [];
  try {
    return atob(hash).split(',').filter(Boolean);
  } catch {
    return [];
  }
}

export function buildShareUrl(courseIds) {
  const encoded = encodeSchedule(courseIds);
  const url = new URL(window.location.href);
  url.hash = encoded ? `s=${encoded}` : '';
  return url.toString();
}

export function getSharedIds() {
  const hash = window.location.hash.slice(1);
  const params = new URLSearchParams(hash);
  return decodeSchedule(params.get('s') || '');
}

export async function copyShareLink(courseIds) {
  const url = buildShareUrl(courseIds);
  await navigator.clipboard.writeText(url);
  return url;
}
