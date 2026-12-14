import api from "@/lib/api";
import type { CreateBoardGameFormValues } from "@/modules/activities/schemas/createBoardGameSchema";

interface CreatedBoardGame {
  activity: { slug: string; type: "board_game" };
  version: { versionNumber: number; status: string };
}

interface CreateBoardGameResponse {
  success: true;
  data: CreatedBoardGame;
}

export const createBoardGameService = {
  async execute(input: CreateBoardGameFormValues): Promise<CreatedBoardGame> {
    const response = await api.post<CreateBoardGameResponse>("/activities/board-game", {
      name: input.name.trim(),
      description: input.description?.trim() ?? null,
      difficulty: input.difficulty,\n      coverMediaAssetId: input.coverMediaAssetId ?? null,
      content: {
        questions: input.content.questions.map((question) => ({
          ...question,
          statement: question.statement.trim(),
          explanation: question.explanation?.trim() ?? "",
          options: question.options.map((option) => ({ ...option, text: option.text.trim() })),
        })),
        specialSpaces: input.content.specialSpaces,
      },
    });
    return response.data.data;
  },
};
