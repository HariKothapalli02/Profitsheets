import axios from 'axios';

const responseCache = new Map(); // key -> { data, ts }
const inFlightRequests = new Map(); // key -> Promise
const SESSION_PREFIX = 'ps_api_swr_v3:';

function getCachePolicy(url = '') {
  if (!url || typeof url !== 'string') return { freshMs: 0, swrMs: 0, persist: false };
  if (url.startsWith('/api/auth/') || url.startsWith('/api/admin/')) {
    return { freshMs: 0, swrMs: 0, persist: false };
  }
  if (url.startsWith('/api/config/') || url.startsWith('/api/paper-trading/plans')) {
    return { freshMs: 60 * 1000, swrMs: 5 * 60 * 1000, persist: true };
  }
  if (url.startsWith('/api/stocks/financials') || url.startsWith('/api/stocks/news') || url.startsWith('/api/stocks/candles')) {
    return { freshMs: 90 * 1000, swrMs: 10 * 60 * 1000, persist: true };
  }
  if (url.startsWith('/api/stocks/') || url.startsWith('/api/news')) {
    return { freshMs: 30 * 1000, swrMs: 3 * 60 * 1000, persist: true };
  }
  if (url.startsWith('/api/user/orders') || url.startsWith('/api/user/watchlist') || url.startsWith('/api/paper-trading/')) {
    return { freshMs: 10 * 1000, swrMs: 0, persist: false };
  }
  return { freshMs: 0, swrMs: 0, persist: false };
}

function readCachedEntry(cacheKey, persist) {
  const mem = responseCache.get(cacheKey);
  if (mem) return mem;
  if (!persist || typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_PREFIX + cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.ts === 'number') {
      responseCache.set(cacheKey, parsed);
      return parsed;
    }
  } catch {
    // ignore storage parse/quota issues
  }
  return null;
}

function writeCachedEntry(cacheKey, data, persist) {
  const entry = { data, ts: Date.now() };
  responseCache.set(cacheKey, entry);
  if (persist && typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(entry);
      if (serialized.length < 180000) {
        window.sessionStorage.setItem(SESSION_PREFIX + cacheKey, serialized);
      }
    } catch {
      // ignore storage quota errors
    }
  }
}

export function invalidateUserApiCache() {
  for (const key of responseCache.keys()) {
    if (
      key.includes('/api/user/') ||
      key.includes('/api/config/') ||
      key.includes('/api/news') ||
      key.includes('/api/paper-trading/')
    ) {
      responseCache.delete(key);
    }
  }
  if (typeof window !== 'undefined') {
    try {
      for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(SESSION_PREFIX) && (k.includes('/api/config/') || k.includes('/api/news') || k.includes('/api/paper-trading/'))) {
          window.sessionStorage.removeItem(k);
        }
      }
    } catch {
      // ignore
    }
  }
}

export function prefetchCommonEndpoints() {
  const urls = [
    '/api/stocks/market-pulse',
    '/api/stocks/popular',
    '/api/config/homepage',
    '/api/news/market',
    '/api/config/pricing',
  ];
  urls.forEach((url) => {
    axios.get(url).catch(() => {});
  });
}

