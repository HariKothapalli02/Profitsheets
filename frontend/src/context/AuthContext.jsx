import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { fetchWatchlist } from '../utils/watchlist';
import { invalidateUserApiCache } from '../utils/apiCache';

const DEFAULT_AUTH_CONTEXT = {
  user: null,
  token: null,
  loading: false,
  sessionExpired: false,
  login: async () => {},
  adminLogin: async () => {},
  register: async () => {},
  requestSignupOtp: async () => {},
  verifySignupOtp: async () => {},
  requestForgotPasswordOtp: async () => {},
  resetForgotPassword: async () => {},
  logout: () => {},
  fetchCurrentUser: async () => {}
};

const AuthContext = createContext(DEFAULT_AUTH_CONTEXT);

function parseJwtPayload(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json);
  } catch (_) {
    return null;
  }
}

function getTokenExpiryMs(token) {
  const payload = parseJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number') return null;
  return payload.exp * 1000;
}

function isTokenExpired(token) {
  const expMs = getTokenExpiryMs(token);
  if (!expMs) return false;
  return Date.now() >= expMs;
}

function isSameOriginApiUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return false;
  if (raw.startsWith('/api/') || raw === '/api') return true;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return raw.startsWith(`${window.location.origin}/api/`);
  }
  return false;
}

function getValidInitialToken() {
  try {
    const raw = localStorage.getItem('ps_token');
    if (!raw || raw === 'undefined' || raw === 'null' || typeof raw !== 'string') {
      if (raw === 'undefined' || raw === 'null') {
        localStorage.removeItem('ps_token');
      }
      return null;
    }
    const trimmed = raw.trim();
    if (trimmed.split('.').length === 3 && !isTokenExpired(trimmed)) {
      return trimmed;
    }
    localStorage.removeItem('ps_token');
    return null;
  } catch (e) {
    return null;
  }
}

function getCachedInitialUser(initialToken) {
  if (!initialToken) return null;
  try {
    const raw = localStorage.getItem('ps_user_cache');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.id ? parsed : null;
  } catch (_) {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(getValidInitialToken);
  const [user, setUser] = useState(() => getCachedInitialUser(getValidInitialToken()));
  const [loading, setLoading] = useState(() => Boolean(getValidInitialToken()) && !getCachedInitialUser(getValidInitialToken()));
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback((expired = false) => {
    localStorage.removeItem('ps_token');
    localStorage.removeItem('ps_user_cache');
    delete axios.defaults.headers.common['Authorization'];
    invalidateUserApiCache();
    axios.post('/api/auth/logout', {}, { withCredentials: true }).catch(() => {});
    setToken(null);
    setUser(null);
    setSessionExpired(Boolean(expired));
  }, []);

  const fetchCurrentUser = useCallback(async () => {
    try {
      const res = await axios.get('/api/auth/me', { withCredentials: true });
      const freshUser = res.data.user;
      setUser(freshUser);
      try {
        if (freshUser) localStorage.setItem('ps_user_cache', JSON.stringify(freshUser));
      } catch (_) {}
      setSessionExpired(false);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        logout(status === 401);
      }
    } finally {
      setLoading(false);
    }
  }, [logout]);

  // Verify user and schedule auto-logout on JWT expiry (never leak token via global axios.defaults)
  useEffect(() => {
    delete axios.defaults.headers.common['Authorization'];
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    if (isTokenExpired(token)) {
      logout(true);
      setLoading(false);
      return;
    }

    fetchCurrentUser();
    fetchWatchlist(token);

    const expMs = getTokenExpiryMs(token);
    if (!expMs) return;
    let timer = null;
    const scheduleExpiry = () => {
      const msLeft = expMs - Date.now();
      if (msLeft <= 0) {
        logout(true);
        return;
      }
      // Clamp to 32-bit signed max (~24.85 days) to avoid immediate setTimeout overflow
      const delay = Math.min(msLeft, 2147483647);
      timer = window.setTimeout(scheduleExpiry, delay);
    };
    scheduleExpiry();
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [token, fetchCurrentUser, logout]);

  // Scoped axios request interceptor (attaches auth ONLY to same-origin /api requests) & 401 listener
  useEffect(() => {
    const reqInterceptorId = axios.interceptors.request.use((config) => {
      if (isSameOriginApiUrl(config.url)) {
        config.withCredentials = true;
        if (!config.headers?.Authorization) {
          const storedToken = localStorage.getItem('ps_token');
          if (storedToken && storedToken !== 'undefined' && storedToken !== 'null' && !isTokenExpired(storedToken)) {
            config.headers = config.headers || {};
            config.headers.Authorization = `Bearer ${storedToken.trim()}`;
          }
        }
      }
      return config;
    });

    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error?.response?.status;
        const url = String(error?.config?.url || '');
        const isPublicAuthCall =
          url.includes('/api/auth/login') ||
          url.includes('/api/admin/login') ||
          url.includes('/api/auth/register') ||
          url.includes('/api/auth/signup/') ||
          url.includes('/api/auth/forgot-password/');

        if (status === 401 && !isPublicAuthCall) {
          window.dispatchEvent(new Event('auth_expired'));
        }
        return Promise.reject(error);
      }
    );

    const handleAuthExpired = () => {
      logout(true);
    };
    window.addEventListener('auth_expired', handleAuthExpired);
    return () => {
      axios.interceptors.request.eject(reqInterceptorId);
      axios.interceptors.response.eject(interceptorId);
      window.removeEventListener('auth_expired', handleAuthExpired);
    };
  }, [logout]);

  const applyAuthSession = (data) => {
    const { token: newToken, user: newUser } = data;
    invalidateUserApiCache();
    localStorage.setItem('ps_token', newToken);
    delete axios.defaults.headers.common['Authorization'];
    setSessionExpired(false);
    setToken(newToken);
    setUser(newUser);
    return data;
  };

  const login = async (identifier, password) => {
    const res = await axios.post('/api/auth/login', { identifier, email: identifier, password });
    return applyAuthSession(res.data);
  };

  const adminLogin = async (identifier, password) => {
    const res = await axios.post('/api/admin/login', { identifier, email: identifier, password });
    return applyAuthSession(res.data);
  };

  const requestSignupOtp = async ({ name, email, mobile, password }) => {
    const res = await axios.post('/api/auth/signup/request-otp', { name, email, mobile, password });
    return res.data;
  };

  const verifySignupOtp = async ({ email, emailOtp, mobileOtp }) => {
    const res = await axios.post('/api/auth/signup/verify', { email, emailOtp, mobileOtp });
    return applyAuthSession(res.data);
  };

  const requestForgotPasswordOtp = async (identifier) => {
    const res = await axios.post('/api/auth/forgot-password/request-otp', { identifier });
    return res.data;
  };

  const resetForgotPassword = async ({ identifier, otp, newPassword }) => {
    const res = await axios.post('/api/auth/forgot-password/reset', { identifier, otp, newPassword });
    return res.data;
  };

  const register = async (name, email, password) => {
    const res = await axios.post('/api/auth/register', { name, email, password });
    return applyAuthSession(res.data);
  };

  const contextValue = useMemo(
    () => ({
      user,
      token,
      loading,
      sessionExpired,
      login,
      adminLogin,
      register,
      requestSignupOtp,
      verifySignupOtp,
      requestForgotPasswordOtp,
      resetForgotPassword,
      logout,
      fetchCurrentUser
    }),
    [user, token, loading, sessionExpired, logout, fetchCurrentUser]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext) || DEFAULT_AUTH_CONTEXT;
}
