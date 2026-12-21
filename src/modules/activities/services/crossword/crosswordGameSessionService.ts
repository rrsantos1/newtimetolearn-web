import api from "@/lib/api";
import type { ActivityParticipantPayload } from "@/modules/activities/hooks/useActivityParticipant";
import type { CrosswordRankingEntry } from "./getCrosswordRankingService";

export interface CrosswordAnswerInput {
  number: number;
  direction: "across" | "down";
  answer: string;
}

export interface CrosswordAttemptResult {
  attempt: {
    id: string;
    score: number;
    accuracyPoints: number;
    totalWords: number;
    wordsFound: string[];
    createdAt: string;
  };
  review: Array<{
    number: number;
    direction: "across" | "down";
    answer: string;
    isCorrect: boolean;
  }>;
  ranking: CrosswordRankingEntry[];
  isInRanking: boolean;
}

export interface CrosswordGameSession {
  sessionToken: string;
  expiresAt: string;
  grid: (string | null)[][];
  clues: Array<{
    number: number;
    clue: string;
    direction: "across" | "down";
    row: number;
    col: number;
    length: number;
  }>;
}

interface StartCrosswordSessionResponse {
  success: true;
  data: CrosswordGameSession;
}

interface FinishCrosswordSessionResponse {
  success: true;
  data: CrosswordAttemptResult;
}

export const submitCrosswordAttemptService = {
  async startSession(
    slug: string,
    participant: ActivityParticipantPayload,
  ): Promise<CrosswordGameSession> {
    const response = await api.post<StartCrosswordSessionResponse>(
      `/activities/${encodeURIComponent(slug)}/crossword/session`,
      participant,
    );
    return response.data.data;
  },

  async finishSession(
    slug: string,
    sessionToken: string,
    answers: CrosswordAnswerInput[],
    participantId?: string,
    includeInRanking = true,
  ): Promise<CrosswordAttemptResult> {
    const response = await api.post<FinishCrosswordSessionResponse>(
      `/activities/${encodeURIComponent(slug)}/crossword/session/${encodeURIComponent(sessionToken)}/finish`,
      { answers, includeInRanking, ...(participantId ? { participantId } : {}) },
    );
    return response.data.data;
  },
};
