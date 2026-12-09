import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, CircleHelp, RotateCcw } from "lucide-react";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import { useTranslation } from "@/hooks/useTranslation";

export interface WordSearchPosition {
  word: string;
  row: number;
  col: number;
  direction: string;
}

interface WordSearchGameProps {
  grid: string[][];
  words: string[];
  wordPositions: WordSearchPosition[];
  canSubmitScore: boolean;
  onComplete: (wordsFound: string[]) => void;
}

interface CellPosition {
  row: number;
  col: number;
}

const FOUND_WORD_COLORS = [
  {
    cell: "bg-emerald-200 text-emerald-950",
    list: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
  {
    cell: "bg-sky-200 text-sky-950",
    list: "border-sky-200 bg-sky-50 text-sky-900",
  },
  {
    cell: "bg-violet-200 text-violet-950",
    list: "border-violet-200 bg-violet-50 text-violet-900",
  },
  {
    cell: "bg-orange-200 text-orange-950",
    list: "border-orange-200 bg-orange-50 text-orange-900",
  },
  {
    cell: "bg-pink-200 text-pink-950",
    list: "border-pink-200 bg-pink-50 text-pink-900",
  },
  {
    cell: "bg-cyan-200 text-cyan-950",
    list: "border-cyan-200 bg-cyan-50 text-cyan-900",
  },
  {
    cell: "bg-lime-200 text-lime-950",
    list: "border-lime-200 bg-lime-50 text-lime-900",
  },
  {
    cell: "bg-rose-200 text-rose-950",
    list: "border-rose-200 bg-rose-50 text-rose-900",
  },
  {
    cell: "bg-blue-200 text-blue-950",
    list: "border-blue-200 bg-blue-50 text-blue-900",
  },
  {
    cell: "bg-amber-200 text-amber-950",
    list: "border-amber-200 bg-amber-50 text-amber-900",
  },
  {
    cell: "bg-teal-200 text-teal-950",
    list: "border-teal-200 bg-teal-50 text-teal-900",
  },
  {
    cell: "bg-slate-200 text-slate-950",
    list: "border-slate-200 bg-slate-50 text-slate-900",
  },
] as const;

function normalizeWord(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]/g, "")
    .toUpperCase();
}

function getLine(
  start: CellPosition,
  end: CellPosition,
): CellPosition[] {
  const rowDelta = end.row - start.row;
  const colDelta = end.col - start.col;

  if (
    rowDelta !== 0 &&
    colDelta !== 0 &&
    Math.abs(rowDelta) !== Math.abs(colDelta)
  ) {
    return [start];
  }

  const length = Math.max(Math.abs(rowDelta), Math.abs(colDelta));
  const rowStep = Math.sign(rowDelta);
  const colStep = Math.sign(colDelta);

  return Array.from({ length: length + 1 }, (_, index) => ({
    row: start.row + index * rowStep,
    col: start.col + index * colStep,
  }));
}

function sameCells(
  first: CellPosition[],
  second: CellPosition[],
): boolean {
  return (
    first.length === second.length &&
    first.every(
      (cell, index) =>
        cell.row === second[index]?.row &&
        cell.col === second[index]?.col,
    )
  );
}

function getLineEnd(position: WordSearchPosition): CellPosition {
  const directionSteps: Record<string, CellPosition> = {
    right: { row: 0, col: 1 },
    left: { row: 0, col: -1 },
    down: { row: 1, col: 0 },
    up: { row: -1, col: 0 },
    "down-right": { row: 1, col: 1 },
    "down-left": { row: 1, col: -1 },
    "up-right": { row: -1, col: 1 },
    "up-left": { row: -1, col: -1 },
  };
  const step = directionSteps[position.direction];

  if (!step) return { row: position.row, col: position.col };

  return {
    row: position.row + step.row * (position.word.length - 1),
    col: position.col + step.col * (position.word.length - 1),
  };
}

