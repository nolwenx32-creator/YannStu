import { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GradeItem } from '../types';

interface FocusGradesViewProps {
  grades: GradeItem[];
  workMin: number;
  breakMin: number;
  onSavePomodoroPrefs: (workMin: number, breakMin: number) => Promise<void>;
  onAddGrade: (input: { subject: string; score: number; coefficient: number }) => Promise<void>;
  onDeleteGrade: (id: string) => Promise<void>;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.85);
  } catch {
    // ignore audio block
  }
}

function getMentionLabel(avg: number | null): string {
  if (avg === null) return 'Aucune note saisie';
  if (avg >= 16) return 'Très bien';
  if (avg >= 14) return 'Bien';
  if (avg >= 12) return 'Assez bien';
  if (avg >= 10) return 'Admis';
  return 'À consolider';
}

export function FocusGradesView({
  grades,
  workMin,
  breakMin,
  onSavePomodoroPrefs,
  onAddGrade,
  onDeleteGrade,
}: FocusGradesViewProps) {
  // Pomodoro state
  const [phase, setPhase] = useState<'work' | 'break'>('work');
  const [customWork, setCustomWork] = useState(workMin);
  const [customBreak, setCustomBreak] = useState(breakMin);
  const [secondsLeft, setSecondsLeft] = useState(workMin * 60);
  const [running, setRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [sessionsDone, setSessionsDone] = useState(0);
  const [flashAlert, setFlashAlert] = useState(false);
  const prevPrefsRef = useRef({ workMin, breakMin });

  useEffect(() => {
    if (
      prevPrefsRef.current.workMin !== workMin ||
      prevPrefsRef.current.breakMin !== breakMin
    ) {
      prevPrefsRef.current = { workMin, breakMin };
      setCustomWork(workMin);
      setCustomBreak(breakMin);
      if (!running) {
        setSecondsLeft((phase === 'work' ? workMin : breakMin) * 60);
      }
    }
  }, [workMin, breakMin, running, phase]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setFlashAlert(true);
          if (soundEnabled) playGentleChime();
          window.setTimeout(() => setFlashAlert(false), 4500);
          if (phase === 'work') {
            setSessionsDone((c) => c + 1);
            setPhase('break');
            return customBreak * 60;
          } else {
            setPhase('work');
            return customWork * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase, customWork, customBreak, soundEnabled]);

  const totalPhaseSec = Math.max(1, (phase === 'work' ? customWork : customBreak) * 60);
  const progress = 1 - secondsLeft / totalPhaseSec;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, progress)));

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const applyDurations = async () => {
    const w = Math.min(120, Math.max(1, Math.round(customWork)));
    const b = Math.min(60, Math.max(1, Math.round(customBreak)));
    setCustomWork(w);
    setCustomBreak(b);
    setRunning(false);
    setSecondsLeft((phase === 'work' ? w : b) * 60);
    await onSavePomodoroPrefs(w, b);
  };

  // Weighted average calculator state
  const [gradeSubject, setGradeSubject] = useState('');
  const [gradeScore, setGradeScore] = useState('');
  const [gradeCoeff, setGradeCoeff] = useState('2');
  const [gradeError, setGradeError] = useState<string | null>(null);

  const totalCoeff = grades.reduce((acc, g) => acc + g.coefficient, 0);
  const average =
    totalCoeff > 0
      ? grades.reduce((acc, g) => acc + g.score * g.coefficient, 0) / totalCoeff
      : null;

  const handleAddGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setGradeError(null);
    const scoreVal = Number(gradeScore.replace(',', '.'));
    const coeffVal = Number(gradeCoeff.replace(',', '.'));
    if (!gradeSubject.trim()) {
      setGradeError('Indique une matière.');
      return;
    }
    if (!Number.isFinite(scoreVal) || scoreVal < 0 || scoreVal > 20) {
      setGradeError('La note doit être comprise entre 0 et 20.');
      return;
    }
    if (!Number.isFinite(coeffVal) || coeffVal < 0.5 || coeffVal > 20) {
      setGradeError('Le coefficient doit être compris entre 0,5 et 20.');
      return;
    }
    try {
      await onAddGrade({
        subject: gradeSubject.trim(),
        score: scoreVal,
        coefficient: coeffVal,
      });
      setGradeSubject('');
      setGradeScore('');
      setGradeCoeff('2');
    } catch (err) {
      setGradeError(err instanceof Error ? err.message : 'Erreur de sauvegarde.');
    }
  };

  // Quick unit converter
  const [convType, setConvType] = useState<'temp' | 'length' | 'data'>('temp');
  const [convValue, setConvValue] = useState('20');
  const numericConv = Number(convValue.replace(',', '.'));
  const validConv = Number.isFinite(numericConv);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Pomodoro Timer */}
        <section
          className={`lg:col-span-5 glass-panel rounded-2xl p-6 space-y-5 transition-colors ${
            flashAlert ? 'ring-2 ring-amber-300' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Minuteur Pomodoro
              </h2>
              <p className="text-xs text-slate-300/80 tabular-nums">
                {sessionsDone} session{sessionsDone > 1 ? 's' : ''} terminée
                {sessionsDone > 1 ? 's' : ''} aujourd’hui
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="h-9 w-9 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-200 cursor-pointer"
              aria-label={soundEnabled ? 'Couper le son' : 'Activer le son'}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-400" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-white/8">
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setPhase('work');
                setSecondsLeft(customWork * 60);
              }}
              className={`flex-1 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                phase === 'work' ? 'bg-sky-400 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              Travail ({customWork} min)
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setPhase('break');
                setSecondsLeft(customBreak * 60);
              }}
              className={`flex-1 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                phase === 'break' ? 'bg-sky-400 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              Pause ({customBreak} min)
            </button>
          </div>

          {/* Circular Progress SVG */}
          <div className="flex justify-center py-2">
            <div className="relative h-52 w-52 flex items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200" aria-hidden="true">
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="8"
                />
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke={phase === 'work' ? '#38bdf8' : '#34d399'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-4xl font-semibold text-white tabular-nums">
                  {mins}:{secs}
                </span>
                <span className="text-xs text-slate-300 mt-1">
                  {flashAlert
                    ? 'Temps écoulé !'
                    : phase === 'work'
                      ? 'Concentration'
                      : 'Pause courte'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setFlashAlert(false);
                setRunning((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
            >
              {running ? (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Démarrer
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setFlashAlert(false);
                setSecondsLeft((phase === 'work' ? customWork : customBreak) * 60);
              }}
              className="h-10 w-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              aria-label="Réinitialiser"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <div className="pt-4 border-t border-white/10 grid grid-cols-3 gap-2 items-end">
            <div>
              <label className="text-[11px] text-slate-300">Travail (min)</label>
              <input
                type="number"
                min={1}
                max={120}
                value={customWork}
                onChange={(e) => setCustomWork(Number(e.target.value))}
                className="glass-input mt-1 w-full h-9 rounded-lg px-2.5 text-sm text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">Pause (min)</label>
              <input
                type="number"
                min={1}
                max={60}
                value={customBreak}
                onChange={(e) => setCustomBreak(Number(e.target.value))}
                className="glass-input mt-1 w-full h-9 rounded-lg px-2.5 text-sm text-white tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={() => void applyDurations()}
              className="h-9 rounded-lg bg-white/12 hover:bg-white/20 text-xs font-medium text-white cursor-pointer"
            >
              Appliquer
            </button>
          </div>
        </section>

        {/* Weighted Average Calculator */}
        <section className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Calculateur de moyenne (lycée / fac)
              </h2>
              <p className="text-xs text-slate-300/80">
                Tes notes et coefficients sont sauvegardés dans ton espace personnel.
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-3xl font-semibold text-sky-300 tabular-nums">
                {average !== null ? `${average.toFixed(2).replace('.', ',')} / 20` : '— / 20'}
              </p>
              <p className="text-xs text-slate-300">
                {getMentionLabel(average)}
                {totalCoeff > 0 ? ` · Coeff. total ${totalCoeff}` : ''}
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleAddGrade(e)}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-5">
              <label className="text-xs text-slate-300">Matière ou évaluation</label>
              <input
                type="text"
                value={gradeSubject}
                onChange={(e) => setGradeSubject(e.target.value)}
                maxLength={80}
                placeholder="Ex. Mathématiques"
                className="glass-input mt-1 w-full h-9 rounded-lg px-3 text-sm text-white placeholder:text-slate-400"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-300">Note /20</label>
              <input
                type="text"
                inputMode="decimal"
                value={gradeScore}
                onChange={(e) => setGradeScore(e.target.value)}
                placeholder="15,5"
                className="glass-input mt-1 w-full h-9 rounded-lg px-3 text-sm text-white tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-300">Coeff.</label>
              <input
                type="text"
                inputMode="decimal"
                value={gradeCoeff}
                onChange={(e) => setGradeCoeff(e.target.value)}
                placeholder="2"
                className="glass-input mt-1 w-full h-9 rounded-lg px-3 text-sm text-white tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full h-9 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter
              </button>
            </div>
            {gradeError && (
              <p className="sm:col-span-12 text-xs text-rose-300">{gradeError}</p>
            )}
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/12 text-xs text-slate-300">
                  <th className="py-2 text-left font-medium">Matière</th>
                  <th className="py-2 text-right font-medium">Note</th>
                  <th className="py-2 text-right font-medium">Coefficient</th>
                  <th className="py-2 text-right font-medium w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {grades.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-slate-400">
                      Ajoute ta première note pour calculer ta moyenne pondérée.
                    </td>
                  </tr>
                ) : (
                  grades.map((g) => (
                    <tr key={g.id} className="hover:bg-white/4">
                      <td className="py-2.5 text-white">{g.subject}</td>
                      <td className="py-2.5 text-right font-mono text-white tabular-nums">
                        {g.score.toFixed(2).replace('.', ',')} / 20
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-300 tabular-nums">
                        {g.coefficient}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void onDeleteGrade(g.id)}
                          className="p-1 text-slate-400 hover:text-rose-300 cursor-pointer"
                          aria-label={`Supprimer ${g.subject}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Quick Converter */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-white">
            Convertisseur rapide
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-white/8">
            {[
              { id: 'temp', label: 'Température' },
              { id: 'length', label: 'Longueur' },
              { id: 'data', label: 'Données' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setConvType(tab.id as 'temp' | 'length' | 'data')}
                className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  convType === tab.id
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
          <div>
            <label className="text-xs text-slate-300">
              {convType === 'temp'
                ? 'Degrés Celsius (°C)'
                : convType === 'length'
                  ? 'Mètres (m)'
                  : 'Mégaoctets (Mo)'}
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={convValue}
              onChange={(e) => setConvValue(e.target.value)}
              className="glass-input mt-1 w-full h-10 rounded-lg px-3 text-sm text-white font-mono tabular-nums"
            />
          </div>

          {convType === 'temp' && (
            <>
              <div className="p-3 rounded-xl bg-white/6 border border-white/10">
                <p className="text-xs text-slate-400">Fahrenheit</p>
                <p className="font-mono text-lg text-white tabular-nums mt-0.5">
                  {validConv ? `${((numericConv * 9) / 5 + 32).toFixed(2)} °F` : '—'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/6 border border-white/10">
                <p className="text-xs text-slate-400">Kelvin</p>
                <p className="font-mono text-lg text-white tabular-nums mt-0.5">
                  {validConv ? `${(numericConv + 273.15).toFixed(2)} K` : '—'}
                </p>
              </div>
              <div className="text-xs text-slate-300/80">
                T(K) = T(°C) + 273,15
              </div>
            </>
          )}

          {convType === 'length' && (
            <>
              <div className="p-3 rounded-xl bg-white/6 border border-white/10">
                <p className="text-xs text-slate-400">Kilomètres</p>
                <p className="font-mono text-lg text-white tabular-nums mt-0.5">
                  {validConv ? `${(numericConv / 1000).toFixed(4)} km` : '—'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/6 border border-white/10">
                <p className="text-xs text-slate-400">Centimètres</p>
                <p className="font-mono text-lg text-white tabular-nums mt-0.5">
                  {validConv ? `${(numericConv * 100).toFixed(1)} cm` : '—'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/6 border border-white/10">
                <p className="text-xs text-slate-400">Pouces (in)</p>
                <p className="font-mono text-lg text-white tabular-nums mt-0.5">
                  {validConv ? `${(numericConv * 39.3701).toFixed(2)} in` : '—'}
                </p>
              </div>
            </>
          )}

          {convType === 'data' && (
            <>
              <div className="p-3 rounded-xl bg-white/6 border border-white/10">
                <p className="text-xs text-slate-400">Gigaoctets (Go)</p>
                <p className="font-mono text-lg text-white tabular-nums mt-0.5">
                  {validConv ? `${(numericConv / 1000).toFixed(3)} Go` : '—'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/6 border border-white/10">
                <p className="text-xs text-slate-400">Mio (binaire)</p>
                <p className="font-mono text-lg text-white tabular-nums mt-0.5">
                  {validConv ? `${(numericConv / 1.048576).toFixed(2)} Mio` : '—'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/6 border border-white/10">
                <p className="text-xs text-slate-400">Kilooctets (ko)</p>
                <p className="font-mono text-lg text-white tabular-nums mt-0.5">
                  {validConv ? `${(numericConv * 1000).toFixed(0)} ko` : '—'}
                </p>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
