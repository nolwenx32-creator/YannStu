import type { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'dashboard'
  | 'docs'
  | 'music'
  | 'browser'
  | 'ai'
  | 'notes'
  | 'calculator'
  | 'focus'
  | 'settings';

export type Subject =
  | 'Maths'
  | 'Français'
  | 'Anglais'
  | 'Physique'
  | 'Informatique'
  | 'Autre';

export const SUBJECTS: Subject[] = [
  'Maths',
  'Français',
  'Anglais',
  'Physique',
  'Informatique',
  'Autre',
];

export type Priority = 'Basse' | 'Moyenne' | 'Haute';

export const PRIORITIES: Priority[] = ['Basse', 'Moyenne', 'Haute'];

export type WallpaperId =
  | 'cyberpunk'
  | 'library'
  | 'lofi'
  | 'mountains'
  | 'galaxy'
  | 'sunset';

export interface UserProfile {
  userId: string;
  displayName: string;
  photoURL: string;
  wallpaperId: WallpaperId;
  glassOpacity: number;
  pomodoroWorkMin: number;
  pomodoroBreakMin: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NoteItem {
  id: string;
  userId: string;
  title: string;
  content: string;
  subject: Subject;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TaskItem {
  id: string;
  userId: string;
  title: string;
  subject: Subject;
  dueDate: string; // YYYY-MM-DD or ''
  priority: Priority;
  completed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BookmarkItem {
  id: string;
  userId: string;
  title: string;
  url: string;
  category: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GradeItem {
  id: string;
  userId: string;
  subject: string;
  score: number;
  coefficient: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MusicTrackItem {
  id: string;
  userId: string;
  title: string;
  url: string;
  category: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