export function WordSearchGame({
  grid,
  words,
  wordPositions,
  canSubmitScore,
  onComplete,
}: Readonly<WordSearchGameProps>) {
  const { t } = useTranslation();
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const finishedRef = useRef(false);
  const [selectionStart, setSelectionStart] = useState<CellPosition | null>(null);
  const [selection, setSelection] = useState<CellPosition[]>([]);
  const [tapAnchor, setTapAnchor] = useState<CellPosition | null>(null);
  const lastPointerTypeRef = useRef<string>("mouse");
  const [message, setMessage] = useState("");
  const [animatingWord, setAnimatingWord] = useState<string | null>(null);
  const [isCellPopped, setIsCellPopped] = useState(false);
  const animationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isAnimating = animatingWord !== null;

  useEffect(() => () => {
    if (animationTimerRef.current) clearTimeout(animationTimerRef.current);
  }, []);

  const normalizedWords = useMemo(
    () => words.map((word) => ({ original: word, normalized: normalizeWord(word) })),
    [words],
  );

  const completed = words.length > 0 && foundWords.length === words.length;

  const foundSet = useMemo(() => new Set(foundWords), [foundWords]);
  const selectedSet = useMemo(
    () => new Set(selection.map(({ row, col }) => `${row}:${col}`)),
    [selection],
  );

  const foundCellColors = useMemo(() => {
    const cells = new Map<string, number>();

    for (const position of wordPositions) {
      const foundIndex = foundWords.indexOf(position.word);
      if (foundIndex < 0) continue;

      const line = getLine(
        { row: position.row, col: position.col },
        getLineEnd(position),
      );

      line.forEach(({ row, col }) => {
        const key = `${row}:${col}`;
        if (!cells.has(key)) {
          cells.set(key, foundIndex);
        }
      });
    }

    return cells;
  }, [foundWords, wordPositions]);


  function finishSelection(
    start: CellPosition | null = selectionStart,
    selectedCells: CellPosition[] = selection,
  ): void {
    if (!start || selectedCells.length < 2) {
      setSelectionStart(null);
      setSelection([]);
      setTapAnchor(null);
      return;
    }

    const selectedForward = selectedCells
      .map(({ row, col }) => grid[row]?.[col] ?? "")
      .join("");
    const selectedReverse = Array.from(selectedForward).reverse().join("");

    const match = wordPositions.find((position) => {
      if (foundSet.has(position.word)) return false;

      const start = { row: position.row, col: position.col };
      const end = getLineEnd(position);
      const forwardCells = getLine(start, end);
      const reverseCells = [...forwardCells].reverse();

      return (
        (sameCells(selectedCells, forwardCells) &&
          normalizeWord(selectedForward) === position.word) ||
        (sameCells(selectedCells, reverseCells) &&
          normalizeWord(selectedReverse) === position.word)
      );
    });

    if (match) {
      const nextFoundWords = foundWords.includes(match.word)
        ? foundWords
        : [...foundWords, match.word];
      setAnimatingWord(match.word);
      setIsCellPopped(true);
      const original = normalizedWords.find(
        (word) => word.normalized === match.word,
      )?.original ?? match.word;
      setMessage(t("wordSearch.game.foundMessage").replace("{word}", original));
      playActivitySound("success");
      animationTimerRef.current = setTimeout(() => {
        setIsCellPopped(false);
        animationTimerRef.current = setTimeout(() => {
          setFoundWords(nextFoundWords);
          setAnimatingWord(null);
          if (nextFoundWords.length === words.length && !finishedRef.current) {
            finishedRef.current = true;
            onComplete(nextFoundWords);
          }
        }, 160);
      }, 160);
    } else {
      setMessage(t("wordSearch.game.invalidSelection"));
      playActivitySound("error");
    }

    setSelectionStart(null);
    setSelection([]);
    setTapAnchor(null);
  }

  function handleCellPointerDown(row: number, col: number): void {
    if (finishedRef.current || completed || isAnimating) return;

    const start = { row, col };
    setSelectionStart(start);
    setSelection([start]);
    setMessage("");
  }

  function handleCellPointerEnter(row: number, col: number): void {
    if (!selectionStart || isAnimating) return;

    setSelection(getLine(selectionStart, { row, col }));
  }

  function resetGame(): void {
    if (animationTimerRef.current) clearTimeout(animationTimerRef.current);
    animationTimerRef.current = null;
    finishedRef.current = false;
    setAnimatingWord(null);
    setIsCellPopped(false);
    setFoundWords([]);
    setSelectionStart(null);
    setSelection([]);
    setTapAnchor(null);
    setMessage("");
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.75fr)] 2xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.7fr)]">
      <section className="min-w-0 rounded-2xl border border-sky-200 bg-sky-50/50 p-3 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-dark">{t("wordSearch.game.findWords")}</p>
            <p className="mt-1 text-xs text-muted">
              {t("wordSearch.game.dragInstructions")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            
            <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-900">
              {foundWords.length} de {words.length}
            </span>
          </div>
        </div>

        <div className="flex justify-center overflow-hidden rounded-xl border border-sky-200 bg-white p-2 shadow-inner sm:p-3">
          <div
            role="group"
            aria-label={t("wordSearch.game.gridLabel")}
            onPointerUp={(event) => {
              if (event.pointerType !== "touch") finishSelection();
            }}
            onPointerCancel={() => finishSelection()}
            onPointerMove={(event) => {
              if (!selectionStart || isAnimating) return;
              const target = event.target;
              if (!(target instanceof HTMLElement)) return;
              const cell = target.closest<HTMLElement>("[data-row][data-col]");
              if (!cell) return;
              handleCellPointerEnter(Number(cell.dataset.row), Number(cell.dataset.col));
            }}
            className="grid aspect-square w-full max-w-[min(100%,calc(100dvh-17rem))] select-none gap-px touch-none"
            style={{
              gridTemplateColumns: `repeat(${grid[0]?.length ?? 0}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${grid.length}, minmax(0, 1fr))`,
            }}
          >
            {grid.map((row, rowIndex) =>
              row.map((letter, colIndex) => {
                const key = `${rowIndex}:${colIndex}`;
                const foundColorIndex = foundCellColors.get(key);
                const isFound = foundColorIndex !== undefined;
                const isSelected = selectedSet.has(key);

                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={`Linha ${rowIndex + 1}, coluna ${colIndex + 1}, letra ${letter}`}
                    data-row={rowIndex}
                    data-col={colIndex}
                    onPointerDown={(event) => {
                      lastPointerTypeRef.current = event.pointerType;
                      if (event.pointerType === "touch") return;
                      event.preventDefault();
                      handleCellPointerDown(rowIndex, colIndex);
                    }}
                    onKeyDown={() => {
                      lastPointerTypeRef.current = "keyboard";
                    }}
                    onClick={() => {
                      if (lastPointerTypeRef.current === "mouse" || lastPointerTypeRef.current === "pen") return;
                      const cell = { row: rowIndex, col: colIndex };
                      if (!tapAnchor) {
                        setTapAnchor(cell);
                        setSelectionStart(cell);
                        setSelection([cell]);
                        setMessage(t("wordSearch.game.tapLastLetter"));
                        return;
                      }
                      const selectedCells = getLine(tapAnchor, cell);
                      finishSelection(tapAnchor, selectedCells);
                    }}
                    onPointerEnter={() => handleCellPointerEnter(rowIndex, colIndex)}
                    className={`flex aspect-square min-h-0 min-w-0 items-center justify-center rounded-sm text-[clamp(0.55rem,1.05vw,1rem)] font-extrabold uppercase leading-none transition-all duration-150 ${isAnimating && wordPositions.some((position) => position.word === animatingWord && getLine({ row: position.row, col: position.col }, getLineEnd(position)).some((cell) => cell.row === rowIndex && cell.col === colIndex)) ? `${isCellPopped ? "z-10 scale-125 shadow-md" : "scale-100"}` : ""} ${isFound ? FOUND_WORD_COLORS[(foundColorIndex ?? 0) % FOUND_WORD_COLORS.length].cell : isSelected ? "bg-amber-300 text-amber-950" : "bg-white text-slate-800 hover:bg-sky-100"}`}
                  >
                    {letter}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {message && (
            <p role="status" className="mt-3 rounded-xl bg-background p-3 text-base text-dark">
              <strong>{message}</strong>
            </p>
          )}
          {!completed && (
            <button
              type="button"
              onClick={resetGame}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-dark transition hover:bg-background"
            >
              <RotateCcw size={15} aria-hidden="true" />
              {t("common.restart")}
            </button>
          )}
        </div>        

        {completed && (
          <div role="status" className={`mt-4 rounded-xl border p-4 ${completed ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
            <p className={`flex items-center gap-2 font-semibold ${completed ? "text-emerald-900" : "text-amber-900"}`}>
              <CheckCircle2 size={19} aria-hidden="true" />
              {t("wordSearch.game.completed")}
            </p>
            <p className={`mt-1 text-sm ${completed ? "text-emerald-800" : "text-amber-800"}`}>
              {canSubmitScore ? t("wordSearch.game.scoreRegistering") : t("wordSearch.game.activityCompleted")}
            </p>
          </div>
        )}
      </section>

      <aside className="rounded-2xl border border-violet-200 bg-violet-50/50 p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2">
          <CircleHelp size={19} className="text-primary" aria-hidden="true" />
          <h2 className="font-semibold text-dark">{t("wordSearch.game.wordList")}</h2>
        </div>
        <p className="mt-1 text-sm text-muted">
          {t("wordSearch.game.wordListHint")}
        </p>
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
          {normalizedWords.map(({ original, normalized }) => {
            const foundIndex = foundWords.indexOf(normalized);
            const found = foundIndex >= 0;
            const foundColor = found
              ? FOUND_WORD_COLORS[foundIndex % FOUND_WORD_COLORS.length].list
              : "border-border bg-background text-dark";

            return (
              <li
                key={normalized}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-3 text-base font-semibold transition-all duration-200 sm:text-lg ${foundColor}`}
              >
                <span className={found ? "line-through decoration-2" : ""}>
                  {original}
                </span>
                {found && <CheckCircle2 size={17} aria-label={t("wordSearch.game.found")} />}
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}
