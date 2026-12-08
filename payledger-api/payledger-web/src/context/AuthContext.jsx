import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  setAuthExpiredHandler,
  tokenStorage,
} from '../api/axiosClient';
import {
  authApi,
  notificationApi,
  userApi,
  walletApi,
} from '../api/payledgerApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [wallets, setWallets] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [initializing, setInitializing] = useState(true);

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    setWallets([]);
    setUnreadCount(0);
  }, []);

  const refreshWallets = useCallback(async () => {
    const res = await walletApi.list();
    setWallets(res.data || []);
    return res.data || [];
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await notificationApi.unreadCount();
      setUnreadCount(res.data?.unreadCount ?? 0);
    } catch {
      // Ignore transient badge polling errors
    }
  }, []);

  const bootstrapSession = useCallback(async () => {
    const accessToken = tokenStorage.getAccessToken();
    const refreshToken = tokenStorage.getRefreshToken();
    if (!accessToken && !refreshToken) {
      setInitializing(false);
      return;
    }
    try {
      const [profileRes, walletsRes] = await Promise.all([
        userApi.getProfile(),
        walletApi.list(),
      ]);
      setUser(profileRes.data);
      setWallets(walletsRes.data || []);
      await refreshUnreadCount();
    } catch {
      clearSession();
    } finally {
      setInitializing(false);
    }
  }, [clearSession, refreshUnreadCount]);

  useEffect(() => {
    setAuthExpiredHandler(clearSession);
    bootstrapSession();
    return () => setAuthExpiredHandler(null);
  }, [bootstrapSession, clearSession]);

  const applyAuthResponse = useCallback(
    async (authPayload) => {
      tokenStorage.setTokens(
        authPayload.accessToken,
        authPayload.refreshToken
      );
      setUser(authPayload.user);
      if (authPayload.wallet) {
        setWallets([authPayload.wallet]);
      }
      await Promise.all([refreshWallets(), refreshUnreadCount()]);
    },
    [refreshUnreadCount, refreshWallets]
  );

  const login = useCallback(
    async (identifier, password) => {
      const res = await authApi.login({ identifier, password });
      await applyAuthResponse(res.data);
      return res;
    },
    [applyAuthResponse]
  );

  const verifyEmail = useCallback(
    async (email, code) => {
      const res = await authApi.verifyEmail({ email, code });
      await applyAuthResponse(res.data);
      return res;
    },
    [applyAuthResponse]
  );

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // Clear local session regardless of server response
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const logoutAll = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = {
    user,
    setUser,
    wallets,
    setWallets,
    unreadCount,
    setUnreadCount,
    initializing,
    isAuthenticated: Boolean(user),
    login,
    verifyEmail,
    logout,
    logoutAll,
    clearSession,
    refreshWallets,
    refreshUnreadCount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
