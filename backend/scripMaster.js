import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const INDEX_PATH = process.env.VERCEL
  ? '/tmp/scrip-master-index.json'
  : path.join(__dirname, 'data', 'scrip-master-index.json');
const SEEDED_INDEX_PATH = path.join(__dirname, 'data', 'scrip-master-index.json');
const MASTER_URL = 'https://margincalculator.angelbroking.com/OpenAPI_File/files/OpenAPIScripMaster.json';
const REFRESH_TTL_MS = 24 * 60 * 60 * 1000; // Refresh once every 24h

let bseMap = Object.create(null); // SYMBOL -> '500325'
let nseMap = Object.create(null); // SYMBOL -> { token, exchange: 'NSE', name }
let loadedAt = 0;
let refreshPromise = null;

function loadFromDisk() {
  for (const filePath of [INDEX_PATH, SEEDED_INDEX_PATH]) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (raw && raw.bse && Object.keys(raw.bse).length > 100) {
        bseMap = Object.assign(Object.create(null), raw.bse);
        nseMap = Object.assign(Object.create(null), raw.nse || {});
        loadedAt = Number(raw.updatedAt || 0);
        return true;
      }
    } catch (_) {
      // ignore corrupted file
    }
  }
  return false;
}

// Load synchronously on module import (<15ms for ~15,000 symbols)
loadFromDisk();

export async function refreshScripMaster(force = false) {
  if (!force && loadedAt > 0 && Date.now() - loadedAt < REFRESH_TTL_MS && Object.keys(bseMap).length > 100) {
    return { bseCount: Object.keys(bseMap).length, nseCount: Object.keys(nseMap).length };
  }
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await axios.get(MASTER_URL, { timeout: 20000 });
      const rows = Array.isArray(res.data) ? res.data : [];
      if (rows.length === 0) return { bseCount: Object.keys(bseMap).length, nseCount: Object.keys(nseMap).length };

      const nextBse = Object.create(null);
      const nextNse = Object.create(null);

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const seg = row.exch_seg;
        const tok = String(row.token || '').trim();
        if (!tok) continue;

        if (seg === 'BSE' && /^\d{6}$/.test(tok)) {
          const sym = String(row.symbol || row.name || '').trim().toUpperCase().replace(/[^A-Z0-9&\-]/g, '');
          const nameKey = String(row.name || '').trim().toUpperCase().replace(/[^A-Z0-9&\-]/g, '');
          if (sym && !nextBse[sym]) nextBse[sym] = tok;
          if (nameKey && !nextBse[nameKey]) nextBse[nameKey] = tok;
        } else if (seg === 'NSE' && String(row.symbol || '').endsWith('-EQ')) {
          const cleanSym = String(row.symbol).slice(0, -3).trim().toUpperCase();
          if (cleanSym && !nextNse[cleanSym]) {
            nextNse[cleanSym] = {
              token: tok,
              exchange: 'NSE',
              name: String(row.name || cleanSym).trim()
            };
          }
        }
      }

      if (Object.keys(nextBse).length > 100) {
        bseMap = nextBse;
        nseMap = nextNse;
        loadedAt = Date.now();
        try {
          fs.mkdirSync(path.dirname(INDEX_PATH), { recursive: true });
          fs.writeFileSync(
            INDEX_PATH,
            JSON.stringify({ updatedAt: loadedAt, bse: bseMap, nse: nseMap }),
            'utf8'
          );
        } catch (_) {
          // read-only filesystem on serverless is fine
        }
      }
      return { bseCount: Object.keys(bseMap).length, nseCount: Object.keys(nseMap).length };
    } catch (err) {
      console.warn('[ScripMaster] Refresh failed:', err.message);
      return { bseCount: Object.keys(bseMap).length, nseCount: Object.keys(nseMap).length };
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export function lookupBseScripCode(symbol) {
  const clean = String(symbol || '').trim().toUpperCase().replace(/\.(NS|BO)$/i, '');
  if (!clean) return null;
  if (Object.keys(bseMap).length === 0) {
    // Trigger background refresh without blocking
    refreshScripMaster().catch(() => {});
  }
  return bseMap[clean] || null;
}

export function lookupAngelToken(symbol) {
  const clean = String(symbol || '').trim().toUpperCase().replace(/\.(NS|BO)$/i, '');
  if (!clean) return null;
  if (nseMap[clean]) return nseMap[clean];
  if (bseMap[clean]) {
    return { token: bseMap[clean], exchange: 'BSE', name: clean };
  }
  return null;
}

export function searchScripMaster(query, limit = 8) {
  const q = String(query || '').trim().toUpperCase();
  if (!q || q.length < 2) return [];

  const exact = [];
  const startsWith = [];
  const contains = [];
  const seen = new Set();

  // 1. Search all 2,867 NSE equities first (cleaner symbols & higher liquidity)
  for (const sym of Object.keys(nseMap)) {
    const entry = nseMap[sym];
    const nameUp = String(entry?.name || sym).toUpperCase();
    if (sym === q) {
      exact.push({ symbol: sym, yahooSymbol: `${sym}.NS`, name: entry?.name || sym, exchange: 'NSE', currency: 'INR', currencySymbol: '₹' });
      seen.add(sym);
    } else if (sym.startsWith(q) || nameUp.startsWith(q)) {
      if (startsWith.length < limit * 2) {
        startsWith.push({ symbol: sym, yahooSymbol: `${sym}.NS`, name: entry?.name || sym, exchange: 'NSE', currency: 'INR', currencySymbol: '₹' });
        seen.add(sym);
      }
    } else if (sym.includes(q) || nameUp.includes(q)) {
      if (contains.length < limit) {
        contains.push({ symbol: sym, yahooSymbol: `${sym}.NS`, name: entry?.name || sym, exchange: 'NSE', currency: 'INR', currencySymbol: '₹' });
        seen.add(sym);
      }
    }
  }

  // 2. Search all 12,970 BSE equities for BSE-only & SME companies not on NSE
  if (exact.length + startsWith.length < limit) {
    for (const sym of Object.keys(bseMap)) {
      if (seen.has(sym)) continue;
      if (sym === q) {
        exact.push({ symbol: sym, yahooSymbol: `${sym}.BO`, name: sym, exchange: 'BSE', currency: 'INR', currencySymbol: '₹' });
        seen.add(sym);
      } else if (sym.startsWith(q)) {
        if (startsWith.length < limit * 2) {
          startsWith.push({ symbol: sym, yahooSymbol: `${sym}.BO`, name: sym, exchange: 'BSE', currency: 'INR', currencySymbol: '₹' });
          seen.add(sym);
        }
      } else if (sym.includes(q)) {
        if (contains.length < limit) {
          contains.push({ symbol: sym, yahooSymbol: `${sym}.BO`, name: sym, exchange: 'BSE', currency: 'INR', currencySymbol: '₹' });
          seen.add(sym);
        }
      }
    }
  }

  return [...exact, ...startsWith, ...contains].slice(0, limit);
}

export function getScripMasterStats() {
  return {
    bseCount: Object.keys(bseMap).length,
    nseCount: Object.keys(nseMap).length,
    updatedAt: loadedAt
  };
}

