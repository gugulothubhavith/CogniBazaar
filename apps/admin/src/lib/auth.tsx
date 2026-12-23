import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ApiError,
  SESSION_EXPIRED_EVENT,
  api,
  endSession,
  hasSession,
  setRefreshToken,
  setToken,
} from "./api";
import type { AdminUser } from "./types";

type AuthState = {
  user: AdminUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore session on mount from a persisted access token.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // The refresh cookie alone is enough to restore the session, and this code
      // cannot read it — so ask the server instead of guessing. `api.me()` will
      // transparently mint a new access token from the cookie when the stored
      // one has expired; a browser left open past the 15-minute TTL therefore
      // comes back signed in rather than signed out.
      //
      // `hasSession()` skips the round-trip for a browser that has never signed
      // in, without requiring an access token to still be present.
      if (!hasSession()) {
        setLoading(false);
        return;
      }
      try {
        const me = await api.me();
        if (!cancelled) setUser(me.role === "admin" ? me : null);
        if (me.role !== "admin") endSession();
      } catch {
        endSession();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // A 401 that survives a refresh attempt ends the session. Clearing `user` here
  // is what actually returns the app to the sign-in screen — previously the
  // token was dropped but `user` stayed set, so the admin looked signed in while
  // every panel failed with "Missing bearer token".
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    if (res.user.role !== "admin") {
      throw new ApiError(403, "This account is not an administrator.");
    }
    setToken(res.accessToken);
    // Without the refresh token the session died silently after 15 minutes.
    setRefreshToken(res.refreshToken ?? null);
    setUser(res.user);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setRefreshToken(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
