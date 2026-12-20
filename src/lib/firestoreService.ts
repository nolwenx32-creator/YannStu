import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_BOOKMARKS } from '../constants/wallpapers';
import {
  PRIORITIES,
  SUBJECTS,
  type BookmarkItem,
  type GradeItem,
  type MusicTrackItem,
  type NoteItem,
  type Priority,
  type Subject,
  type TaskItem,
  type UserProfile,
  type WallpaperId,
} from '../types';

// Validation constants synchronized verbatim with firebase-blueprint.json
const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const DATE_REGEX = /^$|^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const URL_REGEX = /^https?:\/\/.+/;
const VALID_WALLPAPERS: WallpaperId[] = [
  'cyberpunk',
  'library',
  'lofi',
  'mountains',
  'galaxy',
  'sunset',
];

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  const raw = `${prefix}_${ts}_${rand}`;
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
}

function ensureValidUserId(uid: string): string {
  if (!uid || uid.length > 128 || !ID_REGEX.test(uid)) {
    throw new Error('Identifiant utilisateur invalide.');
  }
  return uid;
}

function sanitizeSubject(val: string): Subject {
  return SUBJECTS.includes(val as Subject) ? (val as Subject) : 'Autre';
}

function sanitizePriority(val: string): Priority {
  return PRIORITIES.includes(val as Priority) ? (val as Priority) : 'Moyenne';
}

function sanitizeWallpaper(val: string): WallpaperId {
  return VALID_WALLPAPERS.includes(val as WallpaperId)
    ? (val as WallpaperId)
    : 'sunset';
}

