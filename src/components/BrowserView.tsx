import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Globe,
  Pencil,
  Plus,
  RotateCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { BookmarkItem } from '../types';

interface BrowserViewProps {
  bookmarks: BookmarkItem[];
  initialUrl?: string | null;
  onConsumeInitialUrl?: () => void;
  onAddBookmark: (input: { title: string; url: string; category: string }) => Promise<void>;
  onUpdateBookmark: (
    id: string,
    input: { title: string; url: string; category: string }
  ) => Promise<void>;
  onDeleteBookmark: (id: string) => Promise<void>;
}

const DEFAULT_HOME_URL =
  'https://fr.wikipedia.org/wiki/Wikip%C3%A9dia:Accueil_principal';

const SEARCH_ENGINES = [
  {
    id: 'wiki',
    label: 'Wikipédia',
    embeddable: true,
    buildUrl: (q: string) =>
      `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`,
  },
  {
    id: 'mdn',
    label: 'MDN',
    embeddable: false,
    buildUrl: (q: string) =>
      `https://developer.mozilla.org/fr/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'scholar',
    label: 'Google Scholar',
    embeddable: false,
    buildUrl: (q: string) =>
      `https://scholar.google.fr/scholar?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'ddg',
    label: 'Web (DuckDuckGo)',
    embeddable: false,
    buildUrl: (q: string) =>
      `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
] as const;

function normalizeInputToUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_HOME_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  return `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(trimmed)}`;
}

export function BrowserView({
  bookmarks,
  initialUrl,
  onConsumeInitialUrl,
  onAddBookmark,
  onUpdateBookmark,
  onDeleteBookmark,
}: BrowserViewProps) {
  const [history, setHistory] = useState<string[]>([DEFAULT_HOME_URL]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [addressInput, setAddressInput] = useState(DEFAULT_HOME_URL);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchEngine, setSearchEngine] = useState<string>('wiki');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [checkState, setCheckState] = useState<{
    loading: boolean;
    blocked: boolean;
    reason?: string;
  }>({ loading: false, blocked: false });

  // Bookmark form state
  const [showBookmarkForm, setShowBookmarkForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bmTitle, setBmTitle] = useState('');
  const [bmUrl, setBmUrl] = useState('');
  const [bmCategory, setBmCategory] = useState('Cours');
  const [bmError, setBmError] = useState<string | null>(null);
  const [savingBm, setSavingBm] = useState(false);

  const currentUrl = history[historyIndex] ?? DEFAULT_HOME_URL;

  const verifyFraming = useCallback(async (url: string) => {
    setCheckState({ loading: true, blocked: false });
    try {
      const res = await fetch(`/api/browser/check?url=${encodeURIComponent(url)}`);
      if (!res.ok) {
        setCheckState({ loading: false, blocked: false });
        return;
      }
      const data = (await res.json()) as { blocked?: boolean; reason?: string };
      setCheckState({
        loading: false,
        blocked: Boolean(data.blocked),
        reason: data.reason,
      });
    } catch {
      setCheckState({ loading: false, blocked: false });
    }
  }, []);

  useEffect(() => {
    void verifyFraming(currentUrl);
  }, [currentUrl, reloadNonce, verifyFraming]);

  const navigateTo = useCallback(
    (rawTarget: string) => {
      const target = normalizeInputToUrl(rawTarget);
      setAddressInput(target);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        if (sliced[sliced.length - 1] === target) {
          setReloadNonce((n) => n + 1);
          return sliced;
        }
        const next = [...sliced, target];
        setHistoryIndex(next.length - 1);
        return next;
      });
    },
    [historyIndex]
  );

  useEffect(() => {
    if (initialUrl) {
      navigateTo(initialUrl);
      onConsumeInitialUrl?.();
    }
  }, [initialUrl, navigateTo, onConsumeInitialUrl]);

  const handleBack = () => {
    if (historyIndex > 0) {
      const nextIdx = historyIndex - 1;
      setHistoryIndex(nextIdx);
      setAddressInput(history[nextIdx]);
    }
  };

  const handleForward = () => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setAddressInput(history[nextIdx]);
    }
  };

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateTo(addressInput);
  };

  const handleDirectSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    const engine = SEARCH_ENGINES.find((s) => s.id === searchEngine) ?? SEARCH_ENGINES[0];
    const targetUrl = engine.buildUrl(q);
    navigateTo(targetUrl);
  };

  const startNewBookmark = () => {
    setEditingId(null);
    setBmTitle('');
    setBmUrl(currentUrl);
    setBmCategory('Cours');
    setBmError(null);
    setShowBookmarkForm(true);
  };

  const startEditBookmark = (bm: BookmarkItem) => {
    setEditingId(bm.id);
    setBmTitle(bm.title);
    setBmUrl(bm.url);
    setBmCategory(bm.category);
    setBmError(null);
    setShowBookmarkForm(true);
  };

  const handleBookmarkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBmError(null);
    if (!bmTitle.trim() || !bmUrl.trim()) {
      setBmError('Veuillez indiquer un nom et une adresse web.');
      return;
    }
    setSavingBm(true);
    try {
      if (editingId) {
        await onUpdateBookmark(editingId, {
          title: bmTitle,
          url: bmUrl,
          category: bmCategory,
        });
      } else {
        await onAddBookmark({
          title: bmTitle,
          url: bmUrl,
          category: bmCategory,
        });
      }
      setShowBookmarkForm(false);
      setEditingId(null);
    } catch (err) {
      setBmError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSavingBm(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Toolbar + Address Bar */}
      <div className="glass-panel rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <form onSubmit={handleAddressSubmit} className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleBack}
                disabled={historyIndex === 0}
                className="h-9 w-9 rounded-lg flex items-center justify-center bg-white/8 hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
                aria-label="Page précédente"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleForward}
                disabled={historyIndex >= history.length - 1}
                className="h-9 w-9 rounded-lg flex items-center justify-center bg-white/8 hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
                aria-label="Page suivante"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="h-9 w-9 rounded-lg flex items-center justify-center bg-white/8 hover:bg-white/15 transition-colors cursor-pointer"
                aria-label="Actualiser"
              >
                <RotateCw className={`h-4 w-4 ${checkState.loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="relative flex-1 min-w-0">
              <Globe className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                placeholder="Saisis une URL (ex. https://fr.wikipedia.org) ou une recherche…"
                className="glass-input w-full h-9 rounded-lg pl-9 pr-3 text-sm text-white placeholder:text-slate-400"
              />
            </div>

            <button
              type="submit"
              className="h-9 px-3.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Aller
            </button>

            <a
              href={currentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              title="Ouvrir dans un nouvel onglet"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ouvrir</span>
            </a>
          </form>
        </div>

        {/* Direct Search Bar */}
        <form
          onSubmit={handleDirectSearch}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-white/10"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Recherche directe (cours, définition, auteur, théorème)…"
              className="glass-input w-full h-9 rounded-lg pl-9 pr-3 text-sm text-white placeholder:text-slate-400"
            />
          </div>
          <select
            value={searchEngine}
            onChange={(e) => setSearchEngine(e.target.value)}
            aria-label="Moteur de recherche"
            className="glass-input h-9 rounded-lg px-3 text-xs text-white cursor-pointer"
          >
            {SEARCH_ENGINES.map((engine) => (
              <option key={engine.id} value={engine.id} className="bg-slate-900 text-white">
                {engine.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-9 px-4 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Rechercher
          </button>
        </form>

        {/* Editable Bookmarks Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
          {bookmarks.map((bm) => {
            const active = currentUrl === bm.url;
            return (
              <div
                key={bm.id}
                className={`group inline-flex items-center rounded-lg border text-xs transition-colors ${
                  active
                    ? 'bg-sky-400/20 border-sky-300/50 text-white'
                    : 'bg-white/7 border-white/12 text-slate-200 hover:bg-white/14'
                }`}
              >
                <button
                  type="button"
                  onClick={() => navigateTo(bm.url)}
                  className="px-2.5 py-1.5 font-medium whitespace-nowrap cursor-pointer"
                >
                  {bm.title}
                </button>
                <button
                  type="button"
                  onClick={() => startEditBookmark(bm)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                  aria-label={`Modifier ${bm.title}`}
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteBookmark(bm.id)}
                  className="p-1 pr-2 text-slate-400 hover:text-rose-300 cursor-pointer"
                  aria-label={`Supprimer ${bm.title}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={startNewBookmark}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-white/25 hover:border-sky-300 text-xs text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajouter un raccourci
          </button>
        </div>

        {/* Inline Bookmark Editor */}
        {showBookmarkForm && (
          <form
            onSubmit={(e) => void handleBookmarkSubmit(e)}
            className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-3 space-y-1">
              <label className="text-xs text-slate-300">Nom</label>
              <input
                type="text"
                value={bmTitle}
                onChange={(e) => setBmTitle(e.target.value)}
                maxLength={60}
                placeholder="Ex. Encyclopédie"
                className="glass-input w-full h-9 rounded-lg px-3 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-5 space-y-1">
              <label className="text-xs text-slate-300">URL</label>
              <input
                type="text"
                value={bmUrl}
                onChange={(e) => setBmUrl(e.target.value)}
                maxLength={500}
                placeholder="https://…"
                className="glass-input w-full h-9 rounded-lg px-3 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs text-slate-300">Catégorie</label>
              <input
                type="text"
                value={bmCategory}
                onChange={(e) => setBmCategory(e.target.value)}
                maxLength={40}
                className="glass-input w-full h-9 rounded-lg px-3 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-1.5">
              <button
                type="submit"
                disabled={savingBm}
                className="flex-1 h-9 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {editingId ? 'Mettre à jour' : 'Enregistrer'}
              </button>
              <button
                type="button"
                onClick={() => setShowBookmarkForm(false)}
                className="h-9 w-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                aria-label="Annuler"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {bmError && (
              <p className="sm:col-span-12 text-xs text-rose-300">{bmError}</p>
            )}
          </form>
        )}
      </div>

      {/* Viewport */}
      <div className="glass-panel rounded-2xl overflow-hidden flex-1 min-h-[480px] flex flex-col">
        {checkState.blocked ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-4">
            <div className="h-12 w-12 rounded-2xl bg-amber-400/15 text-amber-300 flex items-center justify-center">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <h2 className="font-display text-xl font-semibold text-white">
                Affichage intégré bloqué par ce site
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {checkState.reason ||
                  'Ce site applique une politique de sécurité (X-Frame-Options ou CSP) qui empêche son affichage dans un cadre externe.'}
              </p>
              <p className="text-xs font-mono text-slate-400 break-all pt-1">
                {currentUrl}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href={currentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-sky-400 hover:bg-sky-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors"
              >
                Ouvrir dans un nouvel onglet
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => navigateTo(DEFAULT_HOME_URL)}
                className="rounded-lg bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer"
              >
                Revenir sur Wikipédia
              </button>
            </div>
          </div>
        ) : (
          <div className="relative flex-1 flex flex-col min-h-[480px]">
            <div className="px-4 py-2 bg-slate-950/50 border-b border-white/10 flex items-center justify-between gap-3 text-xs text-slate-300">
              <span className="truncate font-mono">{currentUrl}</span>
              <a
                href={currentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-300 hover:text-sky-200 whitespace-nowrap shrink-0 inline-flex items-center gap-1"
              >
                Si la page reste blanche, ouvrir en externe
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <iframe
              key={`${currentUrl}-${reloadNonce}`}
              src={currentUrl}
              title="Navigateur étudiant intégré"
              sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
              referrerPolicy="no-referrer"
              className="w-full flex-1 bg-white min-h-[460px]"
            />
          </div>
        )}
      </div>
    </div>
  );
}
