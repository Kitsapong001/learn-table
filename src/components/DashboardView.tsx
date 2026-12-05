import React, { useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { StorageMode } from '../services/databaseService';
import { computeTeacherLoadsFromAssignments, preValidateForScheduling } from '../solver/validator';
import type { AppDatabase, SolverConfig } from '../types/timetable';
import { importFromExcelFile } from '../utils/excelImport';

interface DashboardViewProps {
  db: AppDatabase;
  semesterId: string;
  storageMode: StorageMode;
  statusMessage: string;
  isSyncing: boolean;
  onSyncFirestore: () => Promise<{ ok: boolean; message: string }>;
  onSaveConfig: (cfg: SolverConfig) => Promise<void>;
  onAutoGenerate: () => void;
  onBalanceSampleLoads: () => Promise<void>;
  onResetSeed: () => Promise<void>;
  onReplaceDb: (nextDb: AppDatabase) => Promise<void>;
  onNavigate: (tab: 'dashboard' | 'master' | 'assignments' | 'timetable' | 'print') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  semesterId,
  storageMode,
  statusMessage,
  isSyncing,
  onSyncFirestore,
  onSaveConfig,
  onAutoGenerate,
  onBalanceSampleLoads,
  onResetSeed,
  onReplaceDb,
  onNavigate,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [bannerNote, setBannerNote] = useState<string | null>(null);

  const loads = useMemo(
    () => computeTeacherLoadsFromAssignments(db, semesterId),
    [db, semesterId],
  );
  const preWarnings = useMemo(
    () => preValidateForScheduling(db, semesterId),
    [db, semesterId],
  );
  const hardPreErrors = preWarnings.filter((w) => w.severity === 'error');

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { nextDb, summary } = await importFromExcelFile(file, db);
      await onReplaceDb(nextDb);
      setBannerNote(
        `นำเข้าไฟล์ Excel สำเร็จ: ครู ${summary.teachersImported} คน, กลุ่มเรียน ${summary.groupsImported} กลุ่ม, วิชาใหม่ ${summary.subjectsImported} วิชา`,
      );
    } catch (err) {
      setBannerNote(
        `นำเข้าไฟล์ Excel ไม่สำเร็จ: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Firebase Connection Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 shadow-sm ${
          storageMode === 'firestore'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}
      >
        <div className="flex items-start gap-3">
          {storageMode === 'firestore' ? (
            <Cloud className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <CloudOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          )}
          <div>
            <div className="text-sm font-bold">
              สถานะฐานข้อมูล:{' '}
              {storageMode === 'firestore' ? 'Cloud Firestore (ออนไลน์)' : 'LocalStorage (ออฟไลน์)'}
            </div>
            <div className="text-xs opacity-90">{statusMessage}</div>
            {storageMode === 'local' && (
              <div className="mt-1 text-xs text-amber-800">
                สามารถใช้งานและจัดตารางได้ทันทีบนเบราว์เซอร์ และเมื่ออัปเดตกติกาในไฟล์{' '}
                <code className="rounded bg-amber-100 px-1">firestore.rules</code> บน Firebase Console
                แล้ว สามารถกดปุ่มซิงค์ขึ้น Cloud ได้ทันที
              </div>
            )}
          </div>
        </div>
        <button
          disabled={isSyncing}
          onClick={async () => {
            const res = await onSyncFirestore();
            setBannerNote(res.message);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          ทดสอบ / ซิงค์ขึ้น Firestore
        </button>
      </div>

      {bannerNote && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          {bannerNote}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'ครูผู้สอน', val: db.teachers.length, unit: 'คน', tab: 'master' as const },
          { label: 'รายวิชา', val: db.subjects.length, unit: 'วิชา', tab: 'master' as const },
          { label: 'กลุ่มเรียน', val: db.studentGroups.length, unit: 'กลุ่ม', tab: 'master' as const },
          { label: 'ห้องเรียน', val: db.rooms.length, unit: 'ห้อง', tab: 'master' as const },
          {
            label: 'ภาระงานสอน',
            val: db.assignments.filter((a) => a.semesterId === semesterId).length,
            unit: 'รายการ',
            tab: 'assignments' as const,
          },
        ].map((kpi) => (
          <button
            key={kpi.label}
            onClick={() => onNavigate(kpi.tab)}
            className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 hover:shadow"
          >
            <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-slate-900">{kpi.val}</span>
              <span className="text-xs text-slate-500">{kpi.unit}</span>
            </div>
          </button>
        ))}
      </div>

      {/* Main Action & Precheck Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Teacher Load Pre-check */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                ตรวจสอบความพร้อมภาระงานครู (Hard Constraint: {db.solverConfig.minTeacherHours}-
                {db.solverConfig.maxTeacherHours} คาบ/สัปดาห์)
              </h3>
              <p className="text-xs text-slate-500">
                จากข้อมูล Excel ตั้งต้น บางรายวิชาระบุเรียนรวมจึงมีคาบสอนจริงต่ำกว่า 18 คาบ
              </p>
            </div>
            <button
              onClick={onBalanceSampleLoads}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Wand2 className="h-3.5 w-3.5" />
              จัดสมดุลตัวอย่างให้ครบ 18-50 คาบ
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2">ครูผู้สอน</th>
                  <th className="px-3 py-2 text-center">คาบสอนปัจจุบัน</th>
                  <th className="px-3 py-2 text-center">เกณฑ์บังคับ</th>
                  <th className="px-3 py-2">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loads.map((l) => (
                  <tr key={l.teacherId}>
                    <td className="px-3 py-2 font-medium text-slate-800">{l.teacherName}</td>
                    <td className="px-3 py-2 text-center font-bold">{l.countedHours}</td>
                    <td className="px-3 py-2 text-center text-slate-500">
                      {l.minAllowed}-{l.maxAllowed}
                    </td>
                    <td className="px-3 py-2">
                      {l.isValid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          ผ่านเกณฑ์
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">
                          <AlertTriangle className="h-3 w-3" />
                          ต่ำ/เกินเกณฑ์
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Solver Settings & Actions */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">ตั้งค่าการจัดตารางสอน</h3>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-slate-900">Hard Constraints ที่ล็อกไว้เสมอ:</div>
              <div>• วันจันทร์–ศุกร์ คาบ 1–11 (08:30–19:30 น. คาบละ 1 ชม.)</div>
              <div>• ทุกกลุ่มเรียนได้พัก 1 คาบ (คาบ 4 หรือ คาบ 5) ทุกวัน</div>
              <div>• วันพุธ คาบ 8–9 สงวนไว้สำหรับคาบกิจกรรม</div>
              <div>• ครู / กลุ่มเรียน / ห้องเรียน ไม่ซ้อนทับกัน</div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3">
              <input
                type="checkbox"
                checked={db.solverConfig.enforceTeacherHoursRange}
                onChange={(e) =>
                  onSaveConfig({
                    ...db.solverConfig,
                    enforceTeacherHoursRange: e.target.checked,
                  })
                }
                className="mt-0.5"
              />
              <div>
                <div className="font-medium text-slate-900">
                  บังคับคาบสอนครู 18–50 คาบ/สัปดาห์ (Hard)
                </div>
                <div className="text-xs text-slate-500">
                  ปิดชั่วคราวได้หากต้องการทดสอบจัดตารางจากไฟล์ Excel ดิบที่ยังมีครูสอนไม่ถึง 18 คาบ
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3">
              <input
                type="checkbox"
                checked={db.solverConfig.respectUnavailableSlots}
                onChange={(e) =>
                  onSaveConfig({
                    ...db.solverConfig,
                    respectUnavailableSlots: e.target.checked,
                  })
                }
                className="mt-0.5"
              />
              <div>
                <div className="font-medium text-slate-900">
                  หลีกเลี่ยงวัน/คาบที่ครูไม่สะดวก (Soft)
                </div>
                <div className="text-xs text-slate-500">
                  หากจำเป็นจริงๆ จะยอมจัดลงและขึ้นแจ้งเตือนให้ทราบ
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3">
              <input
                type="checkbox"
                checked={db.solverConfig.scheduleHomerooms}
                onChange={(e) =>
                  onSaveConfig({
                    ...db.solverConfig,
                    scheduleHomerooms: e.target.checked,
                  })
                }
                className="mt-0.5"
              />
              <div>
                <div className="font-medium text-slate-900">
                  จัดคาบ Home Room 1 คาบตามคำขอ (Soft)
                </div>
                <div className="text-xs text-slate-500">
                  พยายามลงวัน/คาบที่ครูระบุ หากไม่ได้จะหาคาบว่างอื่นให้
                </div>
              </div>
            </label>
          </div>

          {hardPreErrors.length > 0 && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertOctagon className="h-4 w-4" />
                ยังพบ {hardPreErrors.length} เงื่อนไขที่ไม่ผ่านเกณฑ์บังคับ
              </div>
              <p className="mt-1">
                กดปุ่ม &ldquo;จัดสมดุลตัวอย่างให้ครบ 18-50 คาบ&rdquo; ด้านซ้าย หรือแก้ไขในหน้ามอบหมายสอน
                (หรือติ๊กปิดบังคับชั่วคราวเพื่อดูตัวอย่างตาราง)
              </p>
            </div>
          )}

          <div className="space-y-2 pt-2">
            <button
              onClick={onAutoGenerate}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
            >
              <Sparkles className="h-4 w-4" />
              จัดตารางสอนอัตโนมัติ (Auto-Schedule)
            </button>

            <div className="grid grid-cols-2 gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleExcelUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                นำเข้าจาก Excel
              </button>
              <button
                type="button"
                onClick={onResetSeed}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4 text-slate-500" />
                รีเซ็ตข้อมูลตั้งต้น
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
