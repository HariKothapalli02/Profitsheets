import axios from 'axios';

const STORAGE_KEY = 'profitsheets_watchlist';
const DEFAULT_WATCHLIST = [];

/**
 * Validates whether a token string is formatted like a genuine JWT
 * (three dot-separated base64 segments) and is not 'null'/'undefined'.
 */
export function isValidAuthToken(token) {
  if (!token || typeof token !== 'string') return false;
  const trimmed = token.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null' || trimmed.length < 20) {
    return false;
  }
  return trimmed.split('.').length === 3;
}

function getUserIdFromToken(token) {
  try {
    const activeToken = token || (typeof localStorage !== 'undefined' ? localStorage.getItem('ps_token') : null);
    if (!isValidAuthToken(activeToken)) return null;
    const base64 = activeToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    return payload?.id || payload?.email || null;
  } catch (_) {
    return null;
  }
}

function getScopedStorageKey(userIdOrToken) {
  const uid =
    userIdOrToken && !String(userIdOrToken).includes('.')
      ? userIdOrToken
      : getUserIdFromToken(userIdOrToken);
  return uid ? `${STORAGE_KEY}_${String(uid).trim()}` : `${STORAGE_KEY}_guest`;
}

/**
 * Handles 401/403 session expiration silently without breaking UI.
 */
function handleAuthExpiry(e) {
  if (e?.response?.status === 401 || e?.response?.status === 403) {
    try {
      localStorage.removeItem('ps_token');
      delete axios.defaults.headers.common['Authorization'];
      window.dispatchEvent(new CustomEvent('auth_expired'));
    } catch (_) {}
  }
}

export function getStoredWatchlist(userIdOrToken) {
  try {
    const key = getScopedStorageKey(userIdOrToken);
    const raw = localStorage.getItem(key);
    if (!raw) return DEFAULT_WATCHLIST;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_WATCHLIST;
  } catch (e) {
    return DEFAULT_WATCHLIST;
  }
}

export async function fetchWatchlist(token) {
  const key = getScopedStorageKey(token);
  let list = getStoredWatchlist(token);

  // When authenticated, server watchlist is the authoritative source for this profile
  if (isValidAuthToken(token)) {
    try {
      const res = await axios.get('/api/user/watchlist', {
        headers: { Authorization: `Bearer ${token.trim()}` }
      });
      if (res.data?.watchlist && Array.isArray(res.data.watchlist)) {
        const nextList = res.data.watchlist.map((s) => String(s).trim().toUpperCase()).filter(Boolean);
        const changed = JSON.stringify(list) !== JSON.stringify(nextList);
        list = nextList;
        localStorage.setItem(key, JSON.stringify(list));
        if (changed) {
          window.dispatchEvent(new CustomEvent('watchlist_updated', { detail: { list } }));
        }
      }
    } catch (e) {
      handleAuthExpiry(e);
      if (e.response?.status !== 401 && e.response?.status !== 403) {
        console.warn('Could not sync remote watchlist:', e.message);
      }
    }
  }
  return list;
}

export async function addWatchlistSymbol(symbol, token) {
  if (!symbol) return getStoredWatchlist(token);
  const key = getScopedStorageKey(token);
  const clean = symbol.trim().toUpperCase();
  const current = getStoredWatchlist(token);
  let updated = current;
  if (!current.includes(clean)) {
    updated = [clean, ...current];
    localStorage.setItem(key, JSON.stringify(updated));
  }

  if (isValidAuthToken(token)) {
    try {
      const res = await axios.post(
        '/api/user/watchlist',
        { symbol: clean },
        { headers: { Authorization: `Bearer ${token.trim()}` } }
      );
      if (Array.isArray(res.data?.watchlist)) {
        updated = res.data.watchlist;
        localStorage.setItem(key, JSON.stringify(updated));
      }
    } catch (e) {
      handleAuthExpiry(e);
      if (e.response?.status !== 401 && e.response?.status !== 403) {
        console.warn('Failed to sync added symbol to server:', e.message);
      }
    }
  }

  window.dispatchEvent(new CustomEvent('watchlist_updated', { detail: { symbol: clean, action: 'add', list: updated } }));
  return updated;
}

export async function removeWatchlistSymbol(symbol, token) {
  if (!symbol) return getStoredWatchlist(token);
  const key = getScopedStorageKey(token);
  const clean = symbol.trim().toUpperCase();
  const current = getStoredWatchlist(token);
  let updated = current.filter((s) => s !== clean);
  localStorage.setItem(key, JSON.stringify(updated));

  if (isValidAuthToken(token)) {
    try {
      const res = await axios.delete(`/api/user/watchlist/${encodeURIComponent(clean)}`, {
        headers: { Authorization: `Bearer ${token.trim()}` }
      });
      if (Array.isArray(res.data?.watchlist)) {
        updated = res.data.watchlist;
        localStorage.setItem(key, JSON.stringify(updated));
      }
    } catch (e) {
      handleAuthExpiry(e);
      if (e.response?.status !== 401 && e.response?.status !== 403) {
        console.warn('Failed to sync removed symbol to server:', e.message);
      }
    }
  }

  window.dispatchEvent(new CustomEvent('watchlist_updated', { detail: { symbol: clean, action: 'remove', list: updated } }));
  return updated;
}

export function isSymbolInWatchlist(symbol, userIdOrToken) {
  if (!symbol) return false;
  const clean = symbol.trim().toUpperCase();
  return getStoredWatchlist(userIdOrToken).includes(clean);
}
