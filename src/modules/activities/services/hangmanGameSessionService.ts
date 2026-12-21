import api from "@/lib/api";
import type { ActivityParticipantPayload } from "@/modules/activities/hooks/useActivityParticipant";

export interface HangmanSessionView {
  sessionToken?: string;
  expiresAt?: string;
  wordIndex: number;
  totalWords: number;
  word: { id: string; clue: string; imageUrl: string | null; imageAlt: string; masked: string[] };
  usedLetters: string[];
  mistakes: number;
  totalMistakes: number;
  solvedWords: number;
  status: "ACTIVE" | "WORD_COMPLETE" | "LOST" | "COMPLETED";
  correct?: boolean;
  wordCompleted?: boolean;
  gameFinished?: boolean;
}
export interface HangmanAttemptResult {
  attempt: { id: string; score: number; accuracyPoints: number; solvedWords: number; totalWords: number; mistakes: number; createdAt: string };
  ranking: Array<{ position: number; studentName: string; score: number; createdAt: string }>;
  isInRanking: boolean;
}
interface ApiResponse<T> { success: true; data: T; }

export const hangmanGameSessionService = {
  async start(slug: string, participant: ActivityParticipantPayload): Promise<HangmanSessionView> {
    const response = await api.post<ApiResponse<HangmanSessionView>>(`/activities/${encodeURIComponent(slug)}/hangman/session`, participant);
    return response.data.data;
  },
  async guess(slug: string, token: string, letter: string, participantId?: string): Promise<HangmanSessionView> {
    const response = await api.post<ApiResponse<HangmanSessionView>>(`/activities/${encodeURIComponent(slug)}/hangman/session/${encodeURIComponent(token)}/guess`, { letter, participantId });
    return response.data.data;
  },
  async advance(slug: string, token: string, participantId?: string): Promise<HangmanSessionView> {
    const response = await api.post<ApiResponse<HangmanSessionView>>(`/activities/${encodeURIComponent(slug)}/hangman/session/${encodeURIComponent(token)}/advance`, { participantId });
    return response.data.data;
  },
  async retry(slug: string, token: string, participantId?: string): Promise<HangmanSessionView> {
    const response = await api.post<ApiResponse<HangmanSessionView>>(`/activities/${encodeURIComponent(slug)}/hangman/session/${encodeURIComponent(token)}/retry`, { participantId });
    return response.data.data;
  },
  async finish(slug: string, token: string, participantId?: string, includeInRanking = true): Promise<HangmanAttemptResult> {
    const response = await api.post<ApiResponse<HangmanAttemptResult>>(`/activities/${encodeURIComponent(slug)}/hangman/session/${encodeURIComponent(token)}/finish`, { participantId, includeInRanking });
    return response.data.data;
  },
};
