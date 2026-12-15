import { describe, expect, it } from "vitest";
import {
  getBoardGameGridCoordinates,
  getBoardGamePositionWithGap,
} from "@/modules/activities/utils/boardGameGrid";

describe("board game grid coordinates", () => {
  it("maps all five rows in a continuous serpentine path", () => {
    const coordinates = Array.from({ length: 25 }, (_, position) => (
      getBoardGameGridCoordinates(position)
    ));

    expect(coordinates).toEqual([
      ...Array.from({ length: 5 }, (_, column) => ({ row: 0, column })),
      ...Array.from({ length: 5 }, (_, offset) => ({ row: 1, column: 4 - offset })),
      ...Array.from({ length: 5 }, (_, column) => ({ row: 2, column })),
      ...Array.from({ length: 5 }, (_, offset) => ({ row: 3, column: 4 - offset })),
      ...Array.from({ length: 5 }, (_, column) => ({ row: 4, column })),
    ]);
  });

  it("applies every negative gap offset instead of cancelling it", () => {
    expect(getBoardGamePositionWithGap(10, -2)).toBe(
      "calc(10% - var(--board-gap) - var(--board-gap))",
    );
    expect(getBoardGamePositionWithGap(30, -1)).toBe(
      "calc(30% - var(--board-gap))",
    );
  });

  it("applies positive gap offsets and leaves the center unchanged", () => {
    expect(getBoardGamePositionWithGap(90, 2)).toBe(
      "calc(90% + var(--board-gap) + var(--board-gap))",
    );
    expect(getBoardGamePositionWithGap(50, 0)).toBe("50%");
  });
});
