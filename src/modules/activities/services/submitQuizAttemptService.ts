import api from "@/lib/api";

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

interface SubmitQuizAttemptResponse {
  success: true;
  data: QuizAttemptResult;
}

export interface QuizAnswerSubmission {
  questionId: string;
  optionId: string;
}

export const submitQuizAttemptService = {
  async execute(slug: string, answers: QuizAnswerSubmission[]): Promise<QuizAttemptResult> {
    const response = await api.post<SubmitQuizAttemptResponse>(
      `/activities/${encodeURIComponent(slug)}/attempts`,
      { wordsFound: [], answers },
    );
    return response.data.data;
  },
};
