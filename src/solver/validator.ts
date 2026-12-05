import { ACTIVITY_RESERVATION, DAYS_OF_WEEK, LUNCH_PERIODS } from '../data/constants';
import type {
  AppDatabase,
  DayOfWeek,
  ScheduleEntry,
  SolverWarning,
  TeachingAssignment,
} from '../types/timetable';

export interface TeacherLoadSummary {
  teacherId: string;
  teacherName: string;
  teachingHours: number;
  activityHours: number;
  homeroomHours: number;
  countedHours: number;
  minAllowed: number;
  maxAllowed: number;
  isValid: boolean;
}

export interface ValidationReport {
  isValid: boolean;
  hardErrors: string[];
  softWarnings: string[];
  entryErrors: Record<string, string[]>;
  teacherLoads: TeacherLoadSummary[];
}

export function getAssignmentTotalTeacherHours(assignment: TeachingAssignment): number {
  const splitSum =
    assignment.sessionSplits.length > 0
      ? assignment.sessionSplits.reduce((acc, v) => acc + v, 0)
      : assignment.hoursPerGroup;
  if (assignment.mode === 'combined') {
    return splitSum;
  }
  return splitSum * Math.max(1, assignment.groupIds.length);
}

export function computeTeacherLoadsFromAssignments(db: AppDatabase, semesterId: string): TeacherLoadSummary[] {
  const { teachers, assignments, solverConfig } = db;
  const activeAssignments = assignments.filter((a) => a.semesterId === semesterId);

  return teachers.map((teacher) => {
    let teachingHours = 0;
    for (const assign of activeAssignments) {
      if (assign.teacherIds.includes(teacher.id)) {
        teachingHours += getAssignmentTotalTeacherHours(assign);
      }
    }
    const activityHours = 0;
    const homeroomHours = teacher.homeroom.enabled ? 1 : 0;
    const countedHours =
      teachingHours +
      (solverConfig.countActivityInTeacherHours ? activityHours : 0) +
      (solverConfig.countHomeroomInTeacherHours ? homeroomHours : 0);

    const minAllowed = solverConfig.minTeacherHours;
    const maxAllowed = solverConfig.maxTeacherHours;
    const isValid =
      !solverConfig.enforceTeacherHoursRange ||
      (countedHours >= minAllowed && countedHours <= maxAllowed);

    return {
      teacherId: teacher.id,
      teacherName: teacher.name,
      teachingHours,
      activityHours,
      homeroomHours,
      countedHours,
      minAllowed,
      maxAllowed,
      isValid,
    };
  });
}

export function preValidateForScheduling(
  db: AppDatabase,
  semesterId: string,
): SolverWarning[] {
  const warnings: SolverWarning[] = [];
  const loads = computeTeacherLoadsFromAssignments(db, semesterId);

  if (db.solverConfig.enforceTeacherHoursRange) {
    for (const load of loads) {
      if (!load.isValid) {
        warnings.push({
          severity: 'error',
          category: 'hard_precheck',
          teacherId: load.teacherId,
          message: `${load.teacherName} มีคาบสอน ${load.countedHours} คาบ/สัปดาห์ (เกณฑ์บังคับ ${load.minAllowed}-${load.maxAllowed} คาบ)`,
        });
      }
    }
  }

  // Max available slots per group per week = 55 total - 5 lunch - 2 Wed activity = 48
  const activeAssignments = db.assignments.filter((a) => a.semesterId === semesterId);
  for (const group of db.studentGroups) {
    let groupHours = 0;
    for (const assign of activeAssignments) {
      if (assign.groupIds.includes(group.id)) {
        const hrs =
          assign.sessionSplits.length > 0
            ? assign.sessionSplits.reduce((s, x) => s + x, 0)
            : assign.hoursPerGroup;
        groupHours += hrs;
      }
    }
    if (groupHours > 48) {
      warnings.push({
        severity: 'error',
        category: 'hard_precheck',
        groupId: group.id,
        message: `กลุ่ม ${group.shortName} มีคาบเรียนรวม ${groupHours} คาบ เกินขีดจำกัดสูงสุด 48 คาบ/สัปดาห์ (หักพัก 5 คาบ และกิจกรรมพุธ 2 คาบ)`,
      });
    }
  }

  return warnings;
}

