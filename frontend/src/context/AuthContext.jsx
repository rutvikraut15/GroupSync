import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'groupsync_token';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
    if (!activeToken) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const response = await authAPI.me();
      setUser(response.data.data);
      return response.data.data;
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
    window.addEventListener('groupsync:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('groupsync:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const persistToken = (newToken) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    sessionStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
  };

  const login = async (credentials) => {
    const response = await authAPI.login(credentials);
    const { token: newToken, user: loggedInUser } = response.data.data;
    persistToken(newToken);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const register = async (payload) => {
    const response = await authAPI.register(payload);
    const { token: newToken, user: newUser } = response.data.data;
    persistToken(newToken);
    setUser(newUser);
    return newUser;
  };

  const logout = () => {
    clearSession();
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(user && token),
    isAdmin: user?.role === 'ADMIN',
    isStudent: user?.role === 'STUDENT',
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
