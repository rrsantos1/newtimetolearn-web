import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { BoardGameMovementStep, BoardGamePublicSpace } from "@/modules/activities/services/boardGameSessionService";
import { useTranslation } from "@/hooks/useTranslation";
import {
  BOARD_GAME_COLUMN_COUNT,
  getBoardGameGridCoordinates,
  getBoardGamePositionWithGap,
} from "@/modules/activities/utils/boardGameGrid";

export interface BoardGamePlayerToken {
  id: string;
  name: string;
  icon: string;
  color: string;
  position: number;
}

interface BoardGameBoardProps {
  spaces: BoardGamePublicSpace[];
  players: BoardGamePlayerToken[];
  revealedSpaceIds?: readonly string[];
  movementPath?: readonly BoardGameMovementStep[];
  onAnimationComplete?: () => void;
  isDiceRolling?: boolean;
  diceValue?: number | null;
}

const EMPTY_REVEALED_SPACE_IDS: readonly string[] = [];
const DICE_PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFace({ value, transform }: Readonly<{ value: number; transform: string }>) {
  const pips = DICE_PIPS[value] ?? DICE_PIPS[1];
  return (
    <div className="board-dice-face" style={{ transform }}>
      {Array.from({ length: 9 }, (_, index) => (
        <span key={index} className={pips.includes(index) ? "board-dice-pip" : undefined} />
      ))}
    </div>
  );
}

