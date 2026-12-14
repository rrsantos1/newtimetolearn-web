import api from "@/lib/api";
import type { ActivityDifficulty } from "@/modules/activities/types/activities.types";
import type { CreateBoardGameFormValues } from "@/modules/activities/schemas/createBoardGameSchema";

export interface EditableBoardGameActivity {
  slug: string;
  type: "board_game";
  status: string;
  isOwner: boolean;\n  coverMediaAssetId: string | null;\n  coverImageUrl: string | null;\n  coverAltText: string | null;
  version: {
    versionNumber: number;
    name: string;
    description: string | null;
    difficulty: ActivityDifficulty;
    status: string;
    revision: number;
    content: CreateBoardGameFormValues["content"];
    submittedAt: string | null;
    publishedAt: string | null;
    reviewFeedback: string | null;
  };
}

interface GetBoardGameResponse {
  success: true;
  data: EditableBoardGameActivity;
}

export const getBoardGameService = {
  async execute(slug: string): Promise<EditableBoardGameActivity> {
    const response = await api.get<GetBoardGameResponse>(`/activities/${encodeURIComponent(slug)}`);
    return response.data.data;
  },
};
