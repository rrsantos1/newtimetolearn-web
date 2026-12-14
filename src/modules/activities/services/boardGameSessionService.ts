import api from "@/lib/api";

export type BoardGameCharacterId =
  | "top-hat"
  | "car"
  | "ship"
  | "dog"
  | "cat"
  | "rocket"
  | "crown"
  | "dinosaur";

export interface BoardGamePlayerInput {
  name: string;
  characterId: BoardGameCharacterId;
}

export interface BoardGameSessionPlayer {
  id: string;
  name: string;
  characterId: BoardGameCharacterId;
  avatar: string;
  color: string;
  position: number;
  skipNextTurn: boolean;
}

export type BoardGameRevealedContent =
  | { type: "question"; statement: string; options: Array<{ id: string; text: string }> }
  | { type: "advance"; steps: number }
  | { type: "restart" }
  | { type: "skip" }
  | { type: "start" }
  | { type: "finish" };

export interface BoardGamePublicSpace {
  id: string;
  position: number;
  revealed: boolean;
  content?: BoardGameRevealedContent;
}

export interface BoardGameMovementStep {
  playerId: string;
  position: number;
  revealSpaceId?: string;
  pauseAfter?: boolean;
}

export interface BoardGameSessionState {
  sessionId: string;
  expiresAt: string;
  players: BoardGameSessionPlayer[];
  currentPlayerIndex: number;
  phase: "AWAITING_ROLL" | "AWAITING_ANSWER" | "COMPLETED";
  diceValue: number | null;
  revealedSpaceIds: string[];
  spaces: BoardGamePublicSpace[];
  winnerPlayerId: string | null;
  skippedPlayerIds: string[];
  movementPath?: BoardGameMovementStep[];
}

export interface BoardGameSessionStart {
  sessionToken: string;
  state: BoardGameSessionState;
}

export interface BoardGameAnswerResult extends BoardGameSessionState {
  answerFeedback: {
    isCorrect: boolean;
    explanation: string;
  };
}

interface ApiResponse<T> {
  success: true;
  data: T;
}

function getBasePath(slug: string): string {
  return `/activities/${encodeURIComponent(slug)}/board-game/session`;
}

export const boardGameSessionService = {
  async start(slug: string, players: BoardGamePlayerInput[]): Promise<BoardGameSessionStart> {
    const response = await api.post<ApiResponse<BoardGameSessionState & { sessionToken: string }>>(
      getBasePath(slug),
      { players },
    );
    const { sessionToken, ...state } = response.data.data;
    return { sessionToken, state };
  },

  async getState(slug: string, token: string): Promise<BoardGameSessionState> {
    const response = await api.get<ApiResponse<BoardGameSessionState>>(
      `${getBasePath(slug)}/${encodeURIComponent(token)}`,
    );
    return response.data.data;
  },

  async roll(slug: string, token: string): Promise<BoardGameSessionState> {
    const response = await api.post<ApiResponse<BoardGameSessionState>>(
      `${getBasePath(slug)}/${encodeURIComponent(token)}/roll`,
    );
    return response.data.data;
  },

  async answer(slug: string, token: string, optionId: string): Promise<BoardGameAnswerResult> {
    const response = await api.post<ApiResponse<BoardGameAnswerResult>>(
      `${getBasePath(slug)}/${encodeURIComponent(token)}/answer`,
      { optionId },
    );
    return response.data.data;
  },
};
