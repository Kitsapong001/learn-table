import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { createSeedDatabase } from '../data/seedData';
import type { AppDatabase, SolverConfig, TimetableSnapshot } from '../types/timetable';
import { db, isFirebaseConfigured } from './firebase';

const LOCAL_STORAGE_KEY = 'learn-table-db-v1';

export type StorageMode = 'firestore' | 'local';

export interface LoadResult {
  data: AppDatabase;
  mode: StorageMode;
  statusMessage: string;
}

const COLLECTION_KEYS = [
  'semesters',
  'departments',
  'teachers',
  'studentGroups',
  'rooms',
  'subjects',
  'assignments',
] as const;

type ArrayCollectionKey = (typeof COLLECTION_KEYS)[number];

const FIRESTORE_COLLECTION_MAP: Record<ArrayCollectionKey, string> = {
  semesters: 'semesters',
  departments: 'departments',
  teachers: 'teachers',
  studentGroups: 'studentGroups',
  rooms: 'rooms',
  subjects: 'subjects',
  assignments: 'teachingAssignments',
};

export function loadLocalDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppDatabase>;
      const seed = createSeedDatabase();
      return {
        ...seed,
        ...parsed,
        solverConfig: { ...seed.solverConfig, ...(parsed.solverConfig ?? {}) },
      };
    }
  } catch {
    // fallback to seed
  }
  const seed = createSeedDatabase();
  saveLocalDatabase(seed);
  return seed;
}

export function saveLocalDatabase(data: AppDatabase): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function loadDatabase(): Promise<LoadResult> {
  const localData = loadLocalDatabase();

  if (!isFirebaseConfigured || !db) {
    return {
      data: localData,
      mode: 'local',
      statusMessage: 'ยังไม่ได้ตั้งค่า Firebase Env (ทำงานบน LocalStorage)',
    };
  }

  try {
    const instSnap = await getDoc(doc(db, 'institutions', localData.institution.id));
    if (!instSnap.exists()) {
      // Check if any institution exists
      const allInsts = await getDocs(collection(db, 'institutions'));
      if (allInsts.empty) {
        await pushFullDatabaseToFirestore(localData);
        return {
          data: localData,
          mode: 'firestore',
          statusMessage: 'เชื่อมต่อ Firestore สำเร็จ (นำเข้าข้อมูลตั้งต้นเรียบร้อย)',
        };
      }
    }

    const [
      instList,
      semSnap,
      deptSnap,
      teacherSnap,
      groupSnap,
      roomSnap,
      subjectSnap,
      assignSnap,
      configSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'institutions')),
      getDocs(collection(db, 'semesters')),
      getDocs(collection(db, 'departments')),
      getDocs(collection(db, 'teachers')),
      getDocs(collection(db, 'studentGroups')),
      getDocs(collection(db, 'rooms')),
      getDocs(collection(db, 'subjects')),
      getDocs(collection(db, 'teachingAssignments')),
      getDoc(doc(db, 'settings', 'solverConfig')),
    ]);

    const semesters = semSnap.docs.map((d) => d.data() as AppDatabase['semesters'][number]);
    const activeSem = semesters.find((s) => s.isActive) ?? semesters[0];
    let timetable: TimetableSnapshot | null = null;
    if (activeSem) {
      const ttSnap = await getDoc(doc(db, 'timetables', activeSem.id));
      if (ttSnap.exists()) {
        timetable = ttSnap.data() as TimetableSnapshot;
      }
    }

    const loaded: AppDatabase = {
      institution:
        (instList.docs[0]?.data() as AppDatabase['institution']) ?? localData.institution,
      semesters: semesters.length ? semesters : localData.semesters,
      departments: deptSnap.docs.map((d) => d.data() as AppDatabase['departments'][number]),
      teachers: teacherSnap.docs.map((d) => d.data() as AppDatabase['teachers'][number]),
      studentGroups: groupSnap.docs.map((d) => d.data() as AppDatabase['studentGroups'][number]),
      rooms: roomSnap.docs.map((d) => d.data() as AppDatabase['rooms'][number]),
      subjects: subjectSnap.docs.map((d) => d.data() as AppDatabase['subjects'][number]),
      assignments: assignSnap.docs.map((d) => d.data() as AppDatabase['assignments'][number]),
      timetable,
      solverConfig: configSnap.exists()
        ? (configSnap.data() as SolverConfig)
        : localData.solverConfig,
    };

    saveLocalDatabase(loaded);
    return {
      data: loaded,
      mode: 'firestore',
      statusMessage: 'เชื่อมต่อ Cloud Firestore สำเร็จ',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isPermission =
      message.toLowerCase().includes('permission') ||
      message.toLowerCase().includes('insufficient');
    return {
      data: localData,
      mode: 'local',
      statusMessage: isPermission
        ? 'Firestore ติด Security Rules (กำลังทำงานบน LocalStorage ชั่วคราว)'
        : `เชื่อมต่อ Firestore ไม่สำเร็จ: ${message}`,
    };
  }
}

export async function pushFullDatabaseToFirestore(data: AppDatabase): Promise<void> {
  if (!db) throw new Error('Firebase ยังไม่ได้ตั้งค่า');

  const batch = writeBatch(db);
  batch.set(doc(db, 'institutions', data.institution.id), stripUndefined(data.institution));
  batch.set(doc(db, 'settings', 'solverConfig'), stripUndefined(data.solverConfig));

  for (const key of COLLECTION_KEYS) {
    const colName = FIRESTORE_COLLECTION_MAP[key];
    for (const item of data[key]) {
      batch.set(doc(db, colName, item.id), stripUndefined(item));
    }
  }

  if (data.timetable) {
    batch.set(doc(db, 'timetables', data.timetable.semesterId), stripUndefined(data.timetable));
  }

  await batch.commit();
}

export async function upsertCollectionItem<K extends ArrayCollectionKey>(
  key: K,
  item: AppDatabase[K][number],
  mode: StorageMode,
): Promise<void> {
  if (mode !== 'firestore' || !db) return;
  const colName = FIRESTORE_COLLECTION_MAP[key];
  await setDoc(doc(db, colName, item.id), stripUndefined(item));
}

export async function deleteCollectionItem<K extends ArrayCollectionKey>(
  key: K,
  id: string,
  mode: StorageMode,
): Promise<void> {
  if (mode !== 'firestore' || !db) return;
  const colName = FIRESTORE_COLLECTION_MAP[key];
  await deleteDoc(doc(db, colName, id));
}

export async function saveInstitutionRemote(
  institution: AppDatabase['institution'],
  mode: StorageMode,
): Promise<void> {
  if (mode !== 'firestore' || !db) return;
  await setDoc(doc(db, 'institutions', institution.id), stripUndefined(institution));
}

export async function saveSolverConfigRemote(
  config: SolverConfig,
  mode: StorageMode,
): Promise<void> {
  if (mode !== 'firestore' || !db) return;
  await setDoc(doc(db, 'settings', 'solverConfig'), stripUndefined(config));
}

export async function saveTimetableRemote(
  timetable: TimetableSnapshot | null,
  semesterId: string,
  mode: StorageMode,
): Promise<void> {
  if (mode !== 'firestore' || !db) return;
  if (!timetable) {
    await deleteDoc(doc(db, 'timetables', semesterId));
    return;
  }
  await setDoc(doc(db, 'timetables', timetable.semesterId), stripUndefined(timetable));
}
