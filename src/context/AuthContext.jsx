import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authService from '../services/authService';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    try {
      const session = authService.getCurrentSession();
      if (session) {
        setUser(session);
        const isTestMode =
          typeof process !== 'undefined' &&
          process.env &&
          process.env.NODE_ENV === 'test';
        if (!isTestMode) {
          authService
            .refreshMe()
            .then((fresh) => {
              if (mounted && fresh) setUser(fresh);
            })
            .catch(() => {
              // 401 handler clears session via stockpilot:unauthorized event
            });
        }
      }
    } catch (e) {
      console.error('Error recovering session:', e);
    } finally {
      setLoading(false);
    }

    const onUnauthorized = () => {
      if (mounted) setUser(null);
    };
    window.addEventListener('stockpilot:unauthorized', onUnauthorized);
    return () => {
      mounted = false;
      window.removeEventListener('stockpilot:unauthorized', onUnauthorized);
    };
  }, []);

  const login = useCallback(async (email, password, businessId) => {
    const session = await authService.login(email, password, businessId);
    setUser(session);
    return session;
  }, []);

  const register = useCallback(async (userData) => {
    const session = await authService.register(userData);
    setUser(session);
    return session;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (updates) => {
      if (!user) return null;
      const newSession = await authService.updateProfile(updates);
      setUser(newSession);
      return newSession;
    },
    [user]
  );

  const switchBusiness = useCallback(async (businessId) => {
    const nextSession = await authService.switchBusiness(businessId);
    setUser(nextSession);
    return nextSession;
  }, []);

  const value = {
    user,
    role: user?.role || null,
    isAuthenticated: !!user,
    loading,
    login,
    register,
    logout,
    updateProfile,
    switchBusiness
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
