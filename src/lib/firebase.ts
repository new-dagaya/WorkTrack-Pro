import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  Firestore,
} from 'firebase/firestore';
import { AttendanceRecord, JobProfile } from '../types';

const firebaseConfig = {
  apiKey: 'AIzaSyAZGlUiXWvWcSz2Fk-oyl6jNqywLq5HRy8',
  authDomain: 'work-tracker-12ccc.firebaseapp.com',
  projectId: 'work-tracker-12ccc',
  storageBucket: 'work-tracker-12ccc.firebasestorage.app',
  messagingSenderId: '850734896580',
  appId: '1:850734896580:web:891f656d92f4e907cf4091',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback handled automatically by Firebase Auth
});

let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
} catch {
  dbInstance = getFirestore(app);
}

export const db = dbInstance;

export function usernameToEmail(username: string): string {
  const clean = username.trim().toLowerCase();
  return `${clean}@worktrack.app`;
}

export function emailToUsername(email: string | null | undefined): string {
  if (!email) return 'User';
  return email.replace(/@worktrack\.app$/i, '');
}

export function validateUsername(username: string): string | null {
  const trimmed = username.trim();
  if (trimmed.length < 3) {
    return 'Username must be at least 3 characters.';
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return 'Use only letters, numbers, dots, underscores, or hyphens.';
  }
  return null;
}

export async function loginWithUsername(username: string, password: string) {
  await setPersistence(auth, browserLocalPersistence);
  return signInWithEmailAndPassword(auth, usernameToEmail(username), password);
}

export async function registerWithUsername(username: string, password: string) {
  await setPersistence(auth, browserLocalPersistence);
  return createUserWithEmailAndPassword(auth, usernameToEmail(username), password);
}

export async function logoutUser() {
  return signOut(auth);
}

export { onAuthStateChanged };
export type { User };

// Firestore paths strictly isolated under users/{uid}/jobs/{jobId}
export function subscribeToJobs(
  uid: string,
  onData: (jobs: JobProfile[]) => void,
  onError?: (err: Error) => void
) {
  const jobsRef = collection(db, 'users', uid, 'jobs');
  const q = query(jobsRef, orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: JobProfile[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<JobProfile, 'id'>),
        id: d.id,
      }));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveJobProfile(uid: string, job: JobProfile): Promise<void> {
  const jobRef = doc(db, 'users', uid, 'jobs', job.id);
  const { id: _id, ...payload } = job;
  await setDoc(jobRef, payload, { merge: true });
}

export async function deleteJobProfile(uid: string, jobId: string): Promise<void> {
  const jobRef = doc(db, 'users', uid, 'jobs', jobId);
  await deleteDoc(jobRef);
}

export function subscribeToAttendance(
  uid: string,
  jobId: string,
  onData: (records: Record<string, AttendanceRecord>) => void,
  onError?: (err: Error) => void
) {
  const attRef = collection(db, 'users', uid, 'jobs', jobId, 'attendance');
  return onSnapshot(
    attRef,
    (snapshot) => {
      const map: Record<string, AttendanceRecord> = {};
      snapshot.docs.forEach((d) => {
        const data = d.data() as AttendanceRecord;
        map[d.id] = {
          ...data,
          dateId: d.id,
          outings: Array.isArray(data.outings) ? data.outings : [],
        };
      });
      onData(map);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveAttendanceRecord(
  uid: string,
  jobId: string,
  record: AttendanceRecord
): Promise<void> {
  const recordRef = doc(db, 'users', uid, 'jobs', jobId, 'attendance', record.dateId);
  await setDoc(recordRef, record, { merge: true });
}

export async function deleteAttendanceRecord(
  uid: string,
  jobId: string,
  dateId: string
): Promise<void> {
  const recordRef = doc(db, 'users', uid, 'jobs', jobId, 'attendance', dateId);
  await deleteDoc(recordRef);
}
