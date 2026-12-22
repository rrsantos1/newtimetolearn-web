import axios, { type InternalAxiosRequestConfig } from "axios";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL;

const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
  timeout: 15_000,
});

export const AUTH_TOKEN_KEY = "timetolearn_access_token";
export const AUTH_SESSION_HINT_KEY = "timetolearn_session_hint";

export function getAccessTokenExpirationMs(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;

  try {
    const normalizedPayload = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decodedPayload = window.atob(normalizedPayload.padEnd(Math.ceil(normalizedPayload.length / 4) * 4, "="));
    const claims = JSON.parse(decodedPayload) as { exp?: unknown };
    return typeof claims.exp === "number" && Number.isFinite(claims.exp)
      ? claims.exp * 1000
      : null;
  } catch {
    return null;
  }
}

let refreshPromise: Promise<string> | null = null;

interface RefreshResponse {
  success: true;
  data: {
    accessToken: string;
    tokenType: "Bearer";
    expiresIn: number;
  };
}

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

function appendValidationDetails(error: unknown): void {
  if (!axios.isAxiosError(error)) return;

  const responseData: unknown = error.response?.data;
  if (typeof responseData !== "object" || responseData === null || Array.isArray(responseData)) return;

  const errorData = (responseData as Record<string, unknown>).error;
  if (typeof errorData !== "object" || errorData === null || Array.isArray(errorData)) return;

  const payload = errorData as Record<string, unknown>;
  if (payload.code !== "VALIDATION_ERROR" || !Array.isArray(payload.details)) return;

  const details = payload.details.flatMap((item): string[] => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return [];
    const detail = item as Record<string, unknown>;
    const message = typeof detail.message === "string" ? detail.message.trim() : "";
    const field = typeof detail.field === "string"
      ? detail.field.trim()
      : Array.isArray(detail.path)
        ? detail.path.filter((part): part is string | number => typeof part === "string" || typeof part === "number").join(".")
        : typeof detail.path === "string"
          ? detail.path.trim()
          : "";

    if (!message) return [];
    return [field ? `${field}: ${message}` : message];
  });

  if (details.length === 0) return;
  const summary = typeof payload.message === "string" && payload.message.trim()
    ? payload.message.trim()
    : "Dados inválidos.";
  payload.message = [summary, ...details].join(" | ");
}

export async function renewAccessToken(): Promise<string> {
  if (!refreshPromise) {
    const refresh = async (): Promise<string> => {
      const response = await axios.post<RefreshResponse>(
        `${apiBaseUrl}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 15_000,
          headers: { Accept: "application/json" },
        },
      );
      const token = response.data.data.accessToken;
      window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
      return token;
    };

    const refreshRequest: Promise<string> = typeof navigator !== "undefined" && navigator.locks
      ? navigator.locks.request("timetolearn-session-refresh", refresh).then((token) => token)
      : refresh();

    refreshPromise = refreshRequest.finally(() => {
      refreshPromise = null;
    });
  }

  const pendingRefresh = refreshPromise;
  if (!pendingRefresh) {
    throw new Error("Não foi possível iniciar a renovação da sessão.");
  }

  return pendingRefresh;
}

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      config.headers.set("Authorization", `Bearer ${token}`);
    } else if (
      config.method?.toLowerCase() === "post" &&
      /(?:^|\/)attempts(?:[?#]|$)/i.test(config.url ?? "")
    ) {
      try {
        const storedValue = window.localStorage.getItem("timetolearn:anonymous-activity-participant");
        const stored = storedValue
          ? JSON.parse(storedValue) as { participantId?: string; studentName?: string }
          : null;
        if (
          stored?.participantId &&
          stored.studentName?.trim() &&
          typeof config.data === "object" &&
          config.data !== null &&
          !Array.isArray(config.data)
        ) {
          config.data = {
            ...(config.data as Record<string, unknown>),
            participantId: stored.participantId,
            studentName: stored.studentName,
          };
        }
      } catch {
        // The API returns a validation message if anonymous participant data is unavailable.
      }
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    appendValidationDetails(error);

    if (!axios.isAxiosError(error) || typeof window === "undefined") {
      return Promise.reject(error);
    }

    const originalRequest = error.config as RetriableRequestConfig | undefined;
    const requestUrl = originalRequest?.url ?? "";
    const isAuthRequest = /\/auth\/(login|register|refresh|logout)(?:[?#]|$)/i.test(requestUrl);

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthRequest
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const token = await renewAccessToken();
      originalRequest.headers.set("Authorization", `Bearer ${token}`);
      return await api.request(originalRequest);
    } catch (refreshError: unknown) {
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
      const refreshStatus = axios.isAxiosError(refreshError)
        ? refreshError.response?.status
        : undefined;
      if (refreshStatus !== undefined && refreshStatus >= 400 && refreshStatus < 500) {
        window.localStorage.removeItem(AUTH_SESSION_HINT_KEY);
      }
      if (window.location.pathname !== "/login") {
        window.location.replace("/login?reason=session-expired");
      }
      return Promise.reject(refreshError);
    }
  },
);

export default api;
