import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ActiveTrack } from './MusicView';

interface PersistentMusicDockProps {
  track: ActiveTrack | null;
  isPlaying: boolean;
  isMuted: boolean;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onClose: () => void;
  onOpenMusicTab: () => void;
  isOnMusicTab: boolean;
}

export function PersistentMusicDock({
  track,
  isPlaying,
  isMuted,
  onTogglePlay,
  onToggleMute,
  onClose,
  onOpenMusicTab,
  isOnMusicTab,
}: PersistentMusicDockProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [expandedVideo, setExpandedVideo] = useState(false);

  // Control YouTube iframe via postMessage without unmounting (keeps audio playing seamlessly)
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win || !track) return;
    const cmd = isPlaying ? 'playVideo' : 'pauseVideo';
    win.postMessage(
      JSON.stringify({ event: 'command', func: cmd, args: [] }),
      'https://www.youtube-nocookie.com'
    );
  }, [isPlaying, track]);

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win || !track) return;
    const cmd = isMuted ? 'mute' : 'unMute';
    win.postMessage(
      JSON.stringify({ event: 'command', func: cmd, args: [] }),
      'https://www.youtube-nocookie.com'
    );
  }, [isMuted, track]);

  if (!track) return null;

  return (
    <div
      className={`fixed z-40 right-3 lg:right-5 transition-all duration-200 ${
        isOnMusicTab ? 'bottom-20 lg:bottom-5 w-80 sm:w-96' : 'bottom-20 lg:bottom-5 w-[calc(100vw-24px)] sm:w-80'
      }`}
    >
      <div className="glass-panel-strong rounded-2xl overflow-hidden shadow-2xl border border-white/20">
        {/* Single persistent iframe mounted across every view */}
        <div
          className={`bg-black transition-all duration-200 ${
            expandedVideo || isOnMusicTab
              ? 'h-44 opacity-100'
              : 'h-px w-px opacity-0 pointer-events-none overflow-hidden'
          }`}
        >
          <iframe
            ref={iframeRef}
            key={track.embedUrl}
            src={track.embedUrl}
            title={track.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>

        {/* Sleek playback control strip */}
        <div className="px-3.5 py-2.5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMusicTab}
            className="h-9 w-9 rounded-xl bg-sky-400/20 text-sky-300 flex items-center justify-center shrink-0 cursor-pointer hover:bg-sky-400/30 transition-colors"
            title="Ouvrir YouTube Music"
          >
            <Music className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenMusicTab}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <p className="text-xs font-semibold text-white truncate">{track.title}</p>
            <p className="text-[11px] text-slate-300/80 truncate">
              {isPlaying ? 'En lecture' : 'En pause'} · {track.subtitle}
            </p>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onTogglePlay}
              className="h-8 w-8 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 flex items-center justify-center cursor-pointer"
              aria-label={isPlaying ? 'Mettre en pause' : 'Lire'}
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              aria-label={isMuted ? 'Réactiver le son' : 'Muet'}
            >
              {isMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
            {!isOnMusicTab && (
              <button
                type="button"
                onClick={() => setExpandedVideo((v) => !v)}
                className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                aria-label={expandedVideo ? 'Réduire la vidéo' : 'Afficher la vidéo'}
              >
                {expandedVideo ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 rounded-lg bg-white/8 hover:bg-rose-500/30 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="Fermer le lecteur"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
