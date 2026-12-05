export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export type EducationLevel = 'ปวช.' | 'ปวส.';

export type RoomType = 'lab' | 'lecture' | 'company' | 'activity';

export type EntryType = 'teaching' | 'activity' | 'homeroom' | 'plc';

export interface TimeSlotDef {
  period: number;
  label: string;
  startTime: string;
  endTime: string;
  isLunchOption?: boolean;
}

export interface Signatory {
  role: string;
  name: string;
}

export interface InstitutionInfo {
  id: string;
  name: string;
  flagCeremonyTime: string;
  signatories: Signatory[];
}

export interface Semester {
  id: string;
  term: number;
  year: string;
  isActive: boolean;
}

export interface Department {
  id: string;
  code: string;
  name: string;
}

export interface TeacherSlotPref {
  day: DayOfWeek;
  period: number;
}

export interface TeacherHomeroomPref {
  enabled: boolean;
  groupId: string;
  preferredDay: DayOfWeek;
  preferredPeriod: number;
}

export interface Teacher {
  id: string;
  code: string;
  shortOrder?: number;
  name: string;
  nickname?: string;
  degree: string;
  position: string;
  departmentId: string;
  minHours: number;
  maxHours: number;
  unavailableSlots: TeacherSlotPref[];
  homeroom: TeacherHomeroomPref;
}

export interface StudentGroup {
  id: string;
  code: string;
  name: string;
  shortName: string;
  level: EducationLevel;
  year: number;
  studentCount: number;
  departmentId: string;
}

export interface Classroom {
  id: string;
  code: string;
  name: string;
  type: RoomType;
  capacity: number;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  theoryHours: number;
  practiceHours: number;
  credits: number;
  totalHours: number;
  roomType: RoomType;
}

export type AssignmentMode = 'combined' | 'split';

export interface TeachingAssignment {
  id: string;
  semesterId: string;
  subjectId: string;
  teacherIds: string[];
  groupIds: string[];
  mode: AssignmentMode;
  hoursPerGroup: number;
  /** How many periods per session block for each group, e.g. [2, 3] */
  sessionSplits: number[];
  preferredRoomId?: string;
  note?: string;
}

export interface ScheduleEntry {
  id: string;
  semesterId: string;
  day: DayOfWeek;
  period: number;
  duration: number;
  entryType: EntryType;
  assignmentId?: string;
  subjectId?: string;
  subjectCode: string;
  subjectName: string;
  teacherIds: string[];
  groupIds: string[];
  roomId?: string;
  isLocked?: boolean;
  softViolations?: string[];
}

export interface SolverWarning {
  severity: 'error' | 'warning' | 'info';
  category: 'hard_precheck' | 'soft_unavailable' | 'soft_homeroom' | 'unplaced';
  message: string;
  teacherId?: string;
  groupId?: string;
  assignmentId?: string;
}

export interface SolverConfig {
  enforceTeacherHoursRange: boolean;
  minTeacherHours: number;
  maxTeacherHours: number;
  countActivityInTeacherHours: boolean;
  countHomeroomInTeacherHours: boolean;
  respectUnavailableSlots: boolean;
  scheduleHomerooms: boolean;
}

export interface TimetableSnapshot {
  id: string;
  semesterId: string;
  entries: ScheduleEntry[];
  warnings: SolverWarning[];
  score: number;
  generatedAt: string;
}

export interface AppDatabase {
  institution: InstitutionInfo;
  semesters: Semester[];
  departments: Department[];
  teachers: Teacher[];
  studentGroups: StudentGroup[];
  rooms: Classroom[];
  subjects: Subject[];
  assignments: TeachingAssignment[];
  timetable: TimetableSnapshot | null;
  solverConfig: SolverConfig;
}
