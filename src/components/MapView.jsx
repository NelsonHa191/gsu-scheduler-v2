// src/components/MapView.jsx — (beta) Atlanta campus walking map for one day.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DAYS, DAY_SHORT, fmtTime, fmtRange } from '../utils/time';
import { courseMeetings } from '../utils/conflicts';
import { getCourseColor } from '../utils/colors';
import { indexWalkData, planDay, fmtMiles, TIGHT_BUFFER_MIN } from '../utils/walking';
import { WarnIcon } from './Toast';

const CAMPUS_CENTER = [33.7536, -84.3868];
// Standard OSM raster tiles (no API key; usage policy: https://operations.osmfoundation.org/policies/tiles/).
// Muted / dark looks are done with a CSS filter on the tile pane (see .map-canvas in index.css).
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · routes: OSRM';
const STATUS_COLOR = { ok: '#0039A6', same: '#0039A6', tight: '#D97706', late: '#D9363E' };

let walkCache = null;
function loadWalk() {
  walkCache ||= fetch('./data/atlanta-walk.json')
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then(indexWalkData);
  return walkCache;
}

const isDark = () => document.documentElement.classList.contains('dark');
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default function MapView({ schedule }) {
  const [walk, setWalk] = useState(null);
  const [error, setError] = useState(null);
  const [hoverLeg, setHoverLeg] = useState(null);
  const [focusStop, setFocusStop] = useState(null);

  useEffect(() => { loadWalk().then(setWalk, (e) => setError(e.message)); }, []);

  const overrides = schedule.colorOverrides;
  const colorOf = useCallback((c) => overrides?.[c.id] || getCourseColor(c.subject).bg, [overrides]);

  // Days that have any timed meeting; default to today if it has classes.
  const dayCounts = useMemo(() => {
    const counts = Object.fromEntries(DAYS.map((d) => [d, 0]));
    for (const m of schedule.selected.flatMap(courseMeetings)) counts[m.day]++;
    return counts;
  }, [schedule.selected]);
  const shownDays = DAYS.filter((d, i) => i < 5 || dayCounts[d]);
  const [day, setDay] = useState(() => {
    const today = DAYS[(new Date().getDay() + 6) % 7];
    return dayCounts[today] ? today : DAYS.find((d) => dayCounts[d]) || 'Monday';
  });

  const plan = useMemo(() => (walk ? planDay(schedule.selected, day, walk) : null), [walk, schedule.selected, day]);

  return (
    <div className="map-view">
      <aside className="map-panel thin-scroll">
        <div className="map-panel-head">
          <div className="flex items-center gap-2">
            <h2 className="map-title">Walking route</h2>
            <span className="beta">Beta</span>
          </div>
          <p className="hint">Atlanta campus only · fastest walking path between your classes</p>
          <div className="map-days">
            {shownDays.map((d) => (
              <button key={d} data-active={d === day || undefined} onClick={() => { setDay(d); setFocusStop(null); }}>
                {DAY_SHORT[d]}
                {dayCounts[d] > 0 && <span className="map-day-count">{dayCounts[d]}</span>}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="form-error px-4">Couldn’t load campus walking data ({error}).</p>}
        {plan && <Itinerary plan={plan} day={day} colorOf={colorOf} hoverLeg={hoverLeg} setHoverLeg={setHoverLeg} onFocus={setFocusStop} />}

        <p className="map-foot">
          Walking times come from OpenStreetMap (OSRM, ~5 km/h, building center to building center).
          They don’t include elevators, stairs or waiting at crosswalks. Transitions with less than {TIGHT_BUFFER_MIN} min to spare are flagged.
        </p>
      </aside>

      <CampusMap walk={walk} plan={plan} colorOf={colorOf} hoverLeg={hoverLeg} setHoverLeg={setHoverLeg} focusStop={focusStop} />
    </div>
  );
}

// ─── Itinerary (left panel) ───────────────────────────────────────
function Itinerary({ plan, day, colorOf, hoverLeg, setHoverLeg, onFocus }) {
  const { stops, legs, other, summary } = plan;

  if (!stops.length && !other.length) {
    return <div className="empty"><p className="empty-title">No classes on {day}</p><p className="empty-sub">Pick another day, or add classes from the sidebar.</p></div>;
  }

  return (
    <div className="itinerary">
      {stops.length > 0 && (
        <div className="map-summary">
          <div><b>{stops.length}</b> on campus</div>
          <div><b>{summary.walkMin}</b> min walking</div>
          <div><b>{fmtMiles(summary.meters)}</b></div>
        </div>
      )}
      {(summary.late > 0 || summary.tight > 0) && (
        <div className="map-alert" data-tone={summary.late ? 'late' : 'tight'}>
          <WarnIcon className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span>
            {summary.late > 0 && `${summary.late} transition${summary.late > 1 ? 's' : ''} you can’t make on time`}
            {summary.late > 0 && summary.tight > 0 && ' · '}
            {summary.tight > 0 && `${summary.tight} tight transition${summary.tight > 1 ? 's' : ''}`}
          </span>
        </div>
      )}

      <ol className="timeline">
        {stops.map((s, i) => (
          <li key={s.meeting.key}>
            <button className="stop" style={{ '--c': colorOf(s.course) }} onClick={() => onFocus({ ...s, t: Date.now() })}>
              <span className="stop-n">{s.n}</span>
              <span className="min-w-0 flex-1 text-left">
                <span className="stop-time">{fmtRange(s.meeting.start, s.meeting.end, { compact: true })}</span>
                <span className="stop-title">{s.meeting.label} <span className="font-normal" style={{ color: 'var(--text-muted)' }}>{s.course.title}</span></span>
                <span className="stop-where">{s.building.name}{s.room ? ` · Room ${s.room}` : ''}</span>
              </span>
            </button>
            {legs[i] && <LegRow leg={legs[i]} i={i} active={hoverLeg === i} setHoverLeg={setHoverLeg} />}
          </li>
        ))}
      </ol>

      {other.length > 0 && (
        <div className="map-other">
          <p className="filter-label">Not on the map</p>
          {other.map((o) => (
            <div key={o.meeting.key} className="other-row" style={{ '--c': colorOf(o.course) }}>
              <span className="other-time">{fmtTime(o.meeting.start, { compact: true })}</span>
              <span className="min-w-0">
                <b>{o.meeting.label}</b>{' '}
                <span style={{ color: 'var(--text-muted)' }}>
                  {o.reason === 'online' ? 'Online — join from anywhere' : o.reason === 'off-map' ? `${o.course.building} (off the campus map)` : 'Room not listed yet'}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LegRow({ leg, i, active, setHoverLeg }) {
  const spare = leg.gapMin - leg.walkMin;
  const text = {
    same: `Same building · ${leg.gapMin} min break`,
    ok: `${leg.walkMin} min walk · ${fmtMiles(leg.meters)} · ${spare} min to spare`,
    tight: `${leg.walkMin} min walk · only ${spare} min to spare`,
    late: `${leg.walkMin} min walk but only ${leg.gapMin} min between — ~${-spare} min late`,
  }[leg.status];
  return (
    <div className="leg" data-status={leg.status} data-active={active || undefined}
      onMouseEnter={() => setHoverLeg(i)} onMouseLeave={() => setHoverLeg(null)}>
      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M13.5 5.5a2 2 0 100-4 2 2 0 000 4zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0019 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7" />
      </svg>
      <span>{text}</span>
    </div>
  );
}

// ─── Leaflet map ──────────────────────────────────────────────────
function CampusMap({ walk, plan, colorOf, hoverLeg, setHoverLeg, focusStop }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const baseRef = useRef(null);
  const routeRef = useRef(null);
  const markersRef = useRef(new Map());
  const linesRef = useRef([]);   // [{ halo, line }] per leg index
  const lastFitRef = useRef('');

  // Create the map once
  useEffect(() => {
    const map = L.map(elRef.current, { zoomControl: true, minZoom: 14, maxZoom: 19 }).setView(CAMPUS_CENTER, 16);
    L.tileLayer(TILE_URL, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
    baseRef.current = L.layerGroup().addTo(map);
    routeRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(elRef.current);
    return () => { ro.disconnect(); map.remove(); mapRef.current = null; };
  }, []);

  // All campus buildings as faint dots
  useEffect(() => {
    if (!walk || !baseRef.current) return;
    baseRef.current.clearLayers();
    for (const b of walk.buildings) {
      L.circleMarker([b.lat, b.lng], { radius: 4, weight: 1, color: '#0039A6', fillColor: '#0039A6', fillOpacity: 0.25, opacity: 0.5 })
        .bindTooltip(escapeHtml(b.name), { direction: 'top', offset: [0, -4] })
        .addTo(baseRef.current);
    }
  }, [walk]);

  // Route + numbered pins
  useEffect(() => {
    const map = mapRef.current, group = routeRef.current;
    if (!map || !group || !walk) return;
    group.clearLayers();
    markersRef.current.clear();
    if (!plan) return;

    linesRef.current = plan.legs.map((leg, i) => {
      if (!leg.path.length) return null;
      const halo = L.polyline(leg.path, { color: isDark() ? '#111' : '#fff', weight: 8, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }).addTo(group);
      const line = L.polyline(leg.path, { color: STATUS_COLOR[leg.status], weight: 4, opacity: 1, lineCap: 'round', lineJoin: 'round' })
        .on('mouseover', () => setHoverLeg(i))
        .on('mouseout', () => setHoverLeg(null))
        .bindTooltip(`${leg.walkMin} min · ${fmtMiles(leg.meters)}`, { sticky: true })
        .addTo(group);
      return { halo, line };
    });

    // Group stops by building so repeat visits share one pin ("1 · 3")
    const byBuilding = new Map();
    for (const s of plan.stops) {
      if (!byBuilding.has(s.building.id)) byBuilding.set(s.building.id, []);
      byBuilding.get(s.building.id).push(s);
    }
    for (const [id, list] of byBuilding) {
      const b = list[0].building;
      const label = list.map((s) => s.n).join(' · ');
      const icon = L.divIcon({
        className: '',
        html: `<div class="map-pin" style="--c:${colorOf(list[0].course)}">${label}</div>`,
        iconSize: null,
        iconAnchor: [0, 0],
      });
      const html = `<div class="map-popup"><b>${escapeHtml(b.name)}</b><span>${escapeHtml(b.address || '')}</span>${list
        .map((s) => `<div><i style="background:${colorOf(s.course)}"></i>${fmtTime(s.meeting.start, { compact: true })} · ${escapeHtml(s.meeting.label)}${s.room ? ` · Rm ${escapeHtml(s.room)}` : ''}</div>`)
        .join('')}</div>`;
      const marker = L.marker([b.lat, b.lng], { icon, riseOnHover: true, zIndexOffset: 1000 }).bindPopup(html, { closeButton: false, offset: [0, -8] }).addTo(group);
      markersRef.current.set(id, marker);
    }

    // Re-fit only when the set of stops changes (not on hover)
    const fitKey = plan.stops.map((s) => s.building.id).join(',');
    if (fitKey !== lastFitRef.current) {
      lastFitRef.current = fitKey;
      const pts = plan.stops.map((s) => [s.building.lat, s.building.lng]);
      if (pts.length > 1) map.fitBounds(L.latLngBounds(pts).pad(0.35), { maxZoom: 18, animate: true });
      else if (pts.length === 1) map.setView(pts[0], 17, { animate: true });
      else map.setView(CAMPUS_CENTER, 16, { animate: true });
    }
  }, [walk, plan, colorOf, setHoverLeg]);

  // Highlight the hovered leg without rebuilding layers
  useEffect(() => {
    linesRef.current.forEach((l, i) => {
      if (!l) return;
      const dim = hoverLeg != null && hoverLeg !== i;
      const on = hoverLeg === i;
      l.halo.setStyle({ weight: on ? 11 : 8, opacity: dim ? 0.25 : 0.9 });
      l.line.setStyle({ weight: on ? 6 : 4, opacity: dim ? 0.3 : 1 });
      if (on) { l.halo.bringToFront(); l.line.bringToFront(); }
    });
  }, [hoverLeg, plan]);

  // Focus a stop from the itinerary
  useEffect(() => {
    if (!focusStop || !mapRef.current) return;
    const { lat, lng } = focusStop.building;
    mapRef.current.setView([lat, lng], Math.max(mapRef.current.getZoom(), 17), { animate: true });
    markersRef.current.get(focusStop.building.id)?.openPopup();
  }, [focusStop]);

  return <div ref={elRef} className="map-canvas" aria-label="Campus map" />;
}
