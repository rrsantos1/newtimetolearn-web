import api from "@/lib/api";

export interface AdminUser {
  id: string;
  name: string;
  username: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  role: string;
  status: "ACTIVE" | "BLOCKED" | "PENDING_VERIFICATION" | string;
  hasSubscription: boolean;
  isOnline: boolean;
}

export interface AdminUsersPage {
  items: AdminUser[];
  total: number;
  page: number;
  limit: number;
}

interface ApiResponse<T> {
  success: true;
  data: T;
}

export const adminUserService = {
  async list(page: number, limit: number, search: string): Promise<AdminUsersPage> {
    const response = await api.get<ApiResponse<AdminUsersPage>>("/users/admin", {
      params: { page, limit, search: search.trim() || undefined },
    });
    return response.data.data;
  },
};
