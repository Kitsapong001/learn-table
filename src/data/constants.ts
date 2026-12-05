import type { DayOfWeek, SolverConfig, TimeSlotDef } from '../types/timetable';

export const DAYS_OF_WEEK: { key: DayOfWeek; label: string; short: string }[] = [
  { key: 'mon', label: 'วันจันทร์', short: 'จ.' },
  { key: 'tue', label: 'วันอังคาร', short: 'อ.' },
  { key: 'wed', label: 'วันพุธ', short: 'พ.' },
  { key: 'thu', label: 'วันพฤหัสบดี', short: 'พฤ.' },
  { key: 'fri', label: 'วันศุกร์', short: 'ศ.' },
];

export const PERIODS: TimeSlotDef[] = [
  { period: 1, label: 'คาบ 1', startTime: '08:30', endTime: '09:30' },
  { period: 2, label: 'คาบ 2', startTime: '09:30', endTime: '10:30' },
  { period: 3, label: 'คาบ 3', startTime: '10:30', endTime: '11:30' },
  { period: 4, label: 'คาบ 4', startTime: '11:30', endTime: '12:30', isLunchOption: true },
  { period: 5, label: 'คาบ 5', startTime: '12:30', endTime: '13:30', isLunchOption: true },
  { period: 6, label: 'คาบ 6', startTime: '13:30', endTime: '14:30' },
  { period: 7, label: 'คาบ 7', startTime: '14:30', endTime: '15:30' },
  { period: 8, label: 'คาบ 8', startTime: '15:30', endTime: '16:30' },
  { period: 9, label: 'คาบ 9', startTime: '16:30', endTime: '17:30' },
  { period: 10, label: 'คาบ 10', startTime: '17:30', endTime: '18:30' },
  { period: 11, label: 'คาบ 11', startTime: '18:30', endTime: '19:30' },
];

export const LUNCH_PERIODS = [4, 5] as const;

export const ACTIVITY_RESERVATION = {
  day: 'wed' as DayOfWeek,
  periods: [8, 9] as const,
  code: '30000-2002',
  name: 'กิจกรรมองค์การวิชาชีพ / กิจกรรม',
};

export const DEFAULT_SOLVER_CONFIG: SolverConfig = {
  enforceTeacherHoursRange: true,
  minTeacherHours: 18,
  maxTeacherHours: 50,
  countActivityInTeacherHours: false,
  countHomeroomInTeacherHours: false,
  respectUnavailableSlots: true,
  scheduleHomerooms: true,
};

export const ROOM_TYPE_LABELS: Record<string, string> = {
  lab: 'ห้องปฏิบัติการคอมพิวเตอร์',
  lecture: 'ห้องเรียนทฤษฎี',
  company: 'สถานประกอบการ (ทวิภาคี)',
  activity: 'พื้นที่กิจกรรม',
};
