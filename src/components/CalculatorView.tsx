import { useCallback, useEffect, useState } from 'react';
import { Delete, Trash2 } from 'lucide-react';

interface CalcHistoryEntry {
  expression: string;
  result: string;
}

// Safe recursive-descent math parser (no eval / no Function)
function evaluateMathExpression(raw: string, useDegrees: boolean): number {
  const expr = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√/g, 'sqrt')
    .replace(/%/g, '/100')
    .replace(/\s+/g, '');

  let pos = 0;

  const peek = () => expr[pos];
  const consume = () => expr[pos++];

  function parseNumber(): number {
    const start = pos;
    while (pos < expr.length && /[0-9.]/.test(expr[pos])) {
      pos++;
    }
    if (pos === start) {
      throw new Error('Syntaxe invalide');
    }
    const num = Number(expr.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('Nombre invalide');
    return num;
  }

  function parseIdentifier(): string {
    const start = pos;
    while (pos < expr.length && /[a-z]/i.test(expr[pos])) {
      pos++;
    }
    return expr.slice(start, pos).toLowerCase();
  }

  function factorial(n: number): number {
    if (n < 0 || !Number.isInteger(n) || n > 170) {
      throw new Error('Factorielle invalide');
    }
    let acc = 1;
    for (let i = 2; i <= n; i++) acc *= i;
    return acc;
  }

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < expr.length && (peek() === '+' || peek() === '-')) {
      const op = consume();
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (pos < expr.length && (peek() === '*' || peek() === '/')) {
      const op = consume();
      const rhs = parsePower();
      if (op === '/') {
        if (rhs === 0) throw new Error('Division par zéro');
        val /= rhs;
      } else {
        val *= rhs;
      }
    }
    return val;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (pos < expr.length && peek() === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePostfix();
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (pos < expr.length && peek() === '!') {
      consume();
      val = factorial(val);
    }
    return val;
  }

  function parsePrimary(): number {
    const ch = peek();
    if (ch === undefined) throw new Error('Expression incomplète');

    if (ch === '(') {
      consume();
      const val = parseExpression();
      if (peek() !== ')') throw new Error('Parenthèse manquante');
      consume();
      return val;
    }

    if (/[0-9.]/.test(ch)) {
      return parseNumber();
    }

    if (/[a-z]/i.test(ch)) {
      const id = parseIdentifier();
      if (id === 'pi') return Math.PI;
      if (id === 'e') return Math.E;

      let arg: number;
      if (peek() === '(') {
        consume();
        arg = parseExpression();
        if (peek() !== ')') throw new Error('Parenthèse manquante');
        consume();
      } else {
        arg = parseUnary();
      }

      const toRad = (x: number) => (useDegrees ? (x * Math.PI) / 180 : x);

      switch (id) {
        case 'sin':
          return Math.sin(toRad(arg));
        case 'cos':
          return Math.cos(toRad(arg));
        case 'tan':
          return Math.tan(toRad(arg));
        case 'sqrt':
          if (arg < 0) throw new Error('Racine négative');
          return Math.sqrt(arg);
        case 'log':
          if (arg <= 0) throw new Error('Logarithme invalide');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Logarithme invalide');
          return Math.log(arg);
        case 'abs':
          return Math.abs(arg);
        default:
          throw new Error(`Fonction inconnue : ${id}`);
      }
    }

    throw new Error(`Symbole inattendu : ${ch}`);
  }

  if (!expr) return 0;
  const result = parseExpression();
  if (pos < expr.length) {
    throw new Error('Syntaxe invalide');
  }
  if (!Number.isFinite(result)) {
    throw new Error('Résultat non défini');
  }
  // Clean floating point artifacts like 0.30000000000000004
  return Math.abs(result) < 1e-12 ? 0 : Number(result.toPrecision(12));
}

