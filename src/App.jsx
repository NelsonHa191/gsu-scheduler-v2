// src/App.jsx
import { lazy, Suspense, useMemo, useState } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import ScheduleGrid from './components/ScheduleGrid';
import ListView from './components/ListView';
import { ToastProvider } from './components/Toast';
import { useSchedule } from './hooks/useSchedule';
import { useEvents } from './hooks/useEvents';
import { useSemester } from './hooks/useSemester';
import { findConflicts } from './utils/conflicts';

const MapView = lazy(() => import('./components/MapView'));

export default function App() {
  const semesterHook = useSemester();
  const base = useSchedule(semesterHook.courses);
  const eventsHook = useEvents();
  const [view, setView] = useState('grid'); // 'grid' | 'list' | 'map'

  // One conflict pass over classes, labs and personal events.
  const conflicts = useMemo(() => {
    const result = findConflicts(base.selected, eventsHook.events);
    const withMap = new Map();
    for (const { a, b } of result.pairs) {
      if (!withMap.has(a.ownerId)) withMap.set(a.ownerId, new Set());
      if (!withMap.has(b.ownerId)) withMap.set(b.ownerId, new Set());
      withMap.get(a.ownerId).add(b.label);
      withMap.get(b.ownerId).add(a.label);
    }
    for (const [k, v] of withMap) withMap.set(k, [...v]);
    return { ...result, withMap };
  }, [base.selected, eventsHook.events]);

  // Components read schedule.conflicts as a Set of ids + conflictWith(id) for names.
  const schedule = useMemo(() => ({
    ...base,
    conflicts: conflicts.ids,
    conflictWith: (id) => conflicts.withMap.get(id) || [],
    conflictCount: new Set(conflicts.pairs.map((p) => [p.a.ownerId, p.b.ownerId].sort().join('|'))).size,
  }), [base, conflicts]);

  return (
    <ToastProvider>
      <div className="flex flex-col h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
        <Navbar schedule={schedule} semesterHook={semesterHook} events={eventsHook.events} />

        <div className="flex flex-1 min-h-0">
          <Sidebar
            courses={semesterHook.courses}
            loading={semesterHook.loadingCourses}
            schedule={schedule}
            eventsHook={eventsHook}
          />

          <main className="flex-1 min-w-0 flex flex-col">
            <div className="view-bar">
              <div className="segmented">
                <button data-active={view === 'grid' || undefined} onClick={() => setView('grid')}>Week</button>
                <button data-active={view === 'list' || undefined} onClick={() => setView('list')}>List</button>
                <button data-active={view === 'map' || undefined} onClick={() => setView('map')}>Map <span className="beta">Beta</span></button>
              </div>
            </div>

            {view === 'map' ? (
              <Suspense fallback={<div className="flex-1 grid place-items-center hint">Loading map…</div>}>
                <MapView schedule={schedule} />
              </Suspense>
            ) : view === 'grid' ? (
              <ScheduleGrid
                courses={schedule.selected}
                events={eventsHook.events}
                eventsHook={eventsHook}
                conflicts={conflicts}
                colorOverrides={schedule.colorOverrides}
                onSetColor={schedule.setColor}
                onResetColor={schedule.resetColor}
                onRemoveCourse={schedule.remove}
              />
            ) : (
              <ListView schedule={schedule} events={eventsHook.events} />
            )}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
