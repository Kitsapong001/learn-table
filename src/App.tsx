import React, { useState } from 'react';
import {
  CalendarClock,
  ClipboardList,
  Database,
  LayoutDashboard,
  Printer,
  Sparkles,
} from 'lucide-react';
import { AssignmentsView } from './components/AssignmentsView';
import { DashboardView } from './components/DashboardView';
import { MasterDataView } from './components/MasterDataView';
import { PrintView } from './components/PrintView';
import { TimetableGridView } from './components/TimetableGridView';
import { createBalancedAssignmentsForAllTeachers } from './data/seedData';
import { useAppDatabase } from './hooks/useAppDatabase';
import { generateTimetable } from './solver/scheduler';
import type { ScheduleEntry } from './types/timetable';

type NavTab = 'dashboard' | 'master' | 'assignments' | 'timetable' | 'print';

const NAV_ITEMS: {
  key: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'dashboard', label: 'แดชบอร์ด & จัดตาราง', icon: LayoutDashboard },
  { key: 'master', label: 'ข้อมูลพื้นฐาน (CRUD)', icon: Database },
  { key: 'assignments', label: 'มอบหมายการสอน', icon: ClipboardList },
  { key: 'timetable', label: 'ตารางสอน & แก้ไข', icon: CalendarClock },
  { key: 'print', label: 'พิมพ์ตารางสอน', icon: Printer },
];

export function App() {
  const {
    db,
    storageMode,
    statusMessage,
    isLoading,
    isSyncing,
    syncToFirestore,
    resetToSeed,
    replaceDatabase,
    saveInstitution,
    saveSolverConfig,
    saveTimetable,
    setActiveSemester,
    upsertTeacher,
    deleteTeacher,
    upsertSubject,
    deleteSubject,
    upsertGroup,
    deleteGroup,
    upsertRoom,
    deleteRoom,
    upsertDepartment,
    deleteDepartment,
    upsertSemester,
    deleteSemester,
    upsertAssignment,
    deleteAssignment,
  } = useAppDatabase();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');

  const activeSemester =
    db.semesters.find((s) => s.isActive) ?? db.semesters[0];
  const semesterId = activeSemester?.id ?? 'sem-2-2569';

  const handleAutoGenerate = async (preserveLocked = false) => {
    const snapshot = generateTimetable(db, {
      semesterId,
      preserveLocked,
      existingEntries: db.timetable?.entries ?? [],
    });
    await saveTimetable(snapshot, semesterId);
    setActiveTab('timetable');
  };

  const handleUpdateEntries = async (nextEntries: ScheduleEntry[]) => {
    const current = db.timetable ?? {
      id: `tt-${semesterId}`,
      semesterId,
      entries: [],
      warnings: [],
      score: 0,
      generatedAt: new Date().toISOString(),
    };
    await saveTimetable(
      {
        ...current,
        entries: nextEntries,
        generatedAt: new Date().toISOString(),
      },
      semesterId,
    );
  };

  const handleBalanceSampleLoads = async () => {
    const balanced = createBalancedAssignmentsForAllTeachers(db, semesterId);
    await replaceDatabase({
      ...db,
      assignments: balanced,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navigation */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                ระบบจัดตารางสอนอัตโนมัติ — {db.institution.name}
              </h1>
              <p className="text-xs text-slate-500">
                {db.departments[0]?.name ?? 'แผนกวิชา'} | ภาคเรียน{' '}
                {activeSemester ? `${activeSemester.term}/${activeSemester.year}` : '-'}
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6">
        {isLoading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            กำลังโหลดข้อมูลและตรวจสอบการเชื่อมต่อ Firebase...
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView
                db={db}
                semesterId={semesterId}
                storageMode={storageMode}
                statusMessage={statusMessage}
                isSyncing={isSyncing}
                onSyncFirestore={syncToFirestore}
                onSaveConfig={saveSolverConfig}
                onAutoGenerate={() => handleAutoGenerate(false)}
                onBalanceSampleLoads={handleBalanceSampleLoads}
                onResetSeed={resetToSeed}
                onReplaceDb={replaceDatabase}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'master' && (
              <MasterDataView
                db={db}
                actions={{
                  upsertTeacher,
                  deleteTeacher,
                  upsertSubject,
                  deleteSubject,
                  upsertGroup,
                  deleteGroup,
                  upsertRoom,
                  deleteRoom,
                  upsertDepartment,
                  deleteDepartment,
                  upsertSemester,
                  deleteSemester,
                  setActiveSemester,
                  saveInstitution,
                }}
              />
            )}

            {activeTab === 'assignments' && (
              <AssignmentsView
                db={db}
                semesterId={semesterId}
                onUpsert={upsertAssignment}
                onDelete={deleteAssignment}
              />
            )}

            {activeTab === 'timetable' && (
              <TimetableGridView
                db={db}
                semesterId={semesterId}
                timetable={db.timetable}
                flagCeremonyTime={db.institution.flagCeremonyTime}
                onUpdateEntries={handleUpdateEntries}
                onAutoGenerate={handleAutoGenerate}
              />
            )}

            {activeTab === 'print' && (
              <PrintView
                db={db}
                semesterId={semesterId}
                timetable={db.timetable}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
