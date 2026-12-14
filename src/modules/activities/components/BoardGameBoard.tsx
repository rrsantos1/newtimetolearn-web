import type { CSSProperties } from "react";
import type { BoardGameSpace } from "@/modules/activities/types/boardGame.types";

export interface BoardGamePlayerToken {
  id: string;
  name: string;
  icon: string;
  color: string;
  position: number;
}

interface BoardGameBoardProps {
  spaces: BoardGameSpace[];
  players: BoardGamePlayerToken[];
}

const COLUMN_COUNT = 5;

function getGridCoordinates(position: number): { row: number; column: number } {
  const row = Math.floor(position / COLUMN_COUNT);
  const offset = position % COLUMN_COUNT;
  const column = row % 2 === 0 ? offset : COLUMN_COUNT - offset - 1;
  return { row, column };
}

export function BoardGameBoard({ spaces, players }: Readonly<BoardGameBoardProps>) {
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

          const isEndpoint = space.type === "start" || space.type === "finish";
          const cellStyle: CSSProperties = {
            gridRow: row + 1,
            gridColumn: column + 1,
          };

          return (
            <div
              key={space.id}
              style={cellStyle}
              aria-label={`Casa ${space.position + 1}${space.type === "start" ? ", início" : space.type === "finish" ? ", chegada" : ""}`}
              className={`relative flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border p-1 text-center shadow-sm sm:rounded-2xl sm:p-2 ${
                space.type === "start"
                  ? "border-emerald-300 bg-emerald-100"
                  : space.type === "finish"
                    ? "border-amber-300 bg-amber-100"
                    : "border-white bg-white"
              }`}
            >
              <span className="absolute left-1 top-1 text-[clamp(0.55rem,1vw,0.8rem)] font-bold leading-none text-slate-500 sm:left-2 sm:top-2">
                {space.position + 1}
              </span>
              {isEndpoint && (
                <span className="text-[clamp(0.6rem,1.15vw,0.95rem)] font-extrabold leading-tight text-slate-800">
                  {space.type === "start" ? "INÍCIO" : "FIM"}
                </span>
              )}
            </div>
          );
        })}
      </section>

      <div aria-label="Peças dos jogadores" className="pointer-events-none absolute inset-1.5 sm:inset-2">
        {players.map((player) => {
          const { row, column } = getGridCoordinates(player.position);
          const left = ((column + 0.5) / COLUMN_COUNT) * 100;
          const top = ((row + 0.5) / rowCount) * 100;
          const tokenStyle: CSSProperties = {
            left: `${left}%`,
            top: `${top}%`,
            backgroundColor: player.color,
            transition: "left 520ms cubic-bezier(0.22, 1, 0.36, 1), top 520ms cubic-bezier(0.22, 1, 0.36, 1)",
          };

          return (
            <span
              key={player.id}
              title={player.name}
              aria-label={`${player.name}, casa ${player.position + 1}`}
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
