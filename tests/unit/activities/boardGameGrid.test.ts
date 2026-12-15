import { describe, expect, it } from "vitest";
import {
  BOARD_GAME_COLUMN_COUNT,
  getBoardGameGridCoordinates,
  getBoardGamePositionWithGap,
} from "@/modules/activities/utils/boardGameGrid";

describe("board game grid coordinates", () => {
  it("maps every position to a continuous serpentine path", () => {
    const positions = Array.from({ length: 60 }, (_, position) => position);
    const coordinates = positions.map(getBoardGameGridCoordinates);

    expect(coordinates[0]).toEqual({ row: 0, column: 0 });
    expect(coordinates[BOARD_GAME_COLUMN_COUNT - 1]).toEqual({
      row: 0,
      column: BOARD_GAME_COLUMN_COUNT - 1,
    });

    for (let index = 1; index < coordinates.length; index += 1) {
      const previous = coordinates[index - 1];
      const current = coordinates[index];
      const distance = Math.abs(previous.row - current.row) + Math.abs(previous.column - current.column);

      expect(distance).toBe(1);
    }

    expect(coordinates[5]).toEqual({ row: 1, column: 4 });
    expect(coordinates[10]).toEqual({ row: 2, column: 0 });
    expect(coordinates[15]).toEqual({ row: 3, column: 4 });
    expect(coordinates[20]).toEqual({ row: 4, column: 0 });
  });

  it("maps the final positions of boards with 17 and 28 spaces", () => {
    expect(getBoardGameGridCoordinates(16)).toEqual({ row: 3, column: 3 });
    expect(getBoardGameGridCoordinates(27)).toEqual({ row: 5, column: 2 });
  });

  it("maps positions after multiple complete rows without resetting the path", () => {
    expect(getBoardGameGridCoordinates(24)).toEqual({ row: 4, column: 4 });
    expect(getBoardGameGridCoordinates(25)).toEqual({ row: 5, column: 4 });
    expect(getBoardGameGridCoordinates(26)).toEqual({ row: 5, column: 3 });
    expect(getBoardGameGridCoordinates(49)).toEqual({ row: 9, column: 0 });
    expect(getBoardGameGridCoordinates(50)).toEqual({ row: 10, column: 0 });
  });

  it("applies every negative gap offset without cancelling it", () => {
    expect(getBoardGamePositionWithGap(10, -2)).toBe(
      "calc(10% - var(--board-gap) - var(--board-gap))",
    );
    expect(getBoardGamePositionWithGap(30, -1)).toBe(
      "calc(30% - var(--board-gap))",
    );
  });

  it("supports half-gap offsets on boards with an even number of rows", () => {
    expect(getBoardGamePositionWithGap(12.5, -1.5, "--board-gap-y")).toBe(
      "calc(12.5% - var(--board-gap-y) - var(--board-gap-y-half))",
    );
    expect(getBoardGamePositionWithGap(87.5, 2.5, "--board-gap-y")).toBe(
      "calc(87.5% + var(--board-gap-y) + var(--board-gap-y) + var(--board-gap-y-half))",
    );
    expect(getBoardGamePositionWithGap(25, 0.5, "--board-gap-y")).toBe(
      "calc(25% + var(--board-gap-y-half))",
    );
  });

  it("supports distinct horizontal and vertical grid gaps", () => {
    expect(getBoardGamePositionWithGap(30, 1, "--board-gap-x")).toBe(
      "calc(30% + var(--board-gap-x))",
    );
    expect(getBoardGamePositionWithGap(70, -1, "--board-gap-y")).toBe(
      "calc(70% - var(--board-gap-y))",
    );
  });

  it("applies positive offsets and leaves the center unchanged", () => {
    expect(getBoardGamePositionWithGap(90, 2)).toBe(
      "calc(90% + var(--board-gap) + var(--board-gap))",
    );
    expect(getBoardGamePositionWithGap(50, 0)).toBe("50%");
  });
});
