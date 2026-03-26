// src/App.jsx
import { useState } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import ScheduleGrid from './components/ScheduleGrid';
import ListView from './components/ListView';
import { useSchedule } from './hooks/useSchedule';
import { useEvents } from './hooks/useEvents';
import { useSemester } from './hooks/useSemester';

export default function App() {
  const semesterHook = useSemester();
  const schedule = useSchedule(semesterHook.courses);
  const eventsHook = useEvents();
  const [view, setView] = useState('grid'); // 'grid' | 'list'

  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
      <Navbar schedule={schedule} semesterHook={semesterHook} />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          courses={semesterHook.courses}
          loading={semesterHook.loadingCourses}
          schedule={schedule}
          eventsHook={eventsHook}
        />

        <main className="flex-1 overflow-hidden flex flex-col">
          {/* View toggle bar */}
          <div
            className="flex items-center justify-end px-4 py-2 border-b shrink-0"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            <div
              className="flex items-center gap-0.5 p-0.5 rounded-lg border"
              style={{ borderColor: 'var(--border)', background: 'var(--bg-hover)' }}
            >
              <ViewBtn active={view === 'grid'} onClick={() => setView('grid')} title="Calendar view">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>Calendar</span>
              </ViewBtn>
              <ViewBtn active={view === 'list'} onClick={() => setView('list')} title="List view">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
                <span>List</span>
              </ViewBtn>
            </div>
          </div>

          {view === 'grid'
            ? <ScheduleGrid schedule={schedule} events={eventsHook.events} eventsHook={eventsHook} />
            : <ListView schedule={schedule} events={eventsHook.events} />
          }
        </main>
      </div>
    </div>
  );
}

function ViewBtn({ active, onClick, title, children }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all"
      style={{
        background: active ? 'var(--bg-card)' : 'transparent',
        color: active ? 'var(--text)' : 'var(--text-muted)',
        boxShadow: active ? 'var(--shadow)' : 'none',
      }}
    >
      {children}
    </button>
  );
}
