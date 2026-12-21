import api from "@/lib/api";
import type { ActivityParticipantPayload } from "@/modules/activities/hooks/useActivityParticipant";
import type { MemoryItemValue } from "@/modules/activities/schemas/createMemorySchema";

export interface MemoryAttemptResult {
  attempt: {
    id: string;
    score: number;
    accuracyPoints: number;
    totalPairs: number;
    matchedPairs: number;
    wrongAttempts: number;
    penaltyPoints: number;
    createdAt: string;
  };
  ranking: Array<{ position: number; studentName: string; score: number; createdAt: string }>;
  isInRanking: boolean;
}

interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface MemoryGameSession {
  sessionToken: string;
  totalPairs: number;
  expiresAt: string;
  cards: Array<{ cardId: string; item: MemoryItemValue }>;
}

export interface MemoryCardFlipResult {
  awaitingSecond: boolean;
  matched: boolean;
  matchedCardIds: string[];
  matchedPairs: number;
  totalPairs: number;
  wrongAttempts: number;
}

export const submitMemoryAttemptService = {
  async start(slug: string, participant: ActivityParticipantPayload): Promise<MemoryGameSession> {
    const response = await api.post<ApiResponse<MemoryGameSession>>(
      `/activities/${encodeURIComponent(slug)}/memory/session`,
      participant,
    );
    return response.data.data;
  },

  async flip(
    slug: string,
    sessionToken: string,
    cardId: string,
    participantId?: string,
  ): Promise<MemoryCardFlipResult> {
    const response = await api.post<ApiResponse<MemoryCardFlipResult>>(
      `/activities/${encodeURIComponent(slug)}/memory/session/${encodeURIComponent(sessionToken)}/flip`,
      { cardId, participantId },
    );
    return response.data.data;
  },

  async finish(
    slug: string,
    sessionToken: string,
    participantId?: string,
    includeInRanking = true,
  ): Promise<MemoryAttemptResult> {
    const response = await api.post<ApiResponse<MemoryAttemptResult>>(
      `/activities/${encodeURIComponent(slug)}/memory/session/${encodeURIComponent(sessionToken)}/finish`,
      { participantId, includeInRanking },
    );
    return response.data.data;
  },
};
