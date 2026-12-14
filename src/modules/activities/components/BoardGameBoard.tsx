import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { BoardGameMovementStep, BoardGamePublicSpace } from "@/modules/activities/services/boardGameSessionService";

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
}

const COLUMN_COUNT = 5;

function getGridCoordinates(position: number): { row: number; column: number } {
  const row = Math.floor(position / COLUMN_COUNT);
  const offset = position % COLUMN_COUNT;
  const column = row % 2 === 0 ? offset : COLUMN_COUNT - offset - 1;
  return { row, column };
}

export function BoardGameBoard({
  spaces,
  players,
  revealedSpaceIds = [],
  movementPath,
  onAnimationComplete,
}: Readonly<BoardGameBoardProps>) {
  const [visibleRevealedSpaceIds, setVisibleRevealedSpaceIds] = useState<readonly string[]>(["start"]);
  const revealedSpaceIdSet = new Set(visibleRevealedSpaceIds);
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
      setVisibleRevealedSpaceIds(revealedSpaceIds);
      onAnimationComplete?.();
    }, maxAnimationDelay);
    timers.push(revealTimer);

    return () => timers.forEach(clearTimeout);
  }, [movementPath, onAnimationComplete, players, revealedSpaceIds]);

  const rowCount = Math.max(1, Math.ceil(spaces.length / COLUMN_COUNT));
  const cells = Array.from({ length: rowCount * COLUMN_COUNT }, (_, index) => {
    const { row, column } = getGridCoordinates(index);
    const position = row * COLUMN_COUNT + (row % 2 === 0 ? column : COLUMN_COUNT - column - 1);
    const space = spaces[position];
    return { key: space?.id ?? `empty-${index}`, row, column, space };
  });

  return (
    <div className="relative h-full min-h-0 w-full min-w-0">
      <section
        aria-label="Tabuleiro do jogo"
        className="grid h-full min-h-0 w-full min-w-0 grid-cols-5 gap-1.5 overflow-hidden rounded-2xl bg-slate-200 p-1.5 sm:gap-2 sm:p-2"
        style={{ gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))` }}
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
              ? `➡️ Avance ${content.steps} casa(s)`
              : content?.type === "restart"
                ? "🔙 Volte ao início"
                : content?.type === "skip"
                  ? "⏭️ Perca a próxima vez"
                  : content?.type === "start"
                    ? "INÍCIO"
                    : content?.type === "finish"
                      ? "FIM"
                      : "Casa revelada";
          const cellStyle: CSSProperties = {
            gridRow: row + 1,
            gridColumn: column + 1,
          };

          return (
            <div
              key={space.id}
              style={cellStyle}
              aria-label={`Casa ${space.position + 1}${isRevealed ? `, ${revealedLabel}` : ", conteúdo oculto"}`}
              className={`relative flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border p-1 text-center shadow-sm transition-colors duration-500 sm:rounded-2xl sm:p-2 ${
                content?.type === "start"
                  ? "border-emerald-300 bg-emerald-100"
                  : content?.type === "finish"
                    ? "border-amber-300 bg-amber-100"
                    : isRevealed
                      ? "border-indigo-200 bg-indigo-50"
                      : "border-white bg-white"
              }`}
            >
              <span className="absolute left-1 top-1 text-[clamp(0.55rem,1vw,0.8rem)] font-bold leading-none text-slate-500 sm:left-2 sm:top-2">
                {space.position + 1}
              </span>
              <span className={`line-clamp-3 px-1 pt-3 text-[clamp(0.58rem,1.05vw,0.85rem)] font-extrabold leading-tight ${isRevealed ? "text-slate-800" : "text-indigo-500"}`}>
                {isRevealed ? revealedLabel : "❔"}
              </span>
            </div>
          );
        })}
      </section>

      <div aria-label="Peças dos jogadores" className="pointer-events-none absolute inset-1.5 sm:inset-2">
        {players.map((player) => {
          const animatedPosition = displayedPositions[player.id] ?? player.position;
          const { row, column } = getGridCoordinates(animatedPosition);
          const left = ((column + 0.5) / COLUMN_COUNT) * 100;
          const top = ((row + 0.5) / rowCount) * 100;
          const tokenStyle: CSSProperties = {
            left: `${left}%`,
            top: `${top}%`,
            backgroundColor: player.color,
            transition: "left 240ms cubic-bezier(0.22, 1, 0.36, 1), top 240ms cubic-bezier(0.22, 1, 0.36, 1)",
          };

          return (
            <span
              key={player.id}
              title={player.name}
              aria-label={`${player.name}, casa ${animatedPosition + 1}`}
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
