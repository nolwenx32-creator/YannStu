import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BookOpen,
  Calculator,
  FileSpreadsheet,
  Globe,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Music,
  Pause,
  Play,
  Settings,
  Timer,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import { ambientEngine, type AmbientSoundId } from './lib/ambientAudio';
import { clearYouTubeToken, type YouTubePlaylist } from './lib/youtubeAuth';
import { CURATED_STATIONS, parseYouTubeUrl } from './constants/music';
import {
  createBookmark,
  createGrade,
  createMusicTrack,
  createNote,
  createTask,
  deleteBookmark,
  deleteGrade,
  deleteMusicTrack,
  deleteNote,
  deleteTask,
  listBookmarks,
  listGrades,
  listMusicTracks,
  listNotes,
  listTasks,
  loadOrCreateUserProfile,
  toggleTaskCompleted,
  updateBookmark,
  updateNote,
  updatePomodoroPrefs,
  updateWallpaperPrefs,
} from './lib/firestoreService';
import { WallpaperBackdrop } from './components/WallpaperBackdrop';
import { AuthLanding } from './components/AuthLanding';
import { ParisClock } from './components/ParisClock';
import { UserAvatar } from './components/UserAvatar';
import { DashboardView } from './components/DashboardView';
import { BrowserView } from './components/BrowserView';
import { AiAssistantView } from './components/AiAssistantView';
import { NotesTasksView } from './components/NotesTasksView';
import { CalculatorView } from './components/CalculatorView';
import { FocusGradesView } from './components/FocusGradesView';
import { SettingsView } from './components/SettingsView';
import { DocumentsView } from './components/DocumentsView';
import { MusicView, type ActiveTrack } from './components/MusicView';
import { PersistentMusicDock } from './components/PersistentMusicDock';
import type {
  BookmarkItem,
  GradeItem,
  MusicTrackItem,
  NavSection,
  NoteItem,
  Priority,
  Subject,
  TaskItem,
  UserProfile,
  WallpaperId,
} from './types';

interface NavGroup {
  label: string;
  items: Array<{
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Espace',
    items: [{ id: 'dashboard', label: 'Accueil', icon: LayoutDashboard }],
  },
  {
    label: 'Étudier',
    items: [
      { id: 'notes', label: 'Notes & Devoirs', icon: BookOpen },
      { id: 'docs', label: 'Documents', icon: FileSpreadsheet },
      { id: 'ai', label: 'Assistant IA', icon: MessageSquare },
    ],
  },
  {
    label: 'Outils',
    items: [
      { id: 'browser', label: 'Navigateur', icon: Globe },
      { id: 'calculator', label: 'Calculatrice', icon: Calculator },
      { id: 'focus', label: 'Concentration', icon: Timer },
    ],
  },
  {
    label: 'Ambiance',
    items: [{ id: 'music', label: 'YouTube Music', icon: Music }],
  },
];

