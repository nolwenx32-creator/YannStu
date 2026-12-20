import { useState } from 'react';
import {
  CheckCircle2,
  ListMusic,
  Loader2,
  LogOut,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CURATED_STATIONS,
  parseYouTubeUrl,
  type MusicStation,
} from '../constants/music';
import type { AmbientSoundId } from '../lib/ambientAudio';
import {
  clearYouTubeToken,
  connectYouTubeAccount,
  fetchMyYouTubePlaylists,
  type YouTubePlaylist,
} from '../lib/youtubeAuth';
import type { MusicTrackItem } from '../types';

export interface ActiveTrack {
  title: string;
  subtitle: string;
  url: string;
  embedUrl: string;
  watchUrl: string;
}

interface MusicViewProps {
  activeTrack: ActiveTrack | null;
  isPlaying: boolean;
  isMuted: boolean;
  savedTracks: MusicTrackItem[];
  ambientVolumes: Record<AmbientSoundId, number>;
  ytPlaylists: YouTubePlaylist[];
  ytConnected: boolean;
  onSetYtState: (connected: boolean, playlists: YouTubePlaylist[]) => void;
  onSelectTrack: (track: ActiveTrack) => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onStopTrack: () => void;
  onSaveTrack: (input: { title: string; url: string; category: string }) => Promise<void>;
  onDeleteTrack: (id: string) => Promise<void>;
  onSetAmbientVolume: (id: AmbientSoundId, vol: number) => void;
}

const AMBIENT_ITEMS: Array<{ id: AmbientSoundId; label: string; desc: string }> = [
  { id: 'rain', label: 'Pluie douce', desc: 'Ambiance fenêtre pluvieuse' },
  { id: 'brown', label: 'Bruit brun profond', desc: 'Masque les bruits autour' },
  { id: 'pink', label: 'Souffle équilibré', desc: 'Lecture calme longue durée' },
];

