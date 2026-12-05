import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Move,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { DAYS_OF_WEEK, PERIODS } from '../data/constants';
import { getCoveredPeriods, validateTimetable } from '../solver/validator';
import type { AppDatabase, DayOfWeek, ScheduleEntry, TimetableSnapshot } from '../types/timetable';

type ViewMode = 'teacher' | 'group' | 'room';

interface TimetableGridViewProps {
  db: AppDatabase;
  semesterId: string;
  timetable: TimetableSnapshot | null;
  flagCeremonyTime: string;
  onUpdateEntries: (nextEntries: ScheduleEntry[]) => Promise<void>;
  onAutoGenerate: (preserveLocked: boolean) => void;
}

export const TimetableGridView: React.FC<TimetableGridViewProps> = ({
  db,
  semesterId,
  timetable,
  flagCeremonyTime,
  onUpdateEntries,
  onAutoGenerate,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('teacher');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    () => db.teachers[0]?.id ?? '',
  );
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    () => db.studentGroups[0]?.id ?? '',
  );
  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    () => db.rooms[0]?.id ?? '',
  );
  const [movingEntryId, setMovingEntryId] = useState<string | null>(null);
  const [draggedEntryId, setDraggedEntryId] = useState<string | null>(null);

  const entries = useMemo(() => timetable?.entries ?? [], [timetable]);
  const validation = useMemo(
    () => validateTimetable(db, entries, semesterId),
    [db, entries, semesterId],
  );

  const teacherMap = useMemo(() => new Map(db.teachers.map((t) => [t.id, t])), [db.teachers]);
  const groupMap = useMemo(() => new Map(db.studentGroups.map((g) => [g.id, g])), [db.studentGroups]);
  const roomMap = useMemo(() => new Map(db.rooms.map((r) => [r.id, r])), [db.rooms]);

  const activeEntityId =
    viewMode === 'teacher'
      ? selectedTeacherId
      : viewMode === 'group'
        ? selectedGroupId
        : selectedRoomId;

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (viewMode === 'teacher') return e.teacherIds.includes(activeEntityId);
      if (viewMode === 'group') return e.groupIds.includes(activeEntityId);
      return e.roomId === activeEntityId;
    });
  }, [entries, viewMode, activeEntityId]);

  const activeTeacher = viewMode === 'teacher' ? teacherMap.get(activeEntityId) : undefined;

  const handleToggleLock = async (entryId: string) => {
    const next = entries.map((e) =>
      e.id === entryId ? { ...e, isLocked: !e.isLocked } : e,
    );
    await onUpdateEntries(next);
  };

  const handleMoveEntry = async (entryId: string, targetDay: DayOfWeek, targetPeriod: number) => {
    const target = entries.find((e) => e.id === entryId);
    if (!target) return;
    if (targetPeriod < 1 || targetPeriod + target.duration - 1 > 11) return;

    const next = entries.map((e) =>
      e.id === entryId ? { ...e, day: targetDay, period: targetPeriod } : e,
    );
    setMovingEntryId(null);
    setDraggedEntryId(null);
    await onUpdateEntries(next);
  };

  const handleChangeRoom = async (entryId: string, newRoomId: string) => {
    const next = entries.map((e) =>
      e.id === entryId ? { ...e, roomId: newRoomId || undefined } : e,
    );
    await onUpdateEntries(next);
  };

  if (!timetable || entries.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <Sparkles className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
        <h3 className="text-lg font-bold text-slate-900">ยังไม่มีข้อมูลตารางสอนในภาคเรียนนี้</h3>
        <p className="mt-1 text-sm text-slate-500">
          กดปุ่มด้านล่างเพื่อให้ระบบคำนวณและจัดตารางสอนอัตโนมัติตามเงื่อนไขที่กำหนด
        </p>
        <button
          onClick={() => onAutoGenerate(false)}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Sparkles className="h-4 w-4" />
          จัดตารางสอนอัตโนมัติ
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            {(
              [
                ['teacher', 'รายครูผู้สอน'],
                ['group', 'รายกลุ่มเรียน'],
                ['room', 'รายห้องเรียน'],
              ] as [ViewMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => {
                  setViewMode(mode);
                  setMovingEntryId(null);
                }}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  viewMode === mode
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {viewMode === 'teacher' && (
            <select
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
            >
              {db.teachers.map((t) => {
                const load = validation.teacherLoads.find((l) => l.teacherId === t.id);
                return (
                  <option key={t.id} value={t.id}>
                    {t.name} ({load?.teachingHours ?? 0} คาบ)
                  </option>
                );
              })}
            </select>
          )}

          {viewMode === 'group' && (
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
            >
              {db.studentGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.shortName} — {g.name}
                </option>
              ))}
            </select>
          )}

          {viewMode === 'room' && (
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
            >
              {db.rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onAutoGenerate(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
          >
            <Sparkles className="h-4 w-4" />
            จัดใหม่ (คงคาบที่ล็อก)
          </button>
          <button
            onClick={() => onAutoGenerate(false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Sparkles className="h-4 w-4" />
            จัดใหม่ทั้งหมด
          </button>
        </div>
      </div>

      {/* Validation Banner */}
      <div
        className={`rounded-xl border p-3.5 text-sm ${
          validation.isValid
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-rose-200 bg-rose-50 text-rose-900'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {validation.isValid ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          )}
          <div className="space-y-1">
            <div className="font-semibold">
              {validation.isValid
                ? 'ตารางสอนผ่าน Hard Constraints ทั้งหมดแล้ว'
                : `พบข้อผิดพลาด Hard Constraint ${validation.hardErrors.length} รายการ`}
            </div>
            {validation.hardErrors.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-rose-800">
                {validation.hardErrors.slice(0, 6).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
                {validation.hardErrors.length > 6 && (
                  <li>และอีก {validation.hardErrors.length - 6} รายการ...</li>
                )}
              </ul>
            )}
            {validation.softWarnings.length > 0 && (
              <div className="pt-1 text-xs text-amber-800">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Soft Constraints ({validation.softWarnings.length}):
                </span>{' '}
                {validation.softWarnings.slice(0, 3).join(' | ')}
              </div>
            )}
          </div>
        </div>
      </div>

      {movingEntryId && (
        <div className="flex items-center justify-between rounded-lg border border-indigo-300 bg-indigo-50 px-4 py-2 text-sm text-indigo-900">
          <span>
            โหมดย้ายคาบ: คลิกช่องคาบว่างปลายทางในตารางเพื่อย้ายคาบสอนที่เลือก (หรือกด Esc/ยกเลิก)
          </span>
          <button
            onClick={() => setMovingEntryId(null)}
            className="rounded bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 shadow-sm"
          >
            ยกเลิกการย้าย
          </button>
        </div>
      )}

      {/* Interactive Grid */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[980px] border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-700">
              <th className="w-24 border border-slate-200 px-2 py-2.5 text-left font-semibold">
                วัน / เวลา
              </th>
              <th className="w-16 border border-slate-200 bg-slate-50 px-1 py-2 text-center font-medium">
                <div className="text-[10px] text-slate-500">{flagCeremonyTime}</div>
                <div>หน้าเสาธง</div>
              </th>
              {PERIODS.map((p) => (
                <th
                  key={p.period}
                  className={`border border-slate-200 px-1.5 py-2 text-center ${
                    p.isLunchOption ? 'bg-amber-50/70' : ''
                  }`}
                >
                  <div className="font-bold text-slate-900">{p.period}</div>
                  <div className="text-[10px] font-normal text-slate-500">
                    {p.startTime}-{p.endTime}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS_OF_WEEK.map((dayInfo, dayIdx) => {
              // Build period cell map for this row
              const startMap = new Map<number, ScheduleEntry[]>();
              const coveredByPrior = new Set<number>();

              for (const entry of filteredEntries) {
                if (entry.day !== dayInfo.key) continue;
                const list = startMap.get(entry.period) ?? [];
                list.push(entry);
                startMap.set(entry.period, list);
                for (const p of getCoveredPeriods(entry)) {
                  if (p !== entry.period) coveredByPrior.add(p);
                }
              }

              return (
                <tr key={dayInfo.key} className="align-top">
                  <td className="border border-slate-200 bg-slate-50 px-2.5 py-3 font-semibold text-slate-800">
                    {dayInfo.label}
                  </td>
                  {dayIdx === 0 && (
                    <td
                      rowSpan={5}
                      className="border border-slate-200 bg-slate-50/60 px-1 py-4 text-center align-middle text-[11px] font-medium text-slate-500"
                    >
                      <div className="[writing-mode:vertical-rl] mx-auto rotate-180">
                        กิจกรรมหน้าเสาธง
                      </div>
                    </td>
                  )}
                  {PERIODS.map((p) => {
                    if (coveredByPrior.has(p.period)) {
                      return null;
                    }

                    const slotEntries = startMap.get(p.period) ?? [];
                    const primary = slotEntries[0];
                    const colSpan = primary ? primary.duration : 1;

                    // If multiple conflicting entries start at same slot, show stacked
                    if (primary) {
                      const hasHardErr = slotEntries.some(
                        (e) => (validation.entryErrors[e.id]?.length ?? 0) > 0,
                      );
                      const bgClass =
                        hasHardErr
                          ? 'bg-rose-100 border-rose-400 text-rose-950'
                          : primary.entryType === 'activity'
                            ? 'bg-teal-100 border-teal-300 text-teal-950'
                            : primary.entryType === 'homeroom'
                              ? 'bg-emerald-100 border-emerald-300 text-emerald-950'
                              : primary.softViolations?.length
                                ? 'bg-amber-100 border-amber-300 text-amber-950'
                                : 'bg-indigo-50 border-indigo-200 text-slate-900';

                      return (
                        <td
                          key={p.period}
                          colSpan={colSpan}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (draggedEntryId && draggedEntryId !== primary.id) {
                              void handleMoveEntry(draggedEntryId, dayInfo.key, p.period);
                            }
                          }}
                          className="border border-slate-200 p-1"
                        >
                          <div className="space-y-1">
                            {slotEntries.map((entry) => {
                              const tNames = entry.teacherIds
                                .map((id) => teacherMap.get(id)?.nickname || teacherMap.get(id)?.name)
                                .filter(Boolean)
                                .join(', ');
                              const gNames =
                                entry.entryType === 'activity'
                                  ? 'ทุกกลุ่มเรียน'
                                  : entry.groupIds
                                      .map((id) => groupMap.get(id)?.shortName ?? id)
                                      .join(', ');
                              const roomCode = entry.roomId
                                ? roomMap.get(entry.roomId)?.code
                                : undefined;
                              const isSelectedForMove = movingEntryId === entry.id;
                              const errList = validation.entryErrors[entry.id] ?? [];

                              return (
                                <div
                                  key={entry.id}
                                  draggable={entry.entryType !== 'activity'}
                                  onDragStart={() => setDraggedEntryId(entry.id)}
                                  onDragEnd={() => setDraggedEntryId(null)}
                                  className={`group relative rounded-lg border p-2 transition ${bgClass} ${
                                    isSelectedForMove ? 'ring-2 ring-indigo-600' : ''
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="font-mono text-[11px] font-bold">
                                      {entry.subjectCode}
                                    </span>
                                    {entry.entryType !== 'activity' && (
                                      <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setMovingEntryId(
                                              isSelectedForMove ? null : entry.id,
                                            )
                                          }
                                          title="ย้ายคาบ"
                                          className="rounded p-0.5 hover:bg-white/70"
                                        >
                                          <Move className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleToggleLock(entry.id)}
                                          title={entry.isLocked ? 'ปลดล็อกคาบ' : 'ล็อกคาบนี้'}
                                          className="rounded p-0.5 hover:bg-white/70"
                                        >
                                          {entry.isLocked ? (
                                            <Lock className="h-3.5 w-3.5 text-indigo-700" />
                                          ) : (
                                            <Unlock className="h-3.5 w-3.5" />
                                          )}
                                        </button>
                                      </div>
                                    )}
                                  </div>

                                  <div className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-tight">
                                    {entry.subjectName}
                                  </div>

                                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-slate-600">
                                    <span className="rounded bg-white/80 px-1 py-0.5 font-medium">
                                      {gNames}
                                    </span>
                                    {viewMode !== 'teacher' && tNames && (
                                      <span className="truncate">{tNames}</span>
                                    )}
                                  </div>

                                  {entry.entryType === 'teaching' && (
                                    <div className="mt-1">
                                      <select
                                        value={entry.roomId ?? ''}
                                        onChange={(e) =>
                                          handleChangeRoom(entry.id, e.target.value)
                                        }
                                        className="w-full rounded border border-slate-300/80 bg-white/80 px-1 py-0.5 text-[10px]"
                                      >
                                        <option value="">ไม่ระบุห้อง</option>
                                        {db.rooms.map((r) => (
                                          <option key={r.id} value={r.id}>
                                            ห้อง {r.code}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}

                                  {roomCode && entry.entryType !== 'teaching' && (
                                    <div className="mt-0.5 text-[10px] text-slate-600">
                                      {roomCode}
                                    </div>
                                  )}

                                  {errList.length > 0 && (
                                    <div className="mt-1 text-[10px] font-bold text-rose-700">
                                      ! {errList[0]}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </td>
                      );
                    }

                    // Empty cell
                    const isWedActSlot =
                      dayInfo.key === 'wed' && (p.period === 8 || p.period === 9);
                    const isTeacherUnavailable =
                      activeTeacher?.unavailableSlots.some(
                        (u) => u.day === dayInfo.key && u.period === p.period,
                      ) ?? false;

                    return (
                      <td
                        key={p.period}
                        onDragOver={(e) => {
                          if (!isWedActSlot) e.preventDefault();
                        }}
                        onDrop={() => {
                          if (!isWedActSlot && draggedEntryId) {
                            void handleMoveEntry(draggedEntryId, dayInfo.key, p.period);
                          }
                        }}
                        onClick={() => {
                          if (!isWedActSlot && movingEntryId) {
                            void handleMoveEntry(movingEntryId, dayInfo.key, p.period);
                          }
                        }}
                        className={`h-20 border border-slate-200 p-1 text-center align-middle transition ${
                          isWedActSlot
                            ? 'bg-teal-50/60 text-teal-700'
                            : movingEntryId
                              ? 'cursor-pointer bg-indigo-50/40 hover:bg-indigo-100'
                              : isTeacherUnavailable
                                ? 'bg-amber-50/80'
                                : p.isLunchOption
                                  ? 'bg-slate-50/60'
                                  : 'bg-white'
                        }`}
                      >
                        {isWedActSlot ? (
                          <span className="text-[10px] font-semibold">สงวนกิจกรรม</span>
                        ) : isTeacherUnavailable ? (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                            งดสอน
                          </span>
                        ) : p.isLunchOption && viewMode === 'group' ? (
                          <span className="text-[10px] text-slate-400">พัก/ว่าง</span>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
