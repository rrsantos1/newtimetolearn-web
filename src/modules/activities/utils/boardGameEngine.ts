import type {
  BoardGameMoveResult,
  BoardGameQuestion,
  BoardGameSpace,
  BoardGameSpecialResult,
  BoardGameSpecialSpace,
} from "./boardGame.types";

export function buildBoardGameSpaces(
  questions: BoardGameQuestion[],
  specialSpaces: BoardGameSpecialSpace[],
  random: () => number = Math.random,
): BoardGameSpace[] {
  if (questions.length === 0) {
    throw new RangeError("O jogo precisa ter pelo menos uma pergunta.");
  }
  if (specialSpaces.length !== 3) {
    throw new RangeError("O tabuleiro precisa ter exatamente três casas especiais.");
  }

  const playableSpaces: Array<
    | { id: string; type: "question"; question: BoardGameQuestion }
    | { id: string; type: "advance" | "restart" | "skip"; steps?: number }
  > = [
    ...questions.map((question) => ({
      id: question.id,
      type: "question" as const,
      question,
    })),
    ...specialSpaces.map((space) => ({
      id: space.id,
      type: space.type,
      ...("steps" in space ? { steps: space.steps } : {}),
    })),
  ];

  for (let index = playableSpaces.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [playableSpaces[index], playableSpaces[target]] = [
      playableSpaces[target],
      playableSpaces[index],
    ];
  }

  const spaces: BoardGameSpace[] = [
    { id: "start", type: "start", position: 0 },
    ...playableSpaces.map((space, index): BoardGameSpace => ({
      ...space,
      position: index + 1,
    })),
    {
      id: "finish",
      type: "finish",
      position: playableSpaces.length + 1,
    },
  ];

  return spaces;
}

export function resolveBoardGameMove(
  currentPosition: number,
  diceValue: number,
  lastSpaceIndex: number,
): BoardGameMoveResult {
  if (!Number.isInteger(currentPosition) || currentPosition < 0) {
    throw new RangeError("A posição atual deve ser um inteiro não negativo.");
  }
  if (!Number.isInteger(diceValue) || diceValue < 1 || diceValue > 6) {
    throw new RangeError("O dado deve apresentar um valor entre 1 e 6.");
  }
  if (!Number.isInteger(lastSpaceIndex) || lastSpaceIndex < 1) {
    throw new RangeError("O índice da última casa deve ser um inteiro positivo.");
  }
  if (currentPosition > lastSpaceIndex) {
    throw new RangeError("A posição atual não pode ultrapassar a última casa.");
  }

  const position = Math.min(currentPosition + diceValue, lastSpaceIndex);

  return {
    previousPosition: currentPosition,
    position,
    reachedFinish: position >= lastSpaceIndex,
  };
}

export function applyBoardGameSpecialSpace(
  position: number,
  lastSpaceIndex: number,
  specialSpace: Extract<BoardGameSpace, { type: "advance" | "restart" | "skip" }>,
): BoardGameSpecialResult {
  if (specialSpace.type === "advance") {
    const nextPosition = Math.min(position + (specialSpace.steps ?? 1), lastSpaceIndex);
    return {
      position: nextPosition,
      skipNextTurn: false,
      reachedFinish: nextPosition >= lastSpaceIndex,
      messageKey: "advance",
    };
  }

  if (specialSpace.type === "restart") {
    return {
      position: 0,
      skipNextTurn: false,
      reachedFinish: false,
      messageKey: "restart",
    };
  }

  return {
    position,
    skipNextTurn: true,
    reachedFinish: position >= lastSpaceIndex,
    messageKey: "skip",
  };
}
