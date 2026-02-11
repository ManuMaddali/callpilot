import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { ApiError, useApi } from "./useApi";

export type User = {
  id: number;
  email: string;
  name?: string | null;
  role: string;
};

export type Business = {
  id: number;
  name: string;
  category: string;
  onboarding_complete: boolean;
};

type SignupPayload = {
  email: string;
  password: string;
  name?: string;
  business_name: string;
  business_category: string;
};

type AuthResponse = {
  access_token: string;
  user: User;
  business: Business;
};

type MeResponse = {
  user: User;
  business: Business;
};

type AuthContextValue = {
  token: string | null;
  user: User | null;
  business: Business | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signup: (payload: SignupPayload) => Promise<AuthResponse>;
  login: (email: string, password: string) => Promise<AuthResponse>;
  acceptInvite: (payload: { token: string; password: string; name?: string }) => Promise<AuthResponse>;
  logout: () => void;
  refresh: () => Promise<void>;
};

const TOKEN_KEY = "lag_token";
const BUSINESS_KEY = "lag_business";
const USER_KEY = "lag_user";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function parseStoredValue<T>(value: string | null): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const persistAuthPayload = useCallback((payload: AuthResponse) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TOKEN_KEY, payload.access_token);
      window.localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
      window.localStorage.setItem(BUSINESS_KEY, JSON.stringify(payload.business));
    }
    setToken(payload.access_token);
    setUser(payload.user);
    setBusiness(payload.business);
  }, []);

  const persistProfile = useCallback((profile: MeResponse) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(USER_KEY, JSON.stringify(profile.user));
      window.localStorage.setItem(BUSINESS_KEY, JSON.stringify(profile.business));
    }
    setUser(profile.user);
    setBusiness(profile.business);
  }, []);

  const logout = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(BUSINESS_KEY);
      window.localStorage.removeItem(USER_KEY);
    }
    setToken(null);
    setBusiness(null);
    setUser(null);
  }, []);

  const fetchCurrentUser = useCallback(async () => {
    try {
      const response = await api.get<MeResponse>("/me");
      persistProfile(response);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        return;
      }
      throw err;
    }
  }, [api, logout, persistProfile]);

  const hydrateFromStorage = useCallback(() => {
    if (typeof window === "undefined") {
      return null;
    }
    const storedToken = window.localStorage.getItem(TOKEN_KEY);
    const storedUser = parseStoredValue<User>(window.localStorage.getItem(USER_KEY));
    const storedBusiness = parseStoredValue<Business>(window.localStorage.getItem(BUSINESS_KEY));
    setToken(storedToken);
    setUser(storedUser);
    setBusiness(storedBusiness);
    return storedToken;
  }, []);

  useEffect(() => {
    const storedToken = hydrateFromStorage();
    if (!storedToken) {
      setIsLoading(false);
      return;
    }
    fetchCurrentUser()
      .catch(() => {
        // swallow fetch errors here; individual calls can surface them
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [fetchCurrentUser, hydrateFromStorage]);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api.post<AuthResponse>("/auth/login", { email, password });
      persistAuthPayload(response);
      return response;
    },
    [api, persistAuthPayload]
  );

  const signup = useCallback(
    async (payload: SignupPayload) => {
      const response = await api.post<AuthResponse>("/auth/signup", payload);
      persistAuthPayload(response);
      return response;
    },
    [api, persistAuthPayload]
  );

  const acceptInvite = useCallback(
    async (payload: { token: string; password: string; name?: string }) => {
      const response = await api.post<AuthResponse>("/auth/invite/accept", payload);
      persistAuthPayload(response);
      return response;
    },
    [api, persistAuthPayload]
  );

  const refresh = useCallback(async () => {
    await fetchCurrentUser();
  }, [fetchCurrentUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      business,
      isAuthenticated: Boolean(token),
      isLoading,
      signup,
      login,
      acceptInvite,
      logout,
      refresh,
    }),
    [token, user, business, isLoading, signup, login, acceptInvite, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}