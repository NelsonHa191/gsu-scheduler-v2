// src/utils/walking.js — plan a day's walk between classes on the Atlanta campus.
// Walk data (public/data/atlanta-walk.json) is precomputed by scripts/build-walking.js.
import { courseMeetings } from './conflicts';

/** Minutes of slack below which a transition is flagged "tight". */
export const TIGHT_BUFFER_MIN = 3;

/** Google encoded polyline → [[lat, lng], ...] */
export function decodePolyline(str, precision = 5) {
  const factor = 10 ** precision;
  const out = [];
  let lat = 0, lng = 0, i = 0;
  while (i < str.length) {
    for (const axis of [0, 1]) {
      let shift = 0, result = 0, byte;
      do {
        byte = str.charCodeAt(i++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 0) lat += delta; else lng += delta;
    }
    out.push([lat / factor, lng / factor]);
  }
  return out;
}

/** Index the raw JSON for fast lookups. */
export function indexWalkData(raw) {
  const index = new Map(raw.buildings.map((b, i) => [b.id, i]));
  return {
    ...raw,
    byId: new Map(raw.buildings.map((b) => [b.id, b])),
    /** { seconds, meters, path:[[lat,lng]...] } from a → b, or null */
    leg(aId, bId) {
      const i = index.get(aId), j = index.get(bId);
      if (i == null || j == null) return null;
      if (i === j) return { seconds: 0, meters: 0, path: [] };
      const fwd = raw.routes[`${aId}|${bId}`];
      const enc = fwd ?? raw.routes[`${bId}|${aId}`];
      let path = enc ? decodePolyline(enc) : [];
      if (!fwd) path = path.reverse();
      return { seconds: raw.seconds[i][j], meters: raw.meters[i][j], path };
    },
  };
}

const ONLINE_MODES = new Set(['online-sync', 'online-async']);

/**
 * Build one day's itinerary.
 * @returns {{
 *   stops:   Array<{ n, meeting, course, building, room }>,   // located on the campus map, in time order
 *   legs:    Array<{ from, to, gapMin, walkMin, meters, path, status: 'same'|'ok'|'tight'|'late' }>,
 *   other:   Array<{ meeting, course, reason: 'online'|'no-room'|'off-map' }>,
 *   summary: { walkMin, meters, tight, late }
 * }}
 */
export function planDay(courses, day, walk) {
  const meetings = courses
    .flatMap((c) => courseMeetings(c).map((m) => ({ m, c })))
    .filter(({ m }) => m.day === day)
    .sort((a, b) => a.m.start - b.m.start || a.m.end - b.m.end);

  const stops = [], other = [];
  for (const { m, c } of meetings) {
    const loc = m.kind === 'lab' ? c.lab : c;
    const building = loc?.buildingId && walk?.byId.get(loc.buildingId);
    if (building) {
      stops.push({ n: stops.length + 1, meeting: m, course: c, building, room: loc.room });
    } else {
      const online = ONLINE_MODES.has(c.mode) || (m.kind === 'lab' && c.lab?.online);
      other.push({ meeting: m, course: c, reason: online ? 'online' : loc?.building ? 'off-map' : 'no-room' });
    }
  }

  const legs = [];
  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1], to = stops[i];
    const gapMin = to.meeting.start - from.meeting.end;
    const l = walk.leg(from.building.id, to.building.id);
    const walkMin = Math.ceil((l?.seconds ?? 0) / 60);
    let status = 'ok';
    if (from.building.id === to.building.id) status = 'same';
    else if (walkMin > gapMin) status = 'late';
    else if (gapMin - walkMin < TIGHT_BUFFER_MIN) status = 'tight';
    legs.push({ from, to, gapMin, walkMin, meters: l?.meters ?? 0, path: l?.path ?? [], status });
  }

  return {
    stops,
    legs,
    other,
    summary: {
      walkMin: legs.reduce((s, l) => s + l.walkMin, 0),
      meters: legs.reduce((s, l) => s + l.meters, 0),
      tight: legs.filter((l) => l.status === 'tight').length,
      late: legs.filter((l) => l.status === 'late').length,
    },
  };
}

export const fmtMiles = (m) => {
  const mi = m / 1609.34;
  return mi < 0.1 ? `${Math.round(m * 3.281)} ft` : `${mi.toFixed(mi < 1 ? 2 : 1)} mi`;
};