let installed = false;
export function installApiFastCache() {
  if (installed) return;
  installed = true;

  const origGet = axios.get.bind(axios);
  const origPost = axios.post.bind(axios);
  const origPatch = axios.patch.bind(axios);
  const origPut = axios.put.bind(axios);
  const origDelete = axios.delete.bind(axios);

  axios.get = function cachedGet(url, config = {}) {
    const policy = config?.skipCache ? { freshMs: 0, swrMs: 0, persist: false } : getCachePolicy(url);
    if (!policy.freshMs) {
      return origGet(url, config);
    }

    const storedToken =
      typeof localStorage !== 'undefined' ? String(localStorage.getItem('ps_token') || '').trim() : '';
    const authDiscriminator =
      config?.headers?.Authorization || axios.defaults.headers.common?.Authorization || storedToken;
    const isPrivate =
      url.startsWith('/api/user/') ||
      url.startsWith('/api/paper-trading/') ||
      url.startsWith('/api/config/kite') ||
      url.startsWith('/api/auth/');
    const cacheKey = `GET:${url}:${config?.params ? JSON.stringify(config.params) : ''}:${isPrivate ? String(authDiscriminator).slice(-16) : ''}`;

    const cached = readCachedEntry(cacheKey, policy.persist);
    const age = cached ? Date.now() - cached.ts : Infinity;

    const triggerFetch = () => {
      if (inFlightRequests.has(cacheKey)) {
        return inFlightRequests.get(cacheKey);
      }
      const reqPromise = origGet(url, config)
        .then((res) => {
          if (res && res.status >= 200 && res.status < 300) {
            writeCachedEntry(cacheKey, res.data, policy.persist);
          }
          return res;
        })
        .catch((err) => {
          const status = err?.response?.status;
          if (status === 400 || status === 404) {
            responseCache.delete(cacheKey);
            if (policy.persist && typeof window !== 'undefined') {
              try { window.sessionStorage.removeItem(SESSION_PREFIX + cacheKey); } catch {}
            }
          }
          throw err;
        })
        .finally(() => {
          inFlightRequests.delete(cacheKey);
        });
      inFlightRequests.set(cacheKey, reqPromise);
      return reqPromise;
    };

    if (cached && age < policy.freshMs) {
      return Promise.resolve({
        data: cached.data,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        fromCache: true,
      });
    }

    if (cached && policy.swrMs > 0 && age < policy.swrMs) {
      // Stale-while-revalidate: return cached immediately & refresh in background
      triggerFetch().catch(() => {});
      return Promise.resolve({
        data: cached.data,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        fromCache: true,
        stale: true,
      });
    }

    return triggerFetch();
  };

  axios.post = function cachedPost(url, data, config = {}) {
    if (!config?.skipCache && url === '/api/stocks/batch' && data && Array.isArray(data.symbols)) {
      const sortedSyms = [...data.symbols].map((s) => String(s).trim().toUpperCase()).sort().join(',');
      const cacheKey = `POST:/api/stocks/batch:${sortedSyms}`;
      const cached = responseCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < 20 * 1000) {
        return Promise.resolve({
          data: cached.data,
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          fromCache: true,
        });
      }
      if (inFlightRequests.has(cacheKey)) {
        return inFlightRequests.get(cacheKey);
      }
      const reqPromise = origPost(url, data, config)
        .then((res) => {
          if (res && res.status >= 200 && res.status < 300) {
            responseCache.set(cacheKey, { data: res.data, ts: Date.now() });
          }
          return res;
        })
        .finally(() => {
          inFlightRequests.delete(cacheKey);
        });
      inFlightRequests.set(cacheKey, reqPromise);
      return reqPromise;
    }

    const resPromise = origPost(url, data, config);
    if (
      typeof url === 'string' &&
      (url.startsWith('/api/user/') ||
        url.startsWith('/api/admin/') ||
        url.startsWith('/api/config/') ||
        url.startsWith('/api/paper-trading/') ||
        url.startsWith('/api/auth/'))
    ) {
      resPromise.then(() => invalidateUserApiCache()).catch(() => {});
    }
    return resPromise;
  };

  axios.patch = function mutatingPatch(url, data, config) {
    const p = origPatch(url, data, config);
    p.then(() => invalidateUserApiCache()).catch(() => {});
    return p;
  };

  axios.put = function mutatingPut(url, data, config) {
    const p = origPut(url, data, config);
    p.then(() => invalidateUserApiCache()).catch(() => {});
    return p;
  };

  axios.delete = function mutatingDelete(url, config) {
    const p = origDelete(url, config);
    p.then(() => invalidateUserApiCache()).catch(() => {});
    return p;
  };
}

