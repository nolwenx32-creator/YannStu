import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import DOMPurify from 'dompurify';
import {
  BookOpen,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  PanelRight,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Subject } from '../types';

type DocKind = 'pdf' | 'excel' | 'docx' | 'text';

interface SheetData {
  name: string;
  rows: string[][];
}

interface DocumentsViewProps {
  onSaveAsNote: (input: { title: string; content: string; subject: Subject }) => Promise<void>;
}

const DEFAULT_SHEET_ROWS: string[][] = [
  ['Matière', 'Devoir', 'Note /20', 'Coefficient'],
  ['Maths', 'DS Fonctions', '15', '3'],
  ['Physique', 'TP Optique', '16.5', '2'],
  ['Français', 'Commentaire', '14', '3'],
  ['Anglais', 'Compréhension', '17', '1'],
];

export function DocumentsView({ onSaveAsNote }: DocumentsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [docKind, setDocKind] = useState<DocKind | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // PDF state
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfRemoteInput, setPdfRemoteInput] = useState('');

  // Excel / CSV state
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [sheetSearch, setSheetSearch] = useState('');
  const [selectedColIdx, setSelectedColIdx] = useState<number>(0);

  // DOCX / Text state
  const [docxHtml, setDocxHtml] = useState('');
  const [docxPlainText, setDocxPlainText] = useState('');
  const [textContent, setTextContent] = useState('');

  // Split study notes side panel
  const [splitNotes, setSplitNotes] = useState(false);
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [quickNoteBody, setQuickNoteBody] = useState('');
  const [quickNoteStatus, setQuickNoteStatus] = useState<string | null>(null);

  // Clean up object URL on replace/unmount
  useEffect(() => {
    return () => {
      if (pdfUrl && pdfUrl.startsWith('blob:')) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  const handleOpenFile = async (file: File) => {
    setErrorMsg(null);
    const name = file.name;
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
    setDocTitle(name);
    setQuickNoteTitle(`Notes — ${name.replace(/\.[^.]+$/, '')}`);

    try {
      if (ext === 'pdf') {
        if (pdfUrl && pdfUrl.startsWith('blob:')) {
          URL.revokeObjectURL(pdfUrl);
        }
        const url = URL.createObjectURL(file);
        setPdfUrl(url);
        setDocKind('pdf');
        return;
      }

      if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const parsedSheets: SheetData[] = workbook.SheetNames.map((sheetName) => {
          const ws = workbook.Sheets[sheetName];
          const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
            header: 1,
            defval: '',
          });
          const maxCols = Math.max(
            1,
            ...rawRows.map((r) => (Array.isArray(r) ? r.length : 0))
          );
          const rows = (rawRows.length > 0 ? rawRows : [['']]).map((r) => {
            const arr = Array.isArray(r) ? r : [];
            return Array.from({ length: maxCols }, (_, i) =>
              arr[i] !== undefined && arr[i] !== null ? String(arr[i]) : ''
            );
          });
          return { name: sheetName, rows };
        });
        setSheets(parsedSheets);
        setActiveSheetIdx(0);
        setSelectedColIdx(0);
        setSheetSearch('');
        setDocKind('excel');
        return;
      }

      if (ext === 'docx') {
        const buffer = await file.arrayBuffer();
        const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
        const textResult = await mammoth.extractRawText({ arrayBuffer: buffer });
        const cleanHtml = DOMPurify.sanitize(htmlResult.value);
        setDocxHtml(cleanHtml);
        setDocxPlainText(textResult.value);
        setDocKind('docx');
        return;
      }

      if (ext === 'txt' || ext === 'md' || ext === 'json') {
        const text = await file.text();
        setTextContent(text);
        setDocKind('text');
        return;
      }

      setErrorMsg(
        'Format non pris en charge. Importe un fichier PDF (.pdf), Word (.docx), Excel/CSV (.xlsx, .xls, .csv) ou texte (.txt, .md).'
      );
    } catch (err) {
      console.error('File parse error:', err);
      setErrorMsg(
        "Impossible de lire ce fichier. Vérifie qu'il n'est pas protégé par mot de passe ou corrompu."
      );
    }
  };

  const handleCreateBlankSheet = () => {
    setErrorMsg(null);
    setDocTitle('Tableau de révision.xlsx');
    setSheets([
      {
        name: 'Feuille 1',
        rows: DEFAULT_SHEET_ROWS.map((r) => [...r]),
      },
    ]);
    setActiveSheetIdx(0);
    setSelectedColIdx(2);
    setSheetSearch('');
    setDocKind('excel');
  };

  const handleCreateBlankDoc = () => {
    setErrorMsg(null);
    setDocTitle('Nouveau document.md');
    setTextContent(
      '# Titre du cours\n\n## Idées essentielles\n- Point clé 1\n- Point clé 2\n\n## À retenir\n'
    );
    setDocKind('text');
  };

  const handleLoadRemotePdf = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = pdfRemoteInput.trim();
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      setErrorMsg('Saisis une URL PDF commençant par https:// ou http://.');
      return;
    }
    if (pdfUrl && pdfUrl.startsWith('blob:')) {
      URL.revokeObjectURL(pdfUrl);
    }
    setPdfUrl(trimmed);
    setDocTitle(trimmed.split('/').pop() || 'Document PDF');
    setDocKind('pdf');
  };

  // Excel editing helpers
  const activeSheet = sheets[activeSheetIdx] ?? null;

  const updateCell = (rowIdx: number, colIdx: number, value: string) => {
    setSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== activeSheetIdx) return sheet;
        const nextRows = sheet.rows.map((r, rI) =>
          rI === rowIdx ? r.map((c, cI) => (cI === colIdx ? value : c)) : r
        );
        return { ...sheet, rows: nextRows };
      })
    );
  };

  const addSheetRow = () => {
    setSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== activeSheetIdx) return sheet;
        const cols = sheet.rows[0]?.length || 3;
        return {
          ...sheet,
          rows: [...sheet.rows, Array.from({ length: cols }, () => '')],
        };
      })
    );
  };

  const addSheetColumn = () => {
    setSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== activeSheetIdx) return sheet;
        return {
          ...sheet,
          rows: sheet.rows.map((r, rI) => [
            ...r,
            rI === 0 ? `Colonne ${r.length + 1}` : '',
          ]),
        };
      })
    );
  };

  const deleteSheetRow = (rowIdx: number) => {
    if (rowIdx === 0) return;
    setSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== activeSheetIdx) return sheet;
        return { ...sheet, rows: sheet.rows.filter((_, i) => i !== rowIdx) };
      })
    );
  };

  const exportExcel = () => {
    if (sheets.length === 0) return;
    const wb = XLSX.utils.book_new();
    sheets.forEach((s) => {
      const ws = XLSX.utils.aoa_to_sheet(s.rows);
      XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31) || 'Feuille');
    });
    const filename = docTitle.endsWith('.xlsx')
      ? docTitle
      : `${docTitle.replace(/\.[^.]+$/, '') || 'tableau'}.xlsx`;
    XLSX.writeFile(wb, filename);
  };

  const exportText = () => {
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = docTitle || 'document.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const colStats = useMemo(() => {
    if (!activeSheet || activeSheet.rows.length < 2) return null;
    const nums = activeSheet.rows
      .slice(1)
      .map((r) => Number(String(r[selectedColIdx] ?? '').replace(',', '.').trim()))
      .filter((n) => Number.isFinite(n));
    if (nums.length === 0) return null;
    const sum = nums.reduce((a, b) => a + b, 0);
    return {
      count: nums.length,
      sum,
      avg: sum / nums.length,
      min: Math.min(...nums),
      max: Math.max(...nums),
    };
  }, [activeSheet, selectedColIdx]);

  const handleSaveSplitNote = async () => {
    if (!quickNoteBody.trim()) return;
    setQuickNoteStatus('Enregistrement…');
    try {
      await onSaveAsNote({
        title: quickNoteTitle.trim() || `Notes — ${docTitle || 'Document'}`,
        content: quickNoteBody,
        subject: 'Autre',
      });
      setQuickNoteStatus('Sauvegardé dans tes notes');
      window.setTimeout(() => setQuickNoteStatus(null), 2400);
    } catch {
      setQuickNoteStatus('Erreur de sauvegarde');
    }
  };

  const handleCopyDocToNotes = async (content: string) => {
    if (!content.trim()) return;
    await onSaveAsNote({
      title: (docTitle || 'Document importé').replace(/\.[^.]+$/, '').slice(0, 120),
      content: content.slice(0, 48000),
      subject: 'Autre',
    });
    setQuickNoteStatus('Copié dans tes notes');
    window.setTimeout(() => setQuickNoteStatus(null), 2400);
  };

  const visibleRowIndices = useMemo(() => {
    if (!activeSheet) return [];
    const q = sheetSearch.trim().toLowerCase();
    return activeSheet.rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row, idx }) => {
        if (idx === 0 || !q) return true;
        return row.some((cell) => cell.toLowerCase().includes(q));
      })
      .map(({ idx }) => idx);
  }, [activeSheet, sheetSearch]);

  return (
    <div className="space-y-4 flex flex-col h-full">
      {/* Top Toolbar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleOpenFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Ouvrir PDF / Word / Excel
          </button>

          <button
            type="button"
            onClick={handleCreateBlankSheet}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-300" />
            Nouveau Excel
          </button>

          <button
            type="button"
            onClick={handleCreateBlankDoc}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-sky-300" />
            Nouveau Doc
          </button>
        </div>

        <div className="flex items-center gap-2">
          {docKind === 'excel' && (
            <button
              type="button"
              onClick={exportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/30 text-xs font-medium text-emerald-100 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Exporter .xlsx
            </button>
          )}
          {docKind === 'text' && (
            <button
              type="button"
              onClick={exportText}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Télécharger
            </button>
          )}
          <button
            type="button"
            onClick={() => setSplitNotes((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              splitNotes
                ? 'bg-sky-400/25 border border-sky-300/45 text-white'
                : 'bg-white/10 hover:bg-white/20 text-slate-100'
            }`}
          >
            <PanelRight className="h-3.5 w-3.5" />
            Notes à côté
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/18 border border-rose-400/35 px-4 py-3 text-sm text-rose-100"
        >
          {errorMsg}
        </div>
      )}

      {quickNoteStatus && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-4 py-2 text-xs text-emerald-200">
          {quickNoteStatus}
        </div>
      )}

      {/* Main Workspace Split */}
      <div
        className={`grid grid-cols-1 gap-4 flex-1 min-h-[540px] ${
          splitNotes ? 'xl:grid-cols-12' : ''
        }`}
      >
        <div
          className={`glass-panel rounded-2xl overflow-hidden flex flex-col min-h-[520px] ${
            splitNotes ? 'xl:col-span-8' : ''
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleOpenFile(file);
          }}
        >
          {!docKind ? (
            <div
              className={`flex-1 flex flex-col items-center justify-center text-center p-8 gap-6 transition-colors ${
                isDragging ? 'bg-sky-400/15' : ''
              }`}
            >
              <div className="h-14 w-14 rounded-2xl bg-white/10 flex items-center justify-center text-sky-300">
                <BookOpen className="h-7 w-7" />
              </div>
              <div className="space-y-2 max-w-md">
                <h2 className="font-display text-2xl font-semibold text-white">
                  Espace Docs, PDF & Excel
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Glisse un fichier ici pour le lire ou le modifier directement sur le site. Tout est traité en local sur ton appareil, sans envoi externe.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
                <span>PDF (.pdf)</span>
                <span aria-hidden="true">·</span>
                <span>Word (.docx)</span>
                <span aria-hidden="true">·</span>
                <span>Excel / CSV (.xlsx, .xls, .csv)</span>
                <span aria-hidden="true">·</span>
                <span>Texte (.txt, .md)</span>
              </div>

              <form
                onSubmit={handleLoadRemotePdf}
                className="w-full max-w-lg flex flex-col sm:flex-row gap-2 pt-2"
              >
                <input
                  type="text"
                  value={pdfRemoteInput}
                  onChange={(e) => setPdfRemoteInput(e.target.value)}
                  placeholder="Ou colle le lien d’un PDF public (https://…/cours.pdf)"
                  className="glass-input flex-1 h-10 rounded-xl px-3.5 text-sm text-white placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ouvrir le PDF
                </button>
              </form>
            </div>
          ) : docKind === 'pdf' && pdfUrl ? (
            <div className="flex-1 flex flex-col min-h-[520px]">
              <div className="px-4 py-2.5 bg-slate-950/50 border-b border-white/10 flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-white truncate">
                  {docTitle}
                </span>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Plein écran
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <iframe
                src={pdfUrl}
                title={docTitle}
                className="w-full flex-1 bg-slate-900 min-h-[500px]"
              />
            </div>
          ) : docKind === 'excel' && activeSheet ? (
            <div className="flex-1 flex flex-col p-4 gap-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {sheets.map((s, idx) => (
                    <button
                      key={`${s.name}-${idx}`}
                      type="button"
                      onClick={() => setActiveSheetIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        idx === activeSheetIdx
                          ? 'bg-emerald-400 text-slate-950 font-semibold'
                          : 'bg-white/8 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={sheetSearch}
                      onChange={(e) => setSheetSearch(e.target.value)}
                      placeholder="Filtrer…"
                      className="glass-input h-8 rounded-lg pl-8 pr-2.5 text-xs text-white w-36"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addSheetRow}
                    className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Ligne
                  </button>
                  <button
                    type="button"
                    onClick={addSheetColumn}
                    className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Colonne
                  </button>
                </div>
              </div>

              {colStats && (
                <div className="flex flex-wrap items-center gap-4 px-3.5 py-2 rounded-xl bg-white/6 border border-white/10 text-xs text-slate-200 tabular-nums">
                  <span className="text-sky-300 font-medium">
                    Colonne « {activeSheet.rows[0]?.[selectedColIdx] || selectedColIdx + 1} »
                  </span>
                  <span>Somme : {colStats.sum.toFixed(2)}</span>
                  <span>Moyenne : {colStats.avg.toFixed(2)}</span>
                  <span>Min : {colStats.min.toFixed(2)}</span>
                  <span>Max : {colStats.max.toFixed(2)}</span>
                </div>
              )}

              <div className="flex-1 overflow-auto rounded-xl border border-white/12 bg-slate-950/40">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-white/10 sticky top-0 z-10">
                      <th className="w-9 border-b border-r border-white/12 p-2 text-slate-400 font-mono">
                        #
                      </th>
                      {(activeSheet.rows[0] ?? []).map((cell, cIdx) => (
                        <th
                          key={cIdx}
                          className={`border-b border-r border-white/12 p-0 min-w-[120px] ${
                            selectedColIdx === cIdx ? 'bg-sky-400/20' : ''
                          }`}
                        >
                          <input
                            type="text"
                            value={cell}
                            onFocus={() => setSelectedColIdx(cIdx)}
                            onChange={(e) => updateCell(0, cIdx, e.target.value)}
                            className="w-full h-9 px-2.5 bg-transparent font-semibold text-white focus:outline-none focus:bg-white/10"
                          />
                        </th>
                      ))}
                      <th className="w-9 border-b border-white/12" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRowIndices
                      .filter((rIdx) => rIdx > 0)
                      .map((rIdx) => {
                        const row = activeSheet.rows[rIdx];
                        return (
                          <tr key={rIdx} className="hover:bg-white/4">
                            <td className="border-b border-r border-white/10 text-center font-mono text-slate-400 tabular-nums">
                              {rIdx}
                            </td>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`border-b border-r border-white/10 p-0 ${
                                  selectedColIdx === cIdx ? 'bg-sky-400/5' : ''
                                }`}
                              >
                                <input
                                  type="text"
                                  value={cell}
                                  onFocus={() => setSelectedColIdx(cIdx)}
                                  onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                                  className="w-full h-8 px-2.5 bg-transparent text-slate-100 focus:outline-none focus:bg-white/10 tabular-nums"
                                />
                              </td>
                            ))}
                            <td className="border-b border-white/10 text-center">
                              <button
                                type="button"
                                onClick={() => deleteSheetRow(rIdx)}
                                className="p-1 text-slate-500 hover:text-rose-300 cursor-pointer"
                                aria-label={`Supprimer ligne ${rIdx}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : docKind === 'docx' ? (
            <div className="flex-1 flex flex-col">
              <div className="px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-semibold text-white truncate">
                  {docTitle}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyDocToNotes(docxPlainText)}
                  className="px-3 py-1.5 rounded-lg bg-sky-400/20 hover:bg-sky-400/30 border border-sky-300/35 text-xs font-medium text-white cursor-pointer"
                >
                  Copier dans mes notes
                </button>
              </div>
              <div
                className="flex-1 overflow-y-auto p-6 bg-white text-slate-900 rounded-b-2xl prose max-w-none leading-relaxed text-sm"
                dangerouslySetInnerHTML={{ __html: docxHtml }}
              />
            </div>
          ) : (
            <div className="flex-1 flex flex-col p-5 gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="bg-transparent text-base font-display font-semibold text-white focus:outline-none flex-1 min-w-0"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyDocToNotes(textContent)}
                  className="px-3 py-1.5 rounded-lg bg-sky-400/20 hover:bg-sky-400/30 border border-sky-300/35 text-xs font-medium text-white whitespace-nowrap cursor-pointer"
                >
                  Enregistrer en note
                </button>
              </div>
              <textarea
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                className="flex-1 w-full bg-transparent text-sm leading-relaxed text-slate-100 font-mono resize-none focus:outline-none min-h-[420px]"
              />
              <p className="text-xs text-slate-400 tabular-nums">
                {textContent.trim() ? textContent.trim().split(/\s+/).length : 0} mots ·{' '}
                {textContent.length} caractères
              </p>
            </div>
          )}
        </div>

        {/* Optional Split-Screen Notes Panel */}
        {splitNotes && (
          <aside className="xl:col-span-4 glass-panel rounded-2xl p-5 flex flex-col gap-3 min-h-[420px]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-white">
                Prise de notes rapide
              </h3>
              <button
                type="button"
                onClick={() => void handleSaveSplitNote()}
                className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Sauvegarder
              </button>
            </div>
            <input
              type="text"
              value={quickNoteTitle}
              onChange={(e) => setQuickNoteTitle(e.target.value)}
              placeholder="Titre de la note…"
              className="glass-input h-9 rounded-lg px-3 text-sm text-white placeholder:text-slate-400"
            />
            <textarea
              value={quickNoteBody}
              onChange={(e) => setQuickNoteBody(e.target.value)}
              placeholder="Note les points clés du PDF, Word ou Excel pendant ta lecture…"
              className="glass-input flex-1 rounded-xl p-3 text-sm text-white placeholder:text-slate-400 resize-none min-h-[320px]"
            />
          </aside>
        )}
      </div>
    </div>
  );
}
