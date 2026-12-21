import api from "@/lib/api";

export interface WordSearchCell {
  row: number;
  col: number;
}

export interface WordSearchRankingEntry {
  position: number;
  studentName: string;
  score: number;
  createdAt: string;
}

export interface WordSearchGameSession {
  sessionToken: string;
  expiresAt: string;
  grid: string[][];
  words: string[];
  foundWords: string[];
  totalWords: number;
  status: "ACTIVE" | "COMPLETED";
}

export interface WordSearchSelectionResult {
  grid: string[][];
  words: string[];
  foundWords: string[];
  totalWords: number;
  status: "ACTIVE" | "COMPLETED";
  correct: boolean;
  foundWord: string | null;
  attempt?: {
    id: string;
    score: number;
    accuracyPoints: number;
    totalWords: number;
    wordsFound: string[];
    createdAt: string;
  };
  ranking?: WordSearchRankingEntry[];
  isInRanking?: boolean;
}

interface ApiResponse<T> {
  success: true;
  data: T;
}

export const wordSearchGameSessionService = {
  async start(slug: string, participant: { participantId?: string; studentName?: string }): Promise<WordSearchGameSession> {
    const response = await api.post<ApiResponse<WordSearchGameSession>>(
      `/activities/${encodeURIComponent(slug)}/word-search/session`,
      participant,
    );
    return response.data.data;
  },

  async select(
    slug: string,
    token: string,
    start: WordSearchCell,
    end: WordSearchCell,
    participantId?: string,
    includeInRanking = true,
  ): Promise<WordSearchSelectionResult> {
    const response = await api.post<ApiResponse<WordSearchSelectionResult>>(
      `/activities/${encodeURIComponent(slug)}/word-search/session/${encodeURIComponent(token)}/select`,
      { start, end, includeInRanking, ...(participantId ? { participantId } : {}) },
    );
    return response.data.data;
  },
};
