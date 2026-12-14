import api from "@/lib/api";
import type { CreateBoardGameFormValues } from "@/modules/activities/schemas/createBoardGameSchema";

interface BoardGameMutationResponse {
  success: true;
  data: {
    activity: { id: string; slug: string; type: string; status: string };
    version: { id: string; versionNumber: number; status: string; revision: number };
  };
}

export const updateBoardGameService = {
  async execute(slug: string, input: CreateBoardGameFormValues): Promise<BoardGameMutationResponse["data"]> {
    const response = await api.patch<BoardGameMutationResponse>(
      `/activities/${encodeURIComponent(slug)}/board-game`,
      {
        name: input.name.trim(),
        description: input.description?.trim() ?? null,
        difficulty: input.difficulty,\n        coverMediaAssetId: input.coverMediaAssetId ?? null,
        content: {
          questions: input.content.questions.map((question) => ({
            ...question,
            statement: question.statement.trim(),
            explanation: question.explanation?.trim() ?? "",
            options: question.options.map((option) => ({ ...option, text: option.text.trim() })),
          })),
          specialSpaces: input.content.specialSpaces,
        },
      },
    );
    return response.data.data;
  },
};