export function getCoveredPeriods(entry: Pick<ScheduleEntry, 'period' | 'duration'>): number[] {
  const res: number[] = [];
  for (let i = 0; i < entry.duration; i++) {
    res.push(entry.period + i);
  }
  return res;
}

export function validateTimetable(
  db: AppDatabase,
  entries: ScheduleEntry[],
  semesterId: string,
): ValidationReport {
  const hardErrors: string[] = [];
  const softWarnings: string[] = [];
  const entryErrors: Record<string, string[]> = {};

  const pushEntryError = (entryId: string, msg: string) => {
    if (!entryErrors[entryId]) entryErrors[entryId] = [];
    if (!entryErrors[entryId].includes(msg)) {
      entryErrors[entryId].push(msg);
    }
    if (!hardErrors.includes(msg)) {
      hardErrors.push(msg);
    }
  };

  const roomMap = new Map(db.rooms.map((r) => [r.id, r]));
  const teacherMap = new Map(db.teachers.map((t) => [t.id, t]));
  const groupMap = new Map(db.studentGroups.map((g) => [g.id, g]));

  const teacherSlotMap = new Map<string, ScheduleEntry[]>();
  const groupSlotMap = new Map<string, ScheduleEntry[]>();
  const roomSlotMap = new Map<string, ScheduleEntry[]>();

  for (const entry of entries) {
    const periods = getCoveredPeriods(entry);
    for (const p of periods) {
      if (p < 1 || p > 11) {
        pushEntryError(entry.id, `${entry.subjectCode} อยู่นอกช่วงคาบ 1-11`);
        continue;
      }

      if (
        entry.day === ACTIVITY_RESERVATION.day &&
        (ACTIVITY_RESERVATION.periods as readonly number[]).includes(p) &&
        entry.entryType !== 'activity'
      ) {
        pushEntryError(
          entry.id,
          `${entry.subjectCode} ทับคาบกิจกรรมวันพุธ (คาบ 8-9)`,
        );
      }

      for (const tid of entry.teacherIds) {
        const key = `${tid}|${entry.day}|${p}`;
        const list = teacherSlotMap.get(key) ?? [];
        list.push(entry);
        teacherSlotMap.set(key, list);

        const teacher = teacherMap.get(tid);
        if (
          teacher &&
          db.solverConfig.respectUnavailableSlots &&
          teacher.unavailableSlots.some((u) => u.day === entry.day && u.period === p)
        ) {
          const warn = `${teacher.name} ถูกจัดสอนช่วงไม่สะดวก (${entry.day} คาบ ${p})`;
          if (!softWarnings.includes(warn)) softWarnings.push(warn);
        }
      }

      for (const gid of entry.groupIds) {
        const key = `${gid}|${entry.day}|${p}`;
        const list = groupSlotMap.get(key) ?? [];
        list.push(entry);
        groupSlotMap.set(key, list);
      }

      if (entry.roomId) {
        const room = roomMap.get(entry.roomId);
        const allowShare = room && (room.type === 'company' || room.type === 'activity');
        if (!allowShare) {
          const key = `${entry.roomId}|${entry.day}|${p}`;
          const list = roomSlotMap.get(key) ?? [];
          list.push(entry);
          roomSlotMap.set(key, list);
        }
      }
    }
  }

  for (const [key, list] of teacherSlotMap.entries()) {
    if (list.length > 1) {
      const [tid, day, p] = key.split('|');
      const tName = teacherMap.get(tid)?.name ?? tid;
      const msg = `ครูชนกัน: ${tName} (${dayLabel(day as DayOfWeek)} คาบ ${p})`;
      for (const e of list) pushEntryError(e.id, msg);
    }
  }

  for (const [key, list] of groupSlotMap.entries()) {
    if (list.length > 1) {
      const [gid, day, p] = key.split('|');
      const gName = groupMap.get(gid)?.shortName ?? gid;
      const msg = `กลุ่มเรียนชนกัน: ${gName} (${dayLabel(day as DayOfWeek)} คาบ ${p})`;
      for (const e of list) pushEntryError(e.id, msg);
    }
  }

  for (const [key, list] of roomSlotMap.entries()) {
    if (list.length > 1) {
      const [rid, day, p] = key.split('|');
      const rName = roomMap.get(rid)?.code ?? rid;
      const msg = `ห้องเรียนชนกัน: ${rName} (${dayLabel(day as DayOfWeek)} คาบ ${p})`;
      for (const e of list) pushEntryError(e.id, msg);
    }
  }

  // Check lunch constraint (period 4 or 5 must be free every day for every group)
  for (const group of db.studentGroups) {
    for (const day of DAYS_OF_WEEK) {
      const p4Busy = (groupSlotMap.get(`${group.id}|${day.key}|${LUNCH_PERIODS[0]}`)?.length ?? 0) > 0;
      const p5Busy = (groupSlotMap.get(`${group.id}|${day.key}|${LUNCH_PERIODS[1]}`)?.length ?? 0) > 0;
      if (p4Busy && p5Busy) {
        const msg = `กลุ่ม ${group.shortName} ไม่มีคาบพักกลางวัน (ทั้งคาบ 4 และ 5 ไม่ว่างใน${day.label})`;
        const offending = [
          ...(groupSlotMap.get(`${group.id}|${day.key}|4`) ?? []),
          ...(groupSlotMap.get(`${group.id}|${day.key}|5`) ?? []),
        ];
        for (const e of offending) pushEntryError(e.id, msg);
      }
    }
  }

  // Teacher weekly load summary from actual schedule entries
  const teacherLoads: TeacherLoadSummary[] = db.teachers.map((teacher) => {
    let teachingHours = 0;
    let activityHours = 0;
    let homeroomHours = 0;

    for (const e of entries) {
      if (e.semesterId !== semesterId) continue;
      if (!e.teacherIds.includes(teacher.id)) continue;
      if (e.entryType === 'teaching') teachingHours += e.duration;
      else if (e.entryType === 'activity') activityHours += e.duration;
      else if (e.entryType === 'homeroom') homeroomHours += e.duration;
    }

    const countedHours =
      teachingHours +
      (db.solverConfig.countActivityInTeacherHours ? activityHours : 0) +
      (db.solverConfig.countHomeroomInTeacherHours ? homeroomHours : 0);

    const minAllowed = db.solverConfig.minTeacherHours;
    const maxAllowed = db.solverConfig.maxTeacherHours;
    const isValid =
      !db.solverConfig.enforceTeacherHoursRange ||
      (countedHours >= minAllowed && countedHours <= maxAllowed);

    if (!isValid) {
      hardErrors.push(
        `${teacher.name} มีคาบสอน ${countedHours} คาบ/สัปดาห์ (ต้องอยู่ระหว่าง ${minAllowed}-${maxAllowed} คาบ)`,
      );
    }

    return {
      teacherId: teacher.id,
      teacherName: teacher.name,
      teachingHours,
      activityHours,
      homeroomHours,
      countedHours,
      minAllowed,
      maxAllowed,
      isValid,
    };
  });

  return {
    isValid: hardErrors.length === 0,
    hardErrors,
    softWarnings,
    entryErrors,
    teacherLoads,
  };
}

function dayLabel(day: DayOfWeek): string {
  return DAYS_OF_WEEK.find((d) => d.key === day)?.label ?? day;
}
