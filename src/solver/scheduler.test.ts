import { describe, expect, it } from 'vitest';
import { createBalancedAssignmentsForAllTeachers, createSeedDatabase } from '../data/seedData';
import { generateTimetable } from './scheduler';
import { preValidateForScheduling, validateTimetable } from './validator';

describe('Timetable Scheduler & Hard Constraints', () => {
  it('flags teachers below 18 hours in raw Excel seed data during strict pre-validation', () => {
    const db = createSeedDatabase();
    const warnings = preValidateForScheduling(db, 'sem-2-2569');
    const errorMessages = warnings.filter((w) => w.severity === 'error').map((w) => w.message);

    // Raw Excel has teachers under 18 teaching hours (ภูบดี 12, ชนาวีร์ 14, สุภัค 17, ศิริอาภา 0)
    expect(errorMessages.some((m) => m.includes('ภูบดี'))).toBe(true);
    expect(errorMessages.some((m) => m.includes('ชนาวีร์'))).toBe(true);
    expect(errorMessages.some((m) => m.includes('สุภัค'))).toBe(true);
    expect(errorMessages.some((m) => m.includes('ศิริอาภา'))).toBe(true);
  });

  it('satisfies all structural hard constraints (Mon-Fri, periods 1-11, lunch 4 or 5, Wed 8-9 activity, no clashes)', () => {
    const db = createSeedDatabase();
    // Relax 18-50 teacher hours check for raw Excel dataset so we can verify grid placement
    db.solverConfig.enforceTeacherHoursRange = false;

    const snapshot = generateTimetable(db, { semesterId: 'sem-2-2569' });
    const unplaced = snapshot.warnings.filter((w) => w.category === 'unplaced');
    expect(unplaced).toHaveLength(0);

    // Verify Wednesday periods 8-9 reserved as activity
    const wedActivity = snapshot.entries.find(
      (e) => e.day === 'wed' && e.period === 8 && e.duration === 2 && e.entryType === 'activity',
    );
    expect(wedActivity).toBeDefined();
    expect(wedActivity?.groupIds).toHaveLength(db.studentGroups.length);

    // Verify no teaching entry lands on Wed 8 or 9
    const wedOverlap = snapshot.entries.filter(
      (e) =>
        e.entryType !== 'activity' &&
        e.day === 'wed' &&
        (e.period <= 9 && e.period + e.duration - 1 >= 8),
    );
    expect(wedOverlap).toHaveLength(0);

    // Full validator check
    const report = validateTimetable(db, snapshot.entries, 'sem-2-2569');
    expect(report.isValid).toBe(true);
    expect(report.hardErrors).toHaveLength(0);
  });

  it('passes strict 18-50 teacher hour constraint when all teachers are assigned 18-50 periods', () => {
    const db = createSeedDatabase();
    db.assignments = createBalancedAssignmentsForAllTeachers(db, 'sem-2-2569');

    const snapshot = generateTimetable(db, { semesterId: 'sem-2-2569' });
    const report = validateTimetable(db, snapshot.entries, 'sem-2-2569');
    expect(report.hardErrors).toEqual([]);
    expect(report.isValid).toBe(true);
    for (const load of report.teacherLoads) {
      expect(load.countedHours).toBeGreaterThanOrEqual(18);
      expect(load.countedHours).toBeLessThanOrEqual(50);
    }
  });

  it('respects soft constraints (teacher unavailable slots & homeroom) when feasible and gracefully falls back if impossible', () => {
    const db = createSeedDatabase();
    db.solverConfig.enforceTeacherHoursRange = false;

    // Set teacher unavailable slot on Monday periods 1-4
    const t2 = db.teachers.find((t) => t.id === 't-901002')!;
    t2.unavailableSlots = [
      { day: 'mon', period: 1 },
      { day: 'mon', period: 2 },
      { day: 'mon', period: 3 },
      { day: 'mon', period: 4 },
    ];
    // Request homeroom on Wed period 8 (impossible because Wed 8-9 is Activity!) -> should gracefully move
    t2.homeroom = {
      enabled: true,
      groupId: 'g-693190101',
      preferredDay: 'wed',
      preferredPeriod: 8,
    };

    const snapshot = generateTimetable(db, { semesterId: 'sem-2-2569' });
    const t2MonMorning = snapshot.entries.filter(
      (e) =>
        e.teacherIds.includes('t-901002') &&
        e.day === 'mon' &&
        e.period <= 4,
    );
    expect(t2MonMorning).toHaveLength(0);

    // Homeroom should still be scheduled in another slot with a soft_homeroom warning
    const hr = snapshot.entries.find(
      (e) => e.entryType === 'homeroom' && e.teacherIds.includes('t-901002'),
    );
    expect(hr).toBeDefined();
    expect(hr?.day === 'wed' && (hr.period === 8 || hr.period === 9)).toBe(false);
    expect(snapshot.warnings.some((w) => w.category === 'soft_homeroom')).toBe(true);
  });
});
