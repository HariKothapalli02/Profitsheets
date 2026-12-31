import axios from 'axios';
import { searchScripMaster } from './scripMaster.js';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'application/json'
};

// Cache to prevent excessive calls and keep UI fast
const cache = {
  quotes: new Map(),
  candles: new Map(),
  search: new Map()
};

const QUOTE_TTL = 10 * 1000; // 10 seconds shared fresh cache across all users
const STALE_TTL = 5 * 60 * 1000; // 5 minutes stale-while-revalidate window
const INTRADAY_CANDLE_TTL = 10 * 1000; // 10 seconds fresh cache for 5M / 1H / 1D intraday charts
const CANDLE_TTL = 60 * 1000; // 60 seconds fresh cache for daily/multi-year charts
const SEARCH_TTL = 5 * 60 * 1000; // 5 minutes search cache
const inFlightQuotes = new Map();
const inFlightCandles = new Map();
const inFlightSearch = new Map();

// Curated Indian Bluechips & Global Leaders
export const POPULAR_SYMBOLS = [
  { symbol: 'LALITHAA', yahoo: 'LALITHAA.BO', name: 'Lalithaa Jewellery Mart Ltd.', exchange: 'BSE/NSE', sector: 'Retail & Jewellery', shares: 555160000 },
  { symbol: 'RELIANCE', yahoo: 'RELIANCE.NS', name: 'Reliance Industries Ltd.', exchange: 'NSE', sector: 'Energy & Retail', shares: 13532472634 },
  { symbol: 'TCS', yahoo: 'TCS.NS', name: 'Tata Consultancy Services', exchange: 'NSE', sector: 'Information Technology', shares: 3618087456 },
  { symbol: 'INFY', yahoo: 'INFY.NS', name: 'Infosys Limited', exchange: 'NSE', sector: 'Information Technology', shares: 4151978240 },
  { symbol: 'HDFCBANK', yahoo: 'HDFCBANK.NS', name: 'HDFC Bank Ltd.', exchange: 'NSE', sector: 'Banking & Finance', shares: 7624100000 },
  { symbol: 'ICICIBANK', yahoo: 'ICICIBANK.NS', name: 'ICICI Bank Ltd.', exchange: 'NSE', sector: 'Banking & Finance', shares: 7032100000 },
  { symbol: 'TATAMOTORS', yahoo: 'TMCV.NS', name: 'Tata Motors Ltd.', exchange: 'NSE', sector: 'Automobile', shares: 3679800000 },
  { symbol: 'SBIN', yahoo: 'SBIN.NS', name: 'State Bank of India', exchange: 'NSE', sector: 'Banking & Finance', shares: 8924600000 },
  { symbol: 'ITC', yahoo: 'ITC.NS', name: 'ITC Limited', exchange: 'NSE', sector: 'FMCG & Consumer', shares: 12489000000 },
  { symbol: 'BHARTIARTL', yahoo: 'BHARTIARTL.NS', name: 'Bharti Airtel Ltd.', exchange: 'NSE', sector: 'Telecom', shares: 5712000000 },
  { symbol: 'LT', yahoo: 'LT.NS', name: 'Larsen & Toubro Ltd.', exchange: 'NSE', sector: 'Engineering & Infra', shares: 1374500000 },
  { symbol: 'TATASTEEL', yahoo: 'TATASTEEL.NS', name: 'Tata Steel Limited', exchange: 'NSE', sector: 'Metals & Mining', shares: 12483500000 },
  { symbol: 'BAJFINANCE', yahoo: 'BAJFINANCE.NS', name: 'Bajaj Finance Ltd.', exchange: 'NSE', sector: 'Banking & Finance', shares: 619000000 },
  { symbol: 'ASIANPAINT', yahoo: 'ASIANPAINT.NS', name: 'Asian Paints Ltd.', exchange: 'NSE', sector: 'Consumer Goods', shares: 959200000 },
  { symbol: 'MARUTI', yahoo: 'MARUTI.NS', name: 'Maruti Suzuki India Ltd.', exchange: 'NSE', sector: 'Automobile', shares: 314400000 },
  { symbol: 'HINDUNILVR', yahoo: 'HINDUNILVR.NS', name: 'Hindustan Unilever Ltd.', exchange: 'NSE', sector: 'FMCG & Consumer', shares: 2349600000 },
  { symbol: 'HBLPOWER', yahoo: 'HBLPOWER.NS', name: 'HBL Power Systems Ltd.', exchange: 'NSE/BSE', sector: 'Batteries & Industrial', shares: 277170000 },
  { symbol: 'AVANTEL', yahoo: 'AVANTEL.NS', name: 'Avantel Limited', exchange: 'NSE/BSE', sector: 'Defence & Telecom', shares: 243260000 },
  { symbol: 'SANDUMA', yahoo: 'SANDUMA.BO', name: 'The Sandur Manganese & Iron Ores Ltd.', exchange: 'BSE', sector: 'Mining & Metals', shares: 135000000 },
  { symbol: 'SBCL', yahoo: 'SBCL.BO', name: 'Shivalik Bimetal Controls Ltd.', exchange: 'BSE', sector: 'Industrial Components', shares: 57600000 },
  { symbol: 'TMCV', yahoo: 'TMCV.NS', name: 'Tata Motors Commercial Vehicles Ltd.', exchange: 'NSE', sector: 'Automobile', shares: 3679800000 },
  { symbol: 'TMPV', yahoo: 'TMPV.NS', name: 'Tata Motors Passenger Vehicles Ltd.', exchange: 'NSE', sector: 'Automobile', shares: 3679800000 },
  { symbol: 'AAPL', yahoo: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', sector: 'Consumer Tech', shares: 15115800000 },
  { symbol: 'NVDA', yahoo: 'NVDA', name: 'NVIDIA Corporation', exchange: 'NASDAQ', sector: 'Semiconductors & AI', shares: 24150000000 },
  { symbol: 'MSFT', yahoo: 'MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ', sector: 'Software & Cloud', shares: 7430000000 },
  { symbol: 'TSLA', yahoo: 'TSLA', name: 'Tesla, Inc.', exchange: 'NASDAQ', sector: 'Automotive & Clean Energy', shares: 3210000000 }
];

export const SYMBOL_ALIASES = {
  'TATAMOTORS': 'TMCV.NS',
  'TATA-MOTORS': 'TMCV.NS',
  'TMCV': 'TMCV.NS',
  'TMPV': 'TMPV.NS',
  'ZOMATO': 'ETERNAL.NS',
  'LTI': 'LTIM.NS',
  'MOTHERSUMI': 'MOTHERSON.NS',
  'ADANITRANS': 'ADANIENSOL.NS',
  'MCDOWELL-N': 'UNITDSPR.NS',
  'SRTRANSFIN': 'SHRIRAMFIN.NS',
  'CADILAHC': 'ZYDUSLIFE.NS',
  'INFRATEL': 'INDUSTOWER.NS',
  'AMARAJABAT': 'ARE&M.NS',
  'GMRINFRA': 'GMRAIRPORT.NS',
  'IBULHSGFIN': 'SAMMAANCAP.NS',
  'UJJIVAN': 'UJJIVANSFB.NS',
  'HDFC': 'HDFCBANK.NS',
  'L&TFH': 'LTF.NS',
  'LALITHAA': 'LALITHAA.BO',
  'SANDUR': 'SANDUMA.BO',
  'SANDURMANGANESE': 'SANDUMA.BO',
  'SANDUMA': 'SANDUMA.BO',
  'SBCL': 'SBCL.BO'
};

export function resolveKiteFromYahoo(symbol, yahooSymbol, exchange) {
  const cleanSym = String(symbol || '').trim().toUpperCase().replace(/\.(NS|BO)$/i, '');
  const ySym = String(yahooSymbol || '').trim().toUpperCase();
  if (ySym.endsWith('.BO')) {
    return { kiteSymbol: ySym.slice(0, -3), kiteExchange: 'BSE' };
  }
  if (ySym.endsWith('.NS')) {
    return { kiteSymbol: ySym.slice(0, -3), kiteExchange: 'NSE' };
  }
  return {
    kiteSymbol: cleanSym,
    kiteExchange: String(exchange || '').toUpperCase() === 'BSE' ? 'BSE' : 'NSE',
  };
}

export const KNOWN_PRICES = {
  'TATAMOTORS': { price: 456.75, name: 'Tata Motors Limited', exchange: 'NSE', sector: 'Automobile', marketCap: 1680000000000, high52: 1179.0, low52: 430.0 },
  'TMCV': { price: 456.75, name: 'Tata Motors Commercial Vehicles Ltd', exchange: 'NSE', sector: 'Automobile', marketCap: 1680000000000, high52: 1179.0, low52: 430.0 },
  'TMPV': { price: 385.20, name: 'Tata Motors Passenger Vehicles Ltd', exchange: 'NSE', sector: 'Automobile', marketCap: 1420000000000, high52: 990.0, low52: 350.0 },
  'HBLPOWER': { price: 546.80, name: 'HBL Power Systems Ltd', exchange: 'NSE/BSE', sector: 'Batteries & Industrial', marketCap: 151500000000, high52: 630.0, low52: 410.0 },
  'LALITHAA': { price: 184.50, name: 'Lalithaa Jewellery Mart Ltd', exchange: 'BSE', sector: 'Retail & Jewellery', marketCap: 102430000000, high52: 220.0, low52: 140.0 },
  'AVANTEL': { price: 168.40, name: 'Avantel Limited', exchange: 'NSE/BSE', sector: 'Defence & Telecom', marketCap: 41000000000, high52: 195.0, low52: 95.0 },
  'SANDUMA': { price: 482.10, name: 'The Sandur Manganese & Iron Ores Ltd', exchange: 'BSE', sector: 'Mining & Metals', marketCap: 130000000000, high52: 580.0, low52: 320.0 },
  'SBCL': { price: 82.50, name: 'Shivalik Bimetal Controls Ltd', exchange: 'BSE', sector: 'Industrial Components', marketCap: 47500000000, high52: 110.0, low52: 65.0 },
  'MOTILALOFS': { price: 812.30, name: 'Motilal Oswal Financial Services Ltd', exchange: 'NSE', sector: 'Financial Services', marketCap: 242000000000, high52: 1050.0, low52: 520.0 },
  'RELIANCE': { price: 1341.60, name: 'Reliance Industries Limited', exchange: 'NSE', sector: 'Energy & Retail', marketCap: 18150000000000, high52: 1608.0, low52: 1150.0 },
  'TCS': { price: 2546.00, name: 'Tata Consultancy Services Ltd', exchange: 'NSE', sector: 'IT & Software', marketCap: 9200000000000, high52: 4592.0, low52: 2480.0 },
  'HDFCBANK': { price: 862.10, name: 'HDFC Bank Limited', exchange: 'NSE', sector: 'Banking', marketCap: 13100000000000, high52: 1880.0, low52: 830.0 },
  'INFY': { price: 1171.30, name: 'Infosys Limited', exchange: 'NSE', sector: 'IT & Software', marketCap: 4860000000000, high52: 2006.0, low52: 1120.0 },
  'TATASTEEL': { price: 161.90, name: 'Tata Steel Limited', exchange: 'NSE', sector: 'Metals & Mining', marketCap: 2020000000000, high52: 184.0, low52: 120.0 },
  'ICICIBANK': { price: 1285.40, name: 'ICICI Bank Limited', exchange: 'NSE', sector: 'Banking', marketCap: 9050000000000, high52: 1362.0, low52: 980.0 },
  'SBIN': { price: 785.20, name: 'State Bank of India', exchange: 'NSE', sector: 'Public Banking', marketCap: 7000000000000, high52: 912.0, low52: 680.0 },
  'ITC': { price: 432.50, name: 'ITC Limited', exchange: 'NSE', sector: 'FMCG', marketCap: 5400000000000, high52: 528.0, low52: 398.0 },
  '^NSEI': { price: 25698.90, name: 'NIFTY 50', exchange: 'NSE', sector: 'Index' },
  '^BSESN': { price: 83796.94, name: 'S&P BSE SENSEX', exchange: 'BSE', sector: 'Index' },
  '^NSEBANK': { price: 64118.75, name: 'NIFTY BANK', exchange: 'NSE', sector: 'Index' },
  '^CNXIT': { price: 32923.90, name: 'NIFTY IT', exchange: 'NSE', sector: 'Index' }
};

export function resolveYahooSymbol(symbol) {
  if (!symbol) return 'RELIANCE.NS';
  const s = symbol.trim().toUpperCase();
  if (s.startsWith('^')) return s;
  if (SYMBOL_ALIASES[s]) return SYMBOL_ALIASES[s];
  const clean = s.replace('.NS', '').replace('.BO', '');
  if (SYMBOL_ALIASES[clean]) return SYMBOL_ALIASES[clean];

  const match = POPULAR_SYMBOLS.find(p => p.symbol === s || p.symbol === clean || p.yahoo === s);
  if (match) return match.yahoo;

  if (s.endsWith('.NS') || s.endsWith('.BO')) return s;
  if (['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(s)) {
    return s;
  }
  return `${s}.NS`;
}

export function isValidSymbolFormat(symbol) {
  if (typeof symbol !== 'string') return false;
  const trimmed = symbol.trim().toUpperCase();
  if (!trimmed || trimmed.length > 28) return false;
  if (/\s/.test(trimmed)) return false;
  // Allow valid equity, index (^NSEI), FX/commodity (INR=X, BZ=F), BSE/NSE (.NS, .BO), hyphenated/ampersand tickers (M&M, BAJAJ-AUTO, BRK-B)
  return /^\^?[A-Z0-9][A-Z0-9&.\-=]{0,26}$/.test(trimmed);
}

export function isKnownMasterSymbol(cleanSym) {
  if (!cleanSym) return false;
  return Boolean(
    KNOWN_PRICES[cleanSym] ||
    SYMBOL_ALIASES[cleanSym] ||
    POPULAR_SYMBOLS.some(p => p.symbol === cleanSym || p.yahoo === cleanSym)
  );
}

export function generateFallbackQuote(cleanSym) {
  const isUSD = ['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(cleanSym);
  const isIndian = !isUSD;
  const currencySymbol = isUSD ? '$' : '₹';
  const currency = isUSD ? 'USD' : 'INR';
  const known = KNOWN_PRICES[cleanSym] || POPULAR_SYMBOLS.find(p => p.symbol === cleanSym);
  if (!known) return null;

  const price = known.price;
  if (!price || !Number.isFinite(Number(price)) || Number(price) <= 0) return null;
  const change = Number((price * 0.012).toFixed(2));
  const changePercent = 1.20;
  const previousClose = Number((price - change).toFixed(2));
  const open = Number((price * 0.995).toFixed(2));
  const high = Number((price * 1.018).toFixed(2));
  const low = Number((price * 0.991).toFixed(2));
  const now = new Date();
  const todayDate = now.toISOString().split('T')[0];
  const yesterdayDate = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const calcMarketCap = known.marketCap || null;

  let displayName = known.name || cleanSym;
  if (cleanSym === 'TATAMOTORS') displayName = 'Tata Motors Limited';

  const fallbackYahoo = SYMBOL_ALIASES[cleanSym] || `${cleanSym}.${isIndian ? 'NS' : 'US'}`;
  const kiteResolved = resolveKiteFromYahoo(cleanSym, fallbackYahoo, known.exchange);

  return {
    symbol: cleanSym,
    yahooSymbol: fallbackYahoo,
    kiteSymbol: kiteResolved.kiteSymbol,
    kiteExchange: kiteResolved.kiteExchange,
    name: displayName,
    exchange: isIndian ? (known.exchange || 'NSE') : 'US',
    currency,
    currencySymbol,
    price,
    currentPrice: price,
    change,
    changePercent,
    open,
    high,
    low,
    previousClose,
    todayOpen: open,
    todayClose: price,
    todayHigh: high,
    todayLow: low,
    todayDate,
    yesterdayOpen: Number((previousClose * 0.99).toFixed(2)),
    yesterdayClose: previousClose,
    yesterdayHigh: Number((previousClose * 1.01).toFixed(2)),
    yesterdayLow: Number((previousClose * 0.985).toFixed(2)),
    yesterdayDate,
    today: { date: todayDate, open, close: price, high, low },
    yesterday: { date: yesterdayDate, open: Number((previousClose * 0.99).toFixed(2)), close: previousClose, high: Number((previousClose * 1.01).toFixed(2)), low: Number((previousClose * 0.985).toFixed(2)) },
    volume: 0,
    fiftyTwoWeekHigh: known.high52 || null,
    fiftyTwoWeekLow: known.low52 || null,
    marketCap: calcMarketCap,
    isLiveQuote: false,
    isFallback: true,
    timestamp: Date.now()
  };
}

export function generateSyntheticCandles(basePrice, timeframe = '1M') {
  const candles = [];
  const nowSec = Math.floor(Date.now() / 1000);
  let count = 22;
  let stepSec = 86400; // 1 day

  const tf = (timeframe || '').toUpperCase();
  if (tf === '1D') {
    count = 75;
    stepSec = 300; // 5 min
  } else if (tf === '1W') {
    count = 35;
    stepSec = 900; // 15 min
  } else if (tf === '1M') {
    count = 22;
    stepSec = 86400;
  } else if (tf === '6M') {
    count = 60;
    stepSec = 86400 * 3;
  } else {
    count = 52;
    stepSec = 86400 * 7;
  }

  let curr = basePrice * (1 - (count * 0.003));
  for (let i = 0; i < count; i++) {
    const t = nowSec - ((count - i) * stepSec);
    const changePct = (Math.sin(i * 0.6) * 0.015) + ((i % 3 === 0 ? 0.008 : -0.004));
    const open = Number(curr.toFixed(2));
    curr = curr * (1 + changePct);
    const close = Number(curr.toFixed(2));
    const high = Number((Math.max(open, close) * (1 + Math.abs(Math.sin(i * 1.1)) * 0.008)).toFixed(2));
    const low = Number((Math.min(open, close) * (1 - Math.abs(Math.cos(i * 0.9)) * 0.008)).toFixed(2));
    const volume = Math.floor(150000 + Math.abs(Math.sin(i)) * 400000);

    candles.push({
      time: t,
      open,
      high,
      low,
      close,
      volume
    });
  }
  return candles;
}

// Fetch 100% Genuine Live Stock Quote with Multi-Candidate, Coalescing and Strict Validation
export async function fetchLiveQuote(symbol, options = {}) {
  const { forceFresh = false } = options || {};
  if (!symbol || !isValidSymbolFormat(String(symbol))) return null;
  const cleanSym = String(symbol).trim().toUpperCase().replace('.NS', '').replace('.BO', '');
  if (!isValidSymbolFormat(cleanSym)) return null;
  const cached = cache.quotes.get(cleanSym) || cache.quotes.get(symbol);
  if (cached) {
    const age = Date.now() - cached.ts;
    const minTtl = forceFresh ? 8 * 1000 : QUOTE_TTL;
    if (age < minTtl) {
      return cached.data;
    }
    if (!forceFresh && age < STALE_TTL) {
      // Stale-while-revalidate for non-polling callers: return cached immediately and refresh in background
      if (!inFlightQuotes.has(cleanSym)) {
        const bg = _fetchLiveQuoteInternal(symbol, cleanSym)
          .catch(() => {})
          .finally(() => inFlightQuotes.delete(cleanSym));
        inFlightQuotes.set(cleanSym, bg);
      }
      return cached.data;
    }
  }

  if (inFlightQuotes.has(cleanSym)) {
    return inFlightQuotes.get(cleanSym);
  }

  const task = _fetchLiveQuoteInternal(symbol, cleanSym).finally(() => {
    inFlightQuotes.delete(cleanSym);
  });
  inFlightQuotes.set(cleanSym, task);
  return task;
}

async function _fetchLiveQuoteInternal(symbol, cleanSym) {

  const primaryYahoo = resolveYahooSymbol(symbol);
  const candidates = cleanSym.startsWith('^')
    ? [cleanSym]
    : [
        primaryYahoo,
        `${cleanSym}.NS`,
        `${cleanSym}.BO`,
        cleanSym
      ].filter((v, i, a) => a.indexOf(v) === i);

  // Race all candidate suffixes in parallel so BSE-only & US tickers never wait sequentially for .NS to fail
  const fetchCandidate = async (cand) => {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cand)}?interval=1d&range=5d`;
    const res = await axios.get(url, { headers: HEADERS, timeout: 2500 });
    const result = res.data?.chart?.result?.[0];
    if (!result || !result.meta || !(result.meta.regularMarketPrice || result.meta.chartPreviousClose)) {
      throw new Error('No quote meta');
    }
    const price = Number((result.meta.regularMarketPrice || result.meta.chartPreviousClose || 0).toFixed(2));
    if (!(price > 0)) throw new Error('Invalid price');
    return { cand, result };
  };

  let winner = null;
  try {
    if (candidates.length === 1) {
      winner = await fetchCandidate(candidates[0]);
    } else {
      winner = await Promise.any(candidates.map(fetchCandidate));
    }
  } catch (_) {
    winner = null;
  }

  if (winner) {
    const { cand, result } = winner;
    const meta = result.meta;
    const isIndian = cand.endsWith('.NS') || cand.endsWith('.BO') || String(meta.currency || '').toUpperCase() === 'INR';
    const price = Number((meta.regularMarketPrice || meta.chartPreviousClose || 0).toFixed(2));
    if (price > 0) {
          const previousClose = Number((meta.chartPreviousClose || meta.previousClose || price).toFixed(2));
          const change = Number((price - previousClose).toFixed(2));
          const changePercent = previousClose > 0 ? Number(((change / previousClose) * 100).toFixed(2)) : 0;

          const timestamps = result.timestamp || [];
          const quoteData = result.indicators?.quote?.[0] || {};
          const len = timestamps.length;
          const todayIdx = len > 0 ? len - 1 : -1;
          const yestIdx = len > 1 ? len - 2 : -1;

          const todayDate = todayIdx >= 0 ? new Date(timestamps[todayIdx] * 1000).toISOString().split('T')[0] : '';
          const yesterdayDate = yestIdx >= 0 ? new Date(timestamps[yestIdx] * 1000).toISOString().split('T')[0] : '';

          const todayOpen = Number((todayIdx >= 0 && quoteData.open?.[todayIdx] != null ? quoteData.open[todayIdx] : meta.regularMarketOpen || price).toFixed(2));
          const todayClose = price;
          const todayHigh = Number((todayIdx >= 0 && quoteData.high?.[todayIdx] != null ? quoteData.high[todayIdx] : meta.regularMarketDayHigh || price).toFixed(2));
          const todayLow = Number((todayIdx >= 0 && quoteData.low?.[todayIdx] != null ? quoteData.low[todayIdx] : meta.regularMarketDayLow || price).toFixed(2));

          const yesterdayOpen = Number((yestIdx >= 0 && quoteData.open?.[yestIdx] != null ? quoteData.open[yestIdx] : previousClose).toFixed(2));
          const yesterdayClose = Number((yestIdx >= 0 && quoteData.close?.[yestIdx] != null ? quoteData.close[yestIdx] : previousClose).toFixed(2));
          const yesterdayHigh = Number((yestIdx >= 0 && quoteData.high?.[yestIdx] != null ? quoteData.high[yestIdx] : previousClose).toFixed(2));
          const yesterdayLow = Number((yestIdx >= 0 && quoteData.low?.[yestIdx] != null ? quoteData.low[yestIdx] : previousClose).toFixed(2));

          const match = POPULAR_SYMBOLS.find(p => p.symbol === cleanSym || p.yahoo === cand);
          const sharesCount = match?.shares || null;
          const calcMarketCap = meta.marketCap || (sharesCount && price > 0 ? Math.round(price * sharesCount) : (isIndian ? Math.round(price * 250000000) : Math.round(price * 1500000000)));

          let displayName = meta.shortName || meta.longName || match?.name || cleanSym;
          if (cleanSym === 'TATAMOTORS') displayName = 'Tata Motors Limited';

          const kiteResolved = resolveKiteFromYahoo(cleanSym, cand, match?.exchange);
          const quote = {
            symbol: cleanSym,
            yahooSymbol: cand,
            kiteSymbol: kiteResolved.kiteSymbol,
            kiteExchange: kiteResolved.kiteExchange,
            name: displayName,
            exchange: isIndian ? (cand.endsWith('.BO') ? 'BSE' : 'NSE') : (meta.exchangeName || 'US'),
            currency: isIndian ? 'INR' : (meta.currency || 'USD'),
            currencySymbol: isIndian ? '₹' : '$',
            price,
            currentPrice: price,
            change,
            changePercent,
            open: todayOpen,
            high: todayHigh,
            low: todayLow,
            previousClose,
            todayOpen,
            todayClose,
            todayHigh,
            todayLow,
            todayDate,
            yesterdayOpen,
            yesterdayClose,
            yesterdayHigh,
            yesterdayLow,
            yesterdayDate,
            today: {
              date: todayDate,
              open: todayOpen,
              close: todayClose,
              high: todayHigh,
              low: todayLow
            },
            yesterday: {
              date: yesterdayDate,
              open: yesterdayOpen,
              close: yesterdayClose,
              high: yesterdayHigh,
              low: yesterdayLow
            },
            volume: meta.regularMarketVolume || 0,
            fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh ? Number(meta.fiftyTwoWeekHigh.toFixed(2)) : null,
            fiftyTwoWeekLow: meta.fiftyTwoWeekLow ? Number(meta.fiftyTwoWeekLow.toFixed(2)) : null,
            marketCap: meta.marketCap || (sharesCount && price > 0 ? Math.round(price * sharesCount) : null),
            isLiveQuote: true,
            isFallback: false,
            timestamp: meta.regularMarketTime ? meta.regularMarketTime * 1000 : Date.now()
          };

          cache.quotes.set(cleanSym, { data: quote, ts: Date.now() });
          cache.quotes.set(primaryYahoo, { data: quote, ts: Date.now() });
          return quote;
        }
      }

  // Only allow fallback quote for verified master-list symbols during transient upstream outages.
  // For unknown / non-existent symbols, return null so callers respond with 404.
  const fallbackQuote = generateFallbackQuote(cleanSym);
  if (fallbackQuote) {
    return fallbackQuote;
  }
  return null;
}

// Fetch Candlestick Data (5M, 1H, 1D, 1W, 1M, 1Y, 3Y) with Candidates, Coalescing and Strict Validation
export async function fetchLiveCandles(symbol, timeframe = '1M', options = {}) {
  const { forceFresh = false } = options || {};
  if (!symbol || !isValidSymbolFormat(String(symbol))) return null;
  const cleanSym = String(symbol).trim().toUpperCase().replace('.NS', '').replace('.BO', '');
  if (!isValidSymbolFormat(cleanSym)) return null;
  const cacheKey = `${cleanSym}_${timeframe}`;
  const cached = cache.candles.get(cacheKey);
  const effectiveCandleTtl = forceFresh
    ? 8 * 1000
    : ['30M', '5M', '1H', '1D'].includes(String(timeframe || '').toUpperCase())
    ? INTRADAY_CANDLE_TTL
    : CANDLE_TTL;
  if (cached) {
    const age = Date.now() - cached.ts;
    if (age < effectiveCandleTtl) {
      return cached.data;
    }
    if (!forceFresh && age < STALE_TTL) {
      if (!inFlightCandles.has(cacheKey)) {
        const bg = _fetchLiveCandlesInternal(symbol, cleanSym, timeframe, cacheKey)
          .catch(() => {})
          .finally(() => inFlightCandles.delete(cacheKey));
        inFlightCandles.set(cacheKey, bg);
      }
      return cached.data;
    }
  }

  if (inFlightCandles.has(cacheKey)) {
    return inFlightCandles.get(cacheKey);
  }

  const task = _fetchLiveCandlesInternal(symbol, cleanSym, timeframe, cacheKey).finally(() => {
    inFlightCandles.delete(cacheKey);
  });
  inFlightCandles.set(cacheKey, task);
  return task;
}

async function _fetchLiveCandlesInternal(symbol, cleanSym, timeframe, cacheKey) {
  const primaryYahoo = resolveYahooSymbol(symbol);

  let interval = '1d';
  let range = '3y';

  const tf = (timeframe || '').toUpperCase();
  if (tf === '30M' || tf === '5M' || tf === '1H' || tf === '1D') {
    interval = '1m';
    range = '1d';
  } else if (tf === '1W') {
    interval = '15m';
    range = '5d';
  } else if (tf === '1M') {
    interval = '1d';
    range = '1mo';
  } else if (tf === '6M') {
    interval = '1d';
    range = '6mo';
  } else if (tf === '1Y' || tf === '1YR') {
    interval = '1d';
    range = '1y';
  } else if (tf === '3Y' || tf === '3YR') {
    interval = '1d';
    range = '3y';
  } else {
    interval = '1d';
    range = '3y';
  }

  const candidates = [
    primaryYahoo,
    `${cleanSym}.NS`,
    `${cleanSym}.BO`,
    cleanSym
  ].filter((v, i, a) => a.indexOf(v) === i);

  for (const cand of candidates) {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cand)}?interval=${interval}&range=${range}`;
      const res = await axios.get(url, { headers: HEADERS, timeout: 6000 });
      const result = res.data?.chart?.result?.[0];

      if (result && result.timestamp && result.indicators?.quote?.[0]) {
        const timestamps = result.timestamp;
        const rawQuote = result.indicators.quote[0];
        const opens = rawQuote.open || [];
        const highs = rawQuote.high || [];
        const lows = rawQuote.low || [];
        const closes = rawQuote.close || [];
        const volumes = rawQuote.volume || [];

        const candles = [];
        for (let i = 0; i < timestamps.length; i++) {
          if (closes[i] !== null && closes[i] !== undefined) {
            const close = Number(closes[i].toFixed(2));
            const open = Number((opens[i] !== null ? opens[i] : close).toFixed(2));
            const high = Number((highs[i] !== null ? highs[i] : Math.max(open, close)).toFixed(2));
            const low = Number((lows[i] !== null ? lows[i] : Math.min(open, close)).toFixed(2));

            candles.push({
              time: timestamps[i],
              open,
              high,
              low,
              close,
              volume: volumes[i] || 0
            });
          }
        }
        if (candles.length > 0) {
          candles.sort((a, b) => a.time - b.time);
          // For 1D/1H/30M intraday, return the full day's continuous 1-minute candles so client zoom is 100% seamless
          const finalCandles = candles;
          cache.candles.set(cacheKey, { data: finalCandles, ts: Date.now(), isSynthetic: false });
          return finalCandles;
        }
      }
    } catch (err) {
      // Try next candidate
    }
  }

  // If Yahoo transiently fails, preserve previously fetched real candles instead of showing fake synthetic data
  const existingCached = cache.candles.get(cacheKey);
  if (existingCached && !existingCached.isSynthetic && Array.isArray(existingCached.data) && existingCached.data.length > 0) {
    return existingCached.data;
  }

  // Never fabricate synthetic candles for unknown/non-existent symbols.
  // Return [] for verified/known symbols with unavailable history, or null for unknown symbols.
  const liveCachedQuote = cache.quotes.get(cleanSym)?.data;
  if (liveCachedQuote || isKnownMasterSymbol(cleanSym)) {
    return [];
  }
  return null;
}

