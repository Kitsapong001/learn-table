import { ACTIVITY_RESERVATION, DAYS_OF_WEEK } from '../data/constants';
import type {
  AppDatabase,
  Classroom,
  DayOfWeek,
  ScheduleEntry,
  SolverWarning,
  Subject,
  Teacher,
  TimetableSnapshot,
} from '../types/timetable';
import { getCoveredPeriods, preValidateForScheduling } from './validator';

interface SessionTask {
  taskId: string;
  assignmentId: string;
  subject: Subject;
  teacherIds: string[];
  groupIds: string[];
  duration: number;
  preferredRoomId?: string;
}

interface PlacementState {
  entries: ScheduleEntry[];
  teacherBusy: Set<string>; // `${tid}|${day}|${p}`
  groupBusy: Set<string>;   // `${gid}|${day}|${p}`
  roomBusy: Set<string>;    // `${rid}|${day}|${p}`
  groupDayAssignments: Set<string>; // `${gid}|${day}|${assignmentId}`
}

function isRoomShareable(room?: Classroom): boolean {
  return Boolean(room && (room.type === 'company' || room.type === 'activity'));
}

function createEmptyState(roomMap: Map<string, Classroom>): PlacementState {
  void roomMap;
  return {
    entries: [],
    teacherBusy: new Set(),
    groupBusy: new Set(),
    roomBusy: new Set(),
    groupDayAssignments: new Set(),
  };
}

function cloneState(s: PlacementState): PlacementState {
  return {
    entries: [...s.entries],
    teacherBusy: new Set(s.teacherBusy),
    groupBusy: new Set(s.groupBusy),
    roomBusy: new Set(s.roomBusy),
    groupDayAssignments: new Set(s.groupDayAssignments),
  };
}

function canPlaceTeacherAndGroups(
  state: PlacementState,
  day: DayOfWeek,
  startPeriod: number,
  duration: number,
  teacherIds: string[],
  groupIds: string[],
  entryType: ScheduleEntry['entryType'],
  teacherMap: Map<string, Teacher>,
  allowTeacherUnavailable: boolean,
): boolean {
  if (startPeriod < 1 || startPeriod + duration - 1 > 11) return false;

  for (let offset = 0; offset < duration; offset++) {
    const p = startPeriod + offset;

    if (
      day === ACTIVITY_RESERVATION.day &&
      (ACTIVITY_RESERVATION.periods as readonly number[]).includes(p) &&
      entryType !== 'activity'
    ) {
      return false;
    }

    for (const tid of teacherIds) {
      if (state.teacherBusy.has(`${tid}|${day}|${p}`)) return false;
      if (!allowTeacherUnavailable) {
        const teacher = teacherMap.get(tid);
        if (teacher?.unavailableSlots.some((u) => u.day === day && u.period === p)) {
          return false;
        }
      }
    }

    for (const gid of groupIds) {
      if (state.groupBusy.has(`${gid}|${day}|${p}`)) return false;
    }
  }

  for (const gid of groupIds) {
    const p4TakenByNew = startPeriod <= 4 && 4 <= startPeriod + duration - 1;
    const p5TakenByNew = startPeriod <= 5 && 5 <= startPeriod + duration - 1;
    const p4Busy = p4TakenByNew || state.groupBusy.has(`${gid}|${day}|4`);
    const p5Busy = p5TakenByNew || state.groupBusy.has(`${gid}|${day}|5`);
    if (p4Busy && p5Busy) return false;
  }

  return true;
}

function isRoomFree(
  state: PlacementState,
  day: DayOfWeek,
  startPeriod: number,
  duration: number,
  roomId: string | undefined,
  roomMap: Map<string, Classroom>,
): boolean {
  if (!roomId) return true;
  if (isRoomShareable(roomMap.get(roomId))) return true;
  for (let offset = 0; offset < duration; offset++) {
    if (state.roomBusy.has(`${roomId}|${day}|${startPeriod + offset}`)) {
      return false;
    }
  }
  return true;
}

function canPlace(
  state: PlacementState,
  day: DayOfWeek,
  startPeriod: number,
  duration: number,
  teacherIds: string[],
  groupIds: string[],
  roomId: string | undefined,
  entryType: ScheduleEntry['entryType'],
  roomMap: Map<string, Classroom>,
  teacherMap: Map<string, Teacher>,
  allowTeacherUnavailable: boolean,
): boolean {
  return (
    canPlaceTeacherAndGroups(
      state,
      day,
      startPeriod,
      duration,
      teacherIds,
      groupIds,
      entryType,
      teacherMap,
      allowTeacherUnavailable,
    ) && isRoomFree(state, day, startPeriod, duration, roomId, roomMap)
  );
}

