import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../utils/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('medconqi_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('medconqi_token')));

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('medconqi_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.post('/api/user/getUserData');
      if (res.data?.success && res.data?.data) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
        return res.data.data;
      }
    } catch {
      localStorage.removeItem('medconqi_token');
      localStorage.removeItem('medconqi_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
    return null;
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginSession = (token, userData) => {
    localStorage.setItem('medconqi_token', token);
    localStorage.setItem('medconqi_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logoutSession = () => {
    localStorage.removeItem('medconqi_token');
    localStorage.removeItem('medconqi_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        refreshUser,
        loginSession,
        logoutSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
