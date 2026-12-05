import { useCallback, useEffect, useState } from 'react';
import { createSeedDatabase } from '../data/seedData';
import {
  deleteCollectionItem,
  loadDatabase,
  pushFullDatabaseToFirestore,
  saveInstitutionRemote,
  saveLocalDatabase,
  saveSolverConfigRemote,
  saveTimetableRemote,
  type StorageMode,
  upsertCollectionItem,
} from '../services/databaseService';
import type {
  AppDatabase,
  Classroom,
  Department,
  InstitutionInfo,
  Semester,
  SolverConfig,
  StudentGroup,
  Subject,
  Teacher,
  TeachingAssignment,
  TimetableSnapshot,
} from '../types/timetable';

type ArrayKey =
  | 'semesters'
  | 'departments'
  | 'teachers'
  | 'studentGroups'
  | 'rooms'
  | 'subjects'
  | 'assignments';

export function useAppDatabase() {
  const [db, setDb] = useState<AppDatabase>(() => createSeedDatabase());
  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [statusMessage, setStatusMessage] = useState('กำลังเชื่อมต่อฐานข้อมูล...');
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const refreshFromBackend = useCallback(async () => {
    setIsLoading(true);
    const res = await loadDatabase();
    setDb(res.data);
    setStorageMode(res.mode);
    setStatusMessage(res.statusMessage);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void refreshFromBackend();
  }, [refreshFromBackend]);

  const updateAndPersistLocal = useCallback((updater: (prev: AppDatabase) => AppDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      saveLocalDatabase(next);
      return next;
    });
  }, []);

  const upsertItem = useCallback(
    async <K extends ArrayKey>(key: K, item: AppDatabase[K][number]) => {
      updateAndPersistLocal((prev) => {
        const list = prev[key] as Array<{ id: string }>;
        const exists = list.some((x) => x.id === item.id);
        const nextList = exists
          ? list.map((x) => (x.id === item.id ? item : x))
          : [...list, item];
        return { ...prev, [key]: nextList };
      });
      try {
        await upsertCollectionItem(key, item, storageMode);
      } catch (err) {
        console.warn('Firestore upsert warning:', err);
      }
    },
    [storageMode, updateAndPersistLocal],
  );

  const deleteItem = useCallback(
    async <K extends ArrayKey>(key: K, id: string) => {
      updateAndPersistLocal((prev) => {
        const list = prev[key] as Array<{ id: string }>;
        return { ...prev, [key]: list.filter((x) => x.id !== id) };
      });
      try {
        await deleteCollectionItem(key, id, storageMode);
      } catch (err) {
        console.warn('Firestore delete warning:', err);
      }
    },
    [storageMode, updateAndPersistLocal],
  );

  const saveInstitution = useCallback(
    async (institution: InstitutionInfo) => {
      updateAndPersistLocal((prev) => ({ ...prev, institution }));
      try {
        await saveInstitutionRemote(institution, storageMode);
      } catch (err) {
        console.warn('Firestore institution save warning:', err);
      }
    },
    [storageMode, updateAndPersistLocal],
  );

  const saveSolverConfig = useCallback(
    async (solverConfig: SolverConfig) => {
      updateAndPersistLocal((prev) => ({ ...prev, solverConfig }));
      try {
        await saveSolverConfigRemote(solverConfig, storageMode);
      } catch (err) {
        console.warn('Firestore solverConfig save warning:', err);
      }
    },
    [storageMode, updateAndPersistLocal],
  );

  const saveTimetable = useCallback(
    async (timetable: TimetableSnapshot | null, semesterId: string) => {
      updateAndPersistLocal((prev) => ({ ...prev, timetable }));
      try {
        await saveTimetableRemote(timetable, semesterId, storageMode);
      } catch (err) {
        console.warn('Firestore timetable save warning:', err);
      }
    },
    [storageMode, updateAndPersistLocal],
  );

  const setActiveSemester = useCallback(
    async (semesterId: string) => {
      let updatedSemesters: Semester[] = [];
      updateAndPersistLocal((prev) => {
        updatedSemesters = prev.semesters.map((s) => ({
          ...s,
          isActive: s.id === semesterId,
        }));
        return { ...prev, semesters: updatedSemesters };
      });
      for (const s of updatedSemesters) {
        try {
          await upsertCollectionItem('semesters', s, storageMode);
        } catch {
          // ignore
        }
      }
    },
    [storageMode, updateAndPersistLocal],
  );

  const replaceDatabase = useCallback(
    async (nextDb: AppDatabase) => {
      setDb(nextDb);
      saveLocalDatabase(nextDb);
      if (storageMode === 'firestore') {
        setIsSyncing(true);
        try {
          await pushFullDatabaseToFirestore(nextDb);
        } finally {
          setIsSyncing(false);
        }
      }
    },
    [storageMode],
  );

  const syncToFirestore = useCallback(async () => {
    setIsSyncing(true);
    try {
      await pushFullDatabaseToFirestore(db);
      setStorageMode('firestore');
      setStatusMessage('ซิงค์ข้อมูลขึ้น Cloud Firestore สำเร็จ');
      return { ok: true, message: 'ซิงค์ข้อมูลขึ้น Cloud Firestore สำเร็จ' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatusMessage(`ไม่สามารถซิงค์ขึ้น Firestore: ${msg}`);
      return { ok: false, message: msg };
    } finally {
      setIsSyncing(false);
    }
  }, [db]);

  const resetToSeed = useCallback(async () => {
    const seed = createSeedDatabase();
    await replaceDatabase(seed);
  }, [replaceDatabase]);

  return {
    db,
    storageMode,
    statusMessage,
    isLoading,
    isSyncing,
    refreshFromBackend,
    syncToFirestore,
    resetToSeed,
    replaceDatabase,
    saveInstitution,
    saveSolverConfig,
    saveTimetable,
    setActiveSemester,
    upsertTeacher: (t: Teacher) => upsertItem('teachers', t),
    deleteTeacher: (id: string) => deleteItem('teachers', id),
    upsertSubject: (s: Subject) => upsertItem('subjects', s),
    deleteSubject: (id: string) => deleteItem('subjects', id),
    upsertGroup: (g: StudentGroup) => upsertItem('studentGroups', g),
    deleteGroup: (id: string) => deleteItem('studentGroups', id),
    upsertRoom: (r: Classroom) => upsertItem('rooms', r),
    deleteRoom: (id: string) => deleteItem('rooms', id),
    upsertDepartment: (d: Department) => upsertItem('departments', d),
    deleteDepartment: (id: string) => deleteItem('departments', id),
    upsertSemester: (s: Semester) => upsertItem('semesters', s),
    deleteSemester: (id: string) => deleteItem('semesters', id),
    upsertAssignment: (a: TeachingAssignment) => upsertItem('assignments', a),
    deleteAssignment: (id: string) => deleteItem('assignments', id),
  };
}