function addEntryToState(
  state: PlacementState,
  entry: ScheduleEntry,
  roomMap: Map<string, Classroom>,
): void {
  state.entries.push(entry);
  const shareableRoom = entry.roomId ? isRoomShareable(roomMap.get(entry.roomId)) : true;
  for (const p of getCoveredPeriods(entry)) {
    for (const tid of entry.teacherIds) {
      state.teacherBusy.add(`${tid}|${entry.day}|${p}`);
    }
    for (const gid of entry.groupIds) {
      state.groupBusy.add(`${gid}|${entry.day}|${p}`);
      if (entry.assignmentId) {
        state.groupDayAssignments.add(`${gid}|${entry.day}|${entry.assignmentId}`);
      }
    }
    if (entry.roomId && !shareableRoom) {
      state.roomBusy.add(`${entry.roomId}|${entry.day}|${p}`);
    }
  }
}

function scorePlacement(
  state: PlacementState,
  task: SessionTask,
  day: DayOfWeek,
  startPeriod: number,
  roomId: string | undefined,
  teacherMap: Map<string, Teacher>,
  respectUnavailable: boolean,
  jitter: number,
): number {
  let penalty = jitter;

  // Prefer daytime periods 1-7 over periods 8-11
  for (let i = 0; i < task.duration; i++) {
    const p = startPeriod + i;
    if (p >= 10) penalty += 60;
    else if (p >= 8) penalty += 25;

    if (respectUnavailable) {
      for (const tid of task.teacherIds) {
        const teacher = teacherMap.get(tid);
        if (teacher?.unavailableSlots.some((u) => u.day === day && u.period === p)) {
          penalty += 1500;
        }
      }
    }
  }

  // Prefer spreading sessions of the same assignment across different days
  for (const gid of task.groupIds) {
    if (state.groupDayAssignments.has(`${gid}|${day}|${task.assignmentId}`)) {
      penalty += 140;
    }
  }

  // Prefer preferred room
  if (task.preferredRoomId && roomId !== task.preferredRoomId) {
    penalty += 30;
  }

  // Slight preference for placing lunch at period 4 or 5 cleanly (avoid starting at period 4/5 unnecessarily if 1-3 fits)
  if (startPeriod === 4 || startPeriod === 5) {
    penalty += 6;
  }

  // Compactness: prefer slots adjacent to already scheduled slots for the same group on that day
  let hasAdjacent = false;
  for (const gid of task.groupIds) {
    if (
      state.groupBusy.has(`${gid}|${day}|${startPeriod - 1}`) ||
      state.groupBusy.has(`${gid}|${day}|${startPeriod + task.duration}`)
    ) {
      hasAdjacent = true;
    }
  }
  if (!hasAdjacent) {
    penalty += 4;
  }

  return penalty;
}

function getCandidateRooms(
  task: SessionTask,
  rooms: Classroom[],
): (string | undefined)[] {
  if (task.preferredRoomId) {
    const others = rooms
      .filter((r) => r.id !== task.preferredRoomId && r.type === task.subject.roomType)
      .map((r) => r.id);
    const fallback = rooms
      .filter((r) => r.id !== task.preferredRoomId && r.type !== task.subject.roomType && r.type !== 'activity')
      .map((r) => r.id);
    return [task.preferredRoomId, ...others, ...fallback];
  }

  const preferredType = rooms
    .filter((r) => r.type === task.subject.roomType)
    .map((r) => r.id);
  const secondary = rooms
    .filter((r) => r.type !== task.subject.roomType && r.type !== 'activity' && r.type !== 'company')
    .map((r) => r.id);

  const list = [...preferredType, ...secondary];
  return list.length > 0 ? list : [undefined];
}

