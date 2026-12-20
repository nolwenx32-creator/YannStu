import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  FileSpreadsheet,
  Music,
  Play,
  Plus,
} from 'lucide-react';
import { ParisClock, useParisTime } from './ParisClock';
import { DAILY_TIPS_FR } from '../constants/music';
import type {
  BookmarkItem,
  GradeItem,
  NavSection,
  NoteItem,
  Priority,
  Subject,
  TaskItem,
} from '../types';

interface DashboardViewProps {
  firstName: string;
  notes: NoteItem[];
  tasks: TaskItem[];
  bookmarks: BookmarkItem[];
  grades: GradeItem[];
  isMusicPlaying: boolean;
  currentTrackTitle: string | null;
  onNavigate: (section: NavSection) => void;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onQuickCreateTask: (input: {
    title: string;
    subject: Subject;
    dueDate: string;
    priority: Priority;
  }) => Promise<void>;
  onOpenBookmark: (url: string) => void;
  onOpenNote: (noteId: string) => void;
  onQuickPlayLofi: () => void;
}

function formatDueDateFr(dateStr: string): string {
  if (!dateStr) return 'Sans date';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(y, m - 1, d));
}

export function DashboardView({
  firstName,
  notes,
  tasks,
  bookmarks,
  grades,
  isMusicPlaying,
  currentTrackTitle,
  onNavigate,
  onToggleTask,
  onQuickCreateTask,
  onOpenBookmark,
  onOpenNote,
  onQuickPlayLofi,
}: DashboardViewProps) {
  const { hourNum } = useParisTime();
  const greeting =
    hourNum >= 5 && hourNum < 12
      ? 'Bonjour'
      : hourNum >= 12 && hourNum < 18
        ? 'Bon après-midi'
        : 'Bonsoir';

  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  const dailyTip = DAILY_TIPS_FR[dayOfYear % DAILY_TIPS_FR.length];

  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [addingTask, setAddingTask] = useState(false);

  const pendingTasks = tasks
    .filter((t) => !t.completed)
    .sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });

  const completedCount = tasks.filter((t) => t.completed).length;

  const totalCoeff = grades.reduce((acc, g) => acc + g.coefficient, 0);
  const weightedAverage =
    totalCoeff > 0
      ? grades.reduce((acc, g) => acc + g.score * g.coefficient, 0) / totalCoeff
      : null;

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title || addingTask) return;
    setAddingTask(true);
    try {
      await onQuickCreateTask({
        title,
        subject: 'Autre',
        dueDate: '',
        priority: 'Moyenne',
      });
      setQuickTaskTitle('');
    } finally {
      setAddingTask(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-7">
          <div className="space-y-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              {greeting}, {firstName}
            </h1>
            <p className="text-sm text-slate-200/85 max-w-xl leading-relaxed">
              {dailyTip}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onQuickPlayLofi}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              {isMusicPlaying ? (
                <Music className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {isMusicPlaying && currentTrackTitle
                ? 'Ouvrir le lecteur'
                : 'Lancer la musique'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('docs')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/18 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
              Ouvrir un document
            </button>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/16 text-slate-100 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="h-4 w-4 text-sky-300" />
              Mes notes
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col">
          <ParisClock variant="hero" />
        </div>
      </div>

      {/* Unified KPI Strip (single elevation, hairline dividers) */}
      <div className="glass-panel rounded-2xl grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-white/10">
        <div className="p-5">
          <p className="text-xs text-slate-300/80">Devoirs à faire</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {pendingTasks.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-300/80">Terminés</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {completedCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-300/80">Notes de cours</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {notes.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-300/80">Moyenne générale</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-sky-300 tabular-nums">
            {weightedAverage !== null
              ? `${weightedAverage.toFixed(2).replace('.', ',')} / 20`
              : '—'}
          </p>
        </div>
      </div>

      {/* Workspace Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Tasks with inline quick add */}
        <section className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-white">
              Échéances prioritaires
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Gérer
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <form onSubmit={(e) => void handleQuickAdd(e)} className="flex gap-2">
            <input
              type="text"
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              maxLength={200}
              placeholder="Ajouter un devoir rapidement…"
              className="glass-input flex-1 h-10 rounded-xl px-3.5 text-sm text-white placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={addingTask || !quickTaskTitle.trim()}
              className="h-10 px-3.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          </form>

          {pendingTasks.length === 0 ? (
            <div className="py-8 text-center border-t border-white/10">
              <p className="text-sm text-slate-300">
                Aucun devoir en attente. Tout est à jour.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/10">
              {pendingTasks.slice(0, 6).map((task) => (
                <li
                  key={task.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => void onToggleTask(task)}
                    className="flex items-center gap-3 text-left min-w-0 flex-1 group cursor-pointer"
                  >
                    <span
                      className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        task.completed
                          ? 'bg-sky-400 border-sky-400 text-slate-950'
                          : 'border-white/30 group-hover:border-sky-300'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-white truncate">{task.title}</p>
                      <p className="text-xs text-slate-300/80">
                        {task.subject}
                        <span aria-hidden="true"> · </span>
                        {task.priority}
                      </p>
                    </div>
                  </button>
                  <span className="text-xs font-mono text-slate-300 whitespace-nowrap shrink-0 tabular-nums">
                    {formatDueDateFr(task.dueDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Right Column: Recent Notes & Quick Bookmarks */}
        <div className="lg:col-span-5 space-y-5">
          <section className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-semibold text-white">
                Notes récentes
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ouvrir
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {notes.length === 0 ? (
              <div className="py-6 text-center space-y-2 border-t border-white/10">
                <p className="text-sm text-slate-300">Aucune note enregistrée.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('notes')}
                  className="text-xs font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
                >
                  Créer ma première note
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {notes.slice(0, 4).map((note) => (
                  <li key={note.id}>
                    <button
                      type="button"
                      onClick={() => onOpenNote(note.id)}
                      className="w-full py-2.5 text-left hover:bg-white/5 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                    >
                      <p className="text-sm font-medium text-white truncate">
                        {note.title}
                      </p>
                      <p className="text-xs text-slate-300/80 mt-0.5 truncate">
                        {note.subject}
                        {note.content ? ` · ${note.content.slice(0, 62)}` : ''}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="glass-panel rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-white">
                Accès web rapides
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('browser')}
                className="text-xs text-sky-300 hover:text-sky-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Navigateur
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {bookmarks.slice(0, 6).map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => onOpenBookmark(bm.url)}
                  className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/16 border border-white/10 text-xs font-medium text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {bm.title}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
