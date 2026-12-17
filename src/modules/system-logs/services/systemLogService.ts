import api from "@/lib/api";

export type SystemLogLevel = "INFO" | "WARN" | "ERROR";

export interface SystemLogRecord {
  id: string;
  level: SystemLogLevel;
  module: string;
  message: string;
  context: Record<string, unknown> | null;
  user_id: string | null;
  request_id: string | null;
  method: string | null;
  route: string | null;
  status_code: number | null;
  created_at: string;
}

export interface ListSystemLogsParams {
  date: string;
  level?: SystemLogLevel;
  module?: string;
  search?: string;
  page: number;
  limit: number;
}

export interface ListSystemLogsResponse {
  items: SystemLogRecord[];
  total: number;
  modules: string[];
  page: number;
  limit: number;
}

interface ApiResponse<T> {
  success: true;
  data: T;
}

export const systemLogService = {
  async list(params: ListSystemLogsParams): Promise<ListSystemLogsResponse> {
    const response = await api.get<ApiResponse<ListSystemLogsResponse>>(
      "/system-logs",
      { params },
    );
    return response.data.data;
  },
};
