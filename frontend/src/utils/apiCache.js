import axios from 'axios';

const responseCache = new Map(); // key -> { data, ts }
const inFlightRequests = new Map(); // key -> Promise
const STORAGE_PREFIX = 'ps_api_swr_v4:';

function getCachePolicy(url = '') {
  if (!url || typeof url !== 'string') return { freshMs: 0, swrMs: 0, persist: false };
  if (url.startsWith('/api/auth/') || url.startsWith('/api/admin/')) {
    return { freshMs: 0, swrMs: 0, persist: false };
  }
  if (url.startsWith('/api/config/') || url.startsWith('/api/paper-trading/plans')) {
    return { freshMs: 60 * 1000, swrMs: 15 * 60 * 1000, persist: true };
  }
  if (url.startsWith('/api/stocks/financials') || url.startsWith('/api/stocks/news') || url.startsWith('/api/stocks/candles')) {
    return { freshMs: 90 * 1000, swrMs: 20 * 60 * 1000, persist: true };
  }
  if (url.startsWith('/api/stocks/') || url.startsWith('/api/news')) {
    return { freshMs: 30 * 1000, swrMs: 10 * 60 * 1000, persist: true };
  }
  if (url.startsWith('/api/user/orders') || url.startsWith('/api/user/watchlist') || url.startsWith('/api/paper-trading/')) {
    return { freshMs: 12 * 1000, swrMs: 60 * 1000, persist: false };
  }
  return { freshMs: 0, swrMs: 0, persist: false };
}

function readCachedEntry(cacheKey, persist) {
  const mem = responseCache.get(cacheKey);
  if (mem) return mem;
  if (!persist || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + cacheKey);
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

function pruneOldStorageEntries() {
  try {
    const entries = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        try {
          const parsed = JSON.parse(window.localStorage.getItem(k) || '{}');
          entries.push({ k, ts: parsed.ts || 0 });
        } catch {
          entries.push({ k, ts: 0 });
        }
      }
    }
    entries.sort((a, b) => a.ts - b.ts);
    const toRemove = Math.max(5, Math.ceil(entries.length * 0.4));
    for (let i = 0; i < Math.min(toRemove, entries.length); i++) {
      window.localStorage.removeItem(entries[i].k);
    }
  } catch {
    // ignore
  }
}

function writeCachedEntry(cacheKey, data, persist) {
  const entry = { data, ts: Date.now() };
  responseCache.set(cacheKey, entry);
  if (persist && typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(entry);
      if (serialized.length < 180000) {
        try {
          window.localStorage.setItem(STORAGE_PREFIX + cacheKey, serialized);
        } catch {
          pruneOldStorageEntries();
          try {
            window.localStorage.setItem(STORAGE_PREFIX + cacheKey, serialized);
          } catch {
            // still full, skip
          }
        }
      }
    } catch {
      // ignore storage quota errors
    }
  }
}

export function invalidateUserApiCache(mutatedUrl = '') {
  const isConfigOrNewsMutation =
    !mutatedUrl ||
    mutatedUrl.startsWith('/api/admin/') ||
    mutatedUrl.startsWith('/api/config/') ||
    mutatedUrl.startsWith('/api/news');

  for (const key of responseCache.keys()) {
    if (
      key.includes('/api/user/') ||
      key.includes('/api/paper-trading/') ||
      (isConfigOrNewsMutation && (key.includes('/api/config/') || key.includes('/api/news')))
    ) {
      responseCache.delete(key);
    }
  }
  if (isConfigOrNewsMutation && typeof window !== 'undefined') {
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX) && (k.includes('/api/config/') || k.includes('/api/news'))) {
          window.localStorage.removeItem(k);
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

const PS_CODEC_KEY = new TextEncoder().encode('PS_WIRE_MASK_2026_V2');
const utf8Decoder = new TextDecoder('utf-8');

function decodeOpaquePayload(data) {
  if (!data || typeof data !== 'object' || data._ps !== 1 || typeof data.p !== 'string') {
    return data;
  }
  try {
    const bin = atob(data.p);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i) ^ PS_CODEC_KEY[i % PS_CODEC_KEY.length];
    }
    return JSON.parse(utf8Decoder.decode(bytes));
  } catch {
    return data;
  }
}

function isAppApiRequest(url = '') {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('/api/')) return true;
  if (typeof window !== 'undefined') {
    try {
      const parsed = new URL(url, window.location.origin);
      return (
        parsed.pathname.startsWith('/api/') &&
        (parsed.origin === window.location.origin || parsed.hostname.endsWith('.profitsheets.com'))
      );
    } catch {
      return false;
    }
  }
  return false;
}

let installed = false;
export function installApiFastCache() {
  if (installed) return;
  installed = true;

  // Attach client identification + opaque payload codec headers on all ProfitSheets API calls,
  // and transparently decode opaque wire responses before cache or React sees them.
  axios.interceptors.request.use((config) => {
    if (isAppApiRequest(config.url)) {
      config.headers = config.headers || {};
      config.headers['X-PS-Client'] = 'profitsheets-web';
      config.headers['X-PS-Codec'] = '1';
    }
    return config;
  });

  axios.interceptors.response.use(
    (response) => {
      if (response && response.data && response.data._ps === 1) {
        response.data = decodeOpaquePayload(response.data);
      }
      return response;
    },
    (error) => {
      if (error?.response?.data && error.response.data._ps === 1) {
        error.response.data = decodeOpaquePayload(error.response.data);
      }
      return Promise.reject(error);
    }
  );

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
      const sortedSyms = [...new Set(data.symbols.map((s) => String(s).trim().toUpperCase()).filter(Boolean))].sort().join(',');
      if (!sortedSyms) {
        return Promise.resolve({ data: { stocks: [] }, status: 200, statusText: 'OK', headers: {}, config });
      }
      // Route cacheable batch requests via GET /api/stocks/batch so Vercel Edge CDN + localStorage SWR cache both apply
      return axios.get(`/api/stocks/batch?symbols=${encodeURIComponent(sortedSyms)}`, config);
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
      resPromise.then(() => invalidateUserApiCache(url)).catch(() => {});
    }
    return resPromise;
  };

  axios.patch = function mutatingPatch(url, data, config) {
    const p = origPatch(url, data, config);
    p.then(() => invalidateUserApiCache(url)).catch(() => {});
    return p;
  };

  axios.put = function mutatingPut(url, data, config) {
    const p = origPut(url, data, config);
    p.then(() => invalidateUserApiCache(url)).catch(() => {});
    return p;
  };

  axios.delete = function mutatingDelete(url, config) {
    const p = origDelete(url, config);
    p.then(() => invalidateUserApiCache(url)).catch(() => {});
    return p;
  };
}

