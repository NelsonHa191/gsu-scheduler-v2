// src/components/Navbar.jsx
import { useState, useRef, useEffect } from 'react';
import { exportToICal } from '../utils/exportIcal';
import { copyShareLink } from '../utils/shareLink';
import { useTheme } from '../hooks/useTheme';

export default function Navbar({ schedule, semesterHook }) {
  const { isDark, toggle } = useTheme();
  const [copied, setCopied] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [confirmSem, setConfirmSem] = useState(null); // index to switch to
  const dropdownRef = useRef(null);

  const { activeSemester, semesters, activeIndex, canGoPrev, canGoNext, goPrev, goNext, goTo } = semesterHook;

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleShare = async () => {
    await copyShareLink(schedule.selected.map((c) => c.id));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExport = () => {
    if (!schedule.selected.length) return;
    exportToICal(schedule.selected, activeSemester?.label ?? 'Schedule');
  };

  // Semester switch — confirm if schedule has courses
  const requestSwitch = (index) => {
    setDropdownOpen(false);
    if (index === activeIndex) return;
    if (schedule.selected.length > 0) {
      setConfirmSem(index);
    } else {
      goTo(index);
    }
  };

  const confirmSwitch = () => {
    schedule.clear();
    goTo(confirmSem);
    setConfirmSem(null);
  };

  const handleArrow = (direction) => {
    const targetIndex = direction === 'prev' ? activeIndex + 1 : activeIndex - 1;
    if (schedule.selected.length > 0) {
      setConfirmSem(targetIndex);
    } else {
      direction === 'prev' ? goPrev() : goNext();
    }
  };

  return (
    <>
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 border-b shrink-0"
        style={{
          height: 64,
          background: 'var(--bg-card)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow)',
        }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--primary)' }}
          >
            <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
              <path d="M12 3L2 8l10 5 10-5-10-5z" fill="white" fillOpacity="0.95" />
              <path d="M2 8v6" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
              <path
                d="M6 10.5v4.5c0 1.657 2.686 3 6 3s6-1.343 6-3V10.5"
                stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="flex flex-col leading-none gap-0.5">
            <span className="font-display font-bold tracking-tight" style={{ color: 'var(--text)', fontSize: 15 }}>
              gsuscheduler.io
            </span>
            <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
              {activeSemester?.label ?? '—'}
            </span>
          </div>
        </div>

        {/* Center — semester switcher + credits */}
        <div className="hidden sm:flex items-center gap-3">

          {/* Semester switcher */}
          <div className="flex items-center gap-1" ref={dropdownRef}>
            {/* Prev arrow */}
            <ArrowBtn
              onClick={() => handleArrow('prev')}
              disabled={!canGoPrev}
              title="Previous semester"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </ArrowBtn>

            {/* Semester label + dropdown trigger */}
            <div className="relative">
              <button
                onClick={() => setDropdownOpen((o) => !o)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all text-sm font-semibold"
                style={{
                  borderColor: dropdownOpen ? 'var(--primary)' : 'var(--border)',
                  color: 'var(--text)',
                  background: dropdownOpen ? 'var(--bg-hover)' : 'transparent',
                  minWidth: 130,
                  justifyContent: 'center',
                }}
              >
                <span>{activeSemester?.label ?? 'Select semester'}</span>
                <svg
                  className="w-3 h-3 transition-transform"
                  style={{ color: 'var(--text-faint)', transform: dropdownOpen ? 'rotate(180deg)' : 'none' }}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Dropdown */}
              {dropdownOpen && (
                <div
                  className="absolute top-full left-1/2 mt-1.5 rounded-xl border overflow-hidden z-50 slide-up"
                  style={{
                    background: 'var(--bg-card)',
                    borderColor: 'var(--border)',
                    boxShadow: 'var(--shadow-md)',
                    minWidth: 170,
                    transform: 'translateX(-50%)',
                  }}
                >
                  {semesters.length === 0 ? (
                    <div className="px-4 py-3 text-xs" style={{ color: 'var(--text-faint)' }}>No semesters found</div>
                  ) : (
                    semesters.map((sem, i) => (
                      <button
                        key={sem.id}
                        onClick={() => requestSwitch(i)}
                        className="w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors text-left"
                        style={{
                          background: i === activeIndex ? 'var(--bg-hover)' : 'transparent',
                          color: i === activeIndex ? 'var(--primary)' : 'var(--text)',
                          fontWeight: i === activeIndex ? 600 : 400,
                        }}
                        onMouseEnter={(e) => { if (i !== activeIndex) e.currentTarget.style.background = 'var(--bg-hover)'; }}
                        onMouseLeave={(e) => { if (i !== activeIndex) e.currentTarget.style.background = 'transparent'; }}
                      >
                        <span>{sem.label}</span>
                        {i === activeIndex && (
                          <svg className="w-3.5 h-3.5" style={{ color: 'var(--primary)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Next arrow */}
            <ArrowBtn
              onClick={() => handleArrow('next')}
              disabled={!canGoNext}
              title="Next semester"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </ArrowBtn>
          </div>

          {/* Credits pill */}
          <div
            className="flex items-center gap-2 px-4 py-1.5 rounded-full border"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            <span style={{ color: 'var(--primary)', fontFamily: 'JetBrains Mono, monospace', fontSize: 13, fontWeight: 600 }}>
              {schedule.totalCredits}
            </span>
            <span style={{ fontSize: 13 }}>credit{schedule.totalCredits !== 1 ? 's' : ''}</span>
            <span style={{ color: 'var(--border-strong)', fontSize: 13 }}>·</span>
            <span style={{ fontSize: 13 }}>{schedule.selected.length} course{schedule.selected.length !== 1 ? 's' : ''}</span>
          </div>

          {schedule.conflicts.size > 0 && (
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{ background: '#ef444418', color: '#ef4444', border: '1px solid #ef444430' }}
            >
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              {Math.max(1, Math.floor(schedule.conflicts.size / 2))} conflict{schedule.conflicts.size > 2 ? 's' : ''}
            </div>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1">
          <NavBtn onClick={handleShare} title={copied ? 'Link copied!' : 'Copy share link'} disabled={!schedule.selected.length}>
            {copied ? (
              <svg className="w-4 h-4" style={{ color: '#10b981' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
            )}
          </NavBtn>

          <NavBtn onClick={handleExport} title="Export to .ics calendar" disabled={!schedule.selected.length}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </NavBtn>

          <div className="w-px mx-1 shrink-0" style={{ height: 20, background: 'var(--border)' }} />

          <NavBtn onClick={toggle} title="Toggle theme">
            {isDark ? (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </NavBtn>
        </div>
      </header>

      {/* Confirm dialog */}
      {confirmSem !== null && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 fade-in"
          style={{ background: 'rgba(0,0,0,0.5)' }}
        >
          <div
            className="rounded-2xl border p-6 w-full max-w-sm slide-up"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-md)' }}
          >
            <div className="flex items-start gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: '#f59e0b20' }}>
                <svg className="w-5 h-5" style={{ color: '#f59e0b' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>
                  Switch to {semesters[confirmSem]?.label}?
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Your current schedule has {schedule.selected.length} course{schedule.selected.length !== 1 ? 's' : ''}. Switching semesters will clear it and start fresh.
                </p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmSem(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium border transition-colors"
                style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                Cancel
              </button>
              <button
                onClick={confirmSwitch}
                className="px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
                style={{ background: 'var(--primary)', color: 'var(--primary-fg)' }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'var(--primary-hover)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'var(--primary)'}
              >
                Switch & clear
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function NavBtn({ children, onClick, title, disabled }) {
  return (
    <button
      onClick={onClick}
      title={title}
      disabled={disabled}
      className="w-9 h-9 rounded-lg flex items-center justify-center transition-all duration-100 disabled:opacity-35"
      style={{ color: 'var(--text-muted)' }}
      onMouseEnter={(e) => { if (!disabled) { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text)'; } }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
    >
      {children}
    </button>
  );
}

function ArrowBtn({ children, onClick, disabled, title }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="w-7 h-7 rounded-lg flex items-center justify-center border transition-all disabled:opacity-30"
      style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
      onMouseEnter={(e) => { if (!disabled) { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text)'; } }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
    >
      {children}
    </button>
  );
}
