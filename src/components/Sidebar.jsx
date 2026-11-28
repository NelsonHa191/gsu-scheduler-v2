// src/components/Sidebar.jsx
import { useState, useMemo, useRef, useEffect } from 'react';
import CourseCard from './CourseCard';
import CrnInput from './CrnInput';
import { LEVEL_COLORS, MODE_LABELS } from '../utils/colors';
import { EVENT_COLORS, EVENT_TYPES } from '../hooks/useEvents';
import { DAYS, DAY_SHORT, fmtRange, fmtTime, parseHHMM } from '../utils/time';
import { filterCourses, EMPTY_FILTERS, activeFilterCount } from '../utils/filters';
import { allMeetings, collisionsFor, eventMeeting } from '../utils/conflicts';
import { useToast } from './Toast';

const LEVELS = ['Bachelor', 'Graduates', 'Associates', 'Law'];
const MODES = ['in-person', 'hybrid', 'online-sync', 'online-async'];
const CAMPUS_ORDER = ['Atlanta', 'Online', 'Alpharetta', 'Clarkston', 'Decatur', 'Dunwoody', 'Newton', 'Off-Campus', 'Other'];
const RESULT_LIMIT = 100;
const FILTERS_KEY = 'gsu_filters_v1';
const TIME_OPTIONS = Array.from({ length: 31 }, (_, i) => 7 * 60 + i * 30); // 7:00 AM … 10:00 PM

function loadFilters() {
  try { return { ...EMPTY_FILTERS, ...JSON.parse(localStorage.getItem(FILTERS_KEY)) }; }
  catch { return EMPTY_FILTERS; }
}

// ─── Main Sidebar ────────────────────────────────────────────────
export default function Sidebar({ courses, loading, schedule, eventsHook }) {
  const [tab, setTab] = useState('courses');
  return (
    <aside className="sidebar">
      <div className="tabs">
        <button data-active={tab === 'courses' || undefined} onClick={() => setTab('courses')}>
          Classes {schedule.selected.length > 0 && <span className="count">{schedule.selected.length}</span>}
        </button>
        <button data-active={tab === 'events' || undefined} onClick={() => setTab('events')}>
          Events {eventsHook.events.length > 0 && <span className="count">{eventsHook.events.length}</span>}
        </button>
      </div>
      {tab === 'courses'
        ? <CoursesPanel courses={courses} loading={loading} schedule={schedule} events={eventsHook.events} />
        : <EventsPanel eventsHook={eventsHook} schedule={schedule} />}
    </aside>
  );
}

