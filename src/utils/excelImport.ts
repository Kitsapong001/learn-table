import * as XLSX from 'xlsx';
import { suggestSessionSplits } from '../data/seedData';
import type {
  AppDatabase,
  Department,
  EducationLevel,
  Semester,
  StudentGroup,
  Subject,
  Teacher,
} from '../types/timetable';

export interface ExcelImportSummary {
  teachersImported: number;
  groupsImported: number;
  departmentsImported: number;
  semestersImported: number;
  subjectsImported: number;
}

export async function importFromExcelFile(
  file: File,
  currentDb: AppDatabase,
): Promise<{ nextDb: AppDatabase; summary: ExcelImportSummary }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const nextDb: AppDatabase = structuredClone(currentDb);

  const summary: ExcelImportSummary = {
    teachersImported: 0,
    groupsImported: 0,
    departmentsImported: 0,
    semestersImported: 0,
    subjectsImported: 0,
  };

  // 1. แผนกวิชา
  const deptSheet = workbook.Sheets['แผนกวิชา'];
  if (deptSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(deptSheet);
    const depts: Department[] = rows
      .filter((r) => r['รหัสแผนกวิชา'] && r['ชื่อแผนกวิชา'])
      .map((r) => ({
        id: `dept-${String(r['รหัสแผนกวิชา']).trim()}`,
        code: String(r['รหัสแผนกวิชา']).trim(),
        name: String(r['ชื่อแผนกวิชา']).trim(),
      }));
    if (depts.length > 0) {
      nextDb.departments = depts;
      summary.departmentsImported = depts.length;
    }
  }

  const defaultDeptId = nextDb.departments[0]?.id ?? 'dept-901';

  // 2. ภาคเรียน
  const semSheet = workbook.Sheets['ภาคเรียน'];
  if (semSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(semSheet);
    const sems: Semester[] = rows
      .filter((r) => r['ภาคเรียนที่'] && r['ปีการศึกษา'])
      .map((r, idx) => ({
        id: `sem-${String(r['ภาคเรียนที่']).trim()}-${String(r['ปีการศึกษา']).trim()}`,
        term: Number(r['ภาคเรียนที่']) || 1,
        year: String(r['ปีการศึกษา']).trim(),
        isActive: idx === rows.length - 1,
      }));
    if (sems.length > 0) {
      nextDb.semesters = sems;
      summary.semestersImported = sems.length;
    }
  }

  // 3. รายชื่อครู
  const teacherSheet = workbook.Sheets['รายชื่อครู'];
  if (teacherSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(teacherSheet);
    const existingByCode = new Map(currentDb.teachers.map((t) => [t.code, t]));
    const teachers: Teacher[] = rows
      .filter((r) => r['รหัส'] && r['ชื่อ-สกุล'])
      .map((r, idx) => {
        const code = String(r['รหัส']).trim();
        const prev = existingByCode.get(code);
        return {
          id: prev?.id ?? `t-${code}`,
          code,
          shortOrder: prev?.shortOrder ?? idx + 1,
          name: String(r['ชื่อ-สกุล']).trim(),
          nickname: prev?.nickname,
          degree: String(r['วุฒิการศึกษา'] ?? '').trim(),
          position: String(r['ตำแหน่ง'] ?? '').trim(),
          departmentId: defaultDeptId,
          minHours: prev?.minHours ?? 18,
          maxHours: prev?.maxHours ?? 50,
          unavailableSlots: prev?.unavailableSlots ?? [],
          homeroom: prev?.homeroom ?? {
            enabled: false,
            groupId: nextDb.studentGroups[0]?.id ?? '',
            preferredDay: 'mon',
            preferredPeriod: 1,
          },
        };
      });
    if (teachers.length > 0) {
      nextDb.teachers = teachers;
      summary.teachersImported = teachers.length;
    }
  }

  // 4. กลุ่มเรียน
  const groupSheet = workbook.Sheets['กลุ่มเรียน'];
  if (groupSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(groupSheet);
    const groups: StudentGroup[] = rows
      .filter((r) => r['รหัสกลุ่มเรียน'] && r['ชื่อกลุ่มเรียน'])
      .map((r) => {
        const code = String(r['รหัสกลุ่มเรียน']).trim();
        const shortName = String(r['ชื่อย่อกลุ่มเรียน'] ?? r['ชื่อกลุ่มเรียน']).trim();
        const level: EducationLevel = shortName.startsWith('ส') ? 'ปวส.' : 'ปวช.';
        const yearMatch = shortName.match(/(\d+)\//);
        const year = yearMatch ? Number(yearMatch[1]) : 1;
        return {
          id: `g-${code}`,
          code,
          name: String(r['ชื่อกลุ่มเรียน']).trim(),
          shortName,
          level,
          year,
          studentCount: 30,
          departmentId: defaultDeptId,
        };
      });
    if (groups.length > 0) {
      nextDb.studentGroups = groups;
      summary.groupsImported = groups.length;
    }
  }

  // 5. วิชา+ครูผู้สอน (ดึงรายวิชาใหม่ที่อาจยังไม่มี)
  const subjectSheet = workbook.Sheets['วิชา+ครูผู้สอน'];
  if (subjectSheet) {
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(subjectSheet, { header: 1 });
    const subjectMap = new Map(nextDb.subjects.map((s) => [s.code, s]));
    let added = 0;

    for (const row of matrix) {
      const codeRaw = row[0];
      const nameRaw = row[1];
      if (typeof codeRaw !== 'string' || !/^\d{5}-\d{4}$/.test(codeRaw.trim())) continue;
      const code = codeRaw.trim();
      const name = String(nameRaw ?? '').trim();
      const tHrs = Number(row[2]) || 0;
      const pHrs = Number(row[3]) || 0;
      const credits = Number(row[4]) || 0;
      const totalHrs = Number(row[5]) || tHrs + pHrs;
      if (!subjectMap.has(code) && name) {
        const sub: Subject = {
          id: `sub-${code}`,
          code,
          name,
          theoryHours: tHrs,
          practiceHours: pHrs,
          credits,
          totalHours: totalHrs,
          roomType: pHrs > 0 ? 'lab' : 'lecture',
        };
        subjectMap.set(code, sub);
        added++;
      }
    }

    if (added > 0) {
      nextDb.subjects = Array.from(subjectMap.values());
      summary.subjectsImported = added;
    }
  }

  void suggestSessionSplits;
  return { nextDb, summary };
}