const SECTION_META: Record<NavSection, { group: string; title: string }> = {
  dashboard: { group: 'Espace', title: 'Tableau de bord' },
  notes: { group: 'Étudier', title: 'Notes & Devoirs' },
  docs: { group: 'Étudier', title: 'Documents · PDF · Word · Excel' },
  ai: { group: 'Étudier', title: 'Assistant IA Gemini' },
  browser: { group: 'Outils', title: 'Navigateur intégré' },
  calculator: { group: 'Outils', title: 'Calculatrice scientifique' },
  focus: { group: 'Outils', title: 'Pomodoro & Moyenne' },
  music: { group: 'Ambiance', title: 'YouTube Music' },
  settings: { group: 'Compte', title: 'Paramètres' },
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [grades, setGrades] = useState<GradeItem[]>([]);
  const [musicTracks, setMusicTracks] = useState<MusicTrackItem[]>([]);

  // Persistent background YouTube Music & YouTube synced playlists
  const [activeTrack, setActiveTrack] = useState<ActiveTrack | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [ytConnected, setYtConnected] = useState(false);
  const [ytPlaylists, setYtPlaylists] = useState<YouTubePlaylist[]>([]);
  const [ambientVolumes, setAmbientVolumes] = useState<Record<AmbientSoundId, number>>({
    rain: 0,
    brown: 0,
    pink: 0,
  });

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [browserInitialUrl, setBrowserInitialUrl] = useState<string | null>(null);

  const applyGlassOpacity = useCallback((alpha: number) => {
    const safe = Math.min(0.85, Math.max(0.35, alpha));
    document.documentElement.style.setProperty('--glass-alpha', String(safe));
    document.documentElement.style.setProperty(
      '--glass-alpha-strong',
      String(Math.min(0.92, safe + 0.14))
    );
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setNotes([]);
        setTasks([]);
        setBookmarks([]);
        setGrades([]);
        setMusicTracks([]);
        setActiveTrack(null);
        setIsMusicPlaying(false);
        setYtConnected(false);
        setYtPlaylists([]);
        clearYouTubeToken();
        ambientEngine.stopAll();
        setSelectedNoteId(null);
        setActiveSection('dashboard');
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    setDataLoading(true);
    setDataError(null);

    const loadAll = async () => {
      try {
        const userProfile = await loadOrCreateUserProfile(user);
        if (cancelled) return;
        setProfile(userProfile);
        applyGlassOpacity(userProfile.glassOpacity);

        const [
          fetchedNotes,
          fetchedTasks,
          fetchedBookmarks,
          fetchedGrades,
          fetchedMusic,
        ] = await Promise.all([
          listNotes(user.uid),
          listTasks(user.uid),
          listBookmarks(user.uid),
          listGrades(user.uid),
          listMusicTracks(user.uid),
        ]);

        if (cancelled) return;
        setNotes(fetchedNotes);
        setTasks(fetchedTasks);
        setBookmarks(fetchedBookmarks);
        setGrades(fetchedGrades);
        setMusicTracks(fetchedMusic);
        if (fetchedNotes.length > 0) {
          setSelectedNoteId(fetchedNotes[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed loading workspace:', err);
          setDataError(
            'Impossible de charger ton espace personnel Firestore. Vérifie ta connexion et réessaie.'
          );
        }
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, applyGlassOpacity]);

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Fenêtre de connexion fermée avant la fin.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('Le navigateur a bloqué la fenêtre Google. Autorise les pop-ups.');
      } else {
        setAuthError('La connexion Google a échoué. Merci de réessayer.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setMobileMenuOpen(false);
    clearYouTubeToken();
    await signOut(auth);
  };

  const handleChangeWallpaper = async (id: WallpaperId, opacity: number) => {
    if (!user) return;
    applyGlassOpacity(opacity);
    setProfile((prev) =>
      prev ? { ...prev, wallpaperId: id, glassOpacity: opacity } : prev
    );
    await updateWallpaperPrefs(user.uid, id, opacity);
  };

  const handleSavePomodoroPrefs = async (workMin: number, breakMin: number) => {
    if (!user) return;
    setProfile((prev) =>
      prev ? { ...prev, pomodoroWorkMin: workMin, pomodoroBreakMin: breakMin } : prev
    );
    await updatePomodoroPrefs(user.uid, workMin, breakMin);
  };

  const handleCreateNote = async (input: {
    title: string;
    content: string;
    subject: Subject;
  }) => {
    if (!user) throw new Error('Non connecté');
    const created = await createNote(user.uid, input);
    setNotes((prev) => [created, ...prev]);
    return created;
  };

  const handleUpdateNote = async (
    id: string,
    input: { title: string; content: string; subject: Subject }
  ) => {
    if (!user) return;
    await updateNote(user.uid, id, input);
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...input } : n))
    );
  };

  const handleDeleteNote = async (id: string) => {
    if (!user) return;
    await deleteNote(user.uid, id);
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (selectedNoteId === id) {
        setSelectedNoteId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleCreateTask = async (input: {
    title: string;
    subject: Subject;
    dueDate: string;
    priority: Priority;
  }) => {
    if (!user) return;
    const created = await createTask(user.uid, input);
    setTasks((prev) => [created, ...prev]);
  };

  const handleToggleTask = async (task: TaskItem) => {
    if (!user) return;
    const nextCompleted = !task.completed;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id ? { ...t, completed: nextCompleted } : t
      )
    );
    await toggleTaskCompleted(user.uid, task.id, nextCompleted);
  };

  const handleDeleteTask = async (id: string) => {
    if (!user) return;
    await deleteTask(user.uid, id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleAddBookmark = async (input: {
    title: string;
    url: string;
    category: string;
  }) => {
    if (!user) return;
    const created = await createBookmark(user.uid, input);
    setBookmarks((prev) => [...prev, created]);
  };

  const handleUpdateBookmark = async (
    id: string,
    input: { title: string; url: string; category: string }
  ) => {
    if (!user) return;
    await updateBookmark(user.uid, id, input);
    setBookmarks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...input } : b))
    );
  };

  const handleDeleteBookmark = async (id: string) => {
    if (!user) return;
    await deleteBookmark(user.uid, id);
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleAddGrade = async (input: {
    subject: string;
    score: number;
    coefficient: number;
  }) => {
    if (!user) return;
    const created = await createGrade(user.uid, input);
    setGrades((prev) => [...prev, created]);
  };

  const handleDeleteGrade = async (id: string) => {
    if (!user) return;
    await deleteGrade(user.uid, id);
    setGrades((prev) => prev.filter((g) => g.id !== id));
  };

  const handleSaveMusicTrack = async (input: {
    title: string;
    url: string;
    category: string;
  }) => {
    if (!user) return;
    const created = await createMusicTrack(user.uid, input);
    setMusicTracks((prev) => [created, ...prev]);
  };

  const handleDeleteMusicTrack = async (id: string) => {
    if (!user) return;
    await deleteMusicTrack(user.uid, id);
    setMusicTracks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSelectTrack = (track: ActiveTrack) => {
    setActiveTrack(track);
    setIsMusicPlaying(true);
    setIsMusicMuted(false);
  };

  const handleQuickPlayLofi = () => {
    if (activeTrack && isMusicPlaying) {
      setActiveSection('music');
      return;
    }
    const station = CURATED_STATIONS[0];
    const parsed = parseYouTubeUrl(station.url);
    if (parsed) {
      handleSelectTrack({
        title: station.title,
        subtitle: station.artist,
        url: station.url,
        embedUrl: parsed.embedUrl,
        watchUrl: parsed.watchUrl,
      });
    }
  };

  const handleSetAmbientVolume = (id: AmbientSoundId, vol: number) => {
    setAmbientVolumes((prev) => ({ ...prev, [id]: vol }));
    ambientEngine.setVolume(id, vol);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0F17] text-slate-200">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-sky-300" />
          Chargement d’Atelier Étudiant…
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthLanding
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  const displayName = profile?.displayName || user.displayName || 'Étudiant';
  const firstName = displayName.trim().split(/\s+/)[0] || 'Étudiant';
  const photoURL = profile?.photoURL || user.photoURL || '';
  const wallpaperId: WallpaperId = profile?.wallpaperId || 'sunset';
  const glassOpacity = profile?.glassOpacity ?? 0.56;
  const pendingTasksCount = tasks.filter((t) => !t.completed).length;
  const currentMeta = SECTION_META[activeSection];

  return (
    <div className="relative min-h-screen flex text-slate-100">
      <WallpaperBackdrop wallpaperId={wallpaperId} />

      {/* Desktop Left Sidebar — Professionally Grouped */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col p-4 sticky top-0 h-screen">
        <div className="glass-panel-strong rounded-2xl flex-1 flex flex-col justify-between p-4 overflow-y-auto">
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="w-full text-left px-2.5 py-1 font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap cursor-pointer"
            >
              Atelier Étudiant
            </button>

            <nav className="space-y-5" aria-label="Navigation principale">
              {NAV_GROUPS.map((group) => (
                <div key={group.label} className="space-y-1">
                  <p className="px-3 text-[11px] font-medium text-slate-400">
                    {group.label}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    const showPendingCount =
                      item.id === 'notes' && pendingTasksCount > 0;
                    const showPlayingHint =
                      item.id === 'music' && isMusicPlaying && activeTrack;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavigate(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-sky-400 text-slate-950 font-semibold'
                            : 'text-slate-200 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {showPendingCount && (
                          <span
                            className={`text-xs font-mono tabular-nums ${
                              active ? 'text-slate-900' : 'text-slate-400'
                            }`}
                          >
                            {pendingTasksCount}
                          </span>
                        )}
                        {showPlayingHint && (
                          <span
                            className={`text-[11px] ${
                              active ? 'text-slate-900' : 'text-sky-300'
                            }`}
                          >
                            Actif
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          {/* Settings + Account Footer */}
          <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                activeSection === 'settings'
                  ? 'bg-sky-400 text-slate-950 font-semibold'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Settings className="h-4 w-4 shrink-0" />
              Paramètres
            </button>

            <div className="flex items-center gap-2.5 px-2 pt-2 border-t border-white/10">
              <UserAvatar photoURL={photoURL} displayName={displayName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white truncate">{firstName}</p>
                <p className="text-[11px] text-slate-300/75 truncate">
                  {user.email || 'Connecté'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="h-8 w-8 rounded-lg hover:bg-rose-500/20 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0"
                aria-label="Se déconnecter"
                title="Se déconnecter"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen pb-24 lg:pb-8">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-20 px-4 pt-3 pb-2 lg:px-6 lg:pt-4 lg:pb-3">
          <div className="glass-panel-strong rounded-2xl px-4 py-2.5 lg:px-5 lg:py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="lg:hidden font-display font-semibold text-white whitespace-nowrap shrink-0">
                Atelier Étudiant
              </span>
              <span className="hidden lg:inline text-slate-400 whitespace-nowrap shrink-0">
                {currentMeta.group}
              </span>
              <span className="hidden lg:inline text-slate-500" aria-hidden="true">
                /
              </span>
              <h2 className="hidden lg:block font-display font-semibold text-white truncate">
                {currentMeta.title}
              </h2>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {activeTrack && (
                <button
                  type="button"
                  onClick={() => setIsMusicPlaying((v) => !v)}
                  className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap max-w-[200px]"
                  title={isMusicPlaying ? 'Mettre la musique en pause' : 'Reprendre la musique'}
                >
                  {isMusicPlaying ? (
                    <Pause className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                  ) : (
                    <Play className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                  )}
                  <span className="truncate">{activeTrack.title}</span>
                </button>
              )}

              <ParisClock variant="header" />

              <div className="flex lg:hidden items-center shrink-0">
                <UserAvatar photoURL={photoURL} displayName={displayName} size="sm" />
              </div>
            </div>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 px-4 lg:px-6 py-2 flex flex-col">
          {dataError && (
            <div
              role="alert"
              className="mb-4 rounded-xl bg-rose-500/18 border border-rose-400/35 px-4 py-3 text-sm text-rose-100"
            >
              {dataError}
            </div>
          )}

          {dataLoading ? (
            <div className="flex-1 flex items-center justify-center py-20">
              <div className="glass-panel rounded-2xl px-6 py-4 flex items-center gap-3 text-sm text-slate-200">
                <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
                Synchronisation de ton espace…
              </div>
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  firstName={firstName}
                  notes={notes}
                  tasks={tasks}
                  bookmarks={bookmarks}
                  grades={grades}
                  isMusicPlaying={isMusicPlaying && Boolean(activeTrack)}
                  currentTrackTitle={activeTrack?.title ?? null}
                  onNavigate={handleNavigate}
                  onToggleTask={handleToggleTask}
                  onQuickCreateTask={handleCreateTask}
                  onOpenBookmark={(url) => {
                    setBrowserInitialUrl(url);
                    handleNavigate('browser');
                  }}
                  onOpenNote={(noteId) => {
                    setSelectedNoteId(noteId);
                    handleNavigate('notes');
                  }}
                  onQuickPlayLofi={handleQuickPlayLofi}
                />
              )}

              {activeSection === 'docs' && (
                <DocumentsView
                  onSaveAsNote={async (input) => {
                    const created = await handleCreateNote(input);
                    setSelectedNoteId(created.id);
                  }}
                />
              )}

              {activeSection === 'music' && (
                <MusicView
                  activeTrack={activeTrack}
                  isPlaying={isMusicPlaying}
                  isMuted={isMusicMuted}
                  savedTracks={musicTracks}
                  ambientVolumes={ambientVolumes}
                  ytPlaylists={ytPlaylists}
                  ytConnected={ytConnected}
                  onSetYtState={(connected, playlists) => {
                    setYtConnected(connected);
                    setYtPlaylists(playlists);
                  }}
                  onSelectTrack={handleSelectTrack}
                  onTogglePlay={() => setIsMusicPlaying((v) => !v)}
                  onToggleMute={() => setIsMusicMuted((v) => !v)}
                  onStopTrack={() => {
                    setActiveTrack(null);
                    setIsMusicPlaying(false);
                  }}
                  onSaveTrack={handleSaveMusicTrack}
                  onDeleteTrack={handleDeleteMusicTrack}
                  onSetAmbientVolume={handleSetAmbientVolume}
                />
              )}

              {activeSection === 'browser' && (
                <BrowserView
                  bookmarks={bookmarks}
                  initialUrl={browserInitialUrl}
                  onConsumeInitialUrl={() => setBrowserInitialUrl(null)}
                  onAddBookmark={handleAddBookmark}
                  onUpdateBookmark={handleUpdateBookmark}
                  onDeleteBookmark={handleDeleteBookmark}
                />
              )}

              {activeSection === 'ai' && (
                <AiAssistantView
                  onSaveAsNote={async (input) => {
                    const created = await handleCreateNote(input);
                    setSelectedNoteId(created.id);
                  }}
                />
              )}

              {activeSection === 'notes' && (
                <NotesTasksView
                  notes={notes}
                  tasks={tasks}
                  selectedNoteId={selectedNoteId}
                  onSelectNote={setSelectedNoteId}
                  onCreateNote={handleCreateNote}
                  onUpdateNote={handleUpdateNote}
                  onDeleteNote={handleDeleteNote}
                  onCreateTask={handleCreateTask}
                  onToggleTask={handleToggleTask}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {activeSection === 'calculator' && <CalculatorView />}

              {activeSection === 'focus' && (
                <FocusGradesView
                  grades={grades}
                  workMin={profile?.pomodoroWorkMin ?? 25}
                  breakMin={profile?.pomodoroBreakMin ?? 5}
                  onSavePomodoroPrefs={handleSavePomodoroPrefs}
                  onAddGrade={handleAddGrade}
                  onDeleteGrade={handleDeleteGrade}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsView
                  displayName={displayName}
                  email={user.email}
                  photoURL={photoURL}
                  wallpaperId={wallpaperId}
                  glassOpacity={glassOpacity}
                  onChangeWallpaper={handleChangeWallpaper}
                  onSignOut={handleSignOut}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Persistent Background YouTube Music Dock */}
      <PersistentMusicDock
        track={activeTrack}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
        onTogglePlay={() => setIsMusicPlaying((v) => !v)}
        onToggleMute={() => setIsMusicMuted((v) => !v)}
        onClose={() => {
          setActiveTrack(null);
          setIsMusicPlaying(false);
        }}
        onOpenMusicTab={() => handleNavigate('music')}
        isOnMusicTab={activeSection === 'music'}
      />

      {/* Mobile "Plus" Bottom Sheet */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="glass-panel-strong w-full rounded-t-3xl p-5 space-y-4 border-t border-white/20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="font-display text-base font-semibold text-white">
                Tous les outils
              </p>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center text-white cursor-pointer"
                aria-label="Fermer le menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'music' as NavSection, label: 'YouTube Music', icon: Music },
                { id: 'browser' as NavSection, label: 'Navigateur', icon: Globe },
                { id: 'calculator' as NavSection, label: 'Calculatrice', icon: Calculator },
                { id: 'focus' as NavSection, label: 'Concentration', icon: Timer },
                { id: 'settings' as NavSection, label: 'Paramètres', icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-sky-400 text-slate-950 font-semibold'
                        : 'bg-white/8 text-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-sm font-medium bg-rose-500/20 text-rose-100 cursor-pointer"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                Déconnexion
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean 5-slot Mobile Bottom Dock */}
      <nav
        aria-label="Navigation mobile"
        className="lg:hidden fixed bottom-2 inset-x-2 z-30 glass-panel-strong rounded-2xl px-2 py-1.5 grid grid-cols-5 gap-1"
      >
        {[
          { id: 'dashboard' as NavSection, label: 'Accueil', icon: LayoutDashboard },
          { id: 'notes' as NavSection, label: 'Notes', icon: BookOpen },
          { id: 'docs' as NavSection, label: 'Docs', icon: FileSpreadsheet },
          { id: 'ai' as NavSection, label: 'IA', icon: MessageSquare },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl min-h-[44px] transition-colors cursor-pointer ${
                active ? 'bg-sky-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-[10px] font-medium whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl min-h-[44px] transition-colors cursor-pointer ${
            ['music', 'browser', 'calculator', 'focus', 'settings'].includes(activeSection)
              ? 'bg-sky-400 text-slate-950'
              : 'text-slate-300'
          }`}
        >
          <Menu className="h-4 w-4 shrink-0" />
          <span className="text-[10px] font-medium whitespace-nowrap">Menu</span>
        </button>
      </nav>
    </div>
  );
}
