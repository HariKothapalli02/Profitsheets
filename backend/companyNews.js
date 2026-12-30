import axios from 'axios';

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractXmlTag(block, tagName) {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = regex.exec(block);
  return match ? decodeXmlEntities(match[1]).trim() : '';
}

function stripHtmlTags(html) {
  return decodeXmlEntities(String(html || ''))
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
import { fetchBseCorporateAnnouncements } from './bseAnnouncements.js';

const newsCache = new Map(); // cacheKey -> { items, ts }
const nameCache = new Map(); // symbol -> cleanName
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes cache

// Map symbol to human friendly company search query
const COMPANY_NAMES = {
  'RELIANCE': 'Reliance Industries',
  'TCS': 'Tata Consultancy Services',
  'INFY': 'Infosys',
  'HDFCBANK': 'HDFC Bank',
  'ICICIBANK': 'ICICI Bank',
  'SBIN': 'State Bank of India',
  'BHARTIARTL': 'Bharti Airtel',
  'ITC': 'ITC Limited',
  'LALITHAA': 'Lalithaa Jewellery Mart',
  'TATAMOTORS': 'Tata Motors',
  'WIPRO': 'Wipro',
  'AXISBANK': 'Axis Bank',
  'KOTAKBANK': 'Kotak Mahindra Bank',
  'LT': 'Larsen Toubro',
  'BAJFINANCE': 'Bajaj Finance',
  'MARUTI': 'Maruti Suzuki',
  'ASIANPAINT': 'Asian Paints',
  'HCLTECH': 'HCL Technologies',
  'SUNPHARMA': 'Sun Pharma',
  'TITAN': 'Titan Company',
  'AVANTEL': 'Avantel',
  'COASTCORP': 'Coastal Corporation',
  'FRONTIER': 'Frontier Springs',
  'GPIL': 'Godawari Power and Ispat',
  'HBLPOWER': 'HBL Power Systems',
  'SANDUMA': 'Sandur Manganese',
  'INDUSINDBK': 'IndusInd Bank',
  'HINDUNILVR': 'Hindustan Unilever',
  'ZOMATO': 'Eternal Zomato',
  'ETERNAL': 'Eternal Zomato'
};

const US_STOCKS = new Set([
  'NVDA', 'AAPL', 'MSFT', 'TSLA', 'GOOGL', 'GOOG', 'AMZN', 'META',
  'NFLX', 'AMD', 'INTC', 'BRK.B', 'JNJ', 'JPM', 'V', 'PG', 'PLTR', 'UBER', 'COIN'
]);

const US_EXCHANGES = new Set(['NMS', 'NYQ', 'NGM', 'NCM', 'ASE', 'PCX', 'BTS', 'NASDAQ', 'NYSE']);

const STOP_WORDS = new Set([
  'limited', 'ltd', 'inc', 'corp', 'corporation', 'plc', 'llc', 'company', 'co',
  'india', 'indian', 'industries', 'enterprises', 'holdings', 'group', 'services',
  'solutions', 'technologies', 'systems', 'bank', 'finance', 'financial', 'power',
  'motors', 'pharma', 'steel', 'energy', 'infra', 'projects', 'global', 'international',
  'the', 'and', 'for', 'of', 'new', 'private', 'public'
]);

function cleanCompanyName(rawName) {
  if (!rawName) return '';
  return rawName
    .replace(/\b(Limited|Ltd\.?|Lt\.?|Inc\.?|Corp\.?|Corporation|PLC|LLC|Pvt\.?|Private|Serv\.?|Ind\.?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function resolveCompanyInfo(sym, providedName = '') {
  // 1. Prefer curated canonical company names first (avoids truncated NSE labels like "TATA CONSULTANCY SERV LT")
  if (COMPANY_NAMES[sym]) {
    const info = { name: cleanCompanyName(COMPANY_NAMES[sym]) || COMPANY_NAMES[sym], isUS: US_STOCKS.has(sym) };
    nameCache.set(sym, info);
    return info;
  }

  const cached = nameCache.get(sym);
  if (cached) return cached;

  const cleanedProvided = cleanCompanyName(providedName);
  // Skip truncated all-caps NSE shortnames if they look abbreviated (e.g. ending in truncated word) and try Yahoo first
  const looksTruncatedNse = providedName && providedName === providedName.toUpperCase() && /\b(LT|SERV|IND|FIN|ENT|TECH|PHAR|MTRS|BK|HSG)\b/.test(providedName);

  if (cleanedProvided && cleanedProvided.toUpperCase() !== sym && !looksTruncatedNse) {
    const info = { name: cleanedProvided, isUS: US_STOCKS.has(sym) };
    nameCache.set(sym, info);
    return info;
  }

  const queries = US_STOCKS.has(sym) ? [sym] : [`${sym}.NS`, `${sym}.BO`, sym];
  for (const q of queries) {
    try {
      const yRes = await axios.get(
        `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=3&newsCount=0`,
        {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
          timeout: 3500
        }
      );
      const quote = (yRes.data?.quotes || []).find(item => item.longname || item.shortname);
      if (quote) {
        const resolved = cleanCompanyName(quote.longname || quote.shortname);
        const isUS = US_STOCKS.has(sym) || US_EXCHANGES.has((quote.exchange || '').toUpperCase());
        if (resolved) {
          const info = { name: resolved, isUS };
          nameCache.set(sym, info);
          return info;
        }
      }
    } catch (_) {}
  }

  const fallback = { name: cleanedProvided || sym, isUS: US_STOCKS.has(sym) };
  return fallback;
}

function isQuoteLandingPage(title, url) {
  if (/^.+?\s+(share|stock)\s+price(\s+live|\s+today)?(\s*\|.*)?$/i.test(title.trim())) {
    return true;
  }
  if (/\/stocks\/.*-share-price-/i.test(url) && title.split(/\s+/).length <= 6) {
    return true;
  }
  return false;
}

function buildRelevanceMatcher(sym, companyName) {
  const cleanName = cleanCompanyName(companyName).toLowerCase();
  const words = cleanName
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 4 && !STOP_WORDS.has(w));

  const symLower = sym.toLowerCase();
  const symRegex = symLower.length >= 3 ? new RegExp(`\\b${escapeRegex(symLower)}\\b`, 'i') : null;
  const wordRegexes = words.map(w => new RegExp(`\\b${escapeRegex(w)}`, 'i'));

  return (article) => {
    const title = (article.title || '').trim();
    const summary = (article.summary || '').trim();
    if (!title) return false;
    if (isQuoteLandingPage(title, article.url || '')) return false;

    const titleLower = title.toLowerCase();
    const combinedLower = `${titleLower} ${summary.toLowerCase()}`;

    if (cleanName.length >= 3 && combinedLower.includes(cleanName)) return true;
    if (symRegex && symRegex.test(combinedLower)) return true;
    if (wordRegexes.some(rx => rx.test(combinedLower))) return true;

    return false;
  };
}

function deduplicateArticles(items) {
  const seenTitles = new Set();
  const seenUrls = new Set();
  const out = [];

  for (const item of items) {
    const normTitle = (item.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 55);
    const normUrl = (item.url || '').split('?')[0].toLowerCase();
    if (!normTitle || seenTitles.has(normTitle)) continue;
    if (normUrl && seenUrls.has(normUrl)) continue;
    seenTitles.add(normTitle);
    if (normUrl) seenUrls.add(normUrl);
    out.push(item);
  }
  return out;
}

async function fetchBingNewsRss(query, mkt, sym, isUS) {
  const bingUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&mkt=${mkt}`;
  try {
    const res = await axios.get(bingUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*'
      },
      timeout: 5000
    });

    const xml = String(res.data || '');
    const items = [];
    const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

    itemMatches.slice(0, 18).forEach((block, idx) => {
      const title = extractXmlTag(block, 'title');
      const pubDate = extractXmlTag(block, 'pubDate');
      const rawDesc = extractXmlTag(block, 'description');
      const rawLink = extractXmlTag(block, 'link');
      const xmlSource = extractXmlTag(block, 'News:Source') || extractXmlTag(block, 'source');

      if (!title || !rawLink) return;

      let directUrl = rawLink;
      try {
        const parsed = new URL(rawLink);
        const target = parsed.searchParams.get('url');
        if (target && /^https?:\/\//i.test(target)) {
          directUrl = target;
        }
      } catch (_) {}

      let source = xmlSource || 'Financial Press';
      if (!xmlSource) {
        try {
          source = new URL(directUrl).hostname.replace(/^www\./, '');
        } catch (_) {}
      }

      const cleanDesc = stripHtmlTags(rawDesc);

      items.push({
        id: `news_${sym}_bing_${idx}`,
        title,
        headline: title,
        source,
        url: directUrl,
        datetime: pubDate ? new Date(pubDate).getTime() : Date.now(),
        dateStr: pubDate
          ? new Date(pubDate).toLocaleDateString(isUS ? 'en-US' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
          : 'Recent',
        summary: cleanDesc.length > 20 ? cleanDesc : `${title}. Read full corporate coverage on ${source}.`,
        image: 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=600&q=80',
        category: 'Corporate Update'
      });
    });

    return items;
  } catch (err) {
    console.warn(`[CompanyNews] Bing News RSS failed for "${query}":`, err.message);
    return [];
  }
}

async function fetchGoogleNewsRss(query, sym, isUS) {
  const hl = isUS ? 'en-US' : 'en-IN';
  const gl = isUS ? 'US' : 'IN';
  const ceid = isUS ? 'US:en' : 'IN:en';
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
  try {
    const res = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*'
      },
      timeout: 5500
    });

    const xml = String(res.data || '');
    const items = [];
    const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

    itemMatches.slice(0, 18).forEach((block, idx) => {
      const rawTitle = extractXmlTag(block, 'title');
      const pubDate = extractXmlTag(block, 'pubDate');
      const rawDesc = extractXmlTag(block, 'description');
      const rawLink = extractXmlTag(block, 'link');
      const xmlSource = extractXmlTag(block, 'source');

      if (!rawTitle || !rawLink) return;

      // Google News titles often end with " - Source Name"
      let title = rawTitle;
      let source = xmlSource || 'Financial Press';
      const dashIdx = rawTitle.lastIndexOf(' - ');
      if (dashIdx > 18) {
        const maybeSource = rawTitle.slice(dashIdx + 3).trim();
        if (maybeSource.length > 1 && maybeSource.length <= 45) {
          title = rawTitle.slice(0, dashIdx).trim();
          if (!xmlSource) source = maybeSource;
        }
      }

      const cleanDesc = stripHtmlTags(rawDesc);

      items.push({
        id: `news_${sym}_gn_${idx}`,
        title,
        headline: title,
        source,
        url: rawLink,
        datetime: pubDate ? new Date(pubDate).getTime() : Date.now(),
        dateStr: pubDate
          ? new Date(pubDate).toLocaleDateString(isUS ? 'en-US' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
          : 'Recent',
        summary: cleanDesc.length > 25 && cleanDesc.toLowerCase() !== title.toLowerCase()
          ? cleanDesc
          : `${title}. Corporate market coverage from ${source}.`,
        image: 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=600&q=80',
        category: 'Corporate Update'
      });
    });

    return items;
  } catch (err) {
    console.warn(`[CompanyNews] Google News RSS failed for "${query}":`, err.message);
    return [];
  }
}

async function fetchYahooFinanceNews(query, sym, isUS) {
  try {
    const yRes = await axios.get(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&newsCount=15`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 4500
    });
    const yArticles = yRes.data?.news || [];
    return yArticles.map((a, idx) => ({
      id: `news_${sym}_yf_${idx}`,
      title: a.title,
      headline: a.title,
      source: a.publisher || 'Financial Press',
      url: a.link,
      datetime: (a.providerPublishTime || 0) * 1000 || Date.now(),
      dateStr: a.providerPublishTime
        ? new Date(a.providerPublishTime * 1000).toLocaleDateString(isUS ? 'en-US' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        : 'Recent',
      summary: `${a.title}. Verified corporate financial reporting via ${a.publisher || 'Financial Press'}.`,
      image: a.thumbnail?.resolutions?.[0]?.url || 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=600&q=80',
      category: 'Corporate Update'
    }));
  } catch (err) {
    console.warn(`[CompanyNews] Yahoo news failed for ${query}:`, err.message);
    return [];
  }
}

export async function fetchCompanySpecificNews(symbol, providedName = '') {
  const sym = (symbol || '').trim().toUpperCase().replace('.NS', '').replace('.BO', '');
  if (!sym) return [];

  const cacheKey = `${sym}::${cleanCompanyName(providedName).toUpperCase()}`;
  const cached = newsCache.get(cacheKey);
  if (cached && Array.isArray(cached.items) && cached.items.length > 0 && (Date.now() - cached.ts < CACHE_TTL)) {
    return cached.items;
  }

  const { name: companyName, isUS } = await resolveCompanyInfo(sym, providedName);
  const isRelevant = buildRelevanceMatcher(sym, companyName);
  let collected = [];

  if (isUS) {
    // 1. For US stocks, query Yahoo Finance + Google News RSS in parallel
    const [yahooItems, googleItems] = await Promise.all([
      fetchYahooFinanceNews(sym, sym, true),
      fetchGoogleNewsRss(`${companyName} ${sym} stock`, sym, true)
    ]);
    collected.push(...yahooItems.filter(isRelevant), ...googleItems.filter(isRelevant));

    if (collected.length < 6) {
      const bingItems = await fetchBingNewsRss(`"${companyName}" stock news`, 'en-US', sym, true);
      collected.push(...bingItems.filter(isRelevant));
    }
  } else {
    // 2. For Indian stocks, query Google News RSS + Yahoo Finance (.NS) + Bing News RSS in parallel
    const googleQuery = companyName !== sym
      ? `"${companyName}" OR ${sym} stock OR share`
      : `${sym} NSE stock news`;
    const bingQuery = companyName !== sym
      ? `${companyName} share news`
      : `${sym} NSE share news`;

    const [googleItems, yahooItems, bingItems] = await Promise.all([
      fetchGoogleNewsRss(googleQuery, sym, false),
      fetchYahooFinanceNews(`${sym}.NS`, sym, false),
      fetchBingNewsRss(bingQuery, 'en-IN', sym, false)
    ]);

    collected.push(
      ...googleItems.filter(isRelevant),
      ...yahooItems.filter(isRelevant),
      ...bingItems.filter(isRelevant)
    );

    // Broad fallback query on Google News if strict relevance filtered too many
    if (collected.length < 4) {
      const broadItems = await fetchGoogleNewsRss(`${companyName} India`, sym, false);
      collected.push(...broadItems.filter(isRelevant));
    }
  }

  collected = deduplicateArticles(collected)
    .sort((a, b) => (b.datetime || 0) - (a.datetime || 0))
    .slice(0, 12);

  if (collected.length > 0) {
    newsCache.set(cacheKey, { items: collected, ts: Date.now() });
    return collected;
  }

  // 3. Fallback: Official BSE India Corporate Announcements
  if (!isUS) {
    try {
      const bseAnnouncements = await fetchBseCorporateAnnouncements(sym);
      if (bseAnnouncements && bseAnnouncements.length > 0) {
        const bseNews = bseAnnouncements.slice(0, 10).map((b, idx) => ({
          id: `bse_news_${sym}_${idx}`,
          title: b.headline,
          headline: b.headline,
          source: 'BSE India Official Filing',
          url: b.bseUrl || b.pdfUrl,
          datetime: b.timestamp ? new Date(b.timestamp).getTime() : Date.now(),
          dateStr: b.date || 'Recent',
          summary: b.summary || `${b.headline}. Official regulatory announcement filed under Regulation 30.`,
          image: 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=600&q=80',
          category: b.type || 'Regulatory Disclosure'
        })).sort((a, b) => (b.datetime || 0) - (a.datetime || 0));
        newsCache.set(cacheKey, { items: bseNews, ts: Date.now() });
        return bseNews;
      }
    } catch (bseErr) {
      console.warn(`[CompanyNews] BSE fallback failed for ${sym}:`, bseErr.message);
    }
  }

  return [];
}
