import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('opspilot_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('opspilot_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('opspilot_token')));

  const clearSession = useCallback(() => {
    localStorage.removeItem('opspilot_token');
    localStorage.removeItem('opspilot_user');
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((nextUser, nextToken) => {
    localStorage.setItem('opspilot_token', nextToken);
    localStorage.setItem('opspilot_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem('opspilot_token')) {
      setLoading(false);
      return null;
    }
    try {
      const me = await authService.me();
      setUser(me);
      localStorage.setItem('opspilot_user', JSON.stringify(me));
      return me;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('opspilot:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('opspilot:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const result = await authService.login(credentials);
      persistSession(result.user, result.token);
      return result.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload) => {
      const result = await authService.register(payload);
      persistSession(result.user, result.token);
      return result.user;
    },
    [persistSession]
  );

  const logout = useCallback(async () => {
    try {
      if (token) await authService.logout();
    } catch {
      // ignore network failure during sign-out
    } finally {
      clearSession();
    }
  }, [token, clearSession]);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
    localStorage.setItem('opspilot_user', JSON.stringify(nextUser));
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'Admin',
      isEngineer: user?.role === 'Engineer',
      isViewer: user?.role === 'Viewer',
      canWrite: user?.role === 'Admin' || user?.role === 'Engineer',
      login,
      register,
      logout,
      refreshUser,
      updateUser,
    }),
    [user, token, loading, login, register, logout, refreshUser, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside an AuthProvider.');
  return ctx;
};
