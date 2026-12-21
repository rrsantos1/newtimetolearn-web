import api from "@/lib/api";

export type RankedActivityKind =
  | "quiz"
  | "multiple-choice"
  | "word-matching"
  | "sentence-completion"
  | "sentence-order";

export interface RankedActivityParticipantPayload {
  participantId?: string;
  studentName?: string;
  includeInRanking?: boolean;
}

export interface RankedActivityAnswer {
  itemId: string;
  selectedId: string;
}

export interface RankedActivitySessionStart {
  sessionToken: string;
  expiresAt: string;
  versionNumber: number;
  totalItems: number;
  executionItems?: {
    sources: Array<{ key: string; id: string }>;
    targets: Array<{ key: string; id: string }>;
  };
}

export interface RankedActivityCorrection {
  itemId: string;
  selectedId: string | null;
  expectedId: string;
  isCorrect: boolean;
  explanation?: string;
}

export interface RankedActivitySessionResult {
  attempt: {
    id: string;
    score: number;
    accuracyPoints: number;
    totalItems: number;
    correctCount: number;
    createdAt: string;
  };
  corrections: RankedActivityCorrection[];
  correctAnswers: Array<{ questionId: string; optionId: string; explanation: string }>;
  ranking: Array<{
    position: number;
    studentName: string;
    score: number;
    createdAt: string;
  }>;
  isInRanking: boolean;
}

interface StartResponse {
  success: true;
  data: RankedActivitySessionStart;
}

interface FinishResponse {
  success: true;
  data: RankedActivitySessionResult;
}

export const rankedActivityGameSessionService = {
  async start(
    slug: string,
    kind: RankedActivityKind,
    participant: RankedActivityParticipantPayload,
  ): Promise<RankedActivitySessionStart> {
    const response = await api.post<StartResponse>(
      `/activities/${encodeURIComponent(slug)}/${kind}/session`,
      participant,
    );
    return response.data.data;
  },

  async finish(
    slug: string,
    kind: RankedActivityKind,
    sessionToken: string,
    answers: RankedActivityAnswer[],
    participant: RankedActivityParticipantPayload,
  ): Promise<RankedActivitySessionResult> {
    const response = await api.post<FinishResponse>(
      `/activities/${encodeURIComponent(slug)}/${kind}/session/${encodeURIComponent(sessionToken)}/finish`,
      { ...participant, answers },
    );
    return response.data.data;
  },
};