export function MusicView({
  activeTrack,
  isPlaying,
  isMuted,
  savedTracks,
  ambientVolumes,
  ytPlaylists,
  ytConnected,
  onSetYtState,
  onSelectTrack,
  onTogglePlay,
  onToggleMute,
  onStopTrack,
  onSaveTrack,
  onDeleteTrack,
  onSetAmbientVolume,
}: MusicViewProps) {
  const [showConnectPanel, setShowConnectPanel] = useState(false);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);

  const [customTitle, setCustomTitle] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customCategory, setCustomCategory] = useState('YouTube Music');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleConnectYouTube = async () => {
    setYtError(null);
    setYtLoading(true);
    try {
      const token = await connectYouTubeAccount();
      const playlists = await fetchMyYouTubePlaylists(token);
      onSetYtState(true, playlists);
      setShowConnectPanel(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setYtError('Connexion YouTube annulée avant la validation.');
      } else if (msg.includes('API_DISABLED')) {
        setYtError(
          "L'accès automatique aux playlists nécessite l'activation de YouTube Data API v3 sur le projet Google Cloud. En attendant, colle directement le lien de ta playlist ci-dessous : elle restera sauvegardée dans ton compte !"
        );
      } else {
        setYtError(
          "Impossible de synchroniser tes playlists YouTube pour l'instant. Tu peux importer n'importe quelle playlist par son lien juste en dessous."
        );
      }
    } finally {
      setYtLoading(false);
    }
  };

  const handleRefreshPlaylists = async () => {
    setYtError(null);
    setYtLoading(true);
    try {
      const playlists = await fetchMyYouTubePlaylists();
      onSetYtState(true, playlists);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        onSetYtState(false, []);
        setShowConnectPanel(true);
      } else {
        setYtError(msg);
      }
    } finally {
      setYtLoading(false);
    }
  };

  const handleDisconnectYouTube = () => {
    clearYouTubeToken();
    onSetYtState(false, []);
    setYtError(null);
  };

  const launchStation = (station: MusicStation) => {
    const parsed = parseYouTubeUrl(station.url);
    if (!parsed) return;
    onSelectTrack({
      title: station.title,
      subtitle: station.artist,
      url: station.url,
      embedUrl: parsed.embedUrl,
      watchUrl: parsed.watchUrl,
    });
  };

  const launchPlaylist = (pl: YouTubePlaylist) => {
    const rawUrl = `https://music.youtube.com/playlist?list=${pl.id}`;
    const parsed = parseYouTubeUrl(rawUrl);
    if (!parsed) return;
    onSelectTrack({
      title: pl.title,
      subtitle: `${pl.itemCount} titre${pl.itemCount > 1 ? 's' : ''} · ${pl.channelTitle}`,
      url: rawUrl,
      embedUrl: parsed.embedUrl,
      watchUrl: parsed.watchUrl,
    });
  };

  const launchSaved = (item: MusicTrackItem) => {
    const parsed = parseYouTubeUrl(item.url);
    if (!parsed) return;
    onSelectTrack({
      title: item.title,
      subtitle: item.category,
      url: item.url,
      embedUrl: parsed.embedUrl,
      watchUrl: parsed.watchUrl,
    });
  };

  const handlePlayCustom = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = parseYouTubeUrl(customUrl);
    if (!parsed) {
      setFormError(
        'Colle un lien YouTube ou YouTube Music valide (ex. https://music.youtube.com/watch?v=... ou playlist?list=...).'
      );
      return;
    }
    onSelectTrack({
      title: customTitle.trim() || 'Playlist YouTube Music',
      subtitle: customCategory.trim() || 'Lecture personnalisée',
      url: customUrl.trim(),
      embedUrl: parsed.embedUrl,
      watchUrl: parsed.watchUrl,
    });
  };

  const handleSaveCustom = async () => {
    setFormError(null);
    const parsed = parseYouTubeUrl(customUrl);
    if (!parsed) {
      setFormError('Lien YouTube / YouTube Music invalide.');
      return;
    }
    const title = customTitle.trim() || 'Ma playlist';
    setSaving(true);
    try {
      await onSaveTrack({
        title,
        url: customUrl.trim().replace(/^http:\/\//i, 'https://'),
        category: customCategory.trim() || 'YouTube Music',
      });
      setCustomTitle('');
      setCustomUrl('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur de sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Unified Header / Player Banner */}
      <section className="glass-panel rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-sky-300">
            Lecture continue en arrière-plan sur tout le bureau
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            {activeTrack ? activeTrack.title : 'YouTube Music'}
          </h1>
          <p className="text-sm text-slate-200/85 leading-relaxed">
            {activeTrack
              ? `${activeTrack.subtitle} · Change d’onglet librement : la musique continue sans coupure pendant tes révisions.`
              : 'Connecte ton compte YouTube pour synchroniser tes playlists directement ici, sans quitter Atelier Étudiant.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {activeTrack && (
            <>
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isPlaying ? 'Pause' : 'Lecture'}
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="h-10 w-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label={isMuted ? 'Réactiver le son' : 'Couper le son'}
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onStopTrack}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-rose-500/25 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
              >
                Arrêter
              </button>
            </>
          )}

          {ytConnected ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRefreshPlaylists()}
                disabled={ytLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${ytLoading ? 'animate-spin' : ''}`} />
                Synchroniser
              </button>
              <button
                type="button"
                onClick={handleDisconnectYouTube}
                className="h-10 w-10 rounded-xl bg-white/10 hover:bg-rose-500/25 flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
                aria-label="Déconnecter YouTube"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowConnectPanel((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-950 hover:bg-slate-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Music className="h-4 w-4 text-rose-600" />
              Ouvrir YouTube Music
            </button>
          )}
        </div>
      </section>

      {/* In-app YouTube Music Connection Drawer (never leaves the site) */}
      {(showConnectPanel || ytError) && !ytConnected && (
        <section className="glass-panel-strong rounded-2xl p-6 space-y-5 border border-white/20">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="font-display text-lg font-semibold text-white">
                Connecter ton compte YouTube Music
              </h2>
              <p className="text-sm text-slate-200/85 leading-relaxed">
                Reste sur Atelier Étudiant : clique ci-dessous pour autoriser la lecture de tes playlists YouTube dans une fenêtre sécurisée et les écouter directement ici en arrière-plan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowConnectPanel(false);
                setYtError(null);
              }}
              className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
              aria-label="Fermer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleConnectYouTube()}
              disabled={ytLoading}
              className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-950 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {ytLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
              )}
              {ytLoading ? 'Synchronisation…' : 'Se connecter à YouTube'}
            </button>
            <span className="text-xs text-slate-300/80">
              Accès en lecture seule · jeton conservé uniquement en mémoire
            </span>
          </div>

          {ytError && (
            <div
              role="alert"
              className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-4 py-3 text-sm text-amber-100 leading-relaxed"
            >
              {ytError}
            </div>
          )}
        </section>
      )}

      {/* Synced YouTube Playlists (when connected) */}
      {ytConnected && (
        <section className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <h2 className="font-display text-lg font-semibold text-white">
                Tes playlists YouTube synchronisées
              </h2>
            </div>
            <span className="text-xs text-slate-300 tabular-nums">
              {ytPlaylists.length} playlist{ytPlaylists.length > 1 ? 's' : ''}
            </span>
          </div>

          {ytPlaylists.length === 0 ? (
            <p className="text-sm text-slate-300 py-4">
              Aucune playlist trouvée sur ce compte YouTube. Tu peux ajouter n’importe quel lien ci-dessous.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {ytPlaylists.map((pl) => {
                const isCurrent = activeTrack?.url.includes(pl.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => launchPlaylist(pl)}
                    className={`group text-left rounded-xl p-3 flex items-center gap-3 border transition-colors cursor-pointer bg-white/6 hover:bg-white/12 ${
                      isCurrent ? 'border-sky-300 bg-sky-400/15' : 'border-white/12'
                    }`}
                  >
                    {pl.thumbnailUrl ? (
                      <img
                        src={pl.thumbnailUrl}
                        alt={pl.title}
                        referrerPolicy="no-referrer"
                        className="h-14 w-20 rounded-lg object-cover shrink-0"
                      />
                    ) : (
                      <div className="h-14 w-20 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                        <ListMusic className="h-5 w-5 text-slate-300" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">
                        {pl.title}
                      </p>
                      <p className="text-xs text-slate-300/80 tabular-nums mt-0.5">
                        {pl.itemCount} titre{pl.itemCount > 1 ? 's' : ''}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Main Split: Stations & Import + Ambient Offline Mixer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-5">
          {/* Curated stations */}
          <section className="glass-panel rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white">
              Stations recommandées
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {CURATED_STATIONS.map((station) => {
                const isCurrent = activeTrack?.url === station.url;
                return (
                  <button
                    key={station.id}
                    type="button"
                    onClick={() => launchStation(station)}
                    style={{ backgroundImage: station.accentGradient }}
                    className={`group relative text-left rounded-2xl p-4 h-32 flex flex-col justify-between border transition-all cursor-pointer overflow-hidden ${
                      isCurrent
                        ? 'border-sky-300 ring-1 ring-sky-300/70'
                        : 'border-white/15 hover:border-white/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-white/80">
                        {station.category}
                      </span>
                      <span className="h-8 w-8 rounded-full bg-black/35 group-hover:bg-sky-400 group-hover:text-slate-950 text-white flex items-center justify-center transition-colors">
                        {isCurrent && isPlaying ? (
                          <Pause className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5 ml-0.5" />
                        )}
                      </span>
                    </div>
                    <div>
                      <p className="font-display text-sm font-semibold text-white">
                        {station.title}
                      </p>
                      <p className="text-xs text-white/75">{station.artist}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom YouTube Music URL Loader + Save */}
          <section className="glass-panel rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Importer une playlist ou musique par lien
              </h2>
              <p className="text-xs text-slate-300/85 mt-0.5">
                Colle un lien `music.youtube.com` ou `youtube.com` (titre ou playlist) pour l’écouter ici et l’enregistrer dans ton compte.
              </p>
            </div>

            <form onSubmit={handlePlayCustom} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  maxLength={80}
                  placeholder="Nom (ex. Playlist Révisions)"
                  className="glass-input sm:col-span-4 h-10 rounded-xl px-3 text-sm text-white placeholder:text-slate-400"
                />
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  maxLength={400}
                  placeholder="https://music.youtube.com/playlist?list=..."
                  className="glass-input sm:col-span-5 h-10 rounded-xl px-3 text-sm text-white placeholder:text-slate-400"
                />
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  maxLength={40}
                  placeholder="Ambiance"
                  className="glass-input sm:col-span-3 h-10 rounded-xl px-3 text-sm text-white placeholder:text-slate-400"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Écouter ici
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveCustom()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {saving ? 'Sauvegarde…' : 'Enregistrer en favori'}
                </button>
              </div>
              {formError && <p className="text-xs text-rose-300">{formError}</p>}
            </form>

            {savedTracks.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <h3 className="text-xs font-medium text-slate-300">
                  Mes favoris sauvegardés
                </h3>
                <ul className="divide-y divide-white/8">
                  {savedTracks.map((item) => {
                    const isCurrent = activeTrack?.url === item.url;
                    return (
                      <li
                        key={item.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => launchSaved(item)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left group cursor-pointer"
                        >
                          <span
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                              isCurrent
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-white/10 text-white group-hover:bg-white/20'
                            }`}
                          >
                            {isCurrent && isPlaying ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5 ml-0.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm text-white truncate">{item.title}</p>
                            <p className="text-xs text-slate-400 truncate">
                              {item.category}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteTrack(item.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-300 cursor-pointer"
                          aria-label={`Supprimer ${item.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* Offline Ambient Sound Mixer */}
        <aside className="xl:col-span-4 glass-panel rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Ambiance sonore locale
            </h2>
            <p className="text-xs text-slate-300/85 mt-0.5">
              Mixable avec YouTube Music et fonctionne sans vidéo.
            </p>
          </div>

          <div className="space-y-4">
            {AMBIENT_ITEMS.map((sound) => {
              const vol = ambientVolumes[sound.id];
              return (
                <div key={sound.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <p className="text-sm font-medium text-white">{sound.label}</p>
                      <p className="text-[11px] text-slate-400">{sound.desc}</p>
                    </div>
                    <span className="font-mono text-sky-300 tabular-nums">
                      {Math.round(vol * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={vol}
                    onChange={(e) => onSetAmbientVolume(sound.id, Number(e.target.value))}
                    aria-label={sound.label}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
