import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  DoorOpen,
  Edit3,
  GraduationCap,
  Layers,
  Plus,
  Save,
  Trash2,
  UserCheck,
  Users,
  BookOpen,
  X,
} from 'lucide-react';
import { DAYS_OF_WEEK, PERIODS, ROOM_TYPE_LABELS } from '../data/constants';
import type {
  AppDatabase,
  Classroom,
  DayOfWeek,
  Department,
  EducationLevel,
  InstitutionInfo,
  RoomType,
  Semester,
  StudentGroup,
  Subject,
  Teacher,
} from '../types/timetable';

type MasterTab =
  | 'teachers'
  | 'subjects'
  | 'groups'
  | 'rooms'
  | 'departments'
  | 'semesters'
  | 'institution';

interface MasterDataViewProps {
  db: AppDatabase;
  actions: {
    upsertTeacher: (t: Teacher) => Promise<void>;
    deleteTeacher: (id: string) => Promise<void>;
    upsertSubject: (s: Subject) => Promise<void>;
    deleteSubject: (id: string) => Promise<void>;
    upsertGroup: (g: StudentGroup) => Promise<void>;
    deleteGroup: (id: string) => Promise<void>;
    upsertRoom: (r: Classroom) => Promise<void>;
    deleteRoom: (id: string) => Promise<void>;
    upsertDepartment: (d: Department) => Promise<void>;
    deleteDepartment: (id: string) => Promise<void>;
    upsertSemester: (s: Semester) => Promise<void>;
    deleteSemester: (id: string) => Promise<void>;
    setActiveSemester: (id: string) => Promise<void>;
    saveInstitution: (inst: InstitutionInfo) => Promise<void>;
  };
}

const TABS: { key: MasterTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'teachers', label: 'ข้อมูลครู', icon: UserCheck },
  { key: 'subjects', label: 'ข้อมูลรายวิชา', icon: BookOpen },
  { key: 'groups', label: 'ข้อมูลกลุ่มเรียน', icon: Users },
  { key: 'rooms', label: 'ข้อมูลห้องเรียน', icon: DoorOpen },
  { key: 'departments', label: 'ข้อมูลแผนกวิชา', icon: Layers },
  { key: 'semesters', label: 'ข้อมูลภาคเรียน', icon: Calendar },
  { key: 'institution', label: 'ข้อมูลสถานศึกษา', icon: Building2 },
];

export const MasterDataView: React.FC<MasterDataViewProps> = ({ db, actions }) => {
  const [activeTab, setActiveTab] = useState<MasterTab>('teachers');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">จัดการข้อมูลพื้นฐาน (Master Data CRUD)</h2>
          <p className="text-sm text-slate-500">
            เพิ่ม แก้ไข หรือลบข้อมูลพื้นฐานทั้ง 7 ส่วน พร้อมตั้งค่าช่วงเวลาไม่สะดวกและ Home Room ของครู
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        {activeTab === 'teachers' && <TeachersPanel db={db} actions={actions} />}
        {activeTab === 'subjects' && <SubjectsPanel db={db} actions={actions} />}
        {activeTab === 'groups' && <GroupsPanel db={db} actions={actions} />}
        {activeTab === 'rooms' && <RoomsPanel db={db} actions={actions} />}
        {activeTab === 'departments' && <DepartmentsPanel db={db} actions={actions} />}
        {activeTab === 'semesters' && <SemestersPanel db={db} actions={actions} />}
        {activeTab === 'institution' && <InstitutionPanel db={db} actions={actions} />}
      </div>
    </div>
  );
};

