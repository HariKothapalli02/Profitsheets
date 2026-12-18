// Resolves any ProfitSheets display symbol or Yahoo ticker to an official Zerodha Kite tradingsymbol + exchange.
// Prevents "instrument has either expired or does not exist" errors for demerged/renamed/BSE-only stocks.

export const KITE_SYMBOL_ALIASES = {
  TATAMOTORS: { symbol: 'TMCV', exchange: 'NSE' },
  'TATA-MOTORS': { symbol: 'TMCV', exchange: 'NSE' },
  ZOMATO: { symbol: 'ETERNAL', exchange: 'NSE' },
  LTI: { symbol: 'LTIM', exchange: 'NSE' },
  MOTHERSUMI: { symbol: 'MOTHERSON', exchange: 'NSE' },
  ADANITRANS: { symbol: 'ADANIENSOL', exchange: 'NSE' },
  'MCDOWELL-N': { symbol: 'UNITDSPR', exchange: 'NSE' },
  SRTRANSFIN: { symbol: 'SHRIRAMFIN', exchange: 'NSE' },
  CADILAHC: { symbol: 'ZYDUSLIFE', exchange: 'NSE' },
  INFRATEL: { symbol: 'INDUSTOWER', exchange: 'NSE' },
  AMARAJABAT: { symbol: 'ARE&M', exchange: 'NSE' },
  GMRINFRA: { symbol: 'GMRAIRPORT', exchange: 'NSE' },
  IBULHSGFIN: { symbol: 'SAMMAANCAP', exchange: 'NSE' },
  UJJIVAN: { symbol: 'UJJIVANSFB', exchange: 'NSE' },
  HDFC: { symbol: 'HDFCBANK', exchange: 'NSE' },
  'L&TFH': { symbol: 'LTF', exchange: 'NSE' },
  SANDUR: { symbol: 'SANDUMA', exchange: 'BSE' },
  SANDURMANGANESE: { symbol: 'SANDUMA', exchange: 'BSE' },
  SANDUMA: { symbol: 'SANDUMA', exchange: 'BSE' },
  LALITHAA: { symbol: 'LALITHAA', exchange: 'BSE' },
  SBCL: { symbol: 'SBCL', exchange: 'BSE' },
};

const NON_INDIAN_EXCHANGES = new Set(['NASDAQ', 'NYSE', 'AMEX', 'US', 'NMS', 'NYQ', 'NGM']);

export function resolveKiteInstrument(stock, preferredExchange) {
  const rawSym = String(stock?.symbol || '').trim().toUpperCase();
  const rawYahoo = String(stock?.yahooSymbol || '').trim().toUpperCase();
  const rawBackendKiteSym = String(stock?.kiteSymbol || '').trim().toUpperCase();
  const rawBackendKiteEx = String(stock?.kiteExchange || '').trim().toUpperCase();
  const rawEx = String(stock?.exchange || '').trim().toUpperCase();
  const rawCurrency = String(stock?.currency || '').trim().toUpperCase();

  const isIndian =
    rawCurrency === 'INR' ||
    rawYahoo.endsWith('.NS') ||
    rawYahoo.endsWith('.BO') ||
    rawEx.includes('NSE') ||
    rawEx.includes('BSE') ||
    (!NON_INDIAN_EXCHANGES.has(rawEx) && rawCurrency !== 'USD');

  const cleanBase = rawSym.replace(/\.(NS|BO)$/i, '');
  const alias = KITE_SYMBOL_ALIASES[rawSym] || KITE_SYMBOL_ALIASES[cleanBase];

  let tradingsymbol = rawBackendKiteSym || cleanBase;
  let defaultExchange = rawBackendKiteEx || (rawEx === 'BSE' || rawYahoo.endsWith('.BO') ? 'BSE' : 'NSE');

  if (alias) {
    tradingsymbol = alias.symbol;
    defaultExchange = alias.exchange;
  } else if (rawYahoo.endsWith('.BO')) {
    tradingsymbol = rawYahoo.slice(0, -3);
    defaultExchange = 'BSE';
  } else if (rawYahoo.endsWith('.NS')) {
    tradingsymbol = rawYahoo.slice(0, -3);
    defaultExchange = 'NSE';
  }

  tradingsymbol = tradingsymbol.replace(/\.(NS|BO)$/i, '');

  const pref = String(preferredExchange || '').trim().toUpperCase();
  const exchange = !isIndian
    ? (rawEx || 'NASDAQ')
    : (pref === 'NSE' || pref === 'BSE')
      ? pref
      : defaultExchange;

  return {
    tradingsymbol: tradingsymbol || 'RELIANCE',
    exchange,
    defaultExchange,
    isIndian,
    wasAliased: Boolean(tradingsymbol && cleanBase && tradingsymbol !== cleanBase),
  };
}

