import api from "@/lib/api";

export interface FillInBlanksBlank {
  id: string;
  startOffset: number;
  endOffset: number;
  answers: string[];
  options: string[];
}

export interface FillInBlanksText {
  id: string;
  title: string;
  text: string;
  blanks: FillInBlanksBlank[];
}

export interface FillInBlanksContent {
  language: string;
  instructions: string;
  answerMode: "TRADITIONAL" | "WORD_BANK";
  texts: FillInBlanksText[];
}

export interface FillInBlanksInput {
  name: string;
  description: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  coverMediaAssetId: string | null;
  content: FillInBlanksContent;
}

export interface FillInBlanksGeneratedText {
  title: string;
  text: string;
  blanks: Array<{ answer: string; alternatives: string[] }>;
}

export interface FillInBlanksExecution {
  slug: string;
  type: string;
  version: {
    versionNumber: number;
    name: string;
    description: string | null;
    content: {
      language: string;
      instructions: string;
      answerMode: "TRADITIONAL" | "WORD_BANK";
      texts: Array<{
        id: string;
        title: string;
        text: string;
        blanks: Array<{ id: string; startOffset: number; endOffset: number; choices: string[]; answers?: string[]; options?: string[] }>;
        wordBank?: string[];
      }>;
      text?: string;
      blanks?: Array<{ id: string; startOffset: number; endOffset: number; choices?: string[]; answers?: string[]; options?: string[] }>;
    };
  };
}

export interface FillInBlanksSession {
  sessionToken: string;
  expiresAt: string;
  versionNumber: number;
  totalItems: number;
}

export interface FillInBlanksResult {
  attempt: { id: string; score: number; totalItems: number; correctCount: number; createdAt: string };
  corrections: Array<{ itemId: string; selectedId: string | null; expectedId: string; isCorrect: boolean }>;
  ranking: Array<{ position: number; studentName: string; score: number; createdAt: string }>;
  isInRanking: boolean;
}

interface ApiResponse<T> { success: true; data: T }

export interface FillInBlanksCreateResponse { activity: { id: string; slug: string; type: string; status: string }; version: { id: string; versionNumber: number; status: string; revision: number } }

export interface FillInBlanksDetails {
  coverMediaAssetId: string | null;
  coverImageUrl: string | null;
  coverAltText: string | null;
  version: {
    name: string;
    description: string | null;
    difficulty: FillInBlanksInput["difficulty"];
    content: FillInBlanksContent;
  };
}

export const fillInBlanksService = {
  async generateText(input: { topic: string; wordCount: number; objective: string; difficulty: "easy" | "medium" | "hard"; gradeLevel?: string }): Promise<FillInBlanksGeneratedText> {
    const response = await api.post<ApiResponse<FillInBlanksGeneratedText & { activityType: "fill_in_blanks" }>>(
      "/activities/ai/suggestions",
      { activityType: "fill_in_blanks", ...input },
      { timeout: 60_000 },
    );
    return response.data.data;
  },
  async create(input: FillInBlanksInput): Promise<FillInBlanksCreateResponse> {
    const response = await api.post<ApiResponse<FillInBlanksCreateResponse>>("/activities/fill-in-blanks", input);
    return response.data.data;
  },
  async get(slug: string): Promise<FillInBlanksDetails> {
    const response = await api.get<ApiResponse<FillInBlanksDetails>>(`/activities/${encodeURIComponent(slug)}`);
    return response.data.data;
  },
  async edit(slug: string, input: FillInBlanksInput): Promise<void> {
    await api.patch(`/activities/${encodeURIComponent(slug)}/fill-in-blanks`, input);
  },
  async getExecution(slug: string): Promise<FillInBlanksExecution> {
    const response = await api.get<ApiResponse<FillInBlanksExecution>>(`/activities/${encodeURIComponent(slug)}`);
    return response.data.data;
  },
  async getRanking(slug: string): Promise<FillInBlanksResult["ranking"]> {
    const response = await api.get<ApiResponse<{ ranking: FillInBlanksResult["ranking"] }>>(`/activities/${encodeURIComponent(slug)}/fill-in-blanks/ranking`);
    return response.data.data.ranking;
  },
  async startSession(slug: string, participant: { participantId?: string; studentName?: string }): Promise<FillInBlanksSession> {
    const response = await api.post<ApiResponse<FillInBlanksSession>>(`/activities/${encodeURIComponent(slug)}/fill-in-blanks/session`, participant);
    return response.data.data;
  },
  async finishSession(slug: string, token: string, answers: Array<{ itemId: string; selectedId: string }>, participantId?: string, includeInRanking = true): Promise<FillInBlanksResult> {
    const response = await api.post<ApiResponse<FillInBlanksResult>>(
      `/activities/${encodeURIComponent(slug)}/fill-in-blanks/session/${encodeURIComponent(token)}/finish`,
      { answers, includeInRanking, ...(participantId ? { participantId } : {}) },
    );
    return response.data.data;
  },
};
