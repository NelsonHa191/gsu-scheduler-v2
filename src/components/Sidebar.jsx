// src/components/Sidebar.jsx
import { useState, useMemo, useCallback, useRef } from 'react';
import CourseCard from './CourseCard';
import { LEVEL_COLORS } from '../utils/colors';
import { EVENT_COLORS } from '../hooks/useEvents';
import CrnInput from './CrnInput';

const LEVELS = ['Bachelor', 'Associates', 'Graduates', 'Law'];
const DELIVERY_MODES = ['Face to Face', 'Online', 'Hybrid'];
const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_SHORT = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' };

const EVENT_TYPES = [
  { value: 'club',  label: 'Club / Org',  icon: '🎓' },
  { value: 'work',  label: 'Work',         icon: '💼' },
  { value: 'study', label: 'Study',        icon: '📖' },
  { value: 'gym',   label: 'Gym',          icon: '🏋️' },
  { value: 'other', label: 'Other',        icon: '📌' },
];

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// ─── Main Sidebar ────────────────────────────────────────────────
export default function Sidebar({ courses, loading, schedule, eventsHook }) {
  const [mainTab, setMainTab] = useState('courses'); // 'courses' | 'events'

  return (
    <aside
      className="flex flex-col h-full border-r"
      style={{ width: 300, minWidth: 300, background: 'var(--bg-card)', borderColor: 'var(--border)' }}
    >
      {/* Top-level tabs: Courses / Events */}
      <div className="flex border-b shrink-0" style={{ borderColor: 'var(--border)' }}>
        <TopTab active={mainTab === 'courses'} onClick={() => setMainTab('courses')}>
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          Courses
        </TopTab>
        <TopTab active={mainTab === 'events'} onClick={() => setMainTab('events')}>
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          Events
          {eventsHook.events.length > 0 && (
            <span
              className="ml-1 px-1.5 py-0.5 rounded-full text-xs font-bold"
              style={{ background: 'var(--primary)', color: 'var(--primary-fg)', fontSize: 10 }}
            >
              {eventsHook.events.length}
            </span>
          )}
        </TopTab>
      </div>

      {mainTab === 'courses'
        ? <CoursesPanel courses={courses} loading={loading} schedule={schedule} />
        : <EventsPanel eventsHook={eventsHook} />
      }
    </aside>
  );
}

