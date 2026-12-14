import { describe, expect, it } from "vitest";
import {
  applyBoardGameSpecialSpace,
  buildBoardGameSpaces,
  resolveBoardGameMove,
} from "./boardGameEngine";
import type { BoardGameQuestion, BoardGameSpecialSpace } from "../types/boardGame.types";

const questions: BoardGameQuestion[] = Array.from({ length: 20 }, (_, index) => ({
  id: `question-${index + 1}`,
  statement: `Question ${index + 1}`,
  options: [
    { id: "a", text: "Option A" },
    { id: "b", text: "Option B" },
  ],
  correctOptionId: "a",
}));

const specialSpaces: BoardGameSpecialSpace[] = [
  { id: "advance", type: "advance", steps: 2 },
  { id: "restart", type: "restart" },
  { id: "skip", type: "skip" },
];

describe("boardGameEngine", () => {
  it("creates 25 sequential spaces for 20 questions and three special spaces", () => {
    const spaces = buildBoardGameSpaces(questions, specialSpaces, () => 0.5);

    expect(spaces).toHaveLength(25);
    expect(spaces[0]).toMatchObject({ type: "start", position: 0 });
    expect(spaces[24]).toMatchObject({ type: "finish", position: 24 });
    expect(spaces.map((space) => space.position)).toEqual(
      Array.from({ length: 25 }, (_, index) => index),
    );
    expect(spaces.filter((space) => space.type === "question")).toHaveLength(20);
    expect(spaces.filter((space) => ["advance", "restart", "skip"].includes(space.type))).toHaveLength(3);
  });

  it("caps a dice move at the finish and declares victory when it is reached or passed", () => {
    expect(resolveBoardGameMove(21, 3, 24)).toMatchObject({
      position: 24,
      reachedFinish: true,
    });
    expect(resolveBoardGameMove(22, 6, 24)).toMatchObject({
      position: 24,
      reachedFinish: true,
    });
  });

  it("applies advance, restart and skip special spaces", () => {
    expect(applyBoardGameSpecialSpace(10, 24, {
      id: "advance",
      type: "advance",
      position: 11,
      steps: 2,
    })).toMatchObject({ position: 12, messageKey: "advance", reachedFinish: false });
    expect(applyBoardGameSpecialSpace(10, 24, {
      id: "restart",
      type: "restart",
      position: 11,
    })).toMatchObject({ position: 0, messageKey: "restart" });
    expect(applyBoardGameSpecialSpace(10, 24, {
      id: "skip",
      type: "skip",
      position: 11,
    })).toMatchObject({ position: 10, skipNextTurn: true, messageKey: "skip" });
  });
});
