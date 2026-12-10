import {
  rankedActivityGameSessionService,
  type RankedActivityAnswer,
  type RankedActivityParticipantPayload,
  type RankedActivitySessionStart,
} from "@/modules/activities/services/rankedActivityGameSessionService";

export interface QuizAttemptResult {
  attempt: {
    id: string;
    score: number;
    accuracyPoints: number;
    totalWords: number;
    wordsFound: string[];
    createdAt: string;
  };
  ranking: Array<{
    position: number;
    studentName: string;
    score: number;
    createdAt: string;
  }>;
  isInRanking: boolean;
  correctAnswers: Array<{ questionId: string; optionId: string; explanation: string }>;
}

export interface QuizAnswerSubmission {
  questionId: string;
  optionId: string;
}

export const submitQuizAttemptService = {
  async start(
    slug: string,
    participant: RankedActivityParticipantPayload,
  ): Promise<string> {
    const session = await rankedActivityGameSessionService.start(slug, "quiz", participant);
    return session.sessionToken;
  },

  async startSession(
    slug: string,
    participant: RankedActivityParticipantPayload,
  ): Promise<RankedActivitySessionStart> {
    return rankedActivityGameSessionService.start(slug, "quiz", participant);
  },

  async execute(
    slug: string,
    sessionToken: string,
    answers: QuizAnswerSubmission[],
    participant: RankedActivityParticipantPayload,
  ): Promise<QuizAttemptResult> {
    const submitted = await rankedActivityGameSessionService.finish(
      slug,
      "quiz",
      sessionToken,
      answers.map((answer): RankedActivityAnswer => ({
        itemId: answer.questionId,
        selectedId: answer.optionId,
      })),
      participant,
    );
    return {
      attempt: {
        id: submitted.attempt.id,
        score: submitted.attempt.score,
        accuracyPoints: submitted.attempt.accuracyPoints,
        totalWords: submitted.attempt.totalItems,
        wordsFound: submitted.corrections.flatMap((item) => item.selectedId ? [item.selectedId] : []),
        createdAt: submitted.attempt.createdAt,
      },
      ranking: submitted.ranking,
      isInRanking: submitted.isInRanking,
      correctAnswers: submitted.correctAnswers,
    };
  },
};
