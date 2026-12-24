import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { PublicUser } from "@accesspass/shared";
import { api } from "./api";
import { getItem, removeItem, setItem } from "@/platform/session-store";
import { currentPushEndpoint, disablePush } from "@/platform/push";

type AuthState = {
  ready: boolean;
  user: PublicUser | null;
  login: (email: string, password: string) => Promise<PublicUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<PublicUser | null>(null);

  const refresh = async () => {
    const token = await getItem("accesspass.token");
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const result = await api.me();
      setUser(result.user);
    } catch {
      await removeItem("accesspass.token");
      setUser(null);
    }
  };

  useEffect(() => {
    refresh().finally(() => setReady(true));
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      user,
      refresh,
      login: async (email, password) => {
        const result = await api.login(email, password);
        await setItem("accesspass.token", result.token);
        setUser(result.user);
        return result.user;
      },
      logout: async () => {
        const endpoint = await currentPushEndpoint();
        try {
          await api.logout(endpoint);
        } catch {
          // Session may already be gone; still clear local state.
        }
        await disablePush();
        await removeItem("accesspass.token");
        setUser(null);
      },
    }),
    [ready, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider is missing");
  return value;
}
