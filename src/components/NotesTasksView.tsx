import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  PRIORITIES,
  SUBJECTS,
  type NoteItem,
  type Priority,
  type Subject,
  type TaskItem,
} from '../types';

interface NotesTasksViewProps {
  notes: NoteItem[];
  tasks: TaskItem[];
  selectedNoteId: string | null;
  onSelectNote: (id: string | null) => void;
  onCreateNote: (input: { title: string; content: string; subject: Subject }) => Promise<NoteItem>;
  onUpdateNote: (id: string, input: { title: string; content: string; subject: Subject }) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onCreateTask: (input: {
    title: string;
    subject: Subject;
    dueDate: string;
    priority: Priority;
  }) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}

function formatDueDate(dateStr: string): string {
  if (!dateStr) return 'Sans date';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(y, m - 1, d));
}

export function NotesTasksView({
  notes,
  tasks,
  selectedNoteId,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
}: NotesTasksViewProps) {
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'Toutes'>('Toutes');
  const [searchQuery, setSearchQuery] = useState('');

  // Active note draft state (kept local; saved explicitly or debounced >= 1.2s)
  const activeNote = notes.find((n) => n.id === selectedNoteId) ?? notes[0] ?? null;
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftSubject, setDraftSubject] = useState<Subject>('Maths');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const lastSavedRef = useRef<{ id: string; title: string; content: string; subject: Subject } | null>(null);

  // Sync draft when switching note
  useEffect(() => {
    if (activeNote) {
      setDraftTitle(activeNote.title);
      setDraftContent(activeNote.content);
      setDraftSubject(activeNote.subject);
      lastSavedRef.current = {
        id: activeNote.id,
        title: activeNote.title,
        content: activeNote.content,
        subject: activeNote.subject,
      };
      setSaveState('idle');
    } else {
      setDraftTitle('');
      setDraftContent('');
      setDraftSubject('Maths');
      lastSavedRef.current = null;
    }
  }, [activeNote?.id]);

  // Task composer state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState<Subject>('Maths');
  const [taskDue, setTaskDue] = useState('');
  const [taskPriority, setTaskPriority] = useState<Priority>('Moyenne');
  const [showCompleted, setShowCompleted] = useState(true);
  const [taskError, setTaskError] = useState<string | null>(null);

  const filteredNotes = notes.filter((n) => {
    if (subjectFilter !== 'Toutes' && n.subject !== subjectFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      n.subject.toLowerCase().includes(q)
    );
  });

  const persistCurrentNote = async () => {
    if (!activeNote) return;
    const nextTitle = draftTitle.trim() || 'Sans titre';
    const last = lastSavedRef.current;
    if (
      last &&
      last.id === activeNote.id &&
      last.title === nextTitle &&
      last.content === draftContent &&
      last.subject === draftSubject
    ) {
      return;
    }
    setSaveState('saving');
    try {
      await onUpdateNote(activeNote.id, {
        title: nextTitle,
        content: draftContent,
        subject: draftSubject,
      });
      lastSavedRef.current = {
        id: activeNote.id,
        title: nextTitle,
        content: draftContent,
        subject: draftSubject,
      };
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  // Debounced auto-save (>= 1.4s idle) skipping no-op writes
  useEffect(() => {
    if (!activeNote) return;
    const last = lastSavedRef.current;
    const nextTitle = draftTitle.trim() || 'Sans titre';
    if (
      last &&
      last.id === activeNote.id &&
      last.title === nextTitle &&
      last.content === draftContent &&
      last.subject === draftSubject
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void persistCurrentNote();
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [activeNote?.id, draftTitle, draftContent, draftSubject]);

  const handleNewNote = async () => {
    const chosenSubject: Subject =
      subjectFilter !== 'Toutes' ? subjectFilter : 'Maths';
    const created = await onCreateNote({
      title: 'Nouvelle note',
      content: '',
      subject: chosenSubject,
    });
    onSelectNote(created.id);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskError(null);
    if (!taskTitle.trim()) {
      setTaskError('Saisis un intitulé de devoir ou d’examen.');
      return;
    }
    try {
      await onCreateTask({
        title: taskTitle.trim(),
        subject: taskSubject,
        dueDate: taskDue,
        priority: taskPriority,
      });
      setTaskTitle('');
      setTaskDue('');
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : 'Erreur lors de l’ajout.');
    }
  };

  const visibleTasks = tasks
    .filter((t) => (showCompleted ? true : !t.completed))
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left/Center: Notes Manager (8 cols on xl) */}
      <div className="xl:col-span-8 glass-panel rounded-2xl overflow-hidden flex flex-col lg:flex-row min-h-[580px]">
        {/* Notes Sidebar List */}
        <aside className="lg:w-72 border-b lg:border-b-0 lg:border-r border-white/10 p-4 flex flex-col gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-white">
              Mes notes
            </h2>
            <button
              type="button"
              onClick={() => void handleNewNote()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Nouvelle
            </button>
          </div>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher…"
              className="glass-input w-full h-9 rounded-lg pl-8 pr-3 text-xs text-white placeholder:text-slate-400"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as Subject | 'Toutes')}
            aria-label="Filtrer par matière"
            className="glass-input h-8 rounded-lg px-2.5 text-xs text-white cursor-pointer"
          >
            <option value="Toutes" className="bg-slate-900 text-white">
              Toutes les matières
            </option>
            {SUBJECTS.map((s) => (
              <option key={s} value={s} className="bg-slate-900 text-white">
                {s}
              </option>
            ))}
          </select>

          <div className="flex-1 overflow-y-auto max-h-[420px] space-y-1.5 pr-1">
            {filteredNotes.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Aucune note trouvée.
              </p>
            ) : (
              filteredNotes.map((note) => {
                const active = activeNote?.id === note.id;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => onSelectNote(note.id)}
                    className={`w-full text-left rounded-xl p-3 transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/15 border border-white/20'
                        : 'hover:bg-white/7 border border-transparent'
                    }`}
                  >
                    <p className="text-sm font-medium text-white truncate">
                      {note.title}
                    </p>
                    <p className="text-[11px] text-slate-300/80 mt-0.5 truncate">
                      {note.subject}
                      {note.content ? ` · ${note.content.slice(0, 42)}` : ''}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Note Editor Area */}
        <div className="flex-1 flex flex-col p-5 gap-3 min-w-0">
          {!activeNote ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-12">
              <p className="text-sm text-slate-300">
                Sélectionne une note ou crée-en une nouvelle pour commencer à écrire.
              </p>
              <button
                type="button"
                onClick={() => void handleNewNote()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Créer ma première note
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <select
                    value={draftSubject}
                    onChange={(e) => setDraftSubject(e.target.value as Subject)}
                    aria-label="Matière de la note"
                    className="glass-input h-8 rounded-lg px-2.5 text-xs text-white cursor-pointer"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s} className="bg-slate-900 text-white">
                        {s}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-slate-400">
                    {saveState === 'saving'
                      ? 'Enregistrement…'
                      : saveState === 'saved'
                        ? 'Sauvegardé'
                        : saveState === 'error'
                          ? 'Erreur de sauvegarde'
                          : ''}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void persistCurrentNote()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Enregistrer
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteNote(activeNote.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                    aria-label="Supprimer cette note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Supprimer
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                maxLength={160}
                placeholder="Titre du cours ou de la fiche…"
                className="w-full bg-transparent text-xl font-display font-semibold text-white placeholder:text-slate-400 focus:outline-none"
              />

              <textarea
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                maxLength={50000}
                placeholder="Écris tes notes de cours, définitions, formules ou plans de dissertation…"
                className="flex-1 w-full bg-transparent text-sm leading-relaxed text-slate-100 placeholder:text-slate-400 resize-none focus:outline-none min-h-[360px]"
              />
            </>
          )}
        </div>
      </div>

      {/* Right: Homework & Exams To-Do List (4 cols on xl) */}
      <section className="xl:col-span-4 glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-white">
            Devoirs & Examens
          </h2>
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="text-xs text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
          >
            {showCompleted ? 'Masquer faits' : 'Afficher faits'}
          </button>
        </div>

        <form onSubmit={(e) => void handleAddTask(e)} className="space-y-2.5">
          <input
            type="text"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            maxLength={200}
            placeholder="Ex. DM de maths chapitre 4…"
            className="glass-input w-full h-9 rounded-lg px-3 text-sm text-white placeholder:text-slate-400"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={taskSubject}
              onChange={(e) => setTaskSubject(e.target.value as Subject)}
              aria-label="Matière du devoir"
              className="glass-input h-9 rounded-lg px-2.5 text-xs text-white cursor-pointer"
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s} className="bg-slate-900 text-white">
                  {s}
                </option>
              ))}
            </select>
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as Priority)}
              aria-label="Priorité"
              className="glass-input h-9 rounded-lg px-2.5 text-xs text-white cursor-pointer"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p} className="bg-slate-900 text-white">
                  Priorité : {p}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              aria-label="Date d'échéance"
              className="glass-input flex-1 h-9 rounded-lg px-3 text-xs text-white"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter
            </button>
          </div>
          {taskError && <p className="text-xs text-rose-300">{taskError}</p>}
        </form>

        <ul className="divide-y divide-white/10 max-h-[380px] overflow-y-auto pr-1">
          {visibleTasks.length === 0 ? (
            <li className="py-8 text-center text-xs text-slate-400">
              Aucun devoir affiché.
            </li>
          ) : (
            visibleTasks.map((task) => (
              <li
                key={task.id}
                className="py-3 flex items-start justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => void onToggleTask(task)}
                  className="flex items-start gap-2.5 text-left min-w-0 flex-1 group cursor-pointer"
                >
                  <span
                    className={`mt-0.5 h-4.5 w-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      task.completed
                        ? 'bg-sky-400 border-sky-400 text-slate-950'
                        : 'border-white/30 group-hover:border-sky-300'
                    }`}
                  >
                    {task.completed && <Check className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-sm leading-snug break-words ${
                        task.completed ? 'line-through text-slate-400' : 'text-white'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-[11px] text-slate-300/80 mt-0.5 tabular-nums">
                      {task.subject} · {task.priority} · {formatDueDate(task.dueDate)}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteTask(task.id)}
                  className="p-1 text-slate-400 hover:text-rose-300 shrink-0 cursor-pointer"
                  aria-label={`Supprimer ${task.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