// ─── Courses Panel ───────────────────────────────────────────────
function CoursesPanel({ courses, loading, schedule, events }) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState(loadFilters);
  const [more, setMore] = useState(false);
  const [sub, setSub] = useState('search');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 150);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => { localStorage.setItem(FILTERS_KEY, JSON.stringify(filters)); }, [filters]);

  const campuses = useMemo(() => {
    const present = new Set(courses.map((c) => c.campus));
    return CAMPUS_ORDER.filter((c) => present.has(c));
  }, [courses]);
  const subjects = useMemo(() => [...new Set(courses.map((c) => c.subject))].sort(), [courses]);

  const busy = useMemo(() => (filters.fits ? allMeetings(schedule.selected, events) : []), [filters.fits, schedule.selected, events]);
  const filterCount = activeFilterCount(filters);
  const hasFilters = filterCount > 0;
  const q = debounced.trim();

  const results = useMemo(() => {
    if (!q && !hasFilters) return [];
    return filterCourses(courses, q, filters, busy, RESULT_LIMIT);
  }, [q, hasFilters, filters, busy, courses]);

  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v }));
  const toggle = (k, v) => setFilters((f) => ({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] }));
  const moreCount = filterCount - (filters.campus ? 1 : 0) - (filters.subject ? 1 : 0) - (filters.modes.length ? 1 : 0);

  const card = (course, selected) => (
    <CourseCard
      key={course.id}
      course={course}
      isSelected={selected}
      conflictWith={schedule.conflictWith(course.id)}
      onToggle={() => (selected ? schedule.remove(course.id) : schedule.add(course))}
      colorOverride={schedule.colorOverrides?.[course.id]}
    />
  );

  return (
    <>
      <CrnInput courses={courses} schedule={schedule} />

      <div className="subtabs">
        <button data-active={sub === 'search' || undefined} onClick={() => setSub('search')}>Search</button>
        <button data-active={sub === 'selected' || undefined} onClick={() => setSub('selected')}>
          My classes {schedule.selected.length > 0 && <span className="count">{schedule.selected.length}</span>}
        </button>
      </div>

      {sub === 'search' ? (
        <>
          <div className="panel-section">
            <label className="search">
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="CSC 1301, calculus, CRN, instructor…" aria-label="Search classes" />
              {query && <button onClick={() => setQuery('')} aria-label="Clear search">×</button>}
            </label>

            <div className="filter-row">
              <select className="select" value={filters.campus} onChange={(e) => set('campus', e.target.value)} aria-label="Campus">
                <option value="">All campuses</option>
                {campuses.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className="select" value={filters.subject} onChange={(e) => set('subject', e.target.value)} aria-label="Subject">
                <option value="">All subjects</option>
                {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="chips">
              {MODES.map((m) => (
                <button key={m} className="chip" data-active={filters.modes.includes(m) || undefined} onClick={() => toggle('modes', m)}>{MODE_LABELS[m]}</button>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <button className="more-toggle" onClick={() => setMore((o) => !o)} aria-expanded={more}>
                <svg className="w-3 h-3 transition-transform" style={{ transform: more ? 'rotate(90deg)' : 'none' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}><path d="M9 5l7 7-7 7" /></svg>
                More filters {moreCount > 0 && <span className="count">{moreCount}</span>}
              </button>
              {hasFilters && <button className="chip-clear" onClick={() => setFilters(EMPTY_FILTERS)}>Clear all</button>}
            </div>

            {more && (
              <div className="more-filters">
                <label className="toggle-row">
                  <input type="checkbox" checked={filters.fits} onChange={(e) => set('fits', e.target.checked)} />
                  <span>
                    Fits my schedule
                    <span className="hint block">Hide sections that clash with your classes or events</span>
                  </span>
                </label>

                <div>
                  <p className="filter-label">Only on these days</p>
                  <div className="day-picker day-picker-6">
                    {DAYS.slice(0, 6).map((d) => (
                      <button key={d} data-active={filters.days.includes(d) || undefined} onClick={() => toggle('days', d)} aria-label={d}>{DAY_SHORT[d].slice(0, 2)}</button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="filter-label">Time window</p>
                  <div className="filter-row">
                    <select className="select" value={filters.after ?? ''} onChange={(e) => set('after', e.target.value === '' ? null : Number(e.target.value))} aria-label="Starts at or after">
                      <option value="">Start any time</option>
                      {TIME_OPTIONS.map((m) => <option key={m} value={m}>After {fmtTime(m)}</option>)}
                    </select>
                    <select className="select" value={filters.before ?? ''} onChange={(e) => set('before', e.target.value === '' ? null : Number(e.target.value))} aria-label="Ends at or before">
                      <option value="">End any time</option>
                      {TIME_OPTIONS.map((m) => <option key={m} value={m}>By {fmtTime(m)}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <p className="filter-label">Credits</p>
                  <div className="chips">
                    {[1, 2, 3, 4].map((n) => (
                      <button key={n} className="chip" data-active={filters.credits.includes(n) || undefined} onClick={() => toggle('credits', n)}>{n === 4 ? '4+' : n}</button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="filter-label">Level</p>
                  <div className="chips">
                    {LEVELS.map((l) => (
                      <button key={l} className="chip" data-active={filters.levels.includes(l) || undefined} onClick={() => toggle('levels', l)}>{LEVEL_COLORS[l].label}</button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto thin-scroll pb-2">
            {loading ? <LoadingState /> :
              !q && !hasFilters ? <Empty title="Find a class" sub="Search by course code, title, CRN or instructor." /> :
              results.length === 0 ? <Empty title="No matches" sub="Try a different search or loosen the filters." /> : (
                <>
                  <p className="result-count">{results.length > RESULT_LIMIT ? `${RESULT_LIMIT}+ results — keep typing to narrow` : `${results.length} result${results.length !== 1 ? 's' : ''}`}</p>
                  {results.slice(0, RESULT_LIMIT).map((c) => card(c, schedule.isSelected(c.id)))}
                </>
              )}
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto thin-scroll pb-2">
          {schedule.selected.length === 0 ? (
            <Empty title="No classes yet" sub="Search and add classes to build your week." />
          ) : (
            <>
              <div className="result-count flex items-center justify-between">
                <span>{schedule.totalCredits} credits · {schedule.selected.length} class{schedule.selected.length !== 1 ? 'es' : ''}</span>
                <button className="link" onClick={schedule.clear}>Clear all</button>
              </div>
              {schedule.selected.map((c) => card(c, true))}
            </>
          )}
        </div>
      )}
    </>
  );
}

// ─── Events Panel ────────────────────────────────────────────────
const EMPTY_FORM = { title: '', type: 'other', days: [], start: '09:00', end: '10:00', color: EVENT_COLORS[0].value };

function EventsPanel({ eventsHook, schedule }) {
  const { events, addEvents, removeEvent, restoreEvent } = eventsHook;
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const titleRef = useRef(null);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const toggleDay = (d) => set('days', form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d]);

  const handleAdd = (e) => {
    e.preventDefault();
    const start = parseHHMM(form.start), end = parseHHMM(form.end);
    if (!form.title.trim()) return setError('Give the event a title.');
    if (!form.days.length) return setError('Pick at least one day.');
    if (start == null || end == null) return setError('Enter a start and end time.');
    if (end <= start) return setError('End time must be after the start time.');

    const list = DAYS.filter((d) => form.days.includes(d)).map((day) => ({
      title: form.title.trim(), type: form.type, day, start, end, color: form.color,
    }));
    const ids = addEvents(list);

    const existing = allMeetings(schedule.selected, events);
    const hits = list.flatMap((ev, i) => collisionsFor(eventMeeting({ ...ev, id: ids[i] }), existing).map((m) => ({ day: ev.day, label: m.label })));
    if (hits.length) {
      toast({
        tone: 'error',
        message: `“${list[0].title}” overlaps ${[...new Set(hits.map((h) => h.label))].join(', ')}`,
        detail: `On ${[...new Set(hits.map((h) => DAY_SHORT[h.day]))].join(', ')} — drag it on the calendar to fix.`,
        duration: 6000,
      });
    } else {
      toast({ tone: 'success', message: `Added “${list[0].title}”`, detail: `${list.map((l) => DAY_SHORT[l.day]).join(', ')} · ${fmtRange(start, end)}` });
    }
    setForm({ ...EMPTY_FORM, color: form.color });
    setError('');
    titleRef.current?.focus();
  };

  const sorted = [...events].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.start - b.start);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <form className="panel-section space-y-3" onSubmit={handleAdd}>
        <p className="section-label">New event</p>
        <input ref={titleRef} className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Work shift, club meeting, gym…" aria-label="Event title" />
        <div className="chips">
          {EVENT_TYPES.map((t) => (
            <button type="button" key={t.value} className="chip" data-active={form.type === t.value || undefined} onClick={() => set('type', t.value)}>{t.label}</button>
          ))}
        </div>
        <div className="day-picker">
          {DAYS.map((d) => (
            <button type="button" key={d} data-active={form.days.includes(d) || undefined} onClick={() => toggleDay(d)} aria-label={d}>
              {DAY_SHORT[d].slice(0, 2)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input type="time" step={900} className="input" value={form.start} onChange={(e) => set('start', e.target.value)} aria-label="Start time" />
          <span className="text-xs" style={{ color: 'var(--text-faint)' }}>to</span>
          <input type="time" step={900} className="input" value={form.end} onChange={(e) => set('end', e.target.value)} aria-label="End time" />
        </div>
        <div className="swatches">
          {EVENT_COLORS.map((c) => (
            <button type="button" key={c.value} className="swatch" data-active={form.color === c.value} style={{ background: c.value }} onClick={() => set('color', c.value)} aria-label={c.label} title={c.label} />
          ))}
        </div>
        {error && <p className="form-error">{error}</p>}
        <button type="submit" className="btn-primary w-full">Add event</button>
        <p className="hint">Tip: drag on the calendar to draw an event. Click one, then {navigator.platform?.includes('Mac') ? '⌘' : 'Ctrl'}+C / V to copy it to another day.</p>
      </form>

      <div className="flex-1 overflow-y-auto thin-scroll pb-2">
        {sorted.length === 0 ? (
          <Empty title="No events yet" sub="Add clubs, work shifts, study blocks and more." />
        ) : (
          <>
            <p className="result-count">{sorted.length} event block{sorted.length !== 1 ? 's' : ''}</p>
            {sorted.map((ev) => {
              const clash = schedule.conflictWith(ev.id);
              return (
                <div key={ev.id} className="event-row" style={{ '--c': ev.color }} data-conflict={clash.length > 0 || undefined}>
                  <span className="course-card-bar" />
                  <div className="min-w-0 flex-1">
                    <p className="course-title">{ev.title}</p>
                    <p className="course-meta">{DAY_SHORT[ev.day]} · {fmtRange(ev.start, ev.end, { compact: true })}</p>
                    {clash.length > 0 && <p className="course-conflict">Overlaps {clash.join(', ')}</p>}
                  </div>
                  <button className="icon-btn" aria-label={`Delete ${ev.title}`} onClick={() => {
                    removeEvent(ev.id);
                    toast({ message: `Deleted “${ev.title}”`, action: { label: 'Undo', onClick: () => restoreEvent(ev) }, duration: 6000 });
                  }}>×</button>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────
function Empty({ title, sub }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      <p className="empty-sub">{sub}</p>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="p-3 space-y-2">
      {[...Array(5)].map((_, i) => <div key={i} className="skeleton" style={{ animationDelay: `${i * 0.05}s` }} />)}
    </div>
  );
}