export function BoardGameBoard({
  spaces,
  players,
  revealedSpaceIds = [],
  movementPath,
  onAnimationComplete,
  isDiceRolling = false,
  diceValue,
}: Readonly<BoardGameBoardProps>) {
  const { t } = useTranslation();
  const serverRevealedSpaceIds = revealedSpaceIds ?? EMPTY_REVEALED_SPACE_IDS;
  const [visibleRevealedSpaceIds, setVisibleRevealedSpaceIds] = useState<readonly string[]>(["start"]);
  const revealedSpaceIdSet = new Set(
    visibleRevealedSpaceIds.filter((id) => serverRevealedSpaceIds.includes(id)),
  );
  const [displayedPositions, setDisplayedPositions] = useState<Record<string, number>>(
    () => Object.fromEntries(players.map((player) => [player.id, player.position])),
  );
  const displayedPositionsRef = useRef(displayedPositions);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const activePlayerIds = new Set(players.map((player) => player.id));
    const stepIntervalMs = 280;
    const transitionDurationMs = 240;
    const specialPauseMs = 700;
    let maxAnimationDelay = 0;

    players.forEach((player) => {
      const currentPosition = displayedPositionsRef.current[player.id] ?? player.position;
      const distance = Math.abs(player.position - currentPosition);
      const suppliedPath = movementPath?.filter((step) => step.playerId === player.id) ?? [];
      const steps: BoardGameMovementStep[] = suppliedPath.length > 0
        ? suppliedPath
        : Array.from({ length: distance }, (_, index) => ({
            playerId: player.id,
            position: currentPosition + (player.position > currentPosition ? 1 : -1) * (index + 1),
          }));

      let elapsed = 0;
      steps.forEach((step) => {
        elapsed += stepIntervalMs;
        const movementTimer = setTimeout(() => {
          const nextPositions = {
            ...displayedPositionsRef.current,
            [player.id]: step.position,
          };
          displayedPositionsRef.current = nextPositions;
          setDisplayedPositions(nextPositions);
        }, elapsed);
        timers.push(movementTimer);

        const revealedSpaceId = step.revealSpaceId;
        if (revealedSpaceId) {
          const revealTimer = setTimeout(() => {
            setVisibleRevealedSpaceIds((current) => (
              current.includes(revealedSpaceId)
                ? current
                : [...current, revealedSpaceId]
            ));
          }, elapsed + transitionDurationMs);
          timers.push(revealTimer);
        }

        if (step.pauseAfter) elapsed += specialPauseMs;
      });

      maxAnimationDelay = Math.max(
        maxAnimationDelay,
        elapsed + (steps.length > 0 ? transitionDurationMs : 0),
      );
    });

    const nextPositions = { ...displayedPositionsRef.current };
    Object.keys(nextPositions).forEach((playerId) => {
      if (!activePlayerIds.has(playerId)) delete nextPositions[playerId];
    });
    displayedPositionsRef.current = nextPositions;

    const revealTimer = setTimeout(() => {
      setVisibleRevealedSpaceIds(serverRevealedSpaceIds);
      onAnimationComplete?.();
    }, maxAnimationDelay);
    timers.push(revealTimer);

    return () => timers.forEach(clearTimeout);
  }, [movementPath, onAnimationComplete, players, serverRevealedSpaceIds]);

  const rowCount = Math.max(1, Math.ceil(spaces.length / BOARD_GAME_COLUMN_COUNT));
  const cells = Array.from({ length: rowCount * BOARD_GAME_COLUMN_COUNT }, (_, index) => {
    const { row, column } = getBoardGameGridCoordinates(index);
    const position = row * BOARD_GAME_COLUMN_COUNT + (
      row % 2 === 0 ? column : BOARD_GAME_COLUMN_COUNT - column - 1
    );
    const space = spaces[position];
    return { key: space?.id ?? `empty-${index}`, row, column, space };
  });

  return (
    <div className="relative h-full min-h-0 w-full min-w-0">
      <section
        aria-label={t("boardGame.board.label")}
        className="grid h-full min-h-0 w-full min-w-0 overflow-hidden rounded-2xl bg-slate-200 p-1.5 sm:p-2"
        style={{
          gridTemplateColumns: `repeat(${BOARD_GAME_COLUMN_COUNT}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))`,
          columnGap: "clamp(16px, 1.3vw, 20px)",
          rowGap: "clamp(16px, 1.3vw, 20px)",
        }}
      >
        {cells.map(({ key, row, column, space }) => {
          if (!space) {
            return <div key={key} aria-hidden="true" className="min-h-0 min-w-0 rounded-xl bg-transparent" />;
          }

          const content = space.content;
          const isEndpoint = content?.type === "start" || content?.type === "finish";
          const isRevealed = isEndpoint || revealedSpaceIdSet.has(space.id);
          const revealedLabel = content?.type === "question"
            ? content.statement
            : content?.type === "advance"
              ? t("boardGame.board.advance", { steps: content.steps })
              : content?.type === "restart"
                ? t("boardGame.board.restart")
                : content?.type === "skip"
                  ? t("boardGame.board.skip")
                  : content?.type === "start"
                    ? t("boardGame.board.start")
                    : content?.type === "finish"
                      ? t("boardGame.board.finish")
                      : t("boardGame.board.revealed");
          const cellStyle: CSSProperties = {
            gridRow: row + 1,
            gridColumn: column + 1,
          };

          return (
            <div
              key={space.id}
              style={cellStyle}
              aria-label={t("boardGame.board.spaceAria", { position: space.position + 1, content: isRevealed ? revealedLabel : t("boardGame.board.hidden") })}
              className={`relative flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border p-1 text-center shadow-sm transition-colors duration-500 sm:rounded-2xl sm:p-2 ${
                content?.type === "start"
                  ? "border-emerald-300 bg-emerald-100"
                  : content?.type === "finish"
                    ? "border-amber-300 bg-amber-100"
                    : isRevealed
                      ? "border-indigo-200 bg-indigo-50"
                      : "border-sky-300 bg-sky-100"
              }`}
            >
              <span className="absolute left-1 top-1 text-[clamp(0.55rem,1vw,0.8rem)] font-bold leading-none text-slate-500 sm:left-2 sm:top-2">
                {space.position + 1}
              </span>
              <span className={`line-clamp-3 px-1 pt-3 text-[clamp(0.58rem,1.05vw,0.85rem)] font-extrabold leading-tight ${isRevealed ? "text-slate-800" : "text-sky-700"}`}>
                {isRevealed ? revealedLabel : "❔"}
              </span>
            </div>
          );
        })}
      </section>

      {isDiceRolling && diceValue !== null && diceValue !== undefined && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden" aria-hidden="true">
          <div key={diceValue} className="board-dice-scene">
            <div className="board-dice-cube" data-testid="board-dice-cube">
              <DiceFace value={diceValue} transform="translateZ(var(--dice-depth))" />
              <DiceFace value={7 - diceValue} transform="rotateY(180deg) translateZ(var(--dice-depth))" />
              <DiceFace value={2} transform="rotateY(90deg) translateZ(var(--dice-depth))" />
              <DiceFace value={5} transform="rotateY(-90deg) translateZ(var(--dice-depth))" />
              <DiceFace value={3} transform="rotateX(90deg) translateZ(var(--dice-depth))" />
              <DiceFace value={4} transform="rotateX(-90deg) translateZ(var(--dice-depth))" />
            </div>
          </div>
        </div>
      )}

      <div
        aria-label={t("boardGame.board.players")}
        className="pointer-events-none absolute inset-1.5 sm:inset-2"
        style={{
          "--board-gap-x": "clamp(16px, 1.3vw, 20px)",
          "--board-gap-x-half": "clamp(8px, 0.65vw, 10px)",
          "--board-gap-y": "clamp(16px, 1.3vw, 20px)",
          "--board-gap-y-half": "clamp(8px, 0.65vw, 10px)",
        } as CSSProperties}
      >
        {players.map((player) => {
          const animatedPosition = displayedPositions[player.id] ?? player.position;
          const { row, column } = getBoardGameGridCoordinates(animatedPosition);
          const left = ((column + 0.5) / BOARD_GAME_COLUMN_COUNT) * 100;
          const top = ((row + 0.5) / rowCount) * 100;
          const tokenStyle: CSSProperties = {
            left: getBoardGamePositionWithGap(left, column - (BOARD_GAME_COLUMN_COUNT - 1) / 2, "--board-gap-x"),
            top: getBoardGamePositionWithGap(top, row - (rowCount - 1) / 2, "--board-gap-y"),
            backgroundColor: player.color,
            transition: "left 240ms cubic-bezier(0.22, 1, 0.36, 1), top 240ms cubic-bezier(0.22, 1, 0.36, 1)",
          };

          return (
            <span
              key={player.id}
              title={player.name}
              aria-label={t("boardGame.board.playerPosition", { name: player.name, position: animatedPosition + 1 })}
              className="absolute z-10 flex size-[clamp(1.3rem,3.2vw,2.6rem)] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-[clamp(0.72rem,1.8vw,1.4rem)] shadow-lg will-change-[left,top]"
              style={tokenStyle}
            >
              {player.icon}
            </span>
          );
        })}
      </div>
    </div>
  );
}
