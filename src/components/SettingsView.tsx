import { useState } from 'react';
import { Check, LogOut } from 'lucide-react';
import { WALLPAPERS } from '../constants/wallpapers';
import { UserAvatar } from './UserAvatar';
import type { WallpaperId } from '../types';

interface SettingsViewProps {
  displayName: string;
  email: string | null;
  photoURL: string;
  wallpaperId: WallpaperId;
  glassOpacity: number;
  onChangeWallpaper: (id: WallpaperId, opacity: number) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  displayName,
  email,
  photoURL,
  wallpaperId,
  glassOpacity,
  onChangeWallpaper,
  onSignOut,
}: SettingsViewProps) {
  const [localOpacity, setLocalOpacity] = useState(glassOpacity);
  const [saving, setSaving] = useState(false);

  const handleSelectWallpaper = async (id: WallpaperId) => {
    setSaving(true);
    try {
      await onChangeWallpaper(id, localOpacity);
    } finally {
      setSaving(false);
    }
  };

  const handleOpacityCommit = async () => {
    document.documentElement.style.setProperty('--glass-alpha', String(localOpacity));
    document.documentElement.style.setProperty(
      '--glass-alpha-strong',
      String(Math.min(0.92, localOpacity + 0.14))
    );
    await onChangeWallpaper(wallpaperId, localOpacity);
  };

  return (
    <div className="space-y-6">
      {/* Wallpaper gallery */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">
              Apparence & Fonds d’écran
            </h2>
            <p className="text-sm text-slate-300/85">
              Modifie le fond d’écran et la transparence de ton bureau virtuel. Ta sélection est sauvegardée automatiquement dans ton compte.
            </p>
          </div>
          {saving && (
            <span className="text-xs text-sky-300">Sauvegarde…</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {WALLPAPERS.map((wp) => {
            const active = wp.id === wallpaperId;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => void handleSelectWallpaper(wp.id)}
                className={`group text-left rounded-2xl overflow-hidden border transition-all cursor-pointer bg-slate-950/35 ${
                  active
                    ? 'border-sky-300 ring-1 ring-sky-300/70'
                    : 'border-white/15 hover:border-white/40'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden">
                  <img
                    src={wp.src}
                    alt={wp.label}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {active && (
                    <div className="absolute top-3 right-3 h-7 w-7 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center">
                      <Check className="h-4 w-4" />
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <p className="font-display text-sm font-semibold text-white">
                    {wp.label}
                  </p>
                  <p className="text-xs text-slate-300/80 mt-0.5">{wp.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-4 border-t border-white/10 max-w-md space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="glass-opacity-range" className="text-slate-200 font-medium">
              Opacité du verre dépoli
            </label>
            <span className="font-mono text-sky-300 tabular-nums">
              {Math.round(localOpacity * 100)} %
            </span>
          </div>
          <input
            id="glass-opacity-range"
            type="range"
            min={0.35}
            max={0.85}
            step={0.01}
            value={localOpacity}
            onChange={(e) => {
              const v = Number(e.target.value);
              setLocalOpacity(v);
              document.documentElement.style.setProperty('--glass-alpha', String(v));
              document.documentElement.style.setProperty(
                '--glass-alpha-strong',
                String(Math.min(0.92, v + 0.14))
              );
            }}
            onMouseUp={() => void handleOpacityCommit()}
            onTouchEnd={() => void handleOpacityCommit()}
            onKeyUp={() => void handleOpacityCommit()}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>
      </section>

      {/* Account section */}
      <section className="glass-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar photoURL={photoURL} displayName={displayName} size="lg" />
          <div>
            <p className="font-display text-base font-semibold text-white">
              {displayName}
            </p>
            <p className="text-xs text-slate-300/85">
              {email || 'Compte Google connecté'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-rose-500/25 border border-white/12 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Se déconnecter
        </button>
      </section>
    </div>
  );
}
