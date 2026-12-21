import api from "@/lib/api";
import type { ActivityParticipantPayload } from "@/modules/activities/hooks/useActivityParticipant";

export interface MoleHitSessionView {
  sessionToken?: string;
  expiresAt?: string;
  holeCount: number;
  totalEvents: number;
  event: { eventId: string; option: string; holeIndex: number } | null;
  availableAt?: string;
  visibleMs: number;
  spawnMs: number;
  hits: number;
  misses: number;
  gameFinished?: boolean;
  correct?: boolean;
  eventResolved?: boolean;
}
export interface MoleHitAttemptResult {
  attempt: { id: string; score: number; accuracyPoints?: number; hits: number; misses: number; createdAt: string };
  ranking: Array<{ position: number; studentName: string; score: number; createdAt: string }>;
  isInRanking: boolean;
}
interface ApiResponse<T> { success: true; data: T; }

export const moleHitGameSessionService = {
  async start(slug: string, difficulty: "EASY" | "MEDIUM" | "HARD", participant: ActivityParticipantPayload): Promise<MoleHitSessionView> {
    const response = await api.post<ApiResponse<MoleHitSessionView>>(`/activities/${encodeURIComponent(slug)}/mole-hit/session`, { difficulty, ...participant });
    return response.data.data;
  },
  async hit(slug: string, token: string, eventId: string, holeIndex: number, participantId?: string): Promise<MoleHitSessionView> {
    const response = await api.post<ApiResponse<MoleHitSessionView>>(`/activities/${encodeURIComponent(slug)}/mole-hit/session/${encodeURIComponent(token)}/hit`, { eventId, holeIndex, participantId });
    return response.data.data;
  },
  async advance(slug: string, token: string, participantId?: string): Promise<MoleHitSessionView> {
    const response = await api.post<ApiResponse<MoleHitSessionView>>(`/activities/${encodeURIComponent(slug)}/mole-hit/session/${encodeURIComponent(token)}/advance`, { participantId, includeInRanking });
    return response.data.data;
  },
  async finish(slug: string, token: string, participantId?: string, includeInRanking = true): Promise<MoleHitAttemptResult> {
    const response = await api.post<ApiResponse<MoleHitAttemptResult>>(`/activities/${encodeURIComponent(slug)}/mole-hit/session/${encodeURIComponent(token)}/finish`, { participantId });
    return response.data.data;
  },
};
