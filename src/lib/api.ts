import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
  timeout: 15_000,
});

export const AUTH_TOKEN_KEY = "timetolearn_access_token";

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY);

    if (token) {
      config.headers.set("Authorization", `Bearer ${token}`);
    }
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      typeof window !== "undefined"
    ) {
      const requestUrl = error.config?.url ?? "";
      const isLoginRequest = /\/auth\/login(?:[?#]|$)/i.test(requestUrl);
      const hasStoredToken = window.sessionStorage.getItem(AUTH_TOKEN_KEY);

      if (hasStoredToken && !isLoginRequest) {
        window.sessionStorage.removeItem(AUTH_TOKEN_KEY);

        if (window.location.pathname !== "/login") {
          window.location.replace("/login?reason=session-expired");
        }
      }
    }

    return Promise.reject(error);
  },
);

export default api;
