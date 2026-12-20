import { useState } from 'react';
import {
  BookOpen,
  Calculator,
  Globe,
  MessageSquare,
  Timer,
  Palette,
  ArrowRight,
} from 'lucide-react';
import { WallpaperBackdrop } from './WallpaperBackdrop';
import { ParisClock } from './ParisClock';
import { WALLPAPERS } from '../constants/wallpapers';
import type { WallpaperId } from '../types';

interface AuthLandingProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

const FEATURES = [
  {
    icon: MessageSquare,
    title: 'Assistant IA Gemini',
    desc: 'Explique un concept simplement, résume un cours, génère des fiches de révision et guide tes devoirs.',
  },
  {
    icon: BookOpen,
    title: 'Notes & Devoirs',
    desc: 'Classe tes cours par matière et suis tes examens avec échéances, synchronisés sur ton compte Google.',
  },
  {
    icon: Globe,
    title: 'Navigateur intégré',
    desc: 'Consulte Wikipédia, MDN ou tes raccourcis favoris sans quitter ton bureau virtuel.',
  },
  {
    icon: Calculator,
    title: 'Calculatrice scientifique',
    desc: 'Fonctions trigonométriques, logarithmes, puissances et historique utilisable à la souris ou au clavier.',
  },
  {
    icon: Timer,
    title: 'Pomodoro & Moyenne',
    desc: 'Sessions de concentration personnalisables avec alerte sonore et calculateur de moyenne pondérée.',
  },
  {
    icon: Palette,
    title: 'Ambiances sur mesure',
    desc: 'Six fonds haute définition et une transparence en verre dépoli réglable pour chaque étudiant.',
  },
];

export function AuthLanding({ onSignIn, signingIn, authError }: AuthLandingProps) {
  const [previewWallpaper, setPreviewWallpaper] = useState<WallpaperId>('sunset');

  return (
    <div className="relative min-h-screen flex flex-col text-slate-100">
      <WallpaperBackdrop wallpaperId={previewWallpaper} />

      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <a
          href="#top"
          className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Atelier Étudiant
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-200/90">
          <a
            href="#outils"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Outils
          </a>
          <a
            href="#ambiances"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Ambiances
          </a>
          <a
            href="#acces"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Confidentialité
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => void onSignIn()}
            disabled={signingIn}
            className="px-4 py-2 rounded-lg bg-white text-slate-950 text-xs sm:text-sm font-semibold transition-colors hover:bg-slate-200 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Connexion…' : 'Se connecter'}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 sm:py-16 space-y-20">
        {/* Hero Split — balanced items-stretch */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 glass-panel-strong rounded-3xl p-8 sm:p-11 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              <p className="text-xs font-medium text-sky-300/95">
                Lycée · Université · Espace personnel sécurisé
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-white max-w-xl">
                Ton bureau d’étude calme, réuni en un seul endroit
              </h1>
              <p className="text-base text-slate-200/90 leading-relaxed max-w-lg">
                Rassemble tes notes de cours, tes devoirs, un assistant IA Gemini, un navigateur rapide, une calculatrice scientifique et ton minuteur Pomodoro. Tout reste sauvegardé sur ton compte Google.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  disabled={signingIn}
                  className="inline-flex items-center gap-3 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-100 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
                >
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
                  {signingIn ? 'Connexion en cours…' : 'Continuer avec Google'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              {authError && (
                <p className="text-sm text-rose-300" role="alert">
                  {authError}
                </p>
              )}
              <p className="text-xs text-slate-300/80">
                Connexion requise pour accéder à ton espace privé Firestore.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-5 justify-between">
            <ParisClock variant="hero" />

            <div className="glass-panel rounded-2xl p-6 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-white">
                  Aperçu d’ambiance
                </h2>
                <p className="text-xs text-slate-300/85">
                  Teste les 6 fonds d’écran directement avant de te connecter.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {WALLPAPERS.map((wp) => {
                  const active = wp.id === previewWallpaper;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => setPreviewWallpaper(wp.id)}
                      className={`group relative overflow-hidden rounded-xl aspect-video border transition-all cursor-pointer ${
                        active
                          ? 'border-sky-300 ring-1 ring-sky-300/60'
                          : 'border-white/15 hover:border-white/40'
                      }`}
                      title={wp.label}
                    >
                      <img
                        src={wp.src}
                        alt={wp.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-300/85">
                Sélection actuelle :{' '}
                <span className="text-white font-medium">
                  {WALLPAPERS.find((w) => w.id === previewWallpaper)?.label}
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section id="outils" className="space-y-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              Six outils pensés pour réviser efficacement
            </h2>
            <p className="text-sm text-slate-200/85 max-w-xl">
              Chaque module est conçu pour rester rapide, lisible sur ordinateur comme sur téléphone, et sans distraction inutile.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <article
                  key={f.title}
                  className="glass-panel rounded-2xl p-6 space-y-3"
                >
                  <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center text-sky-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {f.title}
                  </h3>
                  <p className="text-sm text-slate-200/85 leading-relaxed">
                    {f.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Wallpaper Showcase */}
        <section id="ambiances" className="space-y-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              Six atmosphères haute définition
            </h2>
            <p className="text-sm text-slate-200/85 max-w-xl">
              Ton choix de fond d’écran et ton réglage de transparence sont mémorisés dans ton espace personnel.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {WALLPAPERS.map((wp) => {
              const active = previewWallpaper === wp.id;
              return (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => setPreviewWallpaper(wp.id)}
                  className={`text-left glass-panel rounded-2xl overflow-hidden transition-all cursor-pointer ${
                    active ? 'ring-1 ring-sky-300' : 'hover:border-white/30'
                  }`}
                >
                  <div className="aspect-video w-full overflow-hidden">
                    <img
                      src={wp.src}
                      alt={wp.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-semibold text-white">
                        {wp.label}
                      </p>
                      <p className="text-xs text-slate-300/80">{wp.subtitle}</p>
                    </div>
                    <span className="text-xs text-sky-300">
                      {active ? 'Actif' : 'Essayer'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Privacy note */}
        <section
          id="acces"
          className="glass-panel rounded-2xl p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6"
        >
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-xl font-semibold text-white">
              Un espace strictement personnel
            </h2>
            <p className="text-sm text-slate-200/85 leading-relaxed">
              Tes notes, devoirs, favoris web et moyennes sont isolés sous ton identifiant Google dans Cloud Firestore. Seul ton compte peut lire ou modifier tes données.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSignIn()}
            disabled={signingIn}
            className="px-5 py-2.5 rounded-lg bg-sky-400 text-slate-950 text-sm font-semibold hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            Ouvrir mon bureau
          </button>
        </section>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-300/75">
        <span>Atelier Étudiant</span>
        <span>Synchronisation sécurisée via Firebase Authentication et Firestore</span>
      </footer>
    </div>
  );
}
