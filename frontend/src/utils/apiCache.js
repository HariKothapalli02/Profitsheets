import axios from 'axios';

const responseCache = new Map(); // key -> { data, ts }
const inFlightRequests = new Map(); // key -> Promise

function getTtlForUrl(url = '') {
  if (!url || typeof url !== 'string') return 0;
  if (url.startsWith('/api/auth/') || url.startsWith('/api/admin/')) return 0;
  if (url.startsWith('/api/config/')) return 45 * 1000;
  if (url.startsWith('/api/stocks/financials') || url.startsWith('/api/stocks/news')) return 60 * 1000;
  if (url.startsWith('/api/stocks/candles')) return 45 * 1000;
  if (url.startsWith('/api/stocks/') || url.startsWith('/api/news/')) return 20 * 1000;
  if (url.startsWith('/api/user/orders') || url.startsWith('/api/user/watchlist')) return 8 * 1000;
  return 0;
}

export function invalidateUserApiCache() {
  for (const key of responseCache.keys()) {
    if (key.includes('/api/user/') || key.includes('/api/config/') || key.includes('/api/news/')) {
      responseCache.delete(key);
    }
  }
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
    const ttl = config?.skipCache ? 0 : getTtlForUrl(url);
    if (!ttl) {
      return origGet(url, config);
    }

    const authHeader = axios.defaults.headers.common?.Authorization || '';
    const cacheKey = `GET:${url}:${config?.params ? JSON.stringify(config.params) : ''}:${url.startsWith('/api/user/') ? authHeader.slice(-12) : ''}`;

    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < ttl) {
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

    const reqPromise = origGet(url, config)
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
  };

  axios.post = function cachedPost(url, data, config = {}) {
    if (url === '/api/stocks/batch' && data && Array.isArray(data.symbols)) {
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
    if (typeof url === 'string' && (url.startsWith('/api/user/') || url.startsWith('/api/admin/') || url.startsWith('/api/config/'))) {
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

