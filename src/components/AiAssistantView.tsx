import { useRef, useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  BookMarked,
  Check,
  Copy,
  HelpCircle,
  Lightbulb,
  Loader2,
  NotebookPen,
  Send,
  Trash2,
} from 'lucide-react';
import type { Subject } from '../types';

type StudyMode = 'general' | 'explain' | 'summarize' | 'flashcards' | 'homework';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: StudyMode;
}

interface AiAssistantViewProps {
  onSaveAsNote: (input: { title: string; content: string; subject: Subject }) => Promise<void>;
}

const MODES: Array<{
  id: StudyMode;
  label: string;
  placeholder: string;
  icon: typeof Lightbulb;
  starter: string;
}> = [
  {
    id: 'explain',
    label: 'Expliquer simplement',
    placeholder: 'Ex. Explique-moi le théorème de Bayes comme si je découvrais les probabilités…',
    icon: Lightbulb,
    starter: 'Explique simplement le fonctionnement de la mitose et de la méiose.',
  },
  {
    id: 'summarize',
    label: 'Résumer un cours',
    placeholder: 'Colle ton texte de cours ou indique un chapitre à synthétiser…',
    icon: BookMarked,
    starter: 'Résume les grandes causes et conséquences de la Révolution française (1789-1799).',
  },
  {
    id: 'flashcards',
    label: 'Fiches / Quiz',
    placeholder: 'Indique le thème ou colle ton cours pour créer des fiches de révision et un QCM…',
    icon: HelpCircle,
    starter: 'Crée 5 fiches de révision et un mini quiz sur les lois de Newton.',
  },
  {
    id: 'homework',
    label: 'Aide aux devoirs',
    placeholder: 'Décris ton exercice, ton raisonnement actuel ou ta question précise…',
    icon: NotebookPen,
    starter: 'Aide-moi étape par étape à résoudre l’équation : 2x² - 5x + 2 = 0.',
  },
];

export function AiAssistantView({ onSaveAsNote }: AiAssistantViewProps) {
  const [mode, setMode] = useState<StudyMode>('explain');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const activeModeMeta = MODES.find((m) => m.id === mode) ?? MODES[0];

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;

    setError(null);
    setInput('');

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content,
      mode,
    };

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          message: content,
          history: historyPayload,
        }),
      });

      const data = (await response.json()) as { text?: string; error?: string };
      if (!response.ok || !data.text) {
        throw new Error(
          data.error || "Impossible d'obtenir une réponse de l'assistant Gemini."
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: data.text!,
          mode,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur réseau lors de la requête Gemini.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1800);
    } catch {
      setError('Copie impossible dans ce navigateur.');
    }
  };

  const handleSaveNote = async (msg: ChatMessage) => {
    const firstLine = msg.content
      .replace(/^[#*\-\s]+/, '')
      .split('\n')[0]
      .trim()
      .slice(0, 72);
    const title = firstLine || 'Fiche IA Gemini';
    try {
      await onSaveAsNote({
        title,
        content: msg.content,
        subject: 'Autre',
      });
      setSavedId(msg.id);
      window.setTimeout(() => setSavedId((prev) => (prev === msg.id ? null : prev)), 2200);
    } catch {
      setError("Impossible d'enregistrer cette réponse dans vos notes.");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <div className="flex flex-col gap-4 h-full min-h-[620px]">
      {/* Mode Selector Header */}
      <div className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'bg-white/7 text-slate-200 hover:bg-white/14'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Nouvelle discussion
          </button>
        )}
      </div>

      {/* Chat Stream */}
      <div className="glass-panel rounded-2xl flex-1 flex flex-col overflow-hidden min-h-[400px]">
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-6 py-10">
              <div className="space-y-2 max-w-lg">
                <h2 className="font-display text-2xl font-semibold text-white">
                  Assistant IA Gemini
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Choisis un mode ci-dessus puis pose ta question ou colle un extrait de cours. Chaque réponse peut être copiée ou sauvegardée dans tes notes en un clic.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl text-left">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id);
                      void sendMessage(m.starter);
                    }}
                    className="p-4 rounded-xl bg-white/6 hover:bg-white/12 border border-white/12 transition-colors cursor-pointer space-y-1"
                  >
                    <p className="text-xs font-medium text-sky-300">{m.label}</p>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {m.starter}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-3xl rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-sky-400/20 border border-sky-300/35 text-white text-sm whitespace-pre-wrap'
                      : 'bg-white/6 border border-white/12 w-full'
                  }`}
                >
                  {msg.role === 'user' ? (
                    msg.content
                  ) : (
                    <>
                      <div className="ai-markdown">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => void handleSaveNote(msg)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          {savedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-300" />
                              Enregistré en note
                            </>
                          ) : (
                            <>
                              <BookMarked className="h-3.5 w-3.5" />
                              Sauvegarder en note
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-300" />
                              Copié
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copier la réponse
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2.5 text-sm text-slate-300 py-2">
              <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
              Gemini rédige la réponse…
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-4 border-t border-white/10 bg-slate-950/35 flex items-end gap-3"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder={activeModeMeta.placeholder}
            className="glass-input flex-1 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-400 resize-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="h-11 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Envoyer</span>
          </button>
        </form>
      </div>
    </div>
  );
}
