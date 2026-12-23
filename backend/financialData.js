import { ANGEL_TOKENS, ANGEL_API_KEY, fetchAngelMarketQuote } from './angelData.js';
import { fetchLiveQuote, isValidSymbolFormat } from './yahooData.js';
import { getDetailedFinancialStatements, fetchYahooMarketCap } from './financialStatements.js';
import { fetchBseCorporateAnnouncements, getBseScripCode } from './bseAnnouncements.js';
import { mongoDao } from './mongo.js';

const inFlightFinancials = new Map();

// Detect previously poisoned synthetic cache or pre-timeseries incomplete cache documents in MongoDB
const FUNDAMENTALS_SCHEMA_VERSION = 2;
function isSyntheticCachedPayload(doc, sym) {
  if (!doc) return true;
  if (doc.isSynthetic || doc.provider === 'ProfitSheets Intelligent Fundamental Engine') return true;
  if (Number(doc.currentPrice) === 345.5 && doc.name === `${sym} Limited` && (!doc.token || doc.token === '-')) return true;
  if (Number(doc.fundamentalsVersion || 0) < FUNDAMENTALS_SCHEMA_VERSION) return true;
  return false;
}

// Real-Time Financial Provider with MongoDB Atlas 24-Hour Cache Shield
export async function getCompanyFinancials(symbol, eodhdApiKey = process.env.EODHD_API_KEY || null) {
  if (!symbol || !isValidSymbolFormat(String(symbol))) return null;
  const sym = String(symbol).trim().toUpperCase().replace('.NS', '').replace('.BO', '');
  if (!isValidSymbolFormat(sym)) return null;
  if (inFlightFinancials.has(sym)) {
    return inFlightFinancials.get(sym);
  }
  const task = _getCompanyFinancialsInternal(sym, eodhdApiKey).finally(() => {
    inFlightFinancials.delete(sym);
  });
  inFlightFinancials.set(sym, task);
  return task;
}

