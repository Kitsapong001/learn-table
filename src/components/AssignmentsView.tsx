import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import { suggestSessionSplits } from '../data/seedData';
import { computeTeacherLoadsFromAssignments, getAssignmentTotalTeacherHours } from '../solver/validator';
import type { AppDatabase, AssignmentMode, TeachingAssignment } from '../types/timetable';

interface AssignmentsViewProps {
  db: AppDatabase;
  semesterId: string;
  onUpsert: (a: TeachingAssignment) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const AssignmentsView: React.FC<AssignmentsViewProps> = ({
  db,
  semesterId,
  onUpsert,
  onDelete,
}) => {
  const [editing, setEditing] = useState<TeachingAssignment | null>(null);
  const [splitText, setSplitText] = useState('');
  const [filterTeacherId, setFilterTeacherId] = useState('all');

  const teacherMap = useMemo(() => new Map(db.teachers.map((t) => [t.id, t])), [db.teachers]);
  const subjectMap = useMemo(() => new Map(db.subjects.map((s) => [s.id, s])), [db.subjects]);
  const groupMap = useMemo(() => new Map(db.studentGroups.map((g) => [g.id, g])), [db.studentGroups]);
  const roomMap = useMemo(() => new Map(db.rooms.map((r) => [r.id, r])), [db.rooms]);

  const loads = useMemo(
    () => computeTeacherLoadsFromAssignments(db, semesterId),
    [db, semesterId],
  );

  const activeAssignments = useMemo(
    () =>
      db.assignments.filter(
        (a) =>
          a.semesterId === semesterId &&
          (filterTeacherId === 'all' || a.teacherIds.includes(filterTeacherId)),
      ),
    [db.assignments, semesterId, filterTeacherId],
  );

  const openEditor = (assign?: TeachingAssignment) => {
    const firstSub = db.subjects[0];
    const target: TeachingAssignment = assign
      ? structuredClone(assign)
      : {
          id: `assign-${Date.now()}`,
          semesterId,
          subjectId: firstSub?.id ?? '',
          teacherIds: db.teachers[0] ? [db.teachers[0].id] : [],
          groupIds: db.studentGroups[0] ? [db.studentGroups[0].id] : [],
          mode: 'combined',
          hoursPerGroup: firstSub?.totalHours ?? 3,
          sessionSplits: suggestSessionSplits(firstSub?.totalHours ?? 3),
        };
    setEditing(target);
    setSplitText(target.sessionSplits.join(', '));
  };

  const toggleGroup = (gid: string) => {
    if (!editing) return;
    const exists = editing.groupIds.includes(gid);
    setEditing({
      ...editing,
      groupIds: exists
        ? editing.groupIds.filter((id) => id !== gid)
        : [...editing.groupIds, gid],
    });
  };

  const toggleTeacher = (tid: string) => {
    if (!editing) return;
    const exists = editing.teacherIds.includes(tid);
    setEditing({
      ...editing,
      teacherIds: exists
        ? editing.teacherIds.filter((id) => id !== tid)
        : [...editing.teacherIds, tid],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || editing.teacherIds.length === 0 || editing.groupIds.length === 0) return;

    const parsedSplits = splitText
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    const finalSplits =
      parsedSplits.length > 0 ? parsedSplits : suggestSessionSplits(editing.hoursPerGroup);
    const sumHours = finalSplits.reduce((a, b) => a + b, 0);

    await onUpsert({
      ...editing,
      hoursPerGroup: sumHours,
      sessionSplits: finalSplits,
    });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            มอบหมายรายวิชา + ครูผู้สอน + กลุ่มเรียน
          </h2>
          <p className="text-sm text-slate-500">
            กำหนดการสอนแบบเรียนรวม (Combined) หรือเรียนแยก (Split) และแบ่งช่วงคาบต่อครั้ง
          </p>
        </div>
        <button
          onClick={() => openEditor()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มการมอบหมายสอน
        </button>
      </div>

      {/* Teacher Load Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-800">
            สรุปชั่วโมงสอนต่อสัปดาห์ของครู (เกณฑ์ {db.solverConfig.minTeacherHours}-
            {db.solverConfig.maxTeacherHours} คาบ)
          </h3>
          {filterTeacherId !== 'all' && (
            <button
              onClick={() => setFilterTeacherId('all')}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              แสดงครูทุกคน
            </button>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {loads.map((l) => {
            const active = filterTeacherId === l.teacherId;
            return (
              <button
                key={l.teacherId}
                onClick={() => setFilterTeacherId(active ? 'all' : l.teacherId)}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500'
                    : l.isValid
                      ? 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                      : 'border-rose-200 bg-rose-50 hover:bg-rose-100'
                }`}
              >
                <div className="truncate pr-2">
                  <div className="truncate font-semibold text-slate-800">{l.teacherName}</div>
                  <div className="text-slate-500">{l.teachingHours} คาบ/สัปดาห์</div>
                </div>
                {l.isValid ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Assignments Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="px-3 py-3">รายวิชา</th>
              <th className="px-3 py-3">ครูผู้สอน</th>
              <th className="px-3 py-3">กลุ่มเรียน</th>
              <th className="px-3 py-3">รูปแบบ</th>
              <th className="px-3 py-3">แบ่งคาบ</th>
              <th className="px-3 py-3 text-center">รวมภาระครู</th>
              <th className="px-3 py-3">ห้องที่ระบุ</th>
              <th className="px-3 py-3 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {activeAssignments.map((a) => {
              const sub = subjectMap.get(a.subjectId);
              const tNames = a.teacherIds.map((id) => teacherMap.get(id)?.name ?? id).join(', ');
              const gNames = a.groupIds
                .map((id) => groupMap.get(id)?.shortName ?? id)
                .join(', ');
              const room = a.preferredRoomId ? roomMap.get(a.preferredRoomId) : undefined;
              const totalTeacherHrs = getAssignmentTotalTeacherHours(a);
              return (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    <div className="font-mono text-xs text-slate-500">{sub?.code}</div>
                    <div className="font-medium text-slate-900">{sub?.name}</div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{tNames}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                      {gNames}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    {a.mode === 'combined' ? (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-800">
                        เรียนรวม
                      </span>
                    ) : (
                      <span className="rounded-full bg-purple-100 px-2 py-0.5 font-medium text-purple-800">
                        เรียนแยก
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                    [{a.sessionSplits.join(' + ')}] ชม.
                  </td>
                  <td className="px-3 py-2.5 text-center font-bold text-slate-800">
                    {totalTeacherHrs}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">
                    {room ? room.code : <span className="text-slate-400">อัตโนมัติ</span>}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      onClick={() => openEditor(a)}
                      className="mr-1 rounded p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => onDelete(a.id)}
                      className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-lg font-bold text-slate-900">ตั้งค่าการมอบหมายรายวิชา</h4>
              <button onClick={() => setEditing(null)} className="rounded p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">รายวิชา *</label>
                <select
                  value={editing.subjectId}
                  onChange={(e) => {
                    const sub = subjectMap.get(e.target.value);
                    const hrs = sub?.totalHours ?? editing.hoursPerGroup;
                    const splits = suggestSessionSplits(hrs);
                    setEditing({
                      ...editing,
                      subjectId: e.target.value,
                      hoursPerGroup: hrs,
                      sessionSplits: splits,
                    });
                    setSplitText(splits.join(', '));
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {db.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} - {s.name} ({s.totalHours} ชม.)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  ครูผู้สอน * (เลือกได้มากกว่า 1 คนกรณีสอนร่วม)
                </label>
                <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {db.teachers.map((t) => (
                    <label
                      key={t.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={editing.teacherIds.includes(t.id)}
                        onChange={() => toggleTeacher(t.id)}
                      />
                      <span className="truncate">{t.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  กลุ่มเรียนที่สอน *
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-200 p-2 sm:grid-cols-4">
                  {db.studentGroups.map((g) => (
                    <label
                      key={g.id}
                      className="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-xs hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={editing.groupIds.includes(g.id)}
                        onChange={() => toggleGroup(g.id)}
                      />
                      <span>{g.shortName}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    รูปแบบการสอน
                  </label>
                  <select
                    value={editing.mode}
                    onChange={(e) =>
                      setEditing({ ...editing, mode: e.target.value as AssignmentMode })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="combined">เรียนรวม (พร้อมกันทุกกลุ่ม)</option>
                    <option value="split">เรียนแยก (กลุ่มละรอบ)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    แบ่งช่วงคาบ (คั่นด้วย ,)
                  </label>
                  <input
                    value={splitText}
                    onChange={(e) => setSplitText(e.target.value)}
                    placeholder="เช่น 3, 2"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    ห้องเรียนเฉพาะ (ไม่บังคับ)
                  </label>
                  <select
                    value={editing.preferredRoomId ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        preferredRoomId: e.target.value || undefined,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">เลือกห้องอัตโนมัติ</option>
                    {db.rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} - {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  <Save className="h-4 w-4" />
                  บันทึกการมอบหมาย
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
