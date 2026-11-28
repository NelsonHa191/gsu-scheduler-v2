// src/components/CrnInput.jsx
import { useState, useRef, useCallback } from 'react';

const MAX_SLOTS = 8;

export default function CrnInput({ courses, schedule }) {
  const [slots, setSlots]       = useState(Array(MAX_SLOTS).fill(''));
  const [results, setResults]   = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const inputRefs = useRef([]);

  const setSlot = (i, val) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setSlots((prev) => { const n = [...prev]; n[i] = clean; return n; });
    if (submitted) setSubmitted(false);
  };

  const handleKeyDown = (e, i) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const next = inputRefs.current[i + 1];
      if (next) next.focus();
      else handleAdd();
    }
    if (e.key === 'Backspace' && !slots[i] && i > 0) {
      inputRefs.current[i - 1]?.focus();
    }
  };

  const handleAdd = useCallback(() => {
    const filled = slots.map((s) => s.trim()).filter(Boolean);
    if (!filled.length) return;

    const res = filled.map((crn) => ({
      crn,
      course: courses.find((c) => c.id === crn) || null,
    }));

    setResults(res);
    setSubmitted(true);
    res.forEach(({ course }) => { if (course) schedule.add(course); });
  }, [slots, courses, schedule]);

  const handleClear = () => {
    setSlots(Array(MAX_SLOTS).fill(''));
    setResults([]);
    setSubmitted(false);
    inputRefs.current[0]?.focus();
  };

  const filledCount  = slots.filter((s) => s.trim()).length;
  const foundCount   = results.filter((r) => r.course).length;
  const notFoundCount = results.filter((r) => !r.course).length;

  return (
    <div className="p-3 border-b" style={{ borderColor: 'var(--border)' }}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
          Quick Add by CRN
        </p>
        {filledCount > 0 && (
          <button onClick={handleClear} className="text-xs" style={{ color: 'var(--text-faint)' }}>
            Clear
          </button>
        )}
      </div>

      {/* 2-column × 4-row grid */}
      <div className="grid grid-cols-2 gap-1.5 mb-2">
        {slots.map((val, i) => {
          const res = submitted ? results.find((r) => r.crn === val && val) : null;
          const borderColor = res
            ? res.course ? '#10b981' : '#ef4444'
            : val ? 'var(--primary)' : 'var(--border)';
          const bg = res
            ? res.course ? '#10b98112' : '#ef444412'
            : 'var(--bg-input)';

          return (
            <div key={i} className="relative flex items-center">
              {/* Slot number badge */}
              <span
                className="absolute left-2 text-xs select-none pointer-events-none"
                style={{ color: 'var(--text-faint)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 10 }}
              >
                {i + 1}
              </span>
              <input
                ref={(el) => (inputRefs.current[i] = el)}
                type="text"
                inputMode="numeric"
                value={val}
                onChange={(e) => setSlot(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, i)}
                placeholder="CRN"
                className="w-full pl-6 pr-2 py-2 rounded-lg border outline-none transition-all text-center"
                style={{
                  background: bg,
                  borderColor,
                  color: 'var(--text)',
                  fontSize: 12,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                }}
              />
              {/* Status icon */}
              {res && (
                <span
                  className="absolute right-2 text-xs pointer-events-none"
                  style={{ color: res.course ? '#10b981' : '#ef4444' }}
                >
                  {res.course ? '✓' : '✗'}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Add button */}
      <button
        onClick={handleAdd}
        disabled={!filledCount}
        className="w-full py-2 rounded-lg text-xs font-semibold transition-all disabled:opacity-40"
        style={{ background: 'var(--primary)', color: 'var(--primary-fg)' }}
        onMouseEnter={(e) => { if (filledCount) e.currentTarget.style.background = 'var(--primary-hover)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--primary)'; }}
      >
        Add {filledCount > 0 ? `${filledCount} CRN${filledCount !== 1 ? 's' : ''}` : 'CRNs'}
      </button>

      {/* Result summary */}
      {submitted && results.length > 0 && (
        <div className="mt-2 space-y-1">
          <div className="flex items-center gap-3 text-xs">
            {foundCount > 0 && <span style={{ color: '#10b981' }}>✓ {foundCount} added</span>}
            {notFoundCount > 0 && <span style={{ color: '#ef4444' }}>✗ {notFoundCount} not found</span>}
          </div>
          {results.filter((r) => !r.course).map(({ crn }) => (
            <div key={crn} className="flex items-center gap-2 px-2 py-1 rounded-lg" style={{ background: '#ef444412' }}>
              <span className="text-xs font-bold" style={{ color: '#ef4444', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>{crn}</span>
              <span className="text-xs" style={{ color: '#ef4444' }}>not found</span>
            </div>
          ))}
          {results.filter((r) => r.course).map(({ crn, course }) => (
            <div key={crn} className="flex items-center gap-2 px-2 py-1 rounded-lg" style={{ background: '#10b98112' }}>
              <span className="text-xs font-bold" style={{ color: '#10b981', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>{crn}</span>
              <span className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{course.code} — {course.title}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
