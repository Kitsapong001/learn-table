import React, { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { DAYS_OF_WEEK, PERIODS } from '../data/constants';
import { getCoveredPeriods } from '../solver/validator';
import type { AppDatabase, ScheduleEntry, Teacher, TimetableSnapshot } from '../types/timetable';

interface PrintViewProps {
  db: AppDatabase;
  semesterId: string;
  timetable: TimetableSnapshot | null;
}

export const PrintView: React.FC<PrintViewProps> = ({ db, semesterId, timetable }) => {
  const [printAll, setPrintAll] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState(db.teachers[0]?.id ?? '');

  const semester = db.semesters.find((s) => s.id === semesterId);
  const department = db.departments[0];
  const entries = timetable?.entries ?? [];

  const targetTeachers = useMemo(
    () =>
      printAll
        ? db.teachers
        : db.teachers.filter((t) => t.id === selectedTeacherId),
    [db.teachers, printAll, selectedTeacherId],
  );

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-bold text-slate-900">พิมพ์ตารางสอน (แบบฟอร์มวิทยาลัย)</h2>
          <label className="flex cursor-pointer items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={printAll}
              onChange={(e) => setPrintAll(e.target.checked)}
            />
            <span>พิมพ์ครูทุกคน ({db.teachers.length} หน้า)</span>
          </label>
          {!printAll && (
            <select
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              {db.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Printer className="h-4 w-4" />
          พิมพ์ / บันทึกเป็น PDF
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          กรุณาจัดตารางสอนก่อนใช้งานหน้าพิมพ์เอกสาร
        </div>
      ) : (
        <div className="space-y-8">
          {targetTeachers.map((teacher, idx) => (
            <TeacherPrintableSheet
              key={teacher.id}
              db={db}
              teacher={teacher}
              entries={entries}
              semesterLabel={semester ? `${semester.term}/${semester.year}` : '-'}
              departmentName={department?.name ?? '-'}
              breakAfter={idx < targetTeachers.length - 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const TeacherPrintableSheet: React.FC<{
  db: AppDatabase;
  teacher: Teacher;
  entries: ScheduleEntry[];
  semesterLabel: string;
  departmentName: string;
  breakAfter: boolean;
}> = ({ db, teacher, entries, semesterLabel, departmentName, breakAfter }) => {
  const teacherEntries = useMemo(
    () =>
      entries.filter(
        (e) =>
          e.teacherIds.includes(teacher.id) ||
          (e.entryType === 'activity' && e.day === 'wed'),
      ),
    [entries, teacher.id],
  );

  const subjectMap = useMemo(() => new Map(db.subjects.map((s) => [s.id, s])), [db.subjects]);
  const groupMap = useMemo(() => new Map(db.studentGroups.map((g) => [g.id, g])), [db.studentGroups]);
  const roomMap = useMemo(() => new Map(db.rooms.map((r) => [r.id, r])), [db.rooms]);

  // Summarize unique subjects taught by this teacher
  const summaryRows = useMemo(() => {
    const map = new Map<
      string,
      { code: string; name: string; t: number; p: number; c: number; hours: number }
    >();
    for (const e of teacherEntries) {
      if (e.entryType === 'activity' && !e.teacherIds.includes(teacher.id)) continue;
      const existing = map.get(e.subjectCode);
      const sub = e.subjectId ? subjectMap.get(e.subjectId) : undefined;
      if (existing) {
        existing.hours += e.duration;
      } else {
        map.set(e.subjectCode, {
          code: e.subjectCode,
          name: e.subjectName,
          t: sub?.theoryHours ?? 0,
          p: sub?.practiceHours ?? 0,
          c: sub?.credits ?? 0,
          hours: e.duration,
        });
      }
    }
    return Array.from(map.values());
  }, [teacherEntries, teacher.id, subjectMap]);

  const totals = summaryRows.reduce(
    (acc, r) => ({
      t: acc.t + r.t,
      p: acc.p + r.p,
      c: acc.c + r.c,
      hours: acc.hours + r.hours,
    }),
    { t: 0, p: 0, c: 0, hours: 0 },
  );

  const leftRows = summaryRows.slice(0, 7);
  const rightRows = summaryRows.slice(7, 14);

  return (
    <div
      className={`rounded-xl border border-slate-300 bg-white p-5 text-black shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none ${
        breakAfter ? 'print-break-after' : ''
      }`}
    >
      {/* Top Info + Subject Summary */}
      <div className="mb-3 grid grid-cols-12 gap-3 text-[11px]">
        <div className="col-span-4 space-y-0.5 leading-snug">
          <div className="text-sm font-bold">{db.institution.name}</div>
          <div className="font-semibold">ภาคเรียน {semesterLabel}</div>
          <div>
            <span className="font-semibold">ผู้สอน:</span> {teacher.name}
          </div>
          <div>
            <span className="font-semibold">วุฒิการศึกษา:</span> {teacher.degree || '-'}
          </div>
          <div>
            <span className="font-semibold">แผนกวิชา:</span> {departmentName}
          </div>
          <div>
            <span className="font-semibold">หน้าที่พิเศษ:</span> {teacher.position || '-'}
          </div>
        </div>

        <div className="col-span-8 grid grid-cols-2 gap-2">
          {[leftRows, rightRows].map((chunk, chunkIdx) => (
            <table key={chunkIdx} className="w-full border-collapse text-[10px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 px-1 py-0.5 text-left">รหัสวิชา</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-left">ชื่อรายวิชา</th>
                  <th className="w-6 border border-slate-400 px-1 py-0.5 text-center">ท.</th>
                  <th className="w-6 border border-slate-400 px-1 py-0.5 text-center">ป.</th>
                  <th className="w-6 border border-slate-400 px-1 py-0.5 text-center">น.</th>
                  <th className="w-6 border border-slate-400 px-1 py-0.5 text-center">ช.</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 7 }).map((_, rowIdx) => {
                  const row = chunk[rowIdx];
                  return (
                    <tr key={rowIdx}>
                      <td className="h-4 border border-slate-300 px-1 font-mono">
                        {row?.code ?? ''}
                      </td>
                      <td className="border border-slate-300 px-1 truncate max-w-[140px]">
                        {row?.name ?? ''}
                      </td>
                      <td className="border border-slate-300 px-1 text-center">{row ? row.t : ''}</td>
                      <td className="border border-slate-300 px-1 text-center">{row ? row.p : ''}</td>
                      <td className="border border-slate-300 px-1 text-center">{row ? row.c : ''}</td>
                      <td className="border border-slate-300 px-1 text-center font-semibold">
                        {row ? row.hours : ''}
                      </td>
                    </tr>
                  );
                })}
                {chunkIdx === 0 && (
                  <tr className="bg-slate-50 font-bold">
                    <td colSpan={2} className="border border-slate-400 px-1 py-0.5 text-right">
                      รวมทั้งหมด
                    </td>
                    <td className="border border-slate-400 px-1 text-center">{totals.t}</td>
                    <td className="border border-slate-400 px-1 text-center">{totals.p}</td>
                    <td className="border border-slate-400 px-1 text-center">{totals.c}</td>
                    <td className="border border-slate-400 px-1 text-center">{totals.hours}</td>
                  </tr>
                )}
              </tbody>
            </table>
          ))}
        </div>
      </div>

      {/* Main Timetable Grid */}
      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="w-20 border border-slate-500 px-1 py-1 text-center">วัน / คาบ</th>
            <th className="w-12 border border-slate-500 px-1 py-1 text-center">
              <div className="text-[8px]">{db.institution.flagCeremonyTime}</div>
              <div>เสาธง</div>
            </th>
            {PERIODS.map((p) => (
              <th key={p.period} className="border border-slate-500 px-1 py-1 text-center">
                <div className="font-bold">{p.period}</div>
                <div className="text-[8px] font-normal">
                  {p.startTime}-{p.endTime}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DAYS_OF_WEEK.map((d, dIdx) => {
            const rowEntries = teacherEntries.filter((e) => e.day === d.key);
            const startMap = new Map<number, ScheduleEntry>();
            const skipSet = new Set<number>();
            for (const e of rowEntries) {
              if (!startMap.has(e.period)) {
                startMap.set(e.period, e);
                for (const p of getCoveredPeriods(e)) {
                  if (p !== e.period) skipSet.add(p);
                }
              }
            }

            return (
              <tr key={d.key}>
                <td className="h-12 border border-slate-500 bg-slate-50 px-1.5 py-1 font-semibold">
                  {d.label}
                </td>
                {dIdx === 0 && (
                  <td
                    rowSpan={5}
                    className="border border-slate-500 text-center align-middle text-[9px]"
                  >
                    <div className="[writing-mode:vertical-rl] mx-auto rotate-180">
                      กิจกรรมหน้าเสาธง
                    </div>
                  </td>
                )}
                {PERIODS.map((p) => {
                  if (skipSet.has(p.period)) return null;
                  const entry = startMap.get(p.period);
                  if (!entry) {
                    return <td key={p.period} className="border border-slate-400" />;
                  }
                  const room = entry.roomId ? roomMap.get(entry.roomId)?.code : '';
                  const groups =
                    entry.entryType === 'activity'
                      ? 'ทุกกลุ่ม'
                      : entry.groupIds.map((gid) => groupMap.get(gid)?.shortName ?? gid).join(',');

                  return (
                    <td
                      key={p.period}
                      colSpan={entry.duration}
                      className="border border-slate-500 bg-slate-50/70 p-1 text-center align-middle"
                    >
                      <div className="font-mono font-bold">{entry.subjectCode}</div>
                      {room && <div className="text-[9px]">{room}</div>}
                      <div className="text-[9px] font-semibold">{groups}</div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* 4 Signatories */}
      <div className="mt-6 grid grid-cols-4 gap-4 text-center text-[10px]">
        {db.institution.signatories.map((sig, idx) => (
          <div key={idx} className="space-y-1 pt-4">
            <div>ลงชื่อ......................................................</div>
            <div>({sig.name})</div>
            <div className="font-semibold">{sig.role}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