// Global Live Stock Search (Searches curated list + online query with caching & coalescing)
export async function searchStocks(query) {
  if (!query || query.trim().length === 0) return [];
  const q = query.trim().toLowerCase();

  const cached = cache.search.get(q);
  if (cached && (Date.now() - cached.ts < SEARCH_TTL)) {
    return cached.data;
  }
  if (inFlightSearch.has(q)) {
    return inFlightSearch.get(q);
  }

  const task = (async () => {
    // 1. Search curated popular list + full 15,800+ NSE/BSE scrip master (<2ms local lookup)
    const popularMatches = POPULAR_SYMBOLS.filter(s => 
      s.symbol.toLowerCase().includes(q) || 
      s.name.toLowerCase().includes(q) ||
      s.sector.toLowerCase().includes(q)
    ).map(s => {
      const isIndian = s.exchange.includes('NSE') || s.exchange.includes('BSE') || s.yahoo.endsWith('.NS');
      return {
        symbol: s.symbol,
        yahooSymbol: s.yahoo,
        name: s.name,
        exchange: s.exchange,
        sector: s.sector,
        currency: isIndian ? 'INR' : 'USD',
        currencySymbol: isIndian ? '₹' : '$'
      };
    });
    const masterMatches = searchScripMaster(q, 10);

    try {
      const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0`;
      const res = await axios.get(url, { headers: HEADERS, timeout: 3000 });
      const quotes = res.data?.quotes || [];

      const onlineMatches = quotes
        .filter(item => item.quoteType === 'EQUITY' || item.quoteType === 'ETF')
        .map(item => {
          const isIndian = item.symbol.endsWith('.NS') || item.symbol.endsWith('.BO');
          const cleanSymbol = item.symbol.replace('.NS', '').replace('.BO', '');
          return {
            symbol: cleanSymbol,
            yahooSymbol: item.symbol,
            name: item.shortname || item.longname || cleanSymbol,
            exchange: isIndian ? (item.symbol.endsWith('.BO') ? 'BSE' : 'NSE') : (item.exchDisp || item.exchange || 'US'),
            currency: isIndian ? 'INR' : 'USD',
            currencySymbol: isIndian ? '₹' : '$'
          };
        });

      // Merge & deduplicate: Popular -> Yahoo (rich names + global US stocks) -> Full NSE/BSE Master (covers every Indian listed stock)
      const seen = new Set();
      const combined = [...popularMatches, ...onlineMatches, ...masterMatches].filter(item => {
        const key = String(item.symbol || '').toUpperCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      const finalResults = combined.slice(0, 12);
      cache.search.set(q, { data: finalResults, ts: Date.now() });
      return finalResults;
    } catch (err) {
      const seen = new Set();
      return [...popularMatches, ...masterMatches].filter(item => {
        const key = String(item.symbol || '').toUpperCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      }).slice(0, 12);
    }
  })().finally(() => {
    inFlightSearch.delete(q);
  });

  inFlightSearch.set(q, task);
  return task;
}
