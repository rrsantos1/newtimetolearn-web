import { useMemo, useState } from "react";
import { CheckCircle2, CircleHelp } from "lucide-react";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import { useTranslation } from "@/hooks/useTranslation";
import type { WordSearchCell, WordSearchSelectionResult } from "../services/wordSearch/wordSearchGameSessionService";

interface Props {
  grid: string[][];
  words: string[];
  foundWords: string[];
  onSelect: (start: WordSearchCell, end: WordSearchCell) => Promise<WordSearchSelectionResult>;
  onComplete: (result: WordSearchSelectionResult) => void;
}

const COLORS = [
  "bg-emerald-200 text-emerald-950", "bg-sky-200 text-sky-950",
  "bg-violet-200 text-violet-950", "bg-orange-200 text-orange-950",
  "bg-pink-200 text-pink-950", "bg-cyan-200 text-cyan-950",
];

function getLine(start: WordSearchCell, end: WordSearchCell): WordSearchCell[] {
  const rowDelta = end.row - start.row;
  const colDelta = end.col - start.col;
  if (rowDelta !== 0 && colDelta !== 0 && Math.abs(rowDelta) !== Math.abs(colDelta)) return [start];
  const length = Math.max(Math.abs(rowDelta), Math.abs(colDelta));
  return Array.from({ length: length + 1 }, (_, index) => ({
    row: start.row + index * Math.sign(rowDelta),
    col: start.col + index * Math.sign(colDelta),
  }));
}

export function WordSearchSessionGame({ grid, words, foundWords, onSelect, onComplete }: Readonly<Props>) {
  const { t } = useTranslation();
  const [anchor, setAnchor] = useState<WordSearchCell | null>(null);
  const [selection, setSelection] = useState<WordSearchCell[]>([]);
  const [foundCells, setFoundCells] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const foundSet = useMemo(() => new Set(foundWords), [foundWords]);
  const selectedCells = useMemo(() => new Set(selection.map((cell) => `${cell.row}:${cell.col}`)), [selection]);

  async function submit(start: WordSearchCell, end: WordSearchCell): Promise<void> {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await onSelect(start, end);
      if (result.correct && result.foundWord) {
        const selectedLine = getLine(start, end);
        setFoundCells((current) => new Set([...current, ...selectedLine.map((cell) => `${cell.row}:${cell.col}`)]));
        playActivitySound("success");
        setMessage(t("wordSearch.game.foundMessage").replace("{word}", words.find((word) =>
          word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s-]/g, "").toUpperCase() === result.foundWord,
        ) ?? result.foundWord));
      } else {
        playActivitySound("error");
        setMessage(t("wordSearch.game.invalidSelection"));
      }
      setSelection([]);
      if (result.attempt) onComplete(result);
    } catch {
      setMessage(t("activities.play.retrySubmit"));
    } finally {
      setBusy(false);
      setAnchor(null);
    }
  }

  function chooseCell(cell: WordSearchCell): void {
    if (busy || foundWords.length === words.length) return;
    if (!anchor) {
      setAnchor(cell);
      setSelection([cell]);
      return;
    }
    const line = getLine(anchor, cell);
    setSelection(line);
    void submit(anchor, cell);
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.75fr)]">
      <section className="min-w-0 rounded-2xl border border-sky-200 bg-sky-50/50 p-3 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-dark">{t("wordSearch.game.findWords")}</p>
            <p className="mt-1 text-xs text-muted">{t("wordSearch.game.dragInstructions")}</p>
          </div>
          <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-900">
            {foundWords.length} de {words.length}
          </span>
        </div>
        <div className="flex justify-center overflow-auto rounded-xl border border-sky-200 bg-white p-2 shadow-inner sm:p-3">
          <div
            role="group"
            aria-label={t("wordSearch.game.gridLabel")}
            className="grid aspect-square w-full max-w-[min(100%,calc(100dvh-17rem))] select-none gap-px"
            style={{ gridTemplateColumns: `repeat(${grid[0]?.length ?? 0}, minmax(0, 1fr))` }}
          >
            {grid.map((row, rowIndex) => row.map((letter, colIndex) => {
              const key = `${rowIndex}:${colIndex}`;
              const selected = foundCells.has(key) || selectedCells.has(key);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={busy || foundWords.length === words.length}
                  aria-label={`Linha ${rowIndex + 1}, coluna ${colIndex + 1}, letra ${letter}`}
                  onClick={() => chooseCell({ row: rowIndex, col: colIndex })}
                  className={`flex aspect-square min-h-0 min-w-0 items-center justify-center rounded-sm text-[clamp(0.55rem,1.05vw,1rem)] font-extrabold uppercase leading-none transition-colors disabled:cursor-not-allowed ${selected ? "bg-amber-300 text-amber-950" : "bg-white text-slate-800 hover:bg-sky-100"}`}
                >
                  {letter}
                </button>
              );
            }))}
          </div>
        </div>
        <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm font-semibold text-dark">
          {busy ? t("play.scoreRegistering") : message}
        </p>
        <p className="text-xs text-muted">{anchor ? t("wordSearch.game.tapLastLetter") : t("wordSearch.game.dragInstructions")}</p>
      </section>
      <aside className="rounded-2xl border border-violet-200 bg-violet-50/50 p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2">
          <CircleHelp size={19} className="text-primary" aria-hidden="true" />
          <h2 className="font-semibold text-dark">{t("wordSearch.game.wordList")}</h2>
        </div>
        <p className="mt-1 text-sm text-muted">{t("wordSearch.game.wordListHint")}</p>
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
          {words.map((word, index) => {
            const normalized = word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s-]/g, "").toUpperCase();
            const found = foundSet.has(normalized);
            return (
              <li key={normalized} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-3 text-base font-semibold ${found ? COLORS[index % COLORS.length] : "border-border bg-background text-dark"}`}>
                <span className={found ? "line-through decoration-2" : ""}>{word}</span>
                {found && <CheckCircle2 size={17} aria-label={t("wordSearch.game.found")} />}
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}