function buildTasks(db: AppDatabase, semesterId: string, lockedEntries: ScheduleEntry[]): SessionTask[] {
  const subjectMap = new Map(db.subjects.map((s) => [s.id, s]));
  const tasks: SessionTask[] = [];

  // Count durations already satisfied by locked teaching entries
  const lockedDurationByKey = new Map<string, number>();
  for (const entry of lockedEntries) {
    if (entry.entryType !== 'teaching' || !entry.assignmentId) continue;
    const key =
      entry.groupIds.length > 1
        ? `${entry.assignmentId}|combined`
        : `${entry.assignmentId}|${entry.groupIds[0] ?? ''}`;
    lockedDurationByKey.set(key, (lockedDurationByKey.get(key) ?? 0) + entry.duration);
  }

  for (const assign of db.assignments) {
    if (assign.semesterId !== semesterId) continue;
    const subject = subjectMap.get(assign.subjectId);
    if (!subject) continue;

    const splits =
      assign.sessionSplits.length > 0
        ? assign.sessionSplits
        : [assign.hoursPerGroup];

    if (assign.mode === 'combined') {
      let lockedUsed = lockedDurationByKey.get(`${assign.id}|combined`) ?? 0;
      splits.forEach((dur, idx) => {
        if (lockedUsed >= dur) {
          lockedUsed -= dur;
          return;
        }
        const rem = dur - lockedUsed;
        lockedUsed = 0;
        tasks.push({
          taskId: `${assign.id}-comb-${idx}`,
          assignmentId: assign.id,
          subject,
          teacherIds: assign.teacherIds,
          groupIds: assign.groupIds,
          duration: rem,
          preferredRoomId: assign.preferredRoomId,
        });
      });
    } else {
      for (const gid of assign.groupIds) {
        let lockedUsed = lockedDurationByKey.get(`${assign.id}|${gid}`) ?? 0;
        splits.forEach((dur, idx) => {
          if (lockedUsed >= dur) {
            lockedUsed -= dur;
            return;
          }
          const rem = dur - lockedUsed;
          lockedUsed = 0;
          tasks.push({
            taskId: `${assign.id}-${gid}-${idx}`,
            assignmentId: assign.id,
            subject,
            teacherIds: assign.teacherIds,
            groupIds: [gid],
            duration: rem,
            preferredRoomId: assign.preferredRoomId,
          });
        });
      }
    }
  }

  return tasks;
}

function deterministicRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface ChosenPlacement {
  day: DayOfWeek;
  period: number;
  roomId: string | undefined;
  penalty: number;
}

function findBestPlacementForTask(
  state: PlacementState,
  task: SessionTask,
  candidateRooms: (string | undefined)[],
  roomMap: Map<string, Classroom>,
  teacherMap: Map<string, Teacher>,
  respectUnavailableSlots: boolean,
  jitterFn: () => number,
): ChosenPlacement | null {
  const passModes = respectUnavailableSlots ? [false, true] : [true];
  for (const allowUnavailable of passModes) {
    let best: ChosenPlacement | null = null;
    for (const dayInfo of DAYS_OF_WEEK) {
      for (let p = 1; p <= 11 - task.duration + 1; p++) {
        if (
          !canPlaceTeacherAndGroups(
            state,
            dayInfo.key,
            p,
            task.duration,
            task.teacherIds,
            task.groupIds,
            'teaching',
            teacherMap,
            allowUnavailable,
          )
        ) {
          continue;
        }
        for (const rid of candidateRooms) {
          if (isRoomFree(state, dayInfo.key, p, task.duration, rid, roomMap)) {
            const penalty = scorePlacement(
              state,
              task,
              dayInfo.key,
              p,
              rid,
              teacherMap,
              respectUnavailableSlots,
              jitterFn(),
            );
            if (!best || penalty < best.penalty) {
              best = { day: dayInfo.key, period: p, roomId: rid, penalty };
            }
            break;
          }
        }
      }
    }
    if (best) return best;
  }
  return null;
}

export interface SolveOptions {
  semesterId: string;
  preserveLocked?: boolean;
  existingEntries?: ScheduleEntry[];
  maxAttempts?: number;
}

