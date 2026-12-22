import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import api, { AUTH_SESSION_HINT_KEY, AUTH_TOKEN_KEY, getAccessTokenExpirationMs, renewAccessToken } from "@/lib/api";
import type {
  AuthUser,
  UserProfileResponse,
} from "@/modules/auth/types/auth.types";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionError: boolean;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  retrySession: () => void;
}

interface AuthProviderProps {
  children: ReactNode;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: AuthProviderProps) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [tokenRevision, setTokenRevision] = useState(0);

  const logout = useCallback(() => {
    void api.post("/auth/logout").catch(() => undefined);
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    window.localStorage.removeItem(AUTH_SESSION_HINT_KEY);
    setUser(null);
    setSessionError(false);

    if (router.pathname !== "/login") {
      void router.replace("/login");
    }
  }, [router]);

  const setSession = useCallback(
    (token: string, authenticatedUser: AuthUser) => {
      window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
      window.localStorage.setItem(AUTH_SESSION_HINT_KEY, "1");
      setUser(authenticatedUser);
      setSessionError(false);
      setIsLoading(false);
    },
    [],
  );

  const refreshProfile = useCallback(async () => {
    const response = await api.get<UserProfileResponse>("/users/me");
    const profile = response.data.data;

    setUser({
      id: profile.id,
      name: profile.name,
      email: profile.email,
      roles: profile.roles,
    });
  }, []);

  const retrySession = useCallback(() => {
    setIsLoading(true);
    setSessionError(false);
    setRetryCount((count) => count + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession(): Promise<void> {
      setIsLoading(true);
      setSessionError(false);

      if (
        router.pathname === "/login" &&
        !window.sessionStorage.getItem(AUTH_TOKEN_KEY)
      ) {
        setIsLoading(false);
        return;
      }

      try {
        const storedAccessToken = window.sessionStorage.getItem(AUTH_TOKEN_KEY);
        if (storedAccessToken) {
          window.localStorage.setItem(AUTH_SESSION_HINT_KEY, "1");
        } else {
          if (!window.localStorage.getItem(AUTH_SESSION_HINT_KEY)) {
            setUser(null);
            return;
          }
          await renewAccessToken();
        }

        const response = await api.get<UserProfileResponse>("/users/me");
        if (cancelled) return;

        const profile = response.data.data;
        setUser({
          id: profile.id,
          name: profile.name,
          email: profile.email,
          roles: profile.roles,
        });
      } catch (error: unknown) {
        if (cancelled) return;

        const responseStatus = axios.isAxiosError(error) ? error.response?.status : undefined;
        if (responseStatus !== undefined && responseStatus >= 400 && responseStatus < 500) {
          window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
          window.localStorage.removeItem(AUTH_SESSION_HINT_KEY);
          setUser(null);
          setSessionError(false);
        } else if (axios.isAxiosError(error) && !error.response) {
          setSessionError(true);
        } else {
          setUser(null);
          setSessionError(false);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, [retryCount, router.pathname]);

  useEffect(() => {
    if (!user) return;

    let active = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const clearSession = (): void => {
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
      window.localStorage.removeItem(AUTH_SESSION_HINT_KEY);
      setUser(null);
      setSessionError(false);
      if (router.pathname !== "/login") {
        void router.replace("/login?reason=session-expired");
      }
    };

    const scheduleRefresh = (delay: number): void => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        void refreshToken();
      }, Math.max(0, delay));
    };

    const refreshToken = async (): Promise<void> => {
      if (!active) return;
      try {
        await renewAccessToken();
        if (!active) return;
        setSessionError(false);
        setTokenRevision((revision) => revision + 1);
      } catch (error: unknown) {
        if (!active) return;
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        if (status !== undefined && status >= 400 && status < 500) {
          clearSession();
          return;
        }

        const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY);
        const expiresAt = token ? getAccessTokenExpirationMs(token) : null;
        if (expiresAt !== null && expiresAt <= Date.now()) {
          setSessionError(true);
        }
        scheduleRefresh(15_000);
      }
    };

    const checkAndSchedule = (): void => {
      const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY);
      const expiresAt = token ? getAccessTokenExpirationMs(token) : null;
      if (expiresAt === null) {
        scheduleRefresh(15_000);
        return;
      }
      const refreshIn = expiresAt - Date.now() - 5 * 60_000;
      if (refreshIn <= 0) {
        void refreshToken();
      } else {
        scheduleRefresh(refreshIn);
      }
    };

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === "visible") checkAndSchedule();
    };

    checkAndSchedule();
    window.addEventListener("focus", checkAndSchedule);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener("focus", checkAndSchedule);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user, tokenRevision, router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      sessionError,
      setSession,
      logout,
      refreshProfile,
      retrySession,
    }),
    [user, isLoading, sessionError, setSession, logout, refreshProfile, retrySession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider.");
  }
  return context;
}
