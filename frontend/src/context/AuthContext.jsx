import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setCsrfToken } from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      setCsrfToken(res.data.csrfToken);
      return res.data.user;
    } catch {
      setUser(null);
      setCsrfToken('');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    const handleUnauth = () => {
      setUser(null);
      setCsrfToken('');
    };
    window.addEventListener('mcm-unauthenticated', handleUnauth);
    return () => window.removeEventListener('mcm-unauthenticated', handleUnauth);
  }, [refreshUser]);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setUser(res.data.user);
    setCsrfToken(res.data.csrfToken);
    return res.data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await api.post('/auth/register', payload);
    setUser(res.data.user);
    setCsrfToken(res.data.csrfToken);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error during logout
    } finally {
      setUser(null);
      setCsrfToken('');
      showToast('Logged out successfully', 'info');
    }
  }, [showToast]);

  const hasRole = useCallback(
    (...roles) => Boolean(user && roles.includes(user.role)),
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'Admin',
        login,
        register,
        logout,
        refreshUser,
        hasRole
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