// ─── Courses Panel ───────────────────────────────────────────────
function CoursesPanel({ courses, loading, schedule }) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState(new Set());
  const [campusFilter, setCampusFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [subTab, setSubTab] = useState('search'); // 'search' | 'selected'

  const debouncedSet = useCallback(debounce(setDebouncedQuery, 180), []);

  const handleQuery = (e) => { setQuery(e.target.value); debouncedSet(e.target.value); };

  const campuses = useMemo(
    () => [...new Set(courses.map((c) => c.campus).filter(Boolean))].sort(),
    [courses]
  );

  const results = useMemo(() => {
    if (!debouncedQuery.trim() && !levelFilter.size && !campusFilter && !modeFilter) return [];
    const q = debouncedQuery.toLowerCase().trim();
    return courses.filter((c) => {
      if (levelFilter.size && !levelFilter.has(c.level)) return false;
      if (campusFilter && c.campus !== campusFilter) return false;
      if (modeFilter) {
        const cm = c.classType?.toLowerCase() || '';
        if (modeFilter === 'Online' && !cm.includes('online')) return false;
        if (modeFilter === 'Face to Face' && !cm.includes('face')) return false;
        if (modeFilter === 'Hybrid' && !cm.includes('hybrid')) return false;
      }
      if (!q) return true;
      return (
        c.title?.toLowerCase().includes(q) ||
        c.subject?.toLowerCase().includes(q) ||
        c.code?.toLowerCase().includes(q) ||
        c.id?.includes(q) ||
        c.instructor?.toLowerCase().includes(q)
      );
    }).slice(0, 80);
  }, [debouncedQuery, levelFilter, campusFilter, modeFilter, courses]);

  const toggleLevel = (l) =>
    setLevelFilter((prev) => { const n = new Set(prev); n.has(l) ? n.delete(l) : n.add(l); return n; });

  const hasFilters = levelFilter.size || campusFilter || modeFilter;

  return (
    <>
      {/* CRN Quick Add */}
      <CrnInput courses={courses} schedule={schedule} />

      {/* Sub-tabs: Search / Selected */}
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        <SubTab active={subTab === 'search'} onClick={() => setSubTab('search')}>Search</SubTab>
        <SubTab active={subTab === 'selected'} onClick={() => setSubTab('selected')}>
          Selected
          {schedule.selected.length > 0 && (
            <span
              className="ml-1.5 px-1.5 py-0.5 rounded-full text-xs font-bold"
              style={{ background: 'var(--primary)', color: 'var(--primary-fg)', fontSize: 10 }}
            >
              {schedule.selected.length}
            </span>
          )}
        </SubTab>
      </div>

      {subTab === 'search' ? (
        <>
          {/* Search input */}
          <div className="p-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-lg border"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
            >
              <svg className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-faint)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={handleQuery}
                placeholder="Course, subject, CRN, instructor…"
                className="flex-1 bg-transparent outline-none text-xs"
                style={{ color: 'var(--text)', fontFamily: 'Figtree, sans-serif' }}
              />
              {query && (
                <button onClick={() => { setQuery(''); setDebouncedQuery(''); }} style={{ color: 'var(--text-faint)' }}>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="p-3 space-y-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <div>
              <p className="text-xs font-semibold mb-1.5 uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>Level</p>
              <div className="flex flex-wrap gap-1.5">
                {LEVELS.map((l) => {
                  const lc = LEVEL_COLORS[l];
                  const active = levelFilter.has(l);
                  return (
                    <button
                      key={l}
                      onClick={() => toggleLevel(l)}
                      className="px-2.5 py-1 rounded-full text-xs font-medium border transition-all"
                      style={{
                        borderColor: active ? lc.dot : 'var(--border)',
                        background: active ? lc.dot + '22' : 'transparent',
                        color: active ? lc.dot : 'var(--text-muted)',
                      }}
                    >
                      {l}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <FilterSelect value={campusFilter} onChange={(e) => setCampusFilter(e.target.value)}>
                <option value="">All campuses</option>
                {campuses.map((c) => <option key={c} value={c}>{c}</option>)}
              </FilterSelect>
              <FilterSelect value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
                <option value="">All modes</option>
                {DELIVERY_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
              </FilterSelect>
            </div>
            {hasFilters && (
              <button
                onClick={() => { setLevelFilter(new Set()); setCampusFilter(''); setModeFilter(''); }}
                className="text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                Clear filters ×
              </button>
            )}
          </div>

          {/* Results */}
          <div className="flex-1 overflow-y-auto thin-scroll">
            {loading ? <LoadingState /> :
             !debouncedQuery && !hasFilters ? <EmptySearch /> :
             results.length === 0 ? <NoResults /> : (
              <div>
                <div className="px-3 py-2 text-xs" style={{ color: 'var(--text-faint)' }}>
                  {results.length === 80 ? '80+ results' : `${results.length} result${results.length !== 1 ? 's' : ''}`}
                </div>
                {results.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    isSelected={schedule.isSelected(course.id)}
                    hasConflict={schedule.conflicts.has(course.id)}
                    onToggle={() => schedule.toggle(course)}
                    colorOverride={schedule.colorOverrides?.[course.id]}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        /* Selected sub-tab */
        <div className="flex-1 overflow-y-auto thin-scroll">
          {schedule.selected.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 px-6 text-center">
              <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>No courses added yet</p>
              <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Search and add courses to build your schedule</p>
            </div>
          ) : (
            <>
              <div className="px-3 py-2.5 flex items-center justify-between border-b" style={{ borderColor: 'var(--border)' }}>
                <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
                  {schedule.totalCredits} credit{schedule.totalCredits !== 1 ? 's' : ''} · {schedule.selected.length} course{schedule.selected.length !== 1 ? 's' : ''}
                </span>
                <button onClick={schedule.clear} className="text-xs" style={{ color: 'var(--text-muted)' }}>Clear all</button>
              </div>
              {schedule.selected.map((course) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  isSelected
                  hasConflict={schedule.conflicts.has(course.id)}
                  onToggle={() => schedule.remove(course.id)}
                  colorOverride={schedule.colorOverrides?.[course.id]}
                />
              ))}
            </>
          )}
        </div>
      )}
    </>
  );
}

// ─── Events Panel ────────────────────────────────────────────────
function EventsPanel({ eventsHook }) {
  const { events, addEvent, removeEvent } = eventsHook;

  const EMPTY = {
    title: '',
    type: 'other',
    days: [],
    startHour: '',
    startMin: '',
    startAmpm: 'AM',
    endHour: '',
    endMin: '',
    endAmpm: 'PM',
    color: EVENT_COLORS[0].value,
  };

  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const toggleDay = (day) =>
    setForm((f) => ({
      ...f,
      days: f.days.includes(day) ? f.days.filter((d) => d !== day) : [...f.days, day],
    }));

  const to24 = (h, m, ampm) => {
    let hour = parseInt(h);
    const min = parseInt(m) || 0;
    if (isNaN(hour)) return null;
    if (ampm === 'PM' && hour !== 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    return `${hour}:${String(min).padStart(2, '0')}`;
  };

  const handleAdd = () => {
    if (!form.title.trim()) { setError('Please enter a title.'); return; }
    if (!form.days.length) { setError('Select at least one day.'); return; }
    const start = to24(form.startHour, form.startMin, form.startAmpm);
    const end = to24(form.endHour, form.endMin, form.endAmpm);
    if (!start) { setError('Enter a valid start time.'); return; }
    if (!end) { setError('Enter a valid end time.'); return; }

    addEvent({
      title: form.title.trim(),
      type: form.type,
      days: form.days,
      startingTime: start,
      endingTime: end,
      color: form.color,
      isCustomEvent: true,
    });
    setForm(EMPTY);
    setError('');
  };

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* Add event form */}
      <div className="p-3 border-b space-y-3 overflow-y-auto thin-scroll" style={{ borderColor: 'var(--border)' }}>
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
          Add Event
        </p>

        {/* Title */}
        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Title</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="e.g. Piano Club, Work Shift…"
            className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
            style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text)', fontFamily: 'Figtree, sans-serif' }}
          />
        </div>

        {/* Type */}
        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Type</label>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_TYPES.map((t) => (
              <button
                key={t.value}
                onClick={() => set('type', t.value)}
                className="px-2.5 py-1 rounded-full text-xs border transition-all"
                style={{
                  borderColor: form.type === t.value ? 'var(--primary)' : 'var(--border)',
                  background: form.type === t.value ? 'var(--primary)' : 'transparent',
                  color: form.type === t.value ? 'var(--primary-fg)' : 'var(--text-muted)',
                  fontWeight: form.type === t.value ? 600 : 400,
                }}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Days */}
        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Days</label>
          <div className="flex gap-1">
            {ALL_DAYS.map((day) => {
              const active = form.days.includes(day);
              return (
                <button
                  key={day}
                  onClick={() => toggleDay(day)}
                  className="flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all"
                  style={{
                    borderColor: active ? 'var(--primary)' : 'var(--border)',
                    background: active ? 'var(--primary)' : 'transparent',
                    color: active ? 'var(--primary-fg)' : 'var(--text-muted)',
                    fontSize: 10,
                  }}
                >
                  {DAY_SHORT[day].slice(0, 2)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Times */}
        <div className="grid grid-cols-2 gap-2">
          <TimeInput label="Start" hour={form.startHour} min={form.startMin} ampm={form.startAmpm}
            onHour={(v) => set('startHour', v)} onMin={(v) => set('startMin', v)} onAmpm={(v) => set('startAmpm', v)} />
          <TimeInput label="End" hour={form.endHour} min={form.endMin} ampm={form.endAmpm}
            onHour={(v) => set('endHour', v)} onMin={(v) => set('endMin', v)} onAmpm={(v) => set('endAmpm', v)} />
        </div>

        {/* Color */}
        <div>
          <label className="block text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>Color</label>
          <div className="flex gap-1.5 flex-wrap">
            {EVENT_COLORS.map((c) => (
              <button
                key={c.value}
                onClick={() => set('color', c.value)}
                className="w-6 h-6 rounded-full transition-transform"
                style={{
                  background: c.value,
                  outline: form.color === c.value ? `2px solid ${c.value}` : 'none',
                  outlineOffset: 2,
                  transform: form.color === c.value ? 'scale(1.2)' : 'scale(1)',
                }}
                title={c.label}
              />
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-500">{error}</p>
        )}

        <button
          onClick={handleAdd}
          className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all"
          style={{
            background: 'var(--primary)',
            color: 'var(--primary-fg)',
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = 'var(--primary-hover)'}
          onMouseLeave={(e) => e.currentTarget.style.background = 'var(--primary)'}
        >
          + Add Event
        </button>
      </div>

      {/* Events list */}
      <div className="flex-1 overflow-y-auto thin-scroll">
        {events.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 gap-2 px-6 text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>No events yet</p>
            <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Add clubs, work shifts, study blocks, and more</p>
          </div>
        ) : (
          <div>
            <div className="px-3 py-2 text-xs" style={{ color: 'var(--text-faint)' }}>
              {events.length} event{events.length !== 1 ? 's' : ''}
            </div>
            {events.map((ev) => (
              <EventRow key={ev.id} event={ev} onRemove={() => removeEvent(ev.id)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function EventRow({ event, onRemove }) {
  const typeInfo = EVENT_TYPES.find((t) => t.value === event.type) || EVENT_TYPES[4];
  const fmt = (t) => {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hh = h % 12 || 12;
    return `${hh}:${String(m).padStart(2, '0')} ${ampm}`;
  };

  return (
    <div
      className="mx-2 my-1 p-3 rounded-xl border flex items-start gap-2.5"
      style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}
    >
      <div className="w-1 self-stretch rounded-full shrink-0" style={{ background: event.color }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="text-xs">{typeInfo.icon}</span>
          <span className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>{event.title}</span>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {event.days.map((d) => DAY_SHORT[d]).join(' / ')}
        </p>
        <p className="text-xs" style={{ color: 'var(--text-faint)' }}>
          {fmt(event.startingTime)} – {fmt(event.endingTime)}
        </p>
      </div>
      <button
        onClick={onRemove}
        className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors"
        style={{ color: 'var(--text-faint)' }}
        onMouseEnter={(e) => { e.currentTarget.style.background = '#ef444420'; e.currentTarget.style.color = '#ef4444'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-faint)'; }}
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

function TimeInput({ label, hour, min, ampm, onHour, onMin, onAmpm }) {
  const inputStyle = {
    background: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text)',
    fontFamily: 'JetBrains Mono, monospace',
    MozAppearance: 'textfield',
    WebkitAppearance: 'none',
  };
  return (
    <div>
      <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{label}</label>
      <div className="flex items-center gap-1">
        <input
          type="text"
          inputMode="numeric"
          value={hour}
          onChange={(e) => onHour(e.target.value.replace(/\D/g,'').slice(0,2))}
          placeholder="HH"
          maxLength={2}
          className="w-10 px-1.5 py-2 rounded-lg border text-xs text-center outline-none"
          style={inputStyle}
        />
        <span style={{ color: 'var(--text-faint)', fontSize: 14, fontWeight: 600 }}>:</span>
        <input
          type="text"
          inputMode="numeric"
          value={min}
          onChange={(e) => onMin(e.target.value.replace(/\D/g,'').slice(0,2))}
          placeholder="MM"
          maxLength={2}
          className="w-10 px-1.5 py-2 rounded-lg border text-xs text-center outline-none"
          style={inputStyle}
        />
        <select
          value={ampm}
          onChange={(e) => onAmpm(e.target.value)}
          className="flex-1 px-1 py-2 rounded-lg border text-xs outline-none"
          style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <option>AM</option>
          <option>PM</option>
        </select>
      </div>
    </div>
  );
}

// ─── Shared helpers ──────────────────────────────────────────────
function TopTab({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="flex-1 flex items-center justify-center gap-2 py-3.5 text-xs font-semibold border-b-2 transition-colors"
      style={{
        borderColor: active ? 'var(--primary)' : 'transparent',
        color: active ? 'var(--primary)' : 'var(--text-muted)',
        background: 'transparent',
      }}
    >
      {children}
    </button>
  );
}

function SubTab({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="flex-1 flex items-center justify-center gap-1 py-2.5 text-xs font-medium border-b-2 transition-colors"
      style={{
        borderColor: active ? 'var(--accent)' : 'transparent',
        color: active ? 'var(--text)' : 'var(--text-muted)',
        background: active ? 'var(--bg-hover)' : 'transparent',
      }}
    >
      {children}
    </button>
  );
}

function FilterSelect({ children, value, onChange }) {
  return (
    <select
      value={value}
      onChange={onChange}
      className="w-full px-2 py-1.5 rounded-lg border text-xs outline-none"
      style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text)', fontFamily: 'Figtree, sans-serif' }}
    >
      {children}
    </select>
  );
}

function EmptySearch() {
  return (
    <div className="flex flex-col items-center justify-center h-48 gap-3 px-6 text-center">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--bg-hover)' }}>
        <svg className="w-5 h-5" style={{ color: 'var(--text-faint)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>
      <div>
        <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>Search for courses</p>
        <p className="text-xs mt-1" style={{ color: 'var(--text-faint)' }}>Try a subject code, title, CRN, or instructor name</p>
      </div>
    </div>
  );
}

function NoResults() {
  return (
    <div className="flex flex-col items-center justify-center h-48 gap-2 px-6 text-center">
      <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>No results found</p>
      <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Try a different search or adjust your filters</p>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="p-3 space-y-2">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="h-20 rounded-lg animate-pulse" style={{ background: 'var(--bg-hover)', animationDelay: `${i * 0.05}s` }} />
      ))}
    </div>
  );
}
