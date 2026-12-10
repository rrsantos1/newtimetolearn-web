import api from "@/lib/api";
import {
  rankedActivityGameSessionService,
  type RankedActivityAnswer,
  type RankedActivityKind,
  type RankedActivityParticipantPayload,
  type RankedActivitySessionStart,
} from "@/modules/activities/services/rankedActivityGameSessionService";

export interface DragDropRankingEntry {
  position: number;
  studentName: string;
  score: number;
  createdAt: string;
}

interface RankingResponse {
  success: true;
  data: { ranking: DragDropRankingEntry[] };
}

export interface DragDropAttemptResult {
  attempt: {
    id: string;
    score: number;
    accuracyPoints: number;
    totalItems: number;
    correctCount: number;
    corrections: Array<{ itemId: string; selectedId: string | null; expectedId: string; isCorrect: boolean }>;
    createdAt: string;
  };
  ranking: DragDropRankingEntry[];
  isInRanking: boolean;
}

export interface DragDropAnswer {
  itemId: string;
  selectedId: string;
}

export const dragDropActivityService = {
  async getRanking(
    slug: string,
    kind: "word-matching" | "sentence-completion" | "multiple-choice" | "sentence-order",
  ): Promise<DragDropRankingEntry[]> {
    const response = await api.get<RankingResponse>(`/activities/${encodeURIComponent(slug)}/${kind}/ranking`);
    return response.data.data.ranking;
  },

  async start(
    slug: string,
    kind: RankedActivityKind,
    participant: RankedActivityParticipantPayload,
  ): Promise<string> {
    const session = await rankedActivityGameSessionService.start(slug, kind, participant);
    return session.sessionToken;
  },

  async startWithIdentifiers(
    slug: string,
    kind: RankedActivityKind,
    participant: RankedActivityParticipantPayload,
  ): Promise<RankedActivitySessionStart> {
    return rankedActivityGameSessionService.start(slug, kind, participant);
  },

  async submit(
    slug: string,
    kind: RankedActivityKind,
    answers: DragDropAnswer[],
    sessionToken: string,
    participant: RankedActivityParticipantPayload,
  ): Promise<DragDropAttemptResult> {
    const result = await rankedActivityGameSessionService.finish(
      slug,
      kind,
      sessionToken,
      answers.map((answer): RankedActivityAnswer => answer),
      participant,
    );
    return {
      attempt: {
        id: result.attempt.id,
        score: result.attempt.score,
        accuracyPoints: result.attempt.accuracyPoints,
        totalItems: result.attempt.totalItems,
        correctCount: result.attempt.correctCount,
        corrections: result.corrections,
        createdAt: result.attempt.createdAt,
      },
      ranking: result.ranking,
      isInRanking: result.isInRanking,
    };
  },
};