export function generateTimetable(
  db: AppDatabase,
  options: SolveOptions,
): TimetableSnapshot {
  const { semesterId, preserveLocked = true, existingEntries = [], maxAttempts = 24 } = options;

  const warnings: SolverWarning[] = preValidateForScheduling(db, semesterId);
  const precheckErrors = warnings.filter((w) => w.severity === 'error');

  const roomMap = new Map(db.rooms.map((r) => [r.id, r]));
  const teacherMap = new Map(db.teachers.map((t) => [t.id, t]));
  const groupMap = new Map(db.studentGroups.map((g) => [g.id, g]));

  const lockedEntries = preserveLocked
    ? existingEntries.filter(
        (e) => e.semesterId === semesterId && e.isLocked && e.entryType !== 'activity',
      )
    : [];

  // Build base state with Wednesday activity (periods 8-9) for all groups + locked entries
  const baseState = createEmptyState(roomMap);
  const activityRoom = db.rooms.find((r) => r.type === 'activity')?.id;

  if (db.studentGroups.length > 0) {
    addEntryToState(
      baseState,
      {
        id: `act-wed-8-9`,
        semesterId,
        day: ACTIVITY_RESERVATION.day,
        period: 8,
        duration: 2,
        entryType: 'activity',
        subjectCode: ACTIVITY_RESERVATION.code,
        subjectName: ACTIVITY_RESERVATION.name,
        teacherIds: [],
        groupIds: db.studentGroups.map((g) => g.id),
        roomId: activityRoom,
        isLocked: true,
      },
      roomMap,
    );
  }

  for (const locked of lockedEntries) {
    addEntryToState(baseState, locked, roomMap);
  }

  // Precompute teacher load & unavailability weight for MRV ordering
  const teacherWeight = new Map<string, number>();
  for (const t of db.teachers) {
    teacherWeight.set(t.id, t.unavailableSlots.length * 3);
  }

  const tasks = buildTasks(db, semesterId, lockedEntries);
  for (const task of tasks) {
    for (const tid of task.teacherIds) {
      teacherWeight.set(tid, (teacherWeight.get(tid) ?? 0) + task.duration);
    }
  }

  let bestState: PlacementState | null = null;
  let bestUnplaced: SessionTask[] = [];
  let bestScore = Number.POSITIVE_INFINITY;

  const rand = deterministicRandom(2569);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const state = cloneState(baseState);
    const unplaced: SessionTask[] = [];
    let totalPenalty = 0;

    // Sort tasks: hardest first + small jitter on subsequent attempts
    const orderedTasks = [...tasks].sort((a, b) => {
      const scoreA =
        a.groupIds.length * 40 +
        a.duration * 25 +
        a.teacherIds.reduce((s, tid) => s + (teacherWeight.get(tid) ?? 0), 0) +
        (attempt === 0 ? 0 : rand() * 12);
      const scoreB =
        b.groupIds.length * 40 +
        b.duration * 25 +
        b.teacherIds.reduce((s, tid) => s + (teacherWeight.get(tid) ?? 0), 0) +
        (attempt === 0 ? 0 : rand() * 12);
      return scoreB - scoreA;
    });

    for (const task of orderedTasks) {
      const candidateRooms = getCandidateRooms(task, db.rooms);
      const chosen = findBestPlacementForTask(
        state,
        task,
        candidateRooms,
        roomMap,
        teacherMap,
        db.solverConfig.respectUnavailableSlots,
        () => (attempt === 0 ? 0 : rand() * 3),
      );

      if (chosen) {
        totalPenalty += chosen.penalty;
        const softViolations: string[] = [];
        if (db.solverConfig.respectUnavailableSlots) {
          for (let i = 0; i < task.duration; i++) {
            const p = chosen.period + i;
            for (const tid of task.teacherIds) {
              const t = teacherMap.get(tid);
              if (t?.unavailableSlots.some((u) => u.day === chosen.day && u.period === p)) {
                softViolations.push(`${t.name} ไม่สะดวกคาบ ${p}`);
              }
            }
          }
        }

        addEntryToState(
          state,
          {
            id: `entry-${task.taskId}`,
            semesterId,
            day: chosen.day,
            period: chosen.period,
            duration: task.duration,
            entryType: 'teaching',
            assignmentId: task.assignmentId,
            subjectId: task.subject.id,
            subjectCode: task.subject.code,
            subjectName: task.subject.name,
            teacherIds: task.teacherIds,
            groupIds: task.groupIds,
            roomId: chosen.roomId,
            isLocked: false,
            softViolations: softViolations.length > 0 ? softViolations : undefined,
          },
          roomMap,
        );
      } else {
        unplaced.push(task);
        totalPenalty += 100000;
      }
    }

    if (
      !bestState ||
      unplaced.length < bestUnplaced.length ||
      (unplaced.length === bestUnplaced.length && totalPenalty < bestScore)
    ) {
      bestState = state;
      bestUnplaced = unplaced;
      bestScore = totalPenalty;
      if (unplaced.length === 0 && totalPenalty < 50) break;
    }
  }

  const finalState = bestState ?? baseState;

  // Report unplaced tasks
  for (const task of bestUnplaced) {
    const gNames = task.groupIds.map((gid) => groupMap.get(gid)?.shortName ?? gid).join(', ');
    warnings.push({
      severity: 'error',
      category: 'unplaced',
      assignmentId: task.assignmentId,
      message: `ไม่สามารถจัดลงตารางได้: ${task.subject.code} ${task.subject.name} (${gNames}, ${task.duration} คาบ)`,
    });
  }

  // Report soft unavailable violations
  for (const entry of finalState.entries) {
    if (entry.softViolations && entry.softViolations.length > 0) {
      const dayLabel = DAYS_OF_WEEK.find((d) => d.key === entry.day)?.label ?? entry.day;
      warnings.push({
        severity: 'warning',
        category: 'soft_unavailable',
        message: `จำเป็นต้องลงเวลาไม่สะดวก: ${entry.subjectCode} (${dayLabel} คาบ ${entry.period}) — ${entry.softViolations.join(', ')}`,
      });
    }
  }

  // Place Soft Constraint: Teacher Home Rooms (1 period each)
  if (db.solverConfig.scheduleHomerooms) {
    for (const teacher of db.teachers) {
      if (!teacher.homeroom.enabled || !teacher.homeroom.groupId) continue;

      const alreadyHasLockedHomeroom = finalState.entries.some(
        (e) =>
          e.entryType === 'homeroom' &&
          e.teacherIds.includes(teacher.id) &&
          e.isLocked,
      );
      if (alreadyHasLockedHomeroom) continue;

      const { groupId, preferredDay, preferredPeriod } = teacher.homeroom;
      const gName = groupMap.get(groupId)?.shortName ?? groupId;
      let placed = false;

      // Try preferred slot first
      if (
        canPlace(
          finalState,
          preferredDay,
          preferredPeriod,
          1,
          [teacher.id],
          [groupId],
          undefined,
          'homeroom',
          roomMap,
          teacherMap,
          !db.solverConfig.respectUnavailableSlots,
        )
      ) {
        addEntryToState(
          finalState,
          {
            id: `hr-${teacher.id}-${groupId}`,
            semesterId,
            day: preferredDay,
            period: preferredPeriod,
            duration: 1,
            entryType: 'homeroom',
            subjectCode: 'HOMEROOM',
            subjectName: `กิจกรรมโฮมรูม (${gName})`,
            teacherIds: [teacher.id],
            groupIds: [groupId],
          },
          roomMap,
        );
        placed = true;
      } else {
        // Fallback: try any valid daytime slot Mon-Fri
        outer: for (const dayInfo of DAYS_OF_WEEK) {
          for (let p = 1; p <= 11; p++) {
            if (
              canPlace(
                finalState,
                dayInfo.key,
                p,
                1,
                [teacher.id],
                [groupId],
                undefined,
                'homeroom',
                roomMap,
                teacherMap,
                !db.solverConfig.respectUnavailableSlots,
              )
            ) {
              const prefDayLabel =
                DAYS_OF_WEEK.find((d) => d.key === preferredDay)?.label ?? preferredDay;
              addEntryToState(
                finalState,
                {
                  id: `hr-${teacher.id}-${groupId}`,
                  semesterId,
                  day: dayInfo.key,
                  period: p,
                  duration: 1,
                  entryType: 'homeroom',
                  subjectCode: 'HOMEROOM',
                  subjectName: `กิจกรรมโฮมรูม (${gName})`,
                  teacherIds: [teacher.id],
                  groupIds: [groupId],
                  softViolations: [
                    `เลื่อนจากเวลาที่ขอ (${prefDayLabel} คาบ ${preferredPeriod})`,
                  ],
                },
                roomMap,
              );
              warnings.push({
                severity: 'warning',
                category: 'soft_homeroom',
                teacherId: teacher.id,
                groupId,
                message: `Home Room ของ ${teacher.name} (${gName}) ถูกย้ายจาก ${prefDayLabel} คาบ ${preferredPeriod} ไปยัง ${dayInfo.label} คาบ ${p}`,
              });
              placed = true;
              break outer;
            }
          }
        }
      }

      if (!placed) {
        warnings.push({
          severity: 'warning',
          category: 'soft_homeroom',
          teacherId: teacher.id,
          groupId,
          message: `ไม่สามารถจัด Home Room 1 คาบให้ ${teacher.name} (${gName}) ได้เนื่องจากตารางเต็มหรือติดเงื่อนไขพัก`,
        });
      }
    }
  }

  if (precheckErrors.length === 0 && bestUnplaced.length === 0) {
    warnings.unshift({
      severity: 'info',
      category: 'hard_precheck',
      message: `จัดตารางสำเร็จครบ ${finalState.entries.filter((e) => e.entryType === 'teaching').length} ช่วงสอน (ผ่าน Hard Constraints ทั้งหมด)`,
    });
  }

  return {
    id: `tt-${semesterId}`,
    semesterId,
    entries: finalState.entries,
    warnings,
    score: bestScore,
    generatedAt: new Date().toISOString(),
  };
}
