export const BOARD_GAME_COLUMN_COUNT = 5;

export function getBoardGameGridCoordinates(position: number): { row: number; column: number } {
  const row = Math.floor(position / BOARD_GAME_COLUMN_COUNT);
  const offset = position % BOARD_GAME_COLUMN_COUNT;
  const column = row % 2 === 0
    ? offset
    : BOARD_GAME_COLUMN_COUNT - offset - 1;

  return { row, column };
}

export function getBoardGamePositionWithGap(
  percentage: number,
  gapOffset: number,
  gapVariable = "--board-gap",
): string {
  if (gapOffset === 0) return `${percentage}%`;

  const gapTerms = Array.from(
    { length: Math.abs(gapOffset) },
    () => `var(${gapVariable})`,
  ).join(gapOffset > 0 ? " + " : " - ");

  return `calc(${percentage}% ${gapOffset > 0 ? "+" : "-"} ${gapTerms})`;
}