export function CalculatorView() {
  const [expression, setExpression] = useState('');
  const [displayResult, setDisplayResult] = useState('0');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [useDegrees, setUseDegrees] = useState(true);
  const [history, setHistory] = useState<CalcHistoryEntry[]>(() => {
    try {
      const saved = window.localStorage.getItem('atelier_calc_history');
      return saved ? (JSON.parse(saved) as CalcHistoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('atelier_calc_history', JSON.stringify(history.slice(0, 20)));
    } catch {
      // ignore storage errors
    }
  }, [history]);

  const append = useCallback((token: string) => {
    setErrorMsg(null);
    setExpression((prev) => prev + token);
  }, []);

  const clearAll = useCallback(() => {
    setExpression('');
    setDisplayResult('0');
    setErrorMsg(null);
  }, []);

  const backspace = useCallback(() => {
    setErrorMsg(null);
    setExpression((prev) => prev.slice(0, -1));
  }, []);

  const evaluate = useCallback(() => {
    const trimmed = expression.trim();
    if (!trimmed) return;
    try {
      const value = evaluateMathExpression(trimmed, useDegrees);
      const formatted = String(value);
      setDisplayResult(formatted);
      setErrorMsg(null);
      setHistory((prev) => [{ expression: trimmed, result: formatted }, ...prev].slice(0, 20));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de calcul');
    }
  }, [expression, useDegrees]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (/^[0-9+\-*/().^%]$/.test(e.key)) {
        e.preventDefault();
        append(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        evaluate();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        clearAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [append, backspace, clearAll, evaluate]);

  const sciButtons: Array<{ label: string; token: string }> = [
    { label: 'sin', token: 'sin(' },
    { label: 'cos', token: 'cos(' },
    { label: 'tan', token: 'tan(' },
    { label: 'log', token: 'log(' },
    { label: 'ln', token: 'ln(' },
    { label: '√', token: '√(' },
    { label: 'x²', token: '^2' },
    { label: 'xʸ', token: '^' },
    { label: 'π', token: 'π' },
    { label: 'e', token: 'e' },
    { label: '(', token: '(' },
    { label: ')', token: ')' },
    { label: 'n!', token: '!' },
    { label: '%', token: '%' },
  ];

  const mainButtons: Array<{ label: string; action: () => void; style?: string }> = [
    { label: '7', action: () => append('7') },
    { label: '8', action: () => append('8') },
    { label: '9', action: () => append('9') },
    { label: '÷', action: () => append('÷'), style: 'text-sky-300 bg-white/10' },
    { label: '4', action: () => append('4') },
    { label: '5', action: () => append('5') },
    { label: '6', action: () => append('6') },
    { label: '×', action: () => append('×'), style: 'text-sky-300 bg-white/10' },
    { label: '1', action: () => append('1') },
    { label: '2', action: () => append('2') },
    { label: '3', action: () => append('3') },
    { label: '−', action: () => append('−'), style: 'text-sky-300 bg-white/10' },
    { label: '0', action: () => append('0') },
    { label: '.', action: () => append('.') },
    { label: '=', action: evaluate, style: 'bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold' },
    { label: '+', action: () => append('+'), style: 'text-sky-300 bg-white/10' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-8 glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Calculatrice scientifique
            </h2>
            <p className="text-xs text-slate-300/80">
              Utilisable à la souris ou au clavier (Entrée pour calculer, Échap pour effacer).
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-white/8">
            <button
              type="button"
              onClick={() => setUseDegrees(true)}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                useDegrees ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              DEG
            </button>
            <button
              type="button"
              onClick={() => setUseDegrees(false)}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                !useDegrees ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              RAD
            </button>
          </div>
        </div>

        {/* Display */}
        <div className="rounded-2xl bg-slate-950/65 border border-white/12 p-5 text-right space-y-2">
          <input
            type="text"
            value={expression}
            onChange={(e) => {
              setErrorMsg(null);
              setExpression(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                evaluate();
              }
            }}
            placeholder="Tape une expression ex. sin(30) + sqrt(16)"
            className="w-full bg-transparent text-right font-mono text-sm text-slate-300 placeholder:text-slate-500 focus:outline-none"
          />
          <p className="font-mono text-4xl font-semibold text-white tabular-nums break-all">
            {errorMsg ? 'Erreur' : displayResult}
          </p>
          {errorMsg && (
            <p className="text-xs text-rose-300">{errorMsg}</p>
          )}
        </div>

        {/* Scientific Row */}
        <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
          {sciButtons.map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={() => append(btn.token)}
              className="h-10 rounded-xl bg-white/7 hover:bg-white/15 border border-white/10 font-mono text-xs text-slate-100 transition-colors cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>

        {/* Utility row */}
        <div className="grid grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={clearAll}
            className="col-span-2 h-11 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/25 text-sm font-medium text-rose-200 transition-colors cursor-pointer"
          >
            Effacer (AC)
          </button>
          <button
            type="button"
            onClick={() => append(displayResult !== '0' ? displayResult : '')}
            className="h-11 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            Rép.
          </button>
          <button
            type="button"
            onClick={backspace}
            className="h-11 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Supprimer le dernier caractère"
          >
            <Delete className="h-4 w-4" />
          </button>
        </div>

        {/* Numeric Pad */}
        <div className="grid grid-cols-4 gap-2.5">
          {mainButtons.map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={btn.action}
              className={`h-13 rounded-xl font-mono text-lg transition-colors cursor-pointer border border-white/10 ${
                btn.style ?? 'bg-white/7 hover:bg-white/15 text-white'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* History panel */}
      <aside className="lg:col-span-4 glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-white">
            Historique récent
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-rose-300 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Vider
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">
            Tes calculs récents apparaîtront ici. Clique sur une entrée pour la réutiliser.
          </p>
        ) : (
          <ul className="divide-y divide-white/10 max-h-[460px] overflow-y-auto pr-1">
            {history.map((item, idx) => (
              <li key={`${item.expression}-${idx}`}>
                <button
                  type="button"
                  onClick={() => {
                    setExpression(item.expression);
                    setDisplayResult(item.result);
                    setErrorMsg(null);
                  }}
                  className="w-full py-3 text-right hover:bg-white/6 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                >
                  <p className="font-mono text-xs text-slate-400 break-all">
                    {item.expression}
                  </p>
                  <p className="font-mono text-base font-semibold text-sky-300 tabular-nums mt-0.5">
                    = {item.result}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
