export const BOARD_GAME_COLUMN_COUNT = 6;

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

  const absoluteOffset = Math.abs(gapOffset);
  const fullGapCount = Math.floor(absoluteOffset);
  const hasHalfGap = absoluteOffset - fullGapCount >= 0.5;
  const gapTerms = [
    ...Array.from({ length: fullGapCount }, () => `var(${gapVariable})`),
    ...(hasHalfGap ? [`var(${gapVariable}-half)`] : []),
  ];

  return `calc(${percentage}% ${gapOffset > 0 ? "+" : "-"} ${gapTerms.join(gapOffset > 0 ? " + " : " - ")})`;
}
