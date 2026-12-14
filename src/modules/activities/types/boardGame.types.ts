export interface BoardGameOption {
  id: string;
  text: string;
}

export interface BoardGameQuestion {
  id: string;
  statement: string;
  options: BoardGameOption[];
  correctOptionId?: string;
  explanation?: string;
}

export type BoardGameSpecialSpace =
  | { id: string; type: "advance"; steps: number }
  | { id: string; type: "restart" }
  | { id: string; type: "skip" };

export type BoardGameSpace =
  | { id: "start"; type: "start"; position: 0 }
  | { id: string; type: "question"; position: number; question: BoardGameQuestion }
  | { id: string; type: "advance" | "restart" | "skip"; position: number; steps?: number }
  | { id: "finish"; type: "finish"; position: number };

export interface BoardGameMoveResult {
  previousPosition: number;
  position: number;
  reachedFinish: boolean;
}

export interface BoardGameSpecialResult {
  position: number;
  skipNextTurn: boolean;
  reachedFinish: boolean;
  messageKey: "advance" | "restart" | "skip";
}