// ---------- Profile ----------
export async function loadOrCreateUserProfile(user: User): Promise<UserProfile> {
  const uid = ensureValidUserId(user.uid);
  const ref = doc(db, 'users', uid);
  const path = `users/${uid}`;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfile>;
      return {
        userId: uid,
        displayName: (data.displayName || user.displayName || 'Étudiant').slice(0, 100),
        photoURL: (data.photoURL || user.photoURL || '').slice(0, 500),
        wallpaperId: sanitizeWallpaper(data.wallpaperId || 'sunset'),
        glassOpacity: clampNumber(data.glassOpacity ?? 0.56, 0.35, 0.85),
        pomodoroWorkMin: Math.round(clampNumber(data.pomodoroWorkMin ?? 25, 1, 120)),
        pomodoroBreakMin: Math.round(clampNumber(data.pomodoroBreakMin ?? 5, 1, 60)),
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    }

    const newProfile = {
      userId: uid,
      displayName: (user.displayName || 'Étudiant').trim().slice(0, 100),
      photoURL: (user.photoURL || '').trim().slice(0, 500),
      wallpaperId: 'sunset' as WallpaperId,
      glassOpacity: 0.56,
      pomodoroWorkMin: 25,
      pomodoroBreakMin: 5,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, newProfile);

    // Seed default bookmarks once for brand-new student accounts (<= 5 docs)
    const batch = writeBatch(db);
    DEFAULT_BOOKMARKS.forEach((bm, idx) => {
      const bmId = makeDocId(`bm${idx}`);
      const bmRef = doc(db, 'users', uid, 'bookmarks', bmId);
      batch.set(bmRef, {
        userId: uid,
        title: bm.title.slice(0, 60),
        url: bm.url.slice(0, 500),
        category: bm.category.slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();

    return {
      userId: uid,
      displayName: newProfile.displayName,
      photoURL: newProfile.photoURL,
      wallpaperId: newProfile.wallpaperId,
      glassOpacity: newProfile.glassOpacity,
      pomodoroWorkMin: newProfile.pomodoroWorkMin,
      pomodoroBreakMin: newProfile.pomodoroBreakMin,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateWallpaperPrefs(
  uid: string,
  wallpaperId: WallpaperId,
  glassOpacity: number
): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      wallpaperId: sanitizeWallpaper(wallpaperId),
      glassOpacity: Number(clampNumber(glassOpacity, 0.35, 0.85).toFixed(2)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePomodoroPrefs(
  uid: string,
  pomodoroWorkMin: number,
  pomodoroBreakMin: number
): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      pomodoroWorkMin: Math.round(clampNumber(pomodoroWorkMin, 1, 120)),
      pomodoroBreakMin: Math.round(clampNumber(pomodoroBreakMin, 1, 60)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Notes ----------
export async function listNotes(uid: string): Promise<NoteItem[]> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/notes`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'notes'),
      where('userId', '==', safeUid),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<NoteItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createNote(
  uid: string,
  input: { title: string; content: string; subject: Subject }
): Promise<NoteItem> {
  const safeUid = ensureValidUserId(uid);
  const id = makeDocId('note');
  const path = `users/${safeUid}/notes/${id}`;
  const title = (input.title.trim() || 'Nouvelle note').slice(0, 160);
  const content = input.content.slice(0, 50000);
  const subject = sanitizeSubject(input.subject);

  try {
    await setDoc(doc(db, 'users', safeUid, 'notes', id), {
      userId: safeUid,
      title,
      content,
      subject,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, userId: safeUid, title, content, subject };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNote(
  uid: string,
  noteId: string,
  input: { title: string; content: string; subject: Subject }
): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/notes/${noteId}`;
  const title = (input.title.trim() || 'Sans titre').slice(0, 160);
  const content = input.content.slice(0, 50000);
  const subject = sanitizeSubject(input.subject);

  try {
    await updateDoc(doc(db, 'users', safeUid, 'notes', noteId), {
      title,
      content,
      subject,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNote(uid: string, noteId: string): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Tasks ----------
export async function listTasks(uid: string): Promise<TaskItem[]> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/tasks`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'tasks'),
      where('userId', '==', safeUid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TaskItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTask(
  uid: string,
  input: { title: string; subject: Subject; dueDate: string; priority: Priority }
): Promise<TaskItem> {
  const safeUid = ensureValidUserId(uid);
  const id = makeDocId('task');
  const path = `users/${safeUid}/tasks/${id}`;
  const title = input.title.trim().slice(0, 200);
  if (!title) throw new Error('Le titre du devoir est requis.');
  const subject = sanitizeSubject(input.subject);
  const dueDate = DATE_REGEX.test(input.dueDate) ? input.dueDate : '';
  const priority = sanitizePriority(input.priority);

  try {
    await setDoc(doc(db, 'users', safeUid, 'tasks', id), {
      userId: safeUid,
      title,
      subject,
      dueDate,
      priority,
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      userId: safeUid,
      title,
      subject,
      dueDate,
      priority,
      completed: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleTaskCompleted(
  uid: string,
  taskId: string,
  completed: boolean
): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', safeUid, 'tasks', taskId), {
      completed: Boolean(completed),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(uid: string, taskId: string): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Bookmarks ----------
export async function listBookmarks(uid: string): Promise<BookmarkItem[]> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/bookmarks`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'bookmarks'),
      where('userId', '==', safeUid),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BookmarkItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBookmark(
  uid: string,
  input: { title: string; url: string; category: string }
): Promise<BookmarkItem> {
  const safeUid = ensureValidUserId(uid);
  const id = makeDocId('bm');
  const path = `users/${safeUid}/bookmarks/${id}`;
  const title = input.title.trim().slice(0, 60);
  const normalizedUrl = input.url.trim().startsWith('http')
    ? input.url.trim()
    : `https://${input.url.trim()}`;
  const url = normalizedUrl.slice(0, 500);
  if (!title || url.length < 8 || !URL_REGEX.test(url)) {
    throw new Error('Titre et URL HTTP/HTTPS valides requis.');
  }
  const category = (input.category.trim() || 'Ressource').slice(0, 40);

  try {
    await setDoc(doc(db, 'users', safeUid, 'bookmarks', id), {
      userId: safeUid,
      title,
      url,
      category,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, userId: safeUid, title, url, category };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBookmark(
  uid: string,
  bmId: string,
  input: { title: string; url: string; category: string }
): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/bookmarks/${bmId}`;
  const title = input.title.trim().slice(0, 60);
  const normalizedUrl = input.url.trim().startsWith('http')
    ? input.url.trim()
    : `https://${input.url.trim()}`;
  const url = normalizedUrl.slice(0, 500);
  if (!title || url.length < 8 || !URL_REGEX.test(url)) {
    throw new Error('Titre et URL HTTP/HTTPS valides requis.');
  }
  const category = (input.category.trim() || 'Ressource').slice(0, 40);

  try {
    await updateDoc(doc(db, 'users', safeUid, 'bookmarks', bmId), {
      title,
      url,
      category,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBookmark(uid: string, bmId: string): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/bookmarks/${bmId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'bookmarks', bmId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Grades (Calculateur de moyenne) ----------
export async function listGrades(uid: string): Promise<GradeItem[]> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/grades`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'grades'),
      where('userId', '==', safeUid),
      orderBy('createdAt', 'asc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<GradeItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGrade(
  uid: string,
  input: { subject: string; score: number; coefficient: number }
): Promise<GradeItem> {
  const safeUid = ensureValidUserId(uid);
  const id = makeDocId('gr');
  const path = `users/${safeUid}/grades/${id}`;
  const subject = input.subject.trim().slice(0, 80);
  if (!subject) throw new Error('Le nom de la matière est requis.');
  const score = Number(clampNumber(input.score, 0, 20).toFixed(2));
  const coefficient = Number(clampNumber(input.coefficient, 0.5, 20).toFixed(2));

  try {
    await setDoc(doc(db, 'users', safeUid, 'grades', id), {
      userId: safeUid,
      subject,
      score,
      coefficient,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, userId: safeUid, subject, score, coefficient };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGrade(
  uid: string,
  gradeId: string,
  input: { subject: string; score: number; coefficient: number }
): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/grades/${gradeId}`;
  const subject = input.subject.trim().slice(0, 80);
  if (!subject) throw new Error('Le nom de la matière est requis.');
  const score = Number(clampNumber(input.score, 0, 20).toFixed(2));
  const coefficient = Number(clampNumber(input.coefficient, 0.5, 20).toFixed(2));

  try {
    await updateDoc(doc(db, 'users', safeUid, 'grades', gradeId), {
      subject,
      score,
      coefficient,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGrade(uid: string, gradeId: string): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/grades/${gradeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'grades', gradeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Music Tracks (YouTube Music favorites) ----------
const YT_URL_REGEX = /^https:\/\/(www\.|music\.)?(youtube\.com|youtu\.be)\/.+/;

export async function listMusicTracks(uid: string): Promise<MusicTrackItem[]> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/music`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'music'),
      where('userId', '==', safeUid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MusicTrackItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMusicTrack(
  uid: string,
  input: { title: string; url: string; category: string }
): Promise<MusicTrackItem> {
  const safeUid = ensureValidUserId(uid);
  const id = makeDocId('yt');
  const path = `users/${safeUid}/music/${id}`;
  const title = input.title.trim().slice(0, 80);
  const normalizedUrl = input.url.trim().startsWith('https://')
    ? input.url.trim()
    : input.url.trim().replace(/^http:\/\//i, 'https://');
  const url = normalizedUrl.slice(0, 400);
  if (!title || url.length < 12 || !YT_URL_REGEX.test(url)) {
    throw new Error('Titre et lien YouTube / YouTube Music HTTPS valide requis.');
  }
  const category = (input.category.trim() || 'Playlist').slice(0, 40);

  try {
    await setDoc(doc(db, 'users', safeUid, 'music', id), {
      userId: safeUid,
      title,
      url,
      category,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, userId: safeUid, title, url, category };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMusicTrack(uid: string, trackId: string): Promise<void> {
  const safeUid = ensureValidUserId(uid);
  const path = `users/${safeUid}/music/${trackId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'music', trackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