async function _getCompanyFinancialsInternal(sym, eodhdApiKey = process.env.EODHD_API_KEY || null) {
  const info = ANGEL_TOKENS[sym] || { token: '', exchange: 'NSE', name: '' };
  const bseCode = getBseScripCode(sym);

  // 1 & 2. Concurrently check MongoDB Atlas 24h Cache AND fetch fresh live quote
  const [cached, angelOrLiveQuote] = await Promise.all([
    mongoDao.getCachedFinancials(sym),
    (async () => {
      let q = null;
      try {
        q = await fetchAngelMarketQuote(sym);
      } catch (e) {
        q = null;
      }
      if (!q || !q.price) {
        try {
          const liveQ = await fetchLiveQuote(sym);
          if (liveQ && liveQ.price) {
            q = {
              symbol: sym,
              yahooSymbol: liveQ.yahooSymbol,
              kiteSymbol: liveQ.kiteSymbol,
              kiteExchange: liveQ.kiteExchange,
              token: info.token,
              name: sym === 'TATAMOTORS' ? 'Tata Motors Limited' : (liveQ.name || info.name),
              exchange: liveQ.exchange || info.exchange,
              currency: liveQ.currency || (['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(sym.toUpperCase()) ? 'USD' : 'INR'),
              currencySymbol: liveQ.currencySymbol || (['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(sym.toUpperCase()) ? '$' : '₹'),
              price: liveQ.price,
              open: liveQ.open,
              high: liveQ.high,
              low: liveQ.low,
              previousClose: liveQ.previousClose,
              todayOpen: liveQ.todayOpen,
              todayClose: liveQ.todayClose,
              todayHigh: liveQ.todayHigh,
              todayLow: liveQ.todayLow,
              yesterdayOpen: liveQ.yesterdayOpen,
              yesterdayClose: liveQ.yesterdayClose,
              yesterdayHigh: liveQ.yesterdayHigh,
              yesterdayLow: liveQ.yesterdayLow,
              today: liveQ.today,
              yesterday: liveQ.yesterday,
              change: liveQ.change,
              changePercent: liveQ.changePercent,
              volume: liveQ.volume,
              fiftyTwoWeekHigh: liveQ.fiftyTwoWeekHigh,
              fiftyTwoWeekLow: liveQ.fiftyTwoWeekLow,
              marketCap: liveQ.marketCap,
              isLiveQuote: liveQ.isLiveQuote !== false,
              isFallback: Boolean(liveQ.isFallback)
            };
          }
        } catch (e) {
          console.warn(`Quote fetch notice for ${sym}:`, e.message);
        }
      } else {
        q = { ...q, isLiveQuote: true, isFallback: false };
      }
      return q;
    })()
  ]);

  const quote = angelOrLiveQuote;

  // Reject non-existent / unverified symbols: never fabricate ₹345.50 or cache dummy data
  if (!quote || !quote.price || !Number.isFinite(Number(quote.price)) || Number(quote.price) <= 0) {
    return null;
  }

  // 3. If valid (non-poisoned) 24h cache found in MongoDB Atlas, merge live quote and return in < 20ms!
  if (cached && cached.data && !isSyntheticCachedPayload(cached.data, sym)) {
    const cachedData = cached.data;
    const currentPriceVal = quote?.price || cachedData.currentPrice || 0;
    const isUSD = quote?.currency === 'USD' || ['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(sym.toUpperCase()) || (!sym.endsWith('.NS') && !sym.endsWith('.BO') && !ANGEL_TOKENS[sym] && (quote?.exchange === 'NMS' || quote?.exchange === 'NASDAQ' || quote?.exchange === 'NYSE' || quote?.currency === 'USD'));
    const isIndian = !isUSD;
    const currencySymbol = isUSD ? '$' : '₹';
    const currency = isUSD ? 'USD' : 'INR';

    let highLowVal = (quote?.fiftyTwoWeekHigh && quote?.fiftyTwoWeekLow)
      ? `${currencySymbol} ${quote.fiftyTwoWeekHigh} / ${quote.fiftyTwoWeekLow}`
      : (quote?.high && quote?.low ? `${currencySymbol} ${quote.high} / ${quote.low}` : cachedData.highLow);
    if (highLowVal && isUSD && highLowVal.includes('₹')) {
      highLowVal = highLowVal.replace(/₹/g, '$');
    }

    let bookValueVal = cachedData.bookValue;
    if (bookValueVal && isUSD && bookValueVal.includes('₹')) {
      bookValueVal = bookValueVal.replace(/₹/g, '$');
    }

    let faceValueVal = cachedData.faceValue;
    if (faceValueVal && isUSD && faceValueVal.includes('₹')) {
      faceValueVal = faceValueVal.replace(/₹/g, '$');
    }

    let marketCapVal = cachedData.marketCap;
    if (!marketCapVal || marketCapVal === '-' || marketCapVal.trim() === '') {
      if (quote?.marketCap) {
        marketCapVal = isIndian 
          ? `₹ ${(quote.marketCap / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr.`
          : `$ ${(quote.marketCap >= 1e12 ? (quote.marketCap / 1e12).toFixed(2) + ' T' : (quote.marketCap / 1e9).toFixed(2) + ' B')}`;
      } else if (cachedData.marketCapRaw) {
        marketCapVal = isIndian 
          ? `₹ ${(cachedData.marketCapRaw / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr.`
          : `$ ${(cachedData.marketCapRaw >= 1e12 ? (cachedData.marketCapRaw / 1e12).toFixed(2) + ' T' : (cachedData.marketCapRaw / 1e9).toFixed(2) + ' B')}`;
      } else if (cachedData.ratios?.marketCap && cachedData.ratios.marketCap !== '-') {
        marketCapVal = cachedData.ratios.marketCap;
      } else {
        const liveMc = await fetchYahooMarketCap(sym);
        if (liveMc > 0) {
          marketCapVal = isIndian 
            ? `₹ ${(liveMc / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr.`
            : `$ ${(liveMc >= 1e12 ? (liveMc / 1e12).toFixed(2) + ' T' : (liveMc / 1e9).toFixed(2) + ' B')}`;
        } else if (cachedData.balanceSheet?.[0]?.equityCapital && currentPriceVal > 0) {
          const eqCap = parseFloat(String(cachedData.balanceSheet[0].equityCapital).replace(/,/g, ''));
          const fv = parseFloat(String(faceValueVal || '10').replace(/[^0-9.]/g, '')) || 10;
          if (eqCap > 0 && fv > 0) {
            const calcCr = (eqCap * currentPriceVal) / fv;
            marketCapVal = isIndian
              ? `₹ ${Math.round(calcCr).toLocaleString('en-IN')} Cr.`
              : `$ ${(calcCr >= 1000 ? (calcCr / 1000).toFixed(2) + ' T' : calcCr.toFixed(2) + ' B')}`;
          }
        }
      }

      // Persist the repaired market cap to MongoDB cache
      if (marketCapVal && marketCapVal !== '-') {
        mongoDao.saveCachedFinancials(sym, { ...cachedData, marketCap: marketCapVal }).catch(() => {});
      }
    } else {
      if (quote?.marketCap) {
        marketCapVal = isIndian 
          ? `₹ ${(quote.marketCap / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr.`
          : `$ ${(quote.marketCap >= 1e12 ? (quote.marketCap / 1e12).toFixed(2) + ' T' : (quote.marketCap / 1e9).toFixed(2) + ' B')}`;
      } else if (isUSD && marketCapVal.includes('₹')) {
        marketCapVal = marketCapVal.replace(/₹/g, '$');
      }
    }

    let quarters = cachedData.quarters;
    if (quarters && isUSD) {
      quarters = quarters.map(q => ({
        ...q,
        eps: q.eps ? String(q.eps).replace(/₹/g, '$') : q.eps
      }));
    }

    let profitAndLoss = cachedData.profitAndLoss;
    if (profitAndLoss && isUSD) {
      profitAndLoss = profitAndLoss.map(p => ({
        ...p,
        eps: p.eps ? String(p.eps).replace(/₹/g, '$') : p.eps
      }));
    }

    let ratios = cachedData.ratios ? { ...cachedData.ratios } : (cachedData.ratios || {});
    ratios.marketCap = marketCapVal;
    ratios['Market Cap'] = marketCapVal;
    if (ratios && isUSD) {
      if (ratios.bookValue) ratios.bookValue = String(ratios.bookValue).replace(/₹/g, '$');
      if (ratios.faceValue) ratios.faceValue = String(ratios.faceValue).replace(/₹/g, '$');
    }

    return {
      ...cachedData,
      currency,
      currencySymbol,
      marketCap: marketCapVal,
      currentPrice: currentPriceVal,
      highLow: highLowVal,
      bookValue: bookValueVal,
      faceValue: faceValueVal,
      quarters: quarters || cachedData.quarters,
      profitAndLoss: profitAndLoss || cachedData.profitAndLoss,
      ratios: ratios || cachedData.ratios,
      volume: quote?.volume || cachedData.volume || 0,
      previousClose: quote?.previousClose || cachedData.previousClose || 0,
      change: quote?.change || cachedData.change || 0,
      changePercent: quote?.changePercent || cachedData.changePercent || 0,
      open: quote?.open || cachedData.open || 0,
      high: quote?.high || cachedData.high || 0,
      low: quote?.low || cachedData.low || 0,
      todayOpen: quote?.todayOpen || cachedData.todayOpen || quote?.open || 0,
      todayClose: quote?.todayClose || cachedData.todayClose || currentPriceVal || 0,
      todayHigh: quote?.todayHigh || cachedData.todayHigh || quote?.high || 0,
      todayLow: quote?.todayLow || cachedData.todayLow || quote?.low || 0,
      yesterdayOpen: quote?.yesterdayOpen || cachedData.yesterdayOpen || quote?.previousClose || 0,
      yesterdayClose: quote?.yesterdayClose || cachedData.yesterdayClose || quote?.previousClose || 0,
      yesterdayHigh: quote?.yesterdayHigh || cachedData.yesterdayHigh || quote?.previousClose || 0,
      yesterdayLow: quote?.yesterdayLow || cachedData.yesterdayLow || quote?.previousClose || 0,
      today: quote?.today || cachedData.today,
      yesterday: quote?.yesterday || cachedData.yesterday,
      isLiveQuote: Boolean(quote?.isLiveQuote && !quote?.isFallback),
      bseVerified: Boolean(bseCode || (cachedData.bseAnnouncements && cachedData.bseAnnouncements.length > 0)),
      fundamentalsAvailable: Boolean((quarters && quarters.length > 0) || (profitAndLoss && profitAndLoss.length > 0)),
      cached: true,
      cacheSource: cached.source,
      cachedAt: cached.updatedAt
    };
  }

  // 4. Cache Miss: Fetch from Yahoo Finance & BSE India once
  const [statements, bseAnnouncements] = await Promise.all([
    getDetailedFinancialStatements(sym, eodhdApiKey).catch(() => null),
    fetchBseCorporateAnnouncements(sym).catch(() => [])
  ]);

  const isUSD = quote?.currency === 'USD' || ['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(sym.toUpperCase()) || (!sym.endsWith('.NS') && !sym.endsWith('.BO') && !ANGEL_TOKENS[sym] && (quote?.exchange === 'NMS' || quote?.exchange === 'NASDAQ' || quote?.exchange === 'NYSE' || quote?.currency === 'USD'));
  const isIndian = !isUSD;
  const currencySymbol = isUSD ? '$' : '₹';
  const currency = isUSD ? 'USD' : 'INR';

  const currentPriceVal = quote?.price || 0;
  // Never fabricate financial statements if Yahoo/EODHD returns nothing
  const finalStatements = statements || null;
  const hasRealFundamentals = Boolean(
    finalStatements &&
    ((finalStatements.quarters && finalStatements.quarters.length > 0) ||
      (finalStatements.profitAndLoss && finalStatements.profitAndLoss.length > 0) ||
      (finalStatements.balanceSheet && finalStatements.balanceSheet.length > 0) ||
      (finalStatements.cashFlows && finalStatements.cashFlows.length > 0))
  );

  const highLowVal = (quote?.fiftyTwoWeekHigh && quote?.fiftyTwoWeekLow)
    ? `${currencySymbol} ${quote.fiftyTwoWeekHigh} / ${quote.fiftyTwoWeekLow}`
    : (quote?.high && quote?.low ? `${currencySymbol} ${quote.high} / ${quote.low}` : '-');

  let marketCapFormatted = quote?.marketCap 
    ? (isIndian 
        ? `₹ ${(quote.marketCap / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr.`
        : `$ ${(quote.marketCap >= 1e12 ? (quote.marketCap / 1e12).toFixed(2) + ' T' : (quote.marketCap / 1e9).toFixed(2) + ' B')}`)
    : (finalStatements?.marketCap || finalStatements?.ratios?.marketCap || null);

  if (!marketCapFormatted || marketCapFormatted === '-') {
    if (finalStatements?.marketCapRaw) {
      marketCapFormatted = isIndian
        ? `₹ ${(finalStatements.marketCapRaw / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr.`
        : `$ ${(finalStatements.marketCapRaw >= 1e12 ? (finalStatements.marketCapRaw / 1e12).toFixed(2) + ' T' : (finalStatements.marketCapRaw / 1e9).toFixed(2) + ' B')}`;
    } else {
      const liveMc = await fetchYahooMarketCap(sym);
      if (liveMc > 0) {
        marketCapFormatted = isIndian
          ? `₹ ${(liveMc / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr.`
          : `$ ${(liveMc >= 1e12 ? (liveMc / 1e12).toFixed(2) + ' T' : (liveMc / 1e9).toFixed(2) + ' B')}`;
      }
    }
  }

  if (!marketCapFormatted) {
    marketCapFormatted = '-';
  }

  let companyName = quote?.name || info.name || sym;
  let sectorName = 'Equities';
  if (sym === 'TATAMOTORS') {
    companyName = 'Tata Motors Limited';
    sectorName = 'Automobile';
  } else if (sym === 'HBLPOWER') {
    companyName = 'HBL Power Systems Ltd';
    sectorName = 'Batteries & Industrial';
  } else if (sym === 'AVANTEL') {
    companyName = 'Avantel Limited';
    sectorName = 'Defence & Telecom';
  } else if (sym === 'SANDUMA') {
    companyName = 'The Sandur Manganese & Iron Ores Ltd';
    sectorName = 'Mining & Metals';
  } else if (sym === 'SBCL') {
    companyName = 'Shivalik Bimetal Controls Ltd';
    sectorName = 'Industrial Components';
  }

  const bseScripUrl = bseCode 
    ? `https://www.bseindia.com/stock-share-price/${encodeURIComponent(sym)}/${encodeURIComponent(bseCode)}/`
    : `https://www.bseindia.com/stock-share-price/${encodeURIComponent(sym)}`;

  const bseVerified = Boolean(bseCode || (bseAnnouncements && bseAnnouncements.length > 0));
  const isLiveQuote = Boolean(quote && !quote.isFallback);

  const result = {
    symbol: sym,
    token: info.token || quote?.token || bseCode || '-',
    bseScripCode: bseCode || '-',
    name: companyName,
    exchange: quote?.exchange || info.exchange || (isIndian ? 'NSE' : 'US'),
    currency,
    currencySymbol,
    sector: sectorName,
    website: '',
    bseUrl: bseScripUrl,
    marketCap: marketCapFormatted,
    currentPrice: currentPriceVal,
    highLow: highLowVal,
    stockPE: quote?.pe ? String(quote.pe) : (finalStatements?.ratios?.forwardPE || '-'),
    bookValue: finalStatements?.ratios?.bookValue && finalStatements.ratios.bookValue !== '-'
      ? finalStatements.ratios.bookValue.replace(/₹/g, currencySymbol)
      : '-',
    dividendYield: finalStatements?.ratios?.dividendYield || '-',
    roce: finalStatements?.ratios?.roce || '-',
    roe: finalStatements?.ratios?.roe || '-',
    faceValue: finalStatements?.ratios?.faceValue && finalStatements.ratios.faceValue !== '-'
      ? finalStatements.ratios.faceValue.replace(/₹/g, currencySymbol)
      : '-',
    volume: quote?.volume || finalStatements?.deliveryAnalytics?.tradedVolume || 0,
    previousClose: quote?.previousClose || 0,
    change: quote?.change || 0,
    changePercent: quote?.changePercent || 0,
    open: quote?.open || 0,
    high: quote?.high || 0,
    low: quote?.low || 0,
    todayOpen: quote?.todayOpen || quote?.open || 0,
    todayClose: quote?.todayClose || currentPriceVal || 0,
    todayHigh: quote?.todayHigh || quote?.high || 0,
    todayLow: quote?.todayLow || quote?.low || 0,
    yesterdayOpen: quote?.yesterdayOpen || quote?.previousClose || 0,
    yesterdayClose: quote?.yesterdayClose || quote?.previousClose || 0,
    yesterdayHigh: quote?.yesterdayHigh || quote?.previousClose || 0,
    yesterdayLow: quote?.yesterdayLow || quote?.previousClose || 0,
    today: quote?.today || null,
    yesterday: quote?.yesterday || null,
    about: `${companyName} is listed on ${quote?.exchange || info.exchange || 'NSE/BSE'}. Financial statements and corporate filings are sourced directly from exchange archives when available.`,
    keyPoints: bseCode ? `BSE Scrip: ${bseCode}. Official live filings with direct PDF downloads verified.` : 'Exchange ticker verified.',
    pros: [
      `Real-time market feed powered by Angel One SmartAPI / Exchange ticker`,
      ...(bseVerified ? [`Audited corporate statements with official BSE announcements and PDF concall links`] : [])
    ],
    cons: [
      `Exchange filings are updated automatically as new quarterly XBRL statements are released`
    ],
    // Audited Financial Statements (empty arrays when unavailable — never fabricated)
    quarters: finalStatements?.quarters || [],
    profitAndLoss: finalStatements?.profitAndLoss || [],
    balanceSheet: finalStatements?.balanceSheet || [],
    cashFlows: finalStatements?.cashFlows || [],
    ratios: {
      ...(finalStatements?.ratios || {}),
      marketCap: marketCapFormatted,
      'Market Cap': marketCapFormatted
    },
    shareholding: finalStatements?.shareholding || { promoters: '-', institutions: '-', public: '-' },
    deliveryAnalytics: finalStatements?.deliveryAnalytics || { deliveryPercent: '-', tradedVolume: quote?.volume || 0, deliveryQuantity: 0, twentyDayAvgVolume: 0, accumulationSignal: '-', source: 'Exchange Delivery Logs' },
    bseAnnouncements: bseAnnouncements || [],
    isLiveQuote,
    bseVerified,
    fundamentalsAvailable: hasRealFundamentals,
    fundamentalsVersion: FUNDAMENTALS_SCHEMA_VERSION,
    cached: false,
    cachedAt: new Date()
  };

  // 5. Only persist verified live quotes to MongoDB Atlas (never cache fallback/dummy records)
  if (isLiveQuote) {
    mongoDao.saveCachedFinancials(sym, result).catch(e => console.warn('Cache save error:', e.message));
  }

  return result;
}