/* ---------------- 1. Teachers Panel ---------------- */
const TeachersPanel: React.FC<MasterDataViewProps> = ({ db, actions }) => {
  const [editing, setEditing] = useState<Teacher | null>(null);

  const createNew = (): Teacher => ({
    id: `t-${Date.now()}`,
    code: '',
    shortOrder: db.teachers.length + 1,
    name: '',
    nickname: '',
    degree: '',
    position: '',
    departmentId: db.departments[0]?.id ?? 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: {
      enabled: false,
      groupId: db.studentGroups[0]?.id ?? '',
      preferredDay: 'mon',
      preferredPeriod: 1,
    },
  });

  const toggleUnavailable = (day: DayOfWeek, period: number) => {
    if (!editing) return;
    const exists = editing.unavailableSlots.some((u) => u.day === day && u.period === period);
    setEditing({
      ...editing,
      unavailableSlots: exists
        ? editing.unavailableSlots.filter((u) => !(u.day === day && u.period === period))
        : [...editing.unavailableSlots, { day, period }],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    await actions.upsertTeacher(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-800">
          รายชื่อครูผู้สอน ({db.teachers.length} คน)
        </h3>
        <button
          onClick={() => setEditing(createNew())}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มครูผู้สอน
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="px-3 py-2.5">รหัส</th>
              <th className="px-3 py-2.5">ชื่อ-สกุล</th>
              <th className="px-3 py-2.5">วุฒิ / ตำแหน่ง</th>
              <th className="px-3 py-2.5">งดสอน (Soft)</th>
              <th className="px-3 py-2.5">Home Room (Soft)</th>
              <th className="px-3 py-2.5 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.teachers.map((t) => {
              const hrGroup = db.studentGroups.find((g) => g.id === t.homeroom.groupId);
              const hrDay = DAYS_OF_WEEK.find((d) => d.key === t.homeroom.preferredDay)?.short;
              return (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{t.code}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-900">
                    {t.name}
                    {t.nickname && (
                      <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                        {t.nickname}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">
                    <div>{t.degree || '-'}</div>
                    {t.position && <div className="text-indigo-700">{t.position}</div>}
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    {t.unavailableSlots.length > 0 ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
                        {t.unavailableSlots.length} คาบ
                      </span>
                    ) : (
                      <span className="text-slate-400">สอนได้ทุกคาบ</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    {t.homeroom.enabled ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800">
                        {hrGroup?.shortName ?? '-'} ({hrDay} คาบ {t.homeroom.preferredPeriod})
                      </span>
                    ) : (
                      <span className="text-slate-400">ไม่กำหนด</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      onClick={() => setEditing(structuredClone(t))}
                      className="mr-1 rounded p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                      title="แก้ไข"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => actions.deleteTeacher(t.id)}
                      className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      title="ลบ"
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
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-lg font-bold text-slate-900">
                {db.teachers.some((x) => x.id === editing.id) ? 'แก้ไขข้อมูลครู' : 'เพิ่มครูผู้สอน'}
              </h4>
              <button onClick={() => setEditing(null)} className="rounded p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">รหัสครู *</label>
                  <input
                    required
                    value={editing.code}
                    onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                    placeholder="เช่น 901011"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">ชื่อ-สกุล *</label>
                  <input
                    required
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    placeholder="เช่น นายสมชาย ใจดี"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">ชื่อเล่น</label>
                  <input
                    value={editing.nickname ?? ''}
                    onChange={(e) => setEditing({ ...editing, nickname: e.target.value })}
                    placeholder="เช่น อ.สมชาย"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">วุฒิการศึกษา</label>
                  <input
                    value={editing.degree}
                    onChange={(e) => setEditing({ ...editing, degree: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    ตำแหน่ง / หน้าที่พิเศษ
                  </label>
                  <input
                    value={editing.position}
                    onChange={(e) => setEditing({ ...editing, position: e.target.value })}
                    placeholder="เว้นว่างหากเป็นครูปกติ"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Soft Constraint 1: Unavailable slots */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <h5 className="text-sm font-semibold text-amber-900">
                      ช่วงเวลาที่ต้องการงดสอน (Soft Constraint)
                    </h5>
                    <p className="text-xs text-amber-700">
                      คลิกช่องวัน/คาบที่ครูไม่สะดวกสอน (ระบบจะพยายามหลีกเลี่ยงให้)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, unavailableSlots: [] })}
                    className="text-xs font-medium text-amber-800 underline"
                  >
                    ล้างทั้งหมด
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-center text-xs">
                    <thead>
                      <tr>
                        <th className="border border-amber-200 bg-amber-100/70 px-2 py-1 text-left">
                          วัน / คาบ
                        </th>
                        {PERIODS.map((p) => (
                          <th
                            key={p.period}
                            className="border border-amber-200 bg-amber-100/70 px-1.5 py-1"
                          >
                            {p.period}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {DAYS_OF_WEEK.map((d) => (
                        <tr key={d.key}>
                          <td className="border border-amber-200 bg-white px-2 py-1 text-left font-medium">
                            {d.short}
                          </td>
                          {PERIODS.map((p) => {
                            const selected = editing.unavailableSlots.some(
                              (u) => u.day === d.key && u.period === p.period,
                            );
                            const isWedAct = d.key === 'wed' && (p.period === 8 || p.period === 9);
                            return (
                              <td key={p.period} className="border border-amber-200 p-0.5">
                                <button
                                  type="button"
                                  disabled={isWedAct}
                                  onClick={() => toggleUnavailable(d.key, p.period)}
                                  className={`h-7 w-full rounded text-[11px] font-medium transition ${
                                    isWedAct
                                      ? 'cursor-not-allowed bg-slate-200 text-slate-400'
                                      : selected
                                        ? 'bg-amber-600 text-white'
                                        : 'bg-white text-slate-600 hover:bg-amber-100'
                                  }`}
                                >
                                  {isWedAct ? 'กิจ' : selected ? 'งด' : ''}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Soft Constraint 2: Homeroom */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editing.homeroom.enabled}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        homeroom: { ...editing.homeroom, enabled: e.target.checked },
                      })
                    }
                    className="h-4 w-4 rounded border-emerald-300 text-emerald-600"
                  />
                  <span className="text-sm font-semibold text-emerald-900">
                    กำหนดคาบ Home Room จำนวน 1 คาบ (Soft Constraint)
                  </span>
                </label>

                {editing.homeroom.enabled && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-emerald-800">
                        กลุ่มเรียนที่ปรึกษา
                      </label>
                      <select
                        value={editing.homeroom.groupId}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            homeroom: { ...editing.homeroom, groupId: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-2 text-sm"
                      >
                        {db.studentGroups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.shortName} - {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-emerald-800">
                        วันที่ต้องการ
                      </label>
                      <select
                        value={editing.homeroom.preferredDay}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            homeroom: {
                              ...editing.homeroom,
                              preferredDay: e.target.value as DayOfWeek,
                            },
                          })
                        }
                        className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-2 text-sm"
                      >
                        {DAYS_OF_WEEK.map((d) => (
                          <option key={d.key} value={d.key}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-emerald-800">
                        คาบที่ต้องการ
                      </label>
                      <select
                        value={editing.homeroom.preferredPeriod}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            homeroom: {
                              ...editing.homeroom,
                              preferredPeriod: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-2 text-sm"
                      >
                        {PERIODS.map((p) => (
                          <option key={p.period} value={p.period}>
                            {p.label} ({p.startTime}-{p.endTime})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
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
                  บันทึกข้อมูลครู
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ---------------- 2. Subjects Panel ---------------- */
const SubjectsPanel: React.FC<MasterDataViewProps> = ({ db, actions }) => {
  const [editing, setEditing] = useState<Subject | null>(null);
  const [search, setSearch] = useState('');

  const createNew = (): Subject => ({
    id: `sub-${Date.now()}`,
    code: '',
    name: '',
    theoryHours: 1,
    practiceHours: 2,
    credits: 2,
    totalHours: 3,
    roomType: 'lab',
  });

  const filtered = db.subjects.filter(
    (s) =>
      s.code.toLowerCase().includes(search.toLowerCase()) ||
      s.name.toLowerCase().includes(search.toLowerCase()),
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.code.trim() || !editing.name.trim()) return;
    await actions.upsertSubject(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-semibold text-slate-800">
            รายวิชา ({db.subjects.length} วิชา)
          </h3>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหารหัสหรือชื่อวิชา..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <button
          onClick={() => setEditing(createNew())}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มรายวิชา
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="px-3 py-2.5">รหัสวิชา</th>
              <th className="px-3 py-2.5">ชื่อวิชา</th>
              <th className="px-3 py-2.5 text-center">ท.</th>
              <th className="px-3 py-2.5 text-center">ป.</th>
              <th className="px-3 py-2.5 text-center">น.</th>
              <th className="px-3 py-2.5 text-center">ชม./สัปดาห์</th>
              <th className="px-3 py-2.5">ประเภทห้อง</th>
              <th className="px-3 py-2.5 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-3 py-2 font-mono text-xs text-slate-700">{s.code}</td>
                <td className="px-3 py-2 font-medium text-slate-900">{s.name}</td>
                <td className="px-3 py-2 text-center">{s.theoryHours}</td>
                <td className="px-3 py-2 text-center">{s.practiceHours}</td>
                <td className="px-3 py-2 text-center">{s.credits}</td>
                <td className="px-3 py-2 text-center font-semibold text-indigo-700">
                  {s.totalHours}
                </td>
                <td className="px-3 py-2 text-xs text-slate-600">
                  {ROOM_TYPE_LABELS[s.roomType] ?? s.roomType}
                </td>
                <td className="px-3 py-2 text-right">
                  <button
                    onClick={() => setEditing(structuredClone(s))}
                    className="mr-1 rounded p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => actions.deleteSubject(s.id)}
                    className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <ModalForm
          title="ข้อมูลรายวิชา"
          onClose={() => setEditing(null)}
          onSubmit={handleSave}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">รหัสวิชา *</label>
              <input
                required
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                placeholder="เช่น 21901-2001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">ประเภทห้อง</label>
              <select
                value={editing.roomType}
                onChange={(e) => setEditing({ ...editing, roomType: e.target.value as RoomType })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {Object.entries(ROOM_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">ชื่อวิชา *</label>
              <input
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">ทฤษฎี (ท.)</label>
              <input
                type="number"
                min={0}
                value={editing.theoryHours}
                onChange={(e) => {
                  const t = Number(e.target.value);
                  setEditing({
                    ...editing,
                    theoryHours: t,
                    totalHours: t + editing.practiceHours,
                  });
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">ปฏิบัติ (ป.)</label>
              <input
                type="number"
                min={0}
                value={editing.practiceHours}
                onChange={(e) => {
                  const p = Number(e.target.value);
                  setEditing({
                    ...editing,
                    practiceHours: p,
                    totalHours: editing.theoryHours + p,
                  });
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">หน่วยกิต (น.)</label>
              <input
                type="number"
                min={0}
                value={editing.credits}
                onChange={(e) => setEditing({ ...editing, credits: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                ชั่วโมงสอนจริง/สัปดาห์
              </label>
              <input
                type="number"
                min={1}
                value={editing.totalHours}
                onChange={(e) => setEditing({ ...editing, totalHours: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </ModalForm>
      )}
    </div>
  );
};

/* ---------------- 3. Student Groups Panel ---------------- */
const GroupsPanel: React.FC<MasterDataViewProps> = ({ db, actions }) => {
  const [editing, setEditing] = useState<StudentGroup | null>(null);

  const createNew = (): StudentGroup => ({
    id: `g-${Date.now()}`,
    code: '',
    name: '',
    shortName: '',
    level: 'ปวช.',
    year: 1,
    studentCount: 30,
    departmentId: db.departments[0]?.id ?? 'dept-901',
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.shortName.trim()) return;
    await actions.upsertGroup(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-800">
          กลุ่มเรียน ({db.studentGroups.length} กลุ่ม)
        </h3>
        <button
          onClick={() => setEditing(createNew())}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มกลุ่มเรียน
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="px-3 py-2.5">รหัสกลุ่มเรียน</th>
              <th className="px-3 py-2.5">ชื่อย่อ</th>
              <th className="px-3 py-2.5">ชื่อกลุ่มเรียน</th>
              <th className="px-3 py-2.5">ระดับ / ชั้นปี</th>
              <th className="px-3 py-2.5 text-center">นักศึกษา</th>
              <th className="px-3 py-2.5 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.studentGroups.map((g) => (
              <tr key={g.id} className="hover:bg-slate-50">
                <td className="px-3 py-2 font-mono text-xs text-slate-600">{g.code}</td>
                <td className="px-3 py-2 font-semibold text-indigo-700">{g.shortName}</td>
                <td className="px-3 py-2 font-medium text-slate-900">{g.name}</td>
                <td className="px-3 py-2 text-xs">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">
                    {g.level} ปี {g.year}
                  </span>
                </td>
                <td className="px-3 py-2 text-center">{g.studentCount}</td>
                <td className="px-3 py-2 text-right">
                  <button
                    onClick={() => setEditing(structuredClone(g))}
                    className="mr-1 rounded p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => actions.deleteGroup(g.id)}
                    className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <ModalForm title="ข้อมูลกลุ่มเรียน" onClose={() => setEditing(null)} onSubmit={handleSave}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                รหัสกลุ่มเรียน *
              </label>
              <input
                required
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                ชื่อย่อกลุ่มเรียน *
              </label>
              <input
                required
                value={editing.shortName}
                onChange={(e) => setEditing({ ...editing, shortName: e.target.value })}
                placeholder="เช่น IT.1/1 หรือ สIT.1/1"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                ชื่อกลุ่มเรียน *
              </label>
              <input
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">ระดับชั้น</label>
              <select
                value={editing.level}
                onChange={(e) =>
                  setEditing({ ...editing, level: e.target.value as EducationLevel })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="ปวช.">ปวช.</option>
                <option value="ปวส.">ปวส.</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">ชั้นปี</label>
              <input
                type="number"
                min={1}
                max={3}
                value={editing.year}
                onChange={(e) => setEditing({ ...editing, year: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">จำนวนนักศึกษา</label>
              <input
                type="number"
                min={1}
                value={editing.studentCount}
                onChange={(e) => setEditing({ ...editing, studentCount: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </ModalForm>
      )}
    </div>
  );
};

/* ---------------- 4. Rooms Panel ---------------- */
const RoomsPanel: React.FC<MasterDataViewProps> = ({ db, actions }) => {
  const [editing, setEditing] = useState<Classroom | null>(null);

  const createNew = (): Classroom => ({
    id: `room-${Date.now()}`,
    code: '',
    name: '',
    type: 'lab',
    capacity: 40,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.code.trim()) return;
    await actions.upsertRoom(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-800">
          ข้อมูลห้องเรียน ({db.rooms.length} ห้อง)
        </h3>
        <button
          onClick={() => setEditing(createNew())}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มห้องเรียน
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {db.rooms.map((r) => (
          <div
            key={r.id}
            className="flex items-start justify-between rounded-xl border border-slate-200 p-4 hover:border-indigo-300"
          >
            <div>
              <div className="font-bold text-slate-900">{r.code}</div>
              <div className="text-sm text-slate-600">{r.name}</div>
              <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                <span className="rounded bg-slate-100 px-2 py-0.5">
                  {ROOM_TYPE_LABELS[r.type] ?? r.type}
                </span>
                <span>ความจุ {r.capacity} คน</span>
              </div>
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => setEditing(structuredClone(r))}
                className="rounded p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
              >
                <Edit3 className="h-4 w-4" />
              </button>
              <button
                onClick={() => actions.deleteRoom(r.id)}
                className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <ModalForm title="ข้อมูลห้องเรียน" onClose={() => setEditing(null)} onSubmit={handleSave}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                รหัส/ชื่อย่อห้อง *
              </label>
              <input
                required
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                placeholder="เช่น IT4"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">ความจุ (คน)</label>
              <input
                type="number"
                min={1}
                value={editing.capacity}
                onChange={(e) => setEditing({ ...editing, capacity: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">ชื่อห้องเรียน *</label>
              <input
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">ประเภทห้อง</label>
              <select
                value={editing.type}
                onChange={(e) => setEditing({ ...editing, type: e.target.value as RoomType })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {Object.entries(ROOM_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </ModalForm>
      )}
    </div>
  );
};

/* ---------------- 5. Departments Panel ---------------- */
const DepartmentsPanel: React.FC<MasterDataViewProps> = ({ db, actions }) => {
  const [editing, setEditing] = useState<Department | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.code.trim() || !editing.name.trim()) return;
    await actions.upsertDepartment(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-800">
          แผนกวิชา ({db.departments.length} แผนก)
        </h3>
        <button
          onClick={() => setEditing({ id: `dept-${Date.now()}`, code: '', name: '' })}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มแผนกวิชา
        </button>
      </div>

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {db.departments.map((d) => (
          <div key={d.id} className="flex items-center justify-between p-4">
            <div>
              <span className="mr-2 rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                {d.code}
              </span>
              <span className="font-medium text-slate-900">{d.name}</span>
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => setEditing(structuredClone(d))}
                className="rounded p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
              >
                <Edit3 className="h-4 w-4" />
              </button>
              <button
                onClick={() => actions.deleteDepartment(d.id)}
                className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <ModalForm title="ข้อมูลแผนกวิชา" onClose={() => setEditing(null)} onSubmit={handleSave}>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                รหัสแผนกวิชา *
              </label>
              <input
                required
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                ชื่อแผนกวิชา *
              </label>
              <input
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </ModalForm>
      )}
    </div>
  );
};

/* ---------------- 6. Semesters Panel ---------------- */
const SemestersPanel: React.FC<MasterDataViewProps> = ({ db, actions }) => {
  const [editing, setEditing] = useState<Semester | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.year.trim()) return;
    await actions.upsertSemester(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-800">
          ภาคเรียน ({db.semesters.length} รายการ)
        </h3>
        <button
          onClick={() =>
            setEditing({ id: `sem-${Date.now()}`, term: 1, year: '2569', isActive: false })
          }
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มภาคเรียน
        </button>
      </div>

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {db.semesters.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
            <div className="flex items-center gap-3">
              <GraduationCap className="h-5 w-5 text-indigo-600" />
              <span className="font-semibold text-slate-900">
                ภาคเรียนที่ {s.term} / ปีการศึกษา {s.year}
              </span>
              {s.isActive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  ภาคเรียนปัจจุบัน
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {!s.isActive && (
                <button
                  onClick={() => actions.setActiveSemester(s.id)}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                >
                  ตั้งเป็นปัจจุบัน
                </button>
              )}
              <button
                onClick={() => setEditing(structuredClone(s))}
                className="rounded p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
              >
                <Edit3 className="h-4 w-4" />
              </button>
              <button
                onClick={() => actions.deleteSemester(s.id)}
                className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <ModalForm title="ข้อมูลภาคเรียน" onClose={() => setEditing(null)} onSubmit={handleSave}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">ภาคเรียนที่</label>
              <select
                value={editing.term}
                onChange={(e) => setEditing({ ...editing, term: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3 (ฤดูร้อน)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">ปีการศึกษา *</label>
              <input
                required
                value={editing.year}
                onChange={(e) => setEditing({ ...editing, year: e.target.value })}
                placeholder="เช่น 2569"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </ModalForm>
      )}
    </div>
  );
};

/* ---------------- 7. Institution Panel ---------------- */
const InstitutionPanel: React.FC<MasterDataViewProps> = ({ db, actions }) => {
  const [form, setForm] = useState<InstitutionInfo>(() => structuredClone(db.institution));
  const [savedToast, setSavedToast] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await actions.saveInstitution(form);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-800">
          ข้อมูลสถานศึกษาและผู้ลงนามท้ายตารางสอน
        </h3>
        {savedToast && (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
            บันทึกเรียบร้อย
          </span>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">ชื่อสถานศึกษา *</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            เวลากิจกรรมหน้าเสาธง (สำหรับแสดงบนหัวตารางพิมพ์)
          </label>
          <input
            value={form.flagCeremonyTime}
            onChange={(e) => setForm({ ...form, flagCeremonyTime: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-sm font-semibold text-slate-700">ผู้ลงนามอนุมัติท้ายตารางสอน</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          {form.signatories.map((sig, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div>
                <label className="mb-1 block text-xs text-slate-500">ตำแหน่ง</label>
                <input
                  value={sig.role}
                  onChange={(e) => {
                    const next = [...form.signatories];
                    next[idx] = { ...sig, role: e.target.value };
                    setForm({ ...form, signatories: next });
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">ชื่อ-สกุล</label>
                <input
                  value={sig.name}
                  onChange={(e) => {
                    const next = [...form.signatories];
                    next[idx] = { ...sig, name: e.target.value };
                    setForm({ ...form, signatories: next });
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Save className="h-4 w-4" />
          บันทึกข้อมูลสถานศึกษา
        </button>
      </div>
    </form>
  );
};

/* ---------------- Shared Modal ---------------- */
const ModalForm: React.FC<{
  title: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  children: React.ReactNode;
}> = ({ title, onClose, onSubmit, children }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <h4 className="text-lg font-bold text-slate-900">{title}</h4>
        <button onClick={onClose} className="rounded p-1 hover:bg-slate-100">
          <X className="h-5 w-5" />
        </button>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        {children}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Save className="h-4 w-4" />
            บันทึก
          </button>
        </div>
      </form>
    </div>
  </div>
);
