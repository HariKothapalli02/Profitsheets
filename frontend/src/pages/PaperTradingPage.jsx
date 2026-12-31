import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import {
  Briefcase,
  Wallet,
  ArrowUpRight,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Search,
  GraduationCap,
  CheckCircle2,
  X,
  BarChart2,
  Eye,
  EyeOff,
  LogOut,
  Layers,
  Plus,
  Target,
  BarChart3,
  Activity,
  Star,
  PieChart,
  Newspaper,
  Settings,
  HelpCircle,
  Info,
  ChevronDown,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import MarketChart from '../components/ui/market-chart';
import GoogleAdSlot from '../components/GoogleAdSlot';
import NeoStoxOrderTicket from '../components/paper/NeoStoxOrderTicket';
import NeoStoxAnalyticsTab from '../components/paper/NeoStoxAnalyticsTab';
import PaperTradingGuestHero from '../components/paper/PaperTradingGuestHero';
import { computeHoldingsFromOrders, enrichHoldingsWithQuotes } from '../utils/holdings';
import { fetchWatchlist, getStoredWatchlist, addWatchlistSymbol } from '../utils/watchlist';
import { Pricing } from '../components/blocks/pricing';

const CONSENT_MESSAGES = [
  {
    id: 'en',
    label: 'English',
    title: 'For Educational & Practice Purposes Only',
    body: 'This Paper Trading terminal is strictly for educational and practice purposes only. All trades are simulated with virtual cash—no real money is involved, and ProfitSheets does not provide investment or financial advice.',
    ack: 'I understand and agree this is for educational purposes only.',
  },
  {
    id: 'hi',
    label: 'हिन्दी (Hindi)',
    title: 'केवल शैक्षिक और अभ्यास के उद्देश्य से',
    body: 'यह पेपर ट्रेडिंग टर्मिनल केवल शैक्षिक और अभ्यास के उद्देश्य से है। इसमें सभी ट्रेड वर्चुअल कैश से किए जाते हैं—कोई वास्तविक पैसा शामिल नहीं है, और ProfitSheets कोई निवेश या वित्तीय सलाह नहीं देता है।',
    ack: 'मैं समझता/समझती हूँ कि यह केवल शैक्षिक उद्देश्य के लिए है।',
  },
  {
    id: 'te',
    label: 'తెలుగు (Telugu)',
    title: 'కేవలం విద్యా మరియు అభ్యాస ప్రయోజనాల కోసం మాత్రమే',
    body: 'ఈ పేపర్ ట్రేడింగ్ టెర్మినల్ కేవలం విద్యా మరియు అభ్యాస ప్రయోజనాల కోసం మాత్రమే. ఇందులోని అన్ని ట్రేడ్‌లు వర్చువల్ క్యాష్‌తో జరుగుతాయి—నిజమైన డబ్బు ఏదీ ఉపయోగించబడదు, మరియు ProfitSheets ఎటువంటి పెట్టుబడి లేదా ఆర్థిక సలహాను అందించదు.',
    ack: 'ఇది కేవలం విద్యా ప్రయోజనాల కోసం మాత్రమేనని నేను అర్థం చేసుకున్నాను.',
  },
];

const DEFAULT_TERMINAL_SYMBOLS = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'TATAMOTORS', 'SIEMENS'];

const isVirtualOrder = (o) =>
  Boolean(
    o?.isDemo ||
      (o?.broker &&
        (String(o.broker).toLowerCase().includes('demo') ||
          String(o.broker).toLowerCase().includes('virtual')))
  );

export default function PaperTradingPage() {
  const navigate = useNavigate();
  const { user, token, loading: authLoading, fetchCurrentUser } = useAuth();
  const bottomDockRef = useRef(null);
  const [railSection, setRailSection] = useState('markets');
  const [historySubTab, setHistorySubTab] = useState('TODAY'); // 'TODAY' | 'ALL'
  const [headerIndices, setHeaderIndices] = useState([]);

  // Sidebar: 'PICKS' | 'WATCHLIST'
  const [sidebarTab, setSidebarTab] = useState('PICKS');
  const [watchlistQuotes, setWatchlistQuotes] = useState([]);
  const [watchlistLoading, setWatchlistLoading] = useState(true);

  // Admin Suggested Stocks
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(true);

  // Admin-configurable Pricing Plans
  const [pricingConfig, setPricingConfig] = useState(null);
  const [showPlansGate, setShowPlansGate] = useState(false);
  const [activatingPlan, setActivatingPlan] = useState(false);

  // Search inside sidebar
  const [paperSearch, setPaperSearch] = useState('');
  const [paperSearchResults, setPaperSearchResults] = useState([]);
  const [paperSearchLoading, setPaperSearchLoading] = useState(false);

  // Active Chart Stock
  const [activeStock, setActiveStock] = useState(null);
  const [chartCandles, setChartCandles] = useState([]);
  const [chartStatus, setChartStatus] = useState('loading');
  const [activeTf, setActiveTf] = useState('1D');
  const [showGraph, setShowGraph] = useState(true);
  const candleReqIdRef = useRef(0);
  const loadedBucketRef = useRef('');
  const activeSymbolRef = useRef('');
  activeSymbolRef.current = String(activeStock?.symbol || '').toUpperCase();

  // NeoStox Terminal Controls (Company Info Sidebar + Popup Order Ticket, SL/Target, Privacy Toggle)
  const [hideBalance, setHideBalance] = useState(false);
  const [showOrderPanel, setShowOrderPanel] = useState(true);
  const [orderPopupOpen, setOrderPopupOpen] = useState(false);
  const [orderPopupSide, setOrderPopupSide] = useState('BUY');
  const [orderPopupStock, setOrderPopupStock] = useState(null);
  const [activeCompanyInfo, setActiveCompanyInfo] = useState(null);
  const [loadingCompanyInfo, setLoadingCompanyInfo] = useState(false);
  const [companyNews, setCompanyNews] = useState([]);
  const [companyNewsLoading, setCompanyNewsLoading] = useState(false);

  // Fetch specific company news whenever activeStock changes while NEWS tab is active (or on demand)
  const fetchActiveCompanyNews = useCallback(async (sym, companyName = '', forceRefresh = false) => {
    const cleanSym = String(sym || '').trim().toUpperCase();
    if (!cleanSym) {
      setCompanyNews([]);
      return;
    }
    setCompanyNewsLoading(true);
    try {
      const res = await axios.get('/api/stocks/news', {
        params: {
          symbol: cleanSym,
          name: companyName || '',
          ...(forceRefresh ? { refresh: '1' } : {}),
        },
      });
      const list = Array.isArray(res.data?.news)
        ? res.data.news
        : Array.isArray(res.data)
          ? res.data
          : [];
      setCompanyNews(list);
    } catch (_) {
      setCompanyNews([]);
    } finally {
      setCompanyNewsLoading(false);
    }
  }, []);

  // Fetch live Nifty 50 & Sensex quotes for the top terminal status strip (paused when tab is hidden)
  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadTopIndices = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        const res = await axios.get('/api/stocks/indices');
        if (!active) return;
        const raw = Array.isArray(res.data?.indices)
          ? res.data.indices
          : Array.isArray(res.data)
            ? res.data
            : [];
        const picked = raw.filter((idx) => {
          const n = String(idx.name || idx.symbol || '').toUpperCase();
          return n.includes('NIFTY 50') || n === 'NIFTY' || n.includes('SENSEX');
        });
        setHeaderIndices(picked.slice(0, 2));
      } catch (_) {}
    };
    loadTopIndices();
    const id = setInterval(loadTopIndices, 30000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [user]);
  const [editingRiskPos, setEditingRiskPos] = useState(null);
  const [riskSlInput, setRiskSlInput] = useState('');
  const [riskTargetInput, setRiskTargetInput] = useState('');
  const [autoCloseNotice, setAutoCloseNotice] = useState(null);
  const autoClosingRef = useRef(new Set());
  const riskStorageKey = user?.id ? `ps_paper_risk_levels_${user.id}` : null;
  const [riskLevels, setRiskLevels] = useState({});

  // Load user-scoped Stop-Loss / Target levels whenever active user changes (prevents cross-account auto-liquidation)
  useEffect(() => {
    if (!riskStorageKey) {
      setRiskLevels({});
      return;
    }
    try {
      setRiskLevels(JSON.parse(window.localStorage.getItem(riskStorageKey) || '{}') || {});
    } catch {
      setRiskLevels({});
    }
  }, [riskStorageKey]);

  const handleSaveRiskLevels = useCallback((symbol, levels) => {
    const sym = String(symbol || '').toUpperCase();
    if (!sym || !riskStorageKey) return;
    setRiskLevels((prev) => {
      const next = { ...prev, [sym]: levels };
      try {
        window.localStorage.setItem(riskStorageKey, JSON.stringify(next));
      } catch (_) {}
      return next;
    });
  }, [riskStorageKey]);

  // Load real company overview & fundamentals for the active Paper Trading stock
  useEffect(() => {
    const sym = activeStock?.symbol;
    if (!sym) {
      setActiveCompanyInfo(null);
      return;
    }
    let cancelled = false;
    setLoadingCompanyInfo(true);
    axios
      .get(`/api/stocks/financials?symbol=${encodeURIComponent(sym)}`, { timeout: 10000 })
      .then((res) => {
        if (!cancelled && res.data && res.data.symbol) {
          setActiveCompanyInfo(res.data);
        }
      })
      .catch(() => {
        if (!cancelled) setActiveCompanyInfo(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingCompanyInfo(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeStock?.symbol]);

  // Close order popup on Escape key
  useEffect(() => {
    if (!orderPopupOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOrderPopupOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [orderPopupOpen]);

  // Orders & Active Paper Positions
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [enrichedPositions, setEnrichedPositions] = useState([]);
  const [bottomTab, setBottomTab] = useState('POSITIONS'); // 'POSITIONS' | 'PENDING'

  useEffect(() => {
    if (railSection === 'news' && activeStock?.symbol) {
      fetchActiveCompanyNews(activeStock.symbol, activeStock.name);
    }
  }, [railSection, activeStock?.symbol, activeStock?.name, fetchActiveCompanyNews]);
  const [exitingAll, setExitingAll] = useState(false);

  // Paper-only Order Modal state
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [tradeStock, setTradeStock] = useState(null);
  const [tradeAction, setTradeAction] = useState('BUY');

  // Educational Purpose Consent Modal (once per account, English/Hindi/Telugu)
  const consentStorageKey = user ? `ps_paper_consent_${String(user.id || user.email || 'user').toLowerCase()}` : null;
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [consentLang, setConsentLang] = useState('ALL');
  const [consentChecked, setConsentChecked] = useState(false);

  useEffect(() => {
    if (!consentStorageKey) return;
    try {
      const accepted = window.localStorage.getItem(consentStorageKey) === '1';
      setShowConsentModal(!accepted);
    } catch (_) {
      setShowConsentModal(false);
    }
  }, [consentStorageKey]);

  const handleAcceptConsent = () => {
    try {
      if (consentStorageKey) {
        window.localStorage.setItem(consentStorageKey, '1');
      }
    } catch (_) {}
    setShowConsentModal(false);
  };

  // Search stocks
  useEffect(() => {
    const q = paperSearch.trim();
    if (!q || q.length < 2) {
      setPaperSearchResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setPaperSearchLoading(true);
      try {
        const res = await axios.get(`/api/stocks/search?q=${encodeURIComponent(q)}`);
        setPaperSearchResults(res.data || []);
      } catch (_) {
        setPaperSearchResults([]);
      } finally {
        setPaperSearchLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [paperSearch]);

  // Fetch candles for active chart (continuous bucket caching — zero flicker when switching 30M/1H/1D or 1M..ALL)
  const fetchActiveCandles = useCallback(async (sym, tf = '1D', options = {}) => {
    if (!sym) return;
    const { silent = false } = options || {};
    const targetSym = String(sym).trim().toUpperCase();
    const cleanTf = String(tf || '1D').toUpperCase();
    const isIntradayTf = ['30M', '5M', '1H', '1D'].includes(cleanTf);
    const apiTf = isIntradayTf ? '1D' : '3Y';
    const bucketKey = `${targetSym}::${apiTf}`;

    if (!silent) {
      setActiveTf(cleanTf);
      // Already loaded this exact continuous series bucket -> instant 0ms switch, zero skeleton flash!
      if (loadedBucketRef.current === bucketKey) {
        return;
      }
      // Only show skeleton loader if switching to a brand-new stock (keep chart visible when crossing 1D <-> 1M)
      if (!loadedBucketRef.current.startsWith(`${targetSym}::`)) {
        setChartStatus('loading');
      }
    }
    const reqId = ++candleReqIdRef.current;
    try {
      const res = await axios.get(
        `/api/stocks/candles?symbol=${encodeURIComponent(targetSym)}&timeframe=${apiTf}${silent ? `&fresh=1&_t=${Date.now()}` : ''}`,
        { timeout: 12000, skipCache: silent }
      );
      // Discard out-of-order responses if user switched stock or timeframe while request was in flight
      if (reqId !== candleReqIdRef.current) return;
      if (activeSymbolRef.current && targetSym !== activeSymbolRef.current) return;

      const raw = res.data?.candles || [];
      if (raw.length > 0) {
        const normalized = raw
          .map((c) => ({
            t: c.t || (c.time ? c.time * 1000 : Date.now()),
            open: Number(c.open || c.close || 0),
            high: Number(c.high || c.close || 0),
            low: Number(c.low || c.close || 0),
            close: Number(c.close || 0),
            volume: Number(c.volume || 0),
          }))
          .filter((c) => Number.isFinite(c.close) && c.close > 0)
          .sort((a, b) => a.t - b.t);
        if (normalized.length > 0) {
          loadedBucketRef.current = bucketKey;
          setChartCandles(normalized);
          setChartStatus('ready');
        }
      } else if (!silent) {
        setChartCandles([]);
        setChartStatus('empty');
      }
    } catch (_) {
      if (reqId !== candleReqIdRef.current) return;
      if (!silent) {
        setChartCandles([]);
        setChartStatus('error');
      }
    }
  }, []);

  // Automatic 10-second live price & chart refresh on Paper Trading terminal (paused when tab is hidden)
  useEffect(() => {
    const sym = activeStock?.symbol;
    if (!sym) return;
    let isMounted = true;
    let pollTick = 0;

    const pollPaperLive = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      pollTick += 1;
      try {
        const isIntraday = ['30M', '5M', '1H', '1D'].includes(String(activeTf || '').toUpperCase());
        const shouldRefreshCandles = isIntraday && pollTick % 6 === 0;
        const [quoteRes] = await Promise.all([
          axios.get(`/api/stocks/quote?symbol=${encodeURIComponent(sym)}&fresh=1&_t=${Date.now()}`, { timeout: 8000, skipCache: true }),
          shouldRefreshCandles ? fetchActiveCandles(sym, activeTf, { silent: true }) : Promise.resolve()
        ]);
        const q = quoteRes.data;
        if (!isMounted || !q) return;
        const nextPrice = Number(q.currentPrice ?? q.price);
        setActiveStock((prev) => {
          if (!prev || prev.symbol !== sym) return prev;
          return {
            ...prev,
            ...q,
            currentPrice: Number.isFinite(nextPrice) && nextPrice > 0 ? nextPrice : prev.currentPrice,
            price: Number.isFinite(nextPrice) && nextPrice > 0 ? nextPrice : prev.price,
          };
        });
        if (Number.isFinite(nextPrice) && nextPrice > 0) {
          setChartCandles((prev) => {
            if (!Array.isArray(prev) || prev.length === 0) return prev;
            const last = prev[prev.length - 1];
            if (last.close === nextPrice) return prev;
            const next = prev.slice();
            next[next.length - 1] = {
              ...last,
              close: nextPrice,
              high: Math.max(last.high, nextPrice),
              low: Math.min(last.low, nextPrice),
            };
            return next;
          });
        }
      } catch (_) {}
    };

    const intervalId = setInterval(pollPaperLive, 10000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        pollPaperLive();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [activeStock?.symbol, activeTf, fetchActiveCandles]);

  const selectChartStock = useCallback(
    async (stockOrSymbol) => {
      if (!stockOrSymbol) return;
      if (typeof stockOrSymbol === 'string') {
        const sym = stockOrSymbol.trim().toUpperCase();
        try {
          const res = await axios.get(`/api/stocks/quote?symbol=${encodeURIComponent(sym)}`);
          const q = res.data || { symbol: sym, name: sym, currentPrice: 0, exchange: 'NSE' };
          setActiveStock(q);
          fetchActiveCandles(q.symbol, activeTf);
        } catch (_) {
          setActiveStock({ symbol: sym, name: sym, currentPrice: 0, exchange: 'NSE' });
          fetchActiveCandles(sym, activeTf);
        }
      } else {
        setActiveStock(stockOrSymbol);
        fetchActiveCandles(stockOrSymbol.symbol, activeTf);
      }
    },
    [activeTf, fetchActiveCandles]
  );

  // Fetch per-user Watchlist + Quotes (strictly scoped to the logged-in user; never injects shared defaults)
  const loadWatchlistSidebar = useCallback(async () => {
    setWatchlistLoading(true);
    try {
      let syms = [];
      if (user && token) {
        syms = await fetchWatchlist(token);
      } else {
        syms = getStoredWatchlist();
      }
      const cleanSyms = Array.isArray(syms) ? syms.filter(Boolean) : [];
      if (cleanSyms.length === 0) {
        setWatchlistQuotes([]);
        // Still ensure the chart loads a default stock even if this user's personal watchlist is empty
        setActiveStock((prev) => {
          if (prev) return prev;
          const fallbackSym = DEFAULT_TERMINAL_SYMBOLS[0] || 'RELIANCE';
          axios
            .get(`/api/stocks/quote?symbol=${encodeURIComponent(fallbackSym)}`)
            .then((r) => {
              const q = r.data;
              if (q && q.symbol) {
                setActiveStock((cur) => cur || q);
                fetchActiveCandles(q.symbol, '1D');
              }
            })
            .catch(() => {});
          return prev;
        });
        return;
      }
      const qRes = await axios.post('/api/stocks/batch', { symbols: cleanSyms });
      const stocks = qRes.data?.stocks || [];
      setWatchlistQuotes(stocks);
      setActiveStock((prev) => {
        if (prev) return prev;
        const first = stocks[0];
        if (first) {
          fetchActiveCandles(first.symbol, '1D');
          return first;
        }
        return null;
      });
    } catch (_) {
      setWatchlistQuotes([]);
    } finally {
      setWatchlistLoading(false);
    }
  }, [user?.id, token, fetchActiveCandles]);

  // Fetch Admin Suggestions
  const fetchAdminSuggestions = useCallback(async () => {
    setSuggestionsLoading(true);
    try {
      const cfgRes = await axios.get('/api/config/paper-suggestions');
      const baseList = Array.isArray(cfgRes.data?.suggestions) ? cfgRes.data.suggestions : [];
      if (baseList.length === 0) {
        setSuggestions([]);
        return;
      }
      const syms = baseList.map((s) => s.symbol);
      const quotesMap = new Map();
      try {
        const qRes = await axios.post('/api/stocks/batch', { symbols: syms });
        (qRes.data?.stocks || []).forEach((q) => {
          quotesMap.set(String(q.symbol || '').toUpperCase(), q);
        });
      } catch (_) {}

      setSuggestions(
        baseList.map((item) => {
          const q = quotesMap.get(item.symbol) || {};
          return {
            ...item,
            name: q.name || item.symbol,
            currentPrice: Number(q.currentPrice || q.price || 0),
            changePercent: Number(q.changePercent || 0),
            currency: q.currency || 'INR',
            exchange: q.exchange || 'NSE',
          };
        })
      );
    } catch (_) {
      setSuggestions([]);
    } finally {
      setSuggestionsLoading(false);
    }
  }, []);

  // Fetch User Paper Orders & Enrich Active Positions
  const fetchPaperOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setEnrichedPositions([]);
      setOrdersLoading(false);
      return;
    }
    setOrdersLoading(true);
    try {
      const res = await axios.get('/api/user/orders');
      const allOrders = res.data?.orders || [];
      setOrders(allOrders);

      const base = computeHoldingsFromOrders(allOrders, { paperOnly: true });
      if (base.length === 0) {
        setEnrichedPositions([]);
      } else {
        try {
          const batchRes = await axios.post('/api/stocks/batch', {
            symbols: base.map((h) => h.symbol),
          });
          setEnrichedPositions(enrichHoldingsWithQuotes(base, batchRes.data?.stocks || []));
        } catch (_) {
          setEnrichedPositions(enrichHoldingsWithQuotes(base, []));
        }
      }
    } catch (_) {
      setOrders([]);
      setEnrichedPositions([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadWatchlistSidebar();
    fetchAdminSuggestions();
    axios
      .get('/api/config/pricing')
      .then((res) => {
        if (res.data) setPricingConfig(res.data);
      })
      .catch(() => {});
  }, [loadWatchlistSidebar, fetchAdminSuggestions]);

  useEffect(() => {
    fetchPaperOrders();
  }, [fetchPaperOrders]);

  const openPaperTrade = async (stockOrSymbol, side = 'BUY') => {
    if (!stockOrSymbol) return;
    let resolvedStock = null;
    if (typeof stockOrSymbol === 'string') {
      try {
        const res = await axios.get(`/api/stocks/quote?symbol=${encodeURIComponent(stockOrSymbol)}`);
        resolvedStock = res.data || { symbol: stockOrSymbol, name: stockOrSymbol, currentPrice: 0 };
      } catch (_) {
        resolvedStock = { symbol: stockOrSymbol, name: stockOrSymbol, currentPrice: 0 };
      }
    } else {
      resolvedStock = stockOrSymbol;
    }
    setOrderPopupStock(resolvedStock);
    setOrderPopupSide(side);
    setOrderPopupOpen(true);
  };

  const handleQuickSearchAction = async (symbol, side) => {
    setPaperSearch('');
    setPaperSearchResults([]);
    await openPaperTrade(symbol, side);
  };

  // Exit a single active paper position at LTP
  const handleExitPosition = useCallback(async (pos, reasonLabel = '') => {
    if (!pos || pos.shares <= 0) return;
    const sym = String(pos.symbol || '').toUpperCase();
    try {
      await axios.post('/api/user/orders', {
        symbol: sym,
        action: 'SELL',
        quantity: Number(pos.shares),
        price: Number(pos.ltp || pos.avgPrice || 0),
        exchange: pos.exchange || 'NSE',
        orderType: 'MARKET',
        product: pos.product || 'CNC',
        broker: reasonLabel ? `ProfitSheets Virtual Demo (${reasonLabel})` : 'Virtual Demo',
        isDemo: true,
      });
      handleSaveRiskLevels(sym, { sl: null, target: null });
      // Clear saved SL/Target rules for exited positions
      if (riskStorageKey) {
        setRiskLevels({});
        try { window.localStorage.removeItem(riskStorageKey); } catch (_) {}
      }
      await fetchCurrentUser();
      await fetchPaperOrders();
      return true;
    } catch (err) {
      if (!reasonLabel) {
        alert(err.response?.data?.error || 'Could not exit position');
      }
      return false;
    }
  }, [fetchCurrentUser, fetchPaperOrders, handleSaveRiskLevels]);

  // 10-second live LTP refresh for ALL open positions (so SL & Target monitor works for every holding)
  const openSymbolsKey = useMemo(
    () =>
      enrichedPositions
        .map((p) => String(p.symbol || '').toUpperCase())
        .filter(Boolean)
        .sort()
        .join(','),
    [enrichedPositions]
  );

  useEffect(() => {
    if (!openSymbolsKey) return;
    let mounted = true;
    const symbols = openSymbolsKey.split(',').filter(Boolean);

    const refreshPositionsLtp = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        const res = await axios.post('/api/stocks/batch', { symbols }, { skipCache: true });
        const quotes = res.data?.stocks || [];
        if (!mounted || quotes.length === 0) return;
        const quoteMap = new Map(
          quotes.map((q) => [String(q.symbol || '').toUpperCase(), q])
        );
        setEnrichedPositions((prev) =>
          prev.map((pos) => {
            const q = quoteMap.get(String(pos.symbol || '').toUpperCase());
            const nextLtp = Number(q?.currentPrice ?? q?.price);
            if (!Number.isFinite(nextLtp) || nextLtp <= 0 || nextLtp === pos.ltp) return pos;
            const currentValue = Number((nextLtp * pos.shares).toFixed(2));
            const pnl = Number((currentValue - pos.buyValue).toFixed(2));
            const netChgPct = pos.buyValue > 0 ? Number(((pnl / pos.buyValue) * 100).toFixed(2)) : 0;
            return { ...pos, ltp: nextLtp, currentValue, pnl, netChgPct };
          })
        );
      } catch (_) {}
    };

    const intervalId = setInterval(refreshPositionsLtp, 10000);
    return () => {
      mounted = false;
      clearInterval(intervalId);
    };
  }, [openSymbolsKey]);

  // Keep matching open position's LTP synced immediately whenever activeStock price ticks
  useEffect(() => {
    const sym = String(activeStock?.symbol || '').toUpperCase();
    const nextLtp = Number(activeStock?.currentPrice ?? activeStock?.price);
    if (!sym || !Number.isFinite(nextLtp) || nextLtp <= 0) return;
    setEnrichedPositions((prev) => {
      let changed = false;
      const next = prev.map((pos) => {
        if (String(pos.symbol || '').toUpperCase() !== sym || pos.ltp === nextLtp) return pos;
        changed = true;
        const currentValue = Number((nextLtp * pos.shares).toFixed(2));
        const pnl = Number((currentValue - pos.buyValue).toFixed(2));
        const netChgPct = pos.buyValue > 0 ? Number(((pnl / pos.buyValue) * 100).toFixed(2)) : 0;
        return { ...pos, ltp: nextLtp, currentValue, pnl, netChgPct };
      });
      return changed ? next : prev;
    });
  }, [activeStock?.symbol, activeStock?.currentPrice, activeStock?.price]);

  // Automatic Stop-Loss & Target Square-Off Engine
  useEffect(() => {
    if (!enrichedPositions.length) return;

    enrichedPositions.forEach((pos) => {
      const sym = String(pos.symbol || '').toUpperCase();
      const ltp = Number(pos.ltp || 0);
      if (!sym || pos.shares <= 0 || ltp <= 0) return;
      if (autoClosingRef.current.has(sym)) return;

      const risk = riskLevels[sym];
      if (!risk) return;

      const targetNum = Number(risk.target || 0);
      const slNum = Number(risk.sl || 0);
      const targetHit = targetNum > 0 && ltp >= targetNum;
      const slHit = slNum > 0 && ltp <= slNum;

      if (!targetHit && !slHit) return;

      const triggerType = targetHit ? 'TARGET' : 'SL';
      const reason = targetHit
        ? `Target ₹${targetNum.toFixed(2)} Hit`
        : `Stop-Loss ₹${slNum.toFixed(2)} Hit`;

      autoClosingRef.current.add(sym);
      handleExitPosition(pos, reason)
        .then((ok) => {
          if (ok) {
            setAutoCloseNotice({
              type: triggerType,
              symbol: sym,
              qty: pos.shares,
              price: ltp,
              reason,
              time: new Date().toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
            });
          }
        })
        .finally(() => {
          autoClosingRef.current.delete(sym);
        });
    });
  }, [enrichedPositions, riskLevels, handleExitPosition]);

  // Exit all active paper positions
  const handleExitAll = async () => {
    if (enrichedPositions.length === 0 || exitingAll) return;
    if (!window.confirm(`Exit all ${enrichedPositions.length} active paper position(s) at market LTP?`)) return;
    setExitingAll(true);
    try {
      for (const pos of enrichedPositions) {
        if (pos.shares > 0) {
          await axios.post('/api/user/orders', {
            symbol: pos.symbol,
            action: 'SELL',
            quantity: Number(pos.shares),
            price: Number(pos.ltp || pos.avgPrice || 0),
            exchange: pos.exchange || 'NSE',
            orderType: 'MARKET',
            product: pos.product || 'CNC',
            broker: 'Virtual Demo',
            isDemo: true,
          });
        }
      }
      // Clear saved SL/Target rules for exited positions
      if (riskStorageKey) {
        setRiskLevels({});
        try { window.localStorage.removeItem(riskStorageKey); } catch (_) {}
      }
      await fetchCurrentUser();
      await fetchPaperOrders();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to exit all positions');
    } finally {
      setExitingAll(false);
    }
  };

  const paperOrders = useMemo(() => orders.filter(isVirtualOrder), [orders]);
  const pendingPaperOrders = useMemo(
    () => paperOrders.filter((o) => o.status === 'PENDING' || o.status === 'OPEN'),
    [paperOrders]
  );
  const todaysPaperHistory = useMemo(() => {
    const toLocalDayKey = (dt) => {
      const d = new Date(dt);
      if (Number.isNaN(d.getTime())) return '';
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const todayKey = toLocalDayKey(new Date());
    return paperOrders.filter((o) => {
      const raw = o.timestamp || o.createdAt;
      return raw && toLocalDayKey(raw) === todayKey;
    });
  }, [paperOrders]);

  const totalActivePnl = useMemo(
    () => enrichedPositions.reduce((sum, p) => sum + Number(p.pnl || 0), 0),
    [enrichedPositions]
  );

  // Actual capital/margin deployed: MIS uses 5x leverage (20% cash margin), CNC uses 100% cash
  const totalInvested = useMemo(
    () =>
      enrichedPositions.reduce((sum, p) => {
        const isMisPos = String(p.product || '').toUpperCase() === 'MIS';
        const buyVal = Number(p.buyValue || 0);
        return sum + (isMisPos ? buyVal / 5 : buyVal);
      }, 0),
    [enrichedPositions]
  );

  // Actual current equity in open positions = Margin Deployed + Unrealized P&L
  // So Available Cash + Current Equity = Exact Total Account Equity!
  const totalCurrentVal = useMemo(
    () => Math.max(0, totalInvested + totalActivePnl),
    [totalInvested, totalActivePnl]
  );

  const activeAvailableShares = useMemo(() => {
    if (!activeStock?.symbol) return 0;
    const match = enrichedPositions.find(
      (p) => String(p.symbol || '').toUpperCase() === String(activeStock.symbol).toUpperCase()
    );
    return match ? Number(match.shares || 0) : 0;
  }, [activeStock?.symbol, enrichedPositions]);

  if (authLoading) {
    return (
      <div className="w-full max-w-[1720px] mx-auto py-20 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#00b386] animate-spin" />
        <span className="text-xs font-mono text-slate-400">Loading Paper Trading Terminal...</span>
      </div>
    );
  }

  if (!user) {
    return <PaperTradingGuestHero />;
  }

  const walletBalance = Number(user.walletBalance ?? 0);
  const activeSidebarItems = enrichedPositions.map((p) => ({
    symbol: p.symbol,
    name: p.name || p.symbol,
    currentPrice: Number(p.ltp || p.avgPrice || 0),
    changePercent: Number(p.netChgPct || 0),
    exchange: p.exchange || 'NSE',
    currency: p.currencySymbol === '$' ? 'USD' : 'INR',
    tag: `${p.shares} · ${p.product || 'CNC'}`,
  }));
  const sidebarList =
    railSection === 'watchlist'
      ? watchlistQuotes
      : sidebarTab === 'ACTIVE'
        ? activeSidebarItems
        : suggestions;
  const activeCurrSym = activeStock?.currency === 'USD' ? '$' : '₹';

  const handleSelectPlan = async (plan) => {
    if (!plan || activatingPlan) return;
    setActivatingPlan(true);
    try {
      await axios.post('/api/user/paper-plan', { planName: plan.name });
      await fetchCurrentUser();
      setShowPlansGate(false);
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not activate plan';
      alert(msg);
      if (err.response?.data?.requiresPayment) {
        setShowPlansGate(false);
      }
    } finally {
      setActivatingPlan(false);
    }
  };

  const mustChoosePlan = Boolean(!user.paperPlan && pricingConfig?.enabled !== false && pricingConfig?.plans?.length > 0);
  const showingPlansInline = Boolean((mustChoosePlan || showPlansGate) && pricingConfig?.plans?.length > 0);

  return (
    <div className="w-full max-w-[1760px] mx-auto pb-10 font-sans">
      <div className="flex items-stretch gap-3 min-h-[calc(100dvh-130px)]">
        {/* LEFT VERTICAL ICON RAIL (DESKTOP — COMPACT 96px BOLD ICON+LABEL, LOCKED STICKY FULL-HEIGHT) */}
        <nav
          aria-label="Paper Terminal Navigation"
          className="hidden xl:flex flex-col justify-between items-center w-[96px] shrink-0 ps-paper-card border-r border-[#c8dcd3] py-2.5 pr-2 pl-1 sticky top-[72px] h-[calc(100dvh-92px)] self-start overflow-y-auto no-scrollbar"
        >
          <div className="w-full flex flex-col items-center gap-1">
            {[
              {
                id: 'markets',
                label: 'Markets',
                icon: BarChart3,
                onClick: () => {
                  setShowPlansGate(false);
                  setRailSection('markets');
                  setSidebarTab('PICKS');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                },
              },
              {
                id: 'watchlist',
                label: 'Watchlist',
                icon: Star,
                onClick: () => {
                  setShowPlansGate(false);
                  setRailSection('watchlist');
                  setSidebarTab('WATCHLIST');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                },
              },
              {
                id: 'portfolio',
                label: 'Portfolio',
                icon: Briefcase,
                onClick: () => {
                  setShowPlansGate(false);
                  setRailSection('portfolio');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                },
              },
              {
                id: 'history',
                label: 'History',
                icon: Clock,
                onClick: () => {
                  setShowPlansGate(false);
                  setRailSection('history');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                },
              },
              {
                id: 'analytics',
                label: 'Analytics',
                icon: PieChart,
                onClick: () => {
                  setShowPlansGate(false);
                  setRailSection('analytics');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                },
              },
              {
                id: 'news',
                label: 'News',
                icon: Newspaper,
                onClick: () => {
                  setShowPlansGate(false);
                  setRailSection('news');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                },
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = !showingPlansInline && railSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={item.onClick}
                  className={`relative w-full py-3 px-1 rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009973]/40 ${
                    active
                      ? 'text-[#008f6b] font-bold'
                      : 'text-[#243b53] font-semibold hover:bg-[#f2f8f5] hover:text-[#142d36]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="paper-sidebar-active"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-2xl bg-[#dff7ec]"
                    />
                  )}
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[4.5px] rounded-r-full bg-[#009973] z-10" />
                  )}
                  <Icon
                    className="relative z-10 w-[25px] h-[25px]"
                    strokeWidth={active ? 2.2 : 1.85}
                    aria-hidden="true"
                  />
                  <span className="relative z-10 text-[12px] leading-none tracking-tight">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="w-full flex flex-col items-center gap-1 pt-2.5 border-t border-[#e4efea]">
            <button
              type="button"
              aria-current={showingPlansInline ? 'page' : undefined}
              onClick={() => setShowPlansGate(true)}
              className={`relative w-full py-3 px-1 rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009973]/40 ${
                showingPlansInline
                  ? 'text-[#008f6b] font-bold'
                  : 'text-[#008261] font-semibold hover:bg-[#eaf7f1]'
              }`}
            >
              {showingPlansInline && (
                <motion.span
                  layoutId="paper-sidebar-active"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-2xl bg-[#dff7ec]"
                />
              )}
              {showingPlansInline && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[4.5px] rounded-r-full bg-[#009973] z-10" />
              )}
              <Sparkles
                className="relative z-10 w-[24px] h-[24px]"
                strokeWidth={showingPlansInline ? 2.2 : 1.9}
                aria-hidden="true"
              />
              <span className="relative z-10 text-[12px] leading-none tracking-tight">Pricing</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setConsentChecked(true);
                setShowConsentModal(true);
              }}
              className="w-full py-3 px-1 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-[#b45309] font-semibold hover:bg-[#fff5e6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
            >
              <Info className="w-[24px] h-[24px]" strokeWidth={1.9} aria-hidden="true" />
              <span className="text-[12px] leading-none tracking-tight">Disclaimer</span>
            </button>
          </div>
        </nav>

        {/* MAIN TERMINAL CONTENT (SEPARATE VIEWS FOR PRICING, PORTFOLIO, HISTORY, ANALYTICS, NEWS & MARKETS) */}
        <div className="flex-1 min-w-0 space-y-3">
          {/* Mobile / Tablet Quick Page Switcher (mirrors Left Rail) */}
          <div className="flex xl:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: 'markets', label: 'Markets', active: !showingPlansInline && (railSection === 'markets' || railSection === 'watchlist'), onClick: () => { setShowPlansGate(false); setRailSection('markets'); } },
              { id: 'portfolio', label: `Portfolio (${enrichedPositions.length})`, active: !showingPlansInline && railSection === 'portfolio', onClick: () => { setShowPlansGate(false); setRailSection('portfolio'); } },
              { id: 'history', label: `History (${paperOrders.length})`, active: !showingPlansInline && railSection === 'history', onClick: () => { setShowPlansGate(false); setRailSection('history'); } },
              { id: 'analytics', label: 'Analytics', active: !showingPlansInline && railSection === 'analytics', onClick: () => { setShowPlansGate(false); setRailSection('analytics'); } },
              { id: 'news', label: activeStock?.symbol ? `${activeStock.symbol} News` : 'News', active: !showingPlansInline && railSection === 'news', onClick: () => { setShowPlansGate(false); setRailSection('news'); } },
              { id: 'pricing', label: 'Pricing', active: showingPlansInline, onClick: () => setShowPlansGate(true) },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={tab.onClick}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  tab.active
                    ? 'bg-[#009973] text-white border-[#009973]'
                    : 'bg-white text-[#48626b] border-[#d4e3dc] hover:bg-[#f0f7f4]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {showingPlansInline ? (
            <div className="ps-paper-card p-4 sm:p-6 space-y-4">
              {user.paperPlan && (
                <div className="flex items-center justify-between pb-3 border-b border-[#e4efea]">
                  <span className="text-xs font-semibold text-[#567079]">
                    Current Plan: <strong className="text-[#142d36]">{user.paperPlan}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPlansGate(false)}
                    className="px-3.5 py-1.5 rounded-full border border-[#d4e3dc] bg-white hover:bg-[#f2f8f5] text-xs font-bold text-[#142d36] cursor-pointer transition-colors"
                  >
                    Back to Terminal
                  </button>
                </div>
              )}
              <Pricing
                plans={pricingConfig.plans}
                title={pricingConfig.title}
                description={pricingConfig.description}
                currencySymbol={pricingConfig.currencySymbol || '₹'}
                onSelectPlan={handleSelectPlan}
              />
            </div>
          ) : railSection === 'portfolio' ? (
            /* DEDICATED PORTFOLIO PAGE */
            <div className="space-y-3">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="ps-paper-card p-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#567079] block">Available Cash</span>
                  <span className="text-lg sm:text-xl font-mono font-bold text-[#008261] tabular-nums mt-1 block">
                    ₹{walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="ps-paper-card p-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#567079] block">Invested Margin</span>
                  <span className="text-lg sm:text-xl font-mono font-bold text-[#142d36] tabular-nums mt-1 block">
                    ₹{totalInvested.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="ps-paper-card p-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#567079] block">Current Value</span>
                  <span className="text-lg sm:text-xl font-mono font-bold text-[#142d36] tabular-nums mt-1 block">
                    ₹{totalCurrentVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="ps-paper-card p-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#567079] block">Active P&amp;L</span>
                  <span className={`text-lg sm:text-xl font-mono font-bold tabular-nums mt-1 block ${totalActivePnl >= 0 ? 'text-[#008261]' : 'text-rose-600'}`}>
                    {totalActivePnl >= 0 ? '+' : '-'}₹{Math.abs(totalActivePnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div className="ps-paper-card overflow-hidden">
                <div className="px-4 py-3 border-b border-[#e4efea] flex flex-wrap items-center justify-between gap-2 bg-[#f9fcfb]">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-[#009973]" />
                    <h2 className="text-sm font-bold text-[#142d36]">Active Portfolio Positions ({enrichedPositions.length})</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    {enrichedPositions.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExitAll}
                        disabled={exitingAll}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{exitingAll ? 'Exiting...' : 'Exit All'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => { fetchPaperOrders(); fetchCurrentUser(); }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#d4e3dc] bg-white hover:bg-[#f2f8f5] text-[11px] font-semibold text-[#142d36] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>
                {enrichedPositions.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <Briefcase className="w-8 h-8 text-[#8aa59c] mx-auto" />
                    <p className="text-sm font-bold text-[#142d36]">No open positions in your portfolio</p>
                    <button
                      type="button"
                      onClick={() => setRailSection('markets')}
                      className="px-4 py-2 rounded-full bg-[#009973] hover:bg-[#008261] text-white text-xs font-bold cursor-pointer"
                    >
                      Explore Markets &amp; Trade
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left border-collapse">
                      <thead>
                        <tr className="bg-[#f9fcfb] border-b border-[#e4efea] text-[11px] font-semibold text-[#567079]">
                          <th className="py-2.5 px-4">Instrument</th>
                          <th className="py-2.5 px-3">Product</th>
                          <th className="py-2.5 px-3 text-right">Qty</th>
                          <th className="py-2.5 px-3 text-right">Avg Price</th>
                          <th className="py-2.5 px-3 text-right">LTP</th>
                          <th className="py-2.5 px-3 text-right">Current Value</th>
                          <th className="py-2.5 px-4 text-right">P&amp;L</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e4efea] text-xs font-mono">
                        {enrichedPositions.map((pos) => {
                          const isGain = pos.pnl >= 0;
                          const currSym = pos.currencySymbol || '₹';
                          return (
                            <tr key={`${pos.symbol}-${pos.product || 'CNC'}`} className="hover:bg-[#f6fbf8]">
                              <td className="py-2.5 px-4 font-sans font-bold text-[#142d36]">
                                <button type="button" onClick={() => { selectChartStock(pos.symbol); setRailSection('markets'); }} className="hover:text-[#008261] cursor-pointer">
                                  {pos.symbol}
                                </button>
                                <span className="ml-1.5 text-[10px] font-mono text-[#6b858e]">{pos.exchange || 'NSE'}</span>
                              </td>
                              <td className="py-2.5 px-3 text-[#48626b]">{pos.product || 'CNC'}</td>
                              <td className="py-2.5 px-3 text-right font-bold">{pos.shares}</td>
                              <td className="py-2.5 px-3 text-right">{currSym}{Number(pos.avgPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td className="py-2.5 px-3 text-right font-bold">{currSym}{Number(pos.ltp || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td className="py-2.5 px-3 text-right font-bold">{currSym}{Number(pos.currentValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td className={`py-2.5 px-4 text-right font-bold ${isGain ? 'text-[#008261]' : 'text-rose-600'}`}>
                                {isGain ? '+' : '-'}{currSym}{Math.abs(pos.pnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({isGain ? '+' : ''}{pos.netChgPct.toFixed(2)}%)
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : railSection === 'history' ? (
            /* DEDICATED HISTORY PAGE (DAY'S HISTORY & FULL ORDER HISTORY) */
            <div className="ps-paper-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[#e4efea] flex flex-wrap items-center justify-between gap-2 bg-[#f9fcfb]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHistorySubTab('TODAY')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                      historySubTab === 'TODAY' ? 'bg-[#009973] text-white' : 'bg-[#eef6f2] text-[#48626b] hover:bg-[#dff0e8]'
                    }`}
                  >
                    <span>Day&apos;s History</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${historySubTab === 'TODAY' ? 'bg-white/20 text-white' : 'bg-white text-[#142d36]'}`}>
                      {todaysPaperHistory.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistorySubTab('ALL')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                      historySubTab === 'ALL' ? 'bg-[#009973] text-white' : 'bg-[#eef6f2] text-[#48626b] hover:bg-[#dff0e8]'
                    }`}
                  >
                    <span>Order History</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${historySubTab === 'ALL' ? 'bg-white/20 text-white' : 'bg-white text-[#142d36]'}`}>
                      {paperOrders.length}
                    </span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => fetchPaperOrders()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4e3dc] bg-white hover:bg-[#f2f8f5] text-[11px] font-semibold text-[#142d36] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>

              {(() => {
                const rows = historySubTab === 'TODAY' ? todaysPaperHistory : paperOrders;
                if (rows.length === 0) {
                  return (
                    <div className="py-12 text-center space-y-1.5">
                      <Clock className="w-7 h-7 text-[#8aa59c] mx-auto" />
                      <p className="text-xs font-semibold text-[#142d36]">
                        {historySubTab === 'TODAY' ? 'No paper trades recorded today.' : 'No paper order history recorded yet.'}
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[740px] text-left border-collapse">
                      <thead>
                        <tr className="bg-[#f9fcfb] border-b border-[#e4efea] text-[11px] font-semibold text-[#567079]">
                          <th className="py-2.5 px-4">Order Date</th>
                          <th className="py-2.5 px-3">Instrument</th>
                          <th className="py-2.5 px-3">Side</th>
                          <th className="py-2.5 px-3">Type</th>
                          <th className="py-2.5 px-3 text-right">Qty</th>
                          <th className="py-2.5 px-3 text-right">Price</th>
                          <th className="py-2.5 px-3 text-right">Total</th>
                          <th className="py-2.5 px-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e4efea] text-xs font-mono">
                        {rows.map((o) => (
                          <tr key={o.id} className="hover:bg-[#f6fbf8]">
                            <td className="py-2.5 px-4 text-[#567079] whitespace-nowrap">
                              {new Date(o.timestamp || o.createdAt).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: historySubTab === 'ALL' ? '2-digit' : undefined,
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="py-2.5 px-3 font-sans font-bold text-[#142d36]">
                              <Link to={`/company/${o.symbol}?mode=paper`} className="hover:text-[#008261]">
                                {o.symbol}
                              </Link>
                              <span className="ml-1.5 text-[10px] font-normal text-[#6b858e]">{o.exchange || 'NSE'}</span>
                            </td>
                            <td className={`py-2.5 px-3 font-bold ${o.action === 'BUY' ? 'text-[#008261]' : 'text-rose-600'}`}>
                              {o.action}
                            </td>
                            <td className="py-2.5 px-3 font-sans text-[#48626b]">
                              {o.orderType || 'MARKET'} · {o.product || 'CNC'}
                            </td>
                            <td className="py-2.5 px-3 text-right">{o.quantity}</td>
                            <td className="py-2.5 px-3 text-right">₹{Number(o.executedPrice || o.price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td className="py-2.5 px-3 text-right font-bold">₹{Number(o.total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td className={`py-2.5 px-4 text-right font-bold ${
                              o.status === 'CANCELLED' || o.status === 'REJECTED'
                                ? 'text-slate-500'
                                : o.status === 'PENDING' || o.status === 'OPEN'
                                ? 'text-amber-600'
                                : 'text-[#008261]'
                            }`}>
                              {o.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          ) : railSection === 'analytics' ? (
            /* DEDICATED ANALYTICS PAGE */
            <div className="ps-paper-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[#e4efea] flex items-center justify-between bg-[#f9fcfb]">
                <div className="flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-[#009973]" />
                  <h2 className="text-sm font-bold text-[#142d36]">Performance &amp; Trade Analytics</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setRailSection('markets')}
                  className="px-3 py-1.5 rounded-full border border-[#d4e3dc] bg-white hover:bg-[#f2f8f5] text-[11px] font-bold text-[#142d36] cursor-pointer"
                >
                  Back to Terminal
                </button>
              </div>
              <NeoStoxAnalyticsTab
                orders={paperOrders}
                positions={enrichedPositions}
                walletBalance={walletBalance}
                totalInvested={totalInvested}
                totalActivePnl={totalActivePnl}
              />
            </div>
          ) : railSection === 'news' ? (
            /* DEDICATED COMPANY-SPECIFIC NEWS PAGE */
            <div className="ps-paper-card p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e4efea]">
                <div>
                  <h2 className="text-base font-bold text-[#142d36] flex items-center gap-2">
                    <Newspaper className="w-4 h-4 text-[#009973]" />
                    <span>
                      {activeStock?.symbol
                        ? `${activeStock.symbol} — ${activeStock.name || 'Company'} News`
                        : 'Company News'}
                    </span>
                  </h2>
                  <p className="text-xs text-[#567079] mt-0.5">
                    Specific corporate headlines for your selected company. Switch stocks below to view other companies.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {activeStock?.symbol && (
                    <button
                      type="button"
                      onClick={() => fetchActiveCompanyNews(activeStock.symbol, activeStock.name, true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#d4e3dc] bg-white hover:bg-[#f2f8f5] text-[11px] font-semibold text-[#142d36] cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${companyNewsLoading ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRailSection('markets')}
                    className="px-3 py-1.5 rounded-full border border-[#d4e3dc] bg-white hover:bg-[#f2f8f5] text-[11px] font-bold text-[#142d36] cursor-pointer"
                  >
                    Back to Terminal
                  </button>
                </div>
              </div>

              {/* Quick Stock Switcher Pills */}
              {sidebarList.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {sidebarList.slice(0, 12).map((item) => {
                    const sel = activeStock?.symbol === item.symbol;
                    return (
                      <button
                        key={item.symbol}
                        type="button"
                        onClick={() => selectChartStock(item)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-mono font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                          sel
                            ? 'bg-[#009973] text-white border-[#009973]'
                            : 'bg-[#f4f9f6] text-[#142d36] border-[#d4e3dc] hover:bg-[#e5f4ed]'
                        }`}
                      >
                        {item.symbol}
                      </button>
                    );
                  })}
                </div>
              )}

              {companyNewsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="p-4 rounded-xl border border-[#e4efea] bg-[#f8fbf9] space-y-2 animate-pulse">
                      <div className="h-3 w-24 bg-[#dcebe4] rounded" />
                      <div className="h-4 w-full bg-[#dcebe4] rounded" />
                      <div className="h-3 w-5/6 bg-[#e6f1ec] rounded" />
                    </div>
                  ))}
                </div>
              ) : companyNews.length === 0 ? (
                <div className="py-12 text-center space-y-1.5">
                  <Newspaper className="w-8 h-8 text-[#8aa59c] mx-auto" />
                  <p className="text-sm font-semibold text-[#142d36]">
                    No recent headlines found for {activeStock?.symbol || 'this stock'}.
                  </p>
                  <p className="text-xs text-[#567079]">
                    Pick another company above to view its live corporate news.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {companyNews.slice(0, 12).map((item, idx) => (
                    <a
                      key={item.id || idx}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group p-4 rounded-xl border border-[#dceae3] bg-[#fafdfb] hover:bg-[#eff8f4] hover:border-[#a8d8c4] transition-all flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="px-2 py-0.5 rounded-full bg-[#e4f5ed] text-[#008261] font-bold truncate max-w-[160px]">
                            {item.source || 'Financial Press'}
                          </span>
                          <span className="text-[#6b858e] shrink-0">
                            {item.dateStr || (item.datetime ? new Date(item.datetime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'Recent')}
                          </span>
                        </div>
                        <h4 className="text-xs sm:text-sm font-bold text-[#142d36] group-hover:text-[#008261] transition-colors line-clamp-2 leading-snug">
                          {item.headline || item.title}
                        </h4>
                        {item.summary && (
                          <p className="text-[11px] text-[#567079] line-clamp-3 leading-relaxed">
                            {item.summary}
                          </p>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#008261]">
                        <span>Read full article</span>
                        <ArrowUpRight className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
          {/* AUTO TARGET / STOP-LOSS EXECUTION BANNER */}
          {autoCloseNotice && (
            <div
              className={`sm:rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs shadow-xs animate-in fade-in duration-200 ${
                autoCloseNotice.type === 'TARGET'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    autoCloseNotice.type === 'TARGET' ? 'text-[#009973]' : 'text-rose-600'
                  }`}
                />
                <span>
                  <strong>{autoCloseNotice.type === 'TARGET' ? 'TARGET REACHED:' : 'STOP-LOSS HIT:'}</strong>{' '}
                  Auto-sold <span className="font-mono font-bold">{autoCloseNotice.qty} {autoCloseNotice.symbol}</span> @{' '}
                  <span className="font-mono font-bold">₹{Number(autoCloseNotice.price).toFixed(2)}</span> ({autoCloseNotice.reason} · {autoCloseNotice.time})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAutoCloseNotice(null)}
                className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TERMINAL TOP STATUS & LIVE INDICES STRIP */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#dff5eb] border border-[#b4dfd0] text-[#008261] text-[11px] font-bold tracking-wide">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>PAPER TERMINAL</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConsentChecked(true);
                  setShowConsentModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#fff5e6] hover:bg-[#ffedd5] text-[#b45309] border border-[#f5d0a9] text-[11px] font-semibold cursor-pointer transition-colors"
              >
                <Info className="w-3.5 h-3.5" />
                <span>Disclaimer</span>
              </button>
              {pricingConfig?.enabled !== false && pricingConfig?.plans?.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPlansGate(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#e8f0f4] hover:bg-[#dce8ee] text-[#142d36] border border-[#c6d8e0] text-[11px] font-bold cursor-pointer transition-colors"
                >
                  <span>{user.paperPlan || 'Plans'}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#d4e3dc] text-[11px] font-mono">
                <Wallet className="w-3.5 h-3.5 text-[#009973]" />
                <span className="font-sans text-[#567079] font-medium">Cash:</span>
                <strong className="text-[#008261] tabular-nums">
                  {hideBalance ? '••••••' : `₹${walletBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`}
                </strong>
                <button
                  type="button"
                  onClick={() => setHideBalance((v) => !v)}
                  className="ml-0.5 text-[#6b858e] hover:text-[#142d36] cursor-pointer"
                  title={hideBalance ? 'Show balances' : 'Hide balances'}
                >
                  {hideBalance ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                </button>
              </div>
            </div>

            {/* Right Live Indices (Nifty 50 & Sensex) + Refresh */}
            <div className="hidden md:flex items-center gap-2 text-xs font-mono">
              {headerIndices.map((idx) => {
                const up = Number(idx.changePercent || 0) >= 0;
                const label = String(idx.name || idx.symbol || '').replace('S&P BSE ', '');
                return (
                  <div
                    key={idx.symbol || label}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border ${
                      up
                        ? 'bg-[#e9f8f1] border-[#bde4d2] text-[#142d36]'
                        : 'bg-[#fef2f2] border-[#f5c6cb] text-[#142d36]'
                    }`}
                  >
                    <TrendingUp className={`w-3.5 h-3.5 ${up ? 'text-[#009973]' : 'text-rose-600 rotate-180'}`} />
                    <span className="font-sans font-bold text-[11px] text-[#142d36]">{label}</span>
                    <span className="font-bold tabular-nums">
                      {Number(idx.currentPrice || idx.price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className={`text-[11px] font-bold tabular-nums ${up ? 'text-[#008261]' : 'text-rose-600'}`}>
                      {up ? '▲ +' : '▼ '}{Number(idx.change || 0).toFixed(2)} ({up ? '+' : ''}{Number(idx.changePercent || 0).toFixed(2)}%)
                    </span>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  loadWatchlistSidebar();
                  fetchAdminSuggestions();
                  fetchPaperOrders();
                }}
                className="p-2 rounded-full bg-white border border-[#d4e3dc] hover:bg-[#eef6f2] text-[#3d5760] transition-colors cursor-pointer"
                title="Refresh terminal"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${watchlistLoading || suggestionsLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* ROW 1: BALANCED 3-COLUMN WORKSPACE (WATCHLIST | CHART | COMPANY INFO) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            {/* LEFT COLUMN (3 cols): WATCHLIST, ADMIN PICKS & SEARCH */}
            <aside className="lg:col-span-3 ps-paper-card lg:border-r lg:border-[#c8dcd3] lg:pr-3 overflow-hidden flex flex-col">
              {/* Soft Pill Tabs Header */}
              <div className="px-3 pt-3 pb-2 flex items-center justify-between gap-1.5 border-b border-[#e4efea]">
                {railSection === 'watchlist' ? (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#009973] text-white text-[11px] font-bold whitespace-nowrap">
                      <Star className="w-3 h-3 shrink-0" />
                      <span>My Watchlist ({watchlistQuotes.length})</span>
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSidebarTab('PICKS')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        sidebarTab === 'PICKS'
                          ? 'bg-[#009973] text-white shadow-2xs'
                          : 'bg-[#f1f7f4] text-[#48626b] hover:bg-[#e4f0ea]'
                      }`}
                    >
                      <Star className="w-3 h-3 shrink-0" />
                      <span>Admin Picks ({suggestions.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSidebarTab('ACTIVE')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        sidebarTab === 'ACTIVE'
                          ? 'bg-[#009973] text-white shadow-2xs'
                          : 'bg-[#f1f7f4] text-[#48626b] hover:bg-[#e4f0ea]'
                      }`}
                    >
                      <span>Active ({enrichedPositions.length})</span>
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    loadWatchlistSidebar();
                    fetchAdminSuggestions();
                    fetchPaperOrders();
                  }}
                  className="p-1.5 rounded-lg bg-[#e6f6ef] hover:bg-[#d2eee2] text-[#008261] transition-colors cursor-pointer shrink-0"
                  title="Refresh quotes"
                  aria-label="Refresh quotes"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${watchlistLoading || suggestionsLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

          {/* Bigger Search Box inside Sidebar */}
          <div className="p-3 border-b border-slate-100 relative">
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus-within:border-[#009973] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#009973]/15 transition-all">
              <Search className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
              <input
                type="text"
                value={paperSearch}
                onChange={(e) => setPaperSearch(e.target.value)}
                placeholder="Search Stocks (RELIANCE, TCS...)"
                className="w-full bg-transparent text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              {paperSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setPaperSearch('');
                    setPaperSearchResults([]);
                  }}
                  className="p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {(paperSearchResults.length > 0 || paperSearchLoading) && (
              <div className="absolute left-3 right-3 top-full mt-1 bg-white rounded-xl border border-slate-200 shadow-2xl z-40 max-h-80 overflow-y-auto divide-y divide-slate-100">
                {paperSearchLoading ? (
                  <div className="p-3 text-xs text-slate-400 text-center">Searching stocks...</div>
                ) : (
                  paperSearchResults.map((item, idx) => (
                    <div key={idx} className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50">
                      <button
                        type="button"
                        onClick={() => {
                          setPaperSearch('');
                          setPaperSearchResults([]);
                          selectChartStock(item.symbol);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span className="font-mono font-bold text-xs text-slate-900 block hover:text-[#009973]">
                          {item.symbol}
                        </span>
                        <span className="text-[11px] text-slate-500 truncate block">{item.name}</span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await addWatchlistSymbol(item.symbol, token);
                            loadWatchlistSidebar();
                          }}
                          className="p-1.5 rounded bg-emerald-50 hover:bg-emerald-100 text-[#009973] cursor-pointer"
                          title="Add to Watchlist"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <Link
                          to={`/company/${item.symbol}?mode=paper`}
                          onClick={() => {
                            setPaperSearch('');
                            setPaperSearchResults([]);
                          }}
                          className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                          title="Open Company Page"
                        >
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleQuickSearchAction(item.symbol, 'BUY')}
                          className="px-2 py-1 rounded bg-[#009973] text-white text-[10px] font-bold cursor-pointer"
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickSearchAction(item.symbol, 'SELL')}
                          className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          S
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            <p className="text-[11px] text-slate-400 mt-2 leading-snug">
              Click stock to open chart, or use B / S to paper trade &amp; ↗ for Company Page.
            </p>
          </div>

          {/* Watchlist / Active / Admin Picks Rows */}
          <div className="divide-y divide-slate-100 max-h-[260px] lg:max-h-[540px] overflow-y-auto">
            {sidebarList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {railSection === 'watchlist'
                  ? watchlistLoading
                    ? 'Loading your watchlist...'
                    : 'Your personal watchlist is empty. Search a stock above and click + to add it.'
                  : sidebarTab === 'ACTIVE'
                    ? 'No active paper positions yet.'
                    : 'No admin stock suggestions yet.'}
              </div>
            ) : (
              sidebarList.map((item) => {
                const isUp = Number(item.changePercent || 0) >= 0;
                const curr = item.currency === 'USD' ? '$' : '₹';
                const isSelected = activeStock?.symbol === item.symbol;
                return (
                  <div
                    key={item.symbol}
                    className={`group mx-2 my-1 px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 transition-all ${
                      isSelected
                        ? 'bg-[#dcf5ea] border-l-[3.5px] border-l-[#009973] shadow-2xs'
                        : 'hover:bg-[#f2f8f5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectChartStock(item)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-xs text-slate-900 truncate">{item.symbol}</span>
                        {item.tag && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-[#009973] text-[9px] font-bold">
                            {item.tag}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 block truncate">
                        {item.exchange || 'NSE'} · {item.name || 'Stock'}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right font-mono tabular-nums group-hover:hidden lg:group-hover:hidden">
                        <div className={`text-[11px] font-semibold ${isUp ? 'text-[#009973]' : 'text-rose-600'}`}>
                          {isUp ? '+' : ''}{Number(item.changePercent || 0).toFixed(2)}%
                        </div>
                        <div className="text-xs font-bold text-slate-900">
                          {item.currentPrice > 0
                            ? `${curr}${Number(item.currentPrice).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : '—'}
                        </div>
                      </div>

                      <div className="flex lg:hidden lg:group-hover:flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openPaperTrade(item, 'BUY')}
                          className="px-2 py-1 rounded bg-[#009973] hover:bg-[#007f5f] text-white text-[10px] font-bold cursor-pointer"
                          title="Paper BUY"
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() => openPaperTrade(item, 'SELL')}
                          className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                          title="Paper SELL"
                        >
                          S
                        </button>
                        <Link
                          to={`/company/${item.symbol}?mode=paper`}
                          className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                          title="Open Company Page"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* CENTER COLUMN (6 cols): LIVE CHART */}
        {showGraph && (
          <div className={`${showOrderPanel ? 'lg:col-span-6 lg:border-r lg:border-[#c8dcd3] lg:pr-3' : 'lg:col-span-9'} ps-paper-card overflow-hidden flex flex-col`}>
                {activeStock ? (
                  <>
                    <div className="px-4 py-3 border-b border-[#e4efea] flex flex-wrap items-center justify-between gap-2 bg-[#f9fcfb]">
                      <div className="flex items-center gap-3 min-w-0">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm sm:text-base text-slate-900">
                              {activeStock.symbol}
                            </span>
                            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700">
                              {activeStock.exchange || 'NSE'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate max-w-[180px] sm:max-w-[260px]">{activeStock.name}</p>
                        </div>
                        <div className="font-mono tabular-nums pl-2 border-l border-slate-200">
                          <span className="text-sm font-bold text-slate-900 block">
                            {activeCurrSym}{Number(activeStock.currentPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className={`text-[11px] font-semibold ${Number(activeStock.changePercent || 0) >= 0 ? 'text-[#009973]' : 'text-rose-600'}`}>
                            {Number(activeStock.changePercent || 0) >= 0 ? '+' : ''}{Number(activeStock.changePercent || 0).toFixed(2)}%
                          </span>
                        </div>
                        {/* OHLC Strip (Desktop) */}
                        <div className="hidden md:flex items-center gap-3 pl-3 border-l border-slate-200 text-[10px] font-mono text-slate-500">
                          {activeStock.open > 0 && (
                            <span>O: <strong className="text-slate-800">{activeCurrSym}{Number(activeStock.open).toFixed(2)}</strong></span>
                          )}
                          {activeStock.high > 0 && (
                            <span>H: <strong className="text-[#009973]">{activeCurrSym}{Number(activeStock.high).toFixed(2)}</strong></span>
                          )}
                          {activeStock.low > 0 && (
                            <span>L: <strong className="text-rose-600">{activeCurrSym}{Number(activeStock.low).toFixed(2)}</strong></span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowOrderPanel((v) => !v)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer transition-colors ${
                            showOrderPanel
                              ? 'bg-[#dff5eb] border-[#a9dcc6] text-[#008261]'
                              : 'bg-white border-[#d4e3dc] text-[#48626b] hover:bg-[#f2f8f5]'
                          }`}
                        >
                          <span>Company Info</span>
                          <ChevronDown className={`w-3 h-3 transition-transform ${showOrderPanel ? 'rotate-180' : ''}`} />
                        </button>
                        <Link
                          to={`/company/${activeStock.symbol}?mode=paper`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#d4e3dc] bg-white hover:bg-[#f2f8f5] text-[#142d36] text-[11px] font-semibold transition-colors"
                        >
                          <span>Full View</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>

                    <div className="px-2 sm:px-3 py-2.5 flex-1">
                      <MarketChart
                        data={chartCandles}
                        symbol={activeStock.symbol}
                        name={activeStock.name}
                        currencySymbol={activeCurrSym}
                        defaultRange="1D"
                        externalRangeLabel={activeTf}
                        onRangeChange={(nextTf) => fetchActiveCandles(activeStock.symbol, nextTf)}
                        fallbackPrice={activeStock.currentPrice}
                        fallbackChangePct={activeStock.changePercent}
                        live={true}
                        status={chartStatus}
                        onRetry={() => fetchActiveCandles(activeStock.symbol, activeTf)}
                      />
                    </div>
                  </>
                ) : (
                  <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                    Select a stock from the Watchlist to view live candlestick chart.
                  </div>
                )}
              </div>
            )}

            {/* RIGHT COLUMN (3 cols): COMPANY OVERVIEW & QUICK TRADE */}
            {showOrderPanel && (
              <div className={`${showGraph ? 'lg:col-span-3' : 'lg:col-span-9 max-w-md mx-auto w-full'} flex flex-col`}>
                {activeStock ? (() => {
                  const info = activeCompanyInfo?.symbol === activeStock.symbol ? activeCompanyInfo : null;
                  const ltpVal = Number(activeStock.currentPrice || info?.currentPrice || 0);
                  const prevCloseVal = Number(activeStock.previousClose || info?.previousClose || ltpVal);
                  const openVal = Number(activeStock.open || info?.open || ltpVal);
                  const highVal = Number(activeStock.high || info?.high || ltpVal);
                  const lowVal = Number(activeStock.low || info?.low || ltpVal);
                  const chgPct = Number(activeStock.changePercent ?? info?.changePercent ?? 0);
                  const isUp = chgPct >= 0;
                  const daySpan = Math.max(highVal - lowVal, 0.01);
                  const dayPosPct = Math.max(0, Math.min(100, ((ltpVal - lowVal) / daySpan) * 100));
                  const volNum = Number(activeStock.volume || info?.volume || 0);
                  const volText = volNum >= 10000000
                    ? `${(volNum / 10000000).toFixed(2)} Cr`
                    : volNum >= 100000
                      ? `${(volNum / 100000).toFixed(2)} L`
                      : volNum > 0 ? volNum.toLocaleString('en-IN') : '—';

                  return (
                    <div className="ps-paper-card p-4 space-y-3.5 flex-1 flex flex-col justify-between">
                      {/* Header: Company Identity & Live LTP */}
                      <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#e4efea]">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-mono font-bold text-sm text-[#142d36] truncate">
                              {activeStock.symbol}
                            </h3>
                            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#e7f0ec] text-[#567079]">
                              {activeStock.exchange || info?.exchange || 'NSE'}
                            </span>
                            {(info?.sector || activeStock.sector) && (
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#e4f4ec] text-[#008261] truncate max-w-[120px]">
                                {info?.sector || activeStock.sector}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#567079] truncate mt-0.5" title={info?.name || activeStock.name}>
                            {info?.name || activeStock.name}
                          </p>
                        </div>

                        <div className="text-right shrink-0 font-mono">
                          <span className="text-base font-bold text-[#142d36] block tabular-nums">
                            {activeCurrSym}{ltpVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className={`text-[11px] font-semibold tabular-nums ${isUp ? 'text-[#008261]' : 'text-rose-600'}`}>
                            {isUp ? '+' : ''}{chgPct.toFixed(2)}%
                          </span>
                        </div>
                      </div>

                      {/* Primary BUY / SELL Popup Triggers */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => openPaperTrade(activeStock, 'BUY')}
                          className="py-2.5 px-3 rounded-full bg-[#009973] hover:bg-[#008261] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span className="truncate">Buy {activeStock.symbol}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openPaperTrade(activeStock, 'SELL')}
                          className="py-2.5 px-3 rounded-full bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                        >
                          <TrendingDown className="w-3.5 h-3.5" />
                          <span className="truncate">Sell {activeStock.symbol}</span>
                        </button>
                      </div>

                      {/* Day Range Indicator */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#567079]">
                          <span>L: {activeCurrSym}{lowVal.toFixed(1)}</span>
                          <span className="font-sans text-[10px] uppercase tracking-wider font-semibold text-[#6b858e]">Day Range</span>
                          <span>H: {activeCurrSym}{highVal.toFixed(1)}</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#d7e5de] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isUp ? 'bg-[#009973]' : 'bg-[#dc2626]'}`}
                            style={{ width: `${dayPosPct}%` }}
                          />
                        </div>
                      </div>

                      {/* Key Company Fundamentals Matrix */}
                      <div className="grid grid-cols-2 border-y border-[#c2d6cc] divide-y divide-[#c2d6cc] text-xs">
                        <div className="py-2 pr-2 border-r border-[#c2d6cc]">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6b858e] block">Market Cap</span>
                          <span className="font-mono font-bold text-[#142d36] tabular-nums">
                            {loadingCompanyInfo && !info ? '...' : (info?.marketCap && info.marketCap !== '-' ? info.marketCap : '—')}
                          </span>
                        </div>
                        <div className="py-2 pl-3">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6b858e] block">Stock P/E</span>
                          <span className="font-mono font-bold text-[#142d36] tabular-nums">
                            {loadingCompanyInfo && !info ? '...' : (info?.stockPE && info.stockPE !== '-' ? info.stockPE : '—')}
                          </span>
                        </div>
                        <div className="py-2 pr-2 border-r border-[#c2d6cc]">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6b858e] block">ROCE / ROE</span>
                          <span className="font-mono font-bold text-[#008261] tabular-nums">
                            {loadingCompanyInfo && !info ? '...' : `${info?.roce && info.roce !== '-' ? info.roce : '—'} / ${info?.roe && info.roe !== '-' ? info.roe : '—'}`}
                          </span>
                        </div>
                        <div className="py-2 pl-3">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6b858e] block">Volume</span>
                          <span className="font-mono font-bold text-[#142d36] tabular-nums">{volText}</span>
                        </div>
                        <div className="py-2 pr-2 border-r border-[#c2d6cc]">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6b858e] block">Open / Prev Close</span>
                          <span className="font-mono font-bold text-[#142d36] tabular-nums text-[11px]">
                            {activeCurrSym}{openVal.toFixed(1)} / {activeCurrSym}{prevCloseVal.toFixed(1)}
                          </span>
                        </div>
                        <div className="py-2 pl-3">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6b858e] block">52W Range</span>
                          <span className="font-mono font-bold text-[#142d36] tabular-nums text-[11px] truncate block">
                            {info?.highLow && info.highLow !== '-' ? info.highLow : '—'}
                          </span>
                        </div>
                      </div>

                      {/* Your Holding & Cash Context */}
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#567079]">
                        <span>
                          Held Qty: <strong className="text-[#142d36]">{activeAvailableShares}</strong>
                        </span>
                        <span>
                          Cash: <strong className="text-[#008261]">₹{walletBalance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</strong>
                        </span>
                      </div>

                      {info?.about && (
                        <div className="rounded-xl bg-[#eef7fc] border border-[#cde3f0] px-3 py-2.5 flex items-start gap-2">
                          <Info className="w-3.5 h-3.5 text-[#0284c7] shrink-0 mt-0.5" />
                          <p className="text-[11px] text-[#355362] leading-relaxed line-clamp-3">
                            {info.about}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })() : (
                  <div className="rounded-xl border border-[#b6ccc1] p-5 text-center text-xs text-[#567079]">
                    Select a stock from the watchlist to view company info &amp; trade.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ROW 2: FULL-WIDTH BOTTOM TERMINAL DOCK (SPANS UNDER WATCHLIST + CHART + COMPANY INFO) */}
          <div ref={bottomDockRef} className="ps-paper-card border-t border-[#c8dcd3] pt-2 overflow-hidden">
            {/* Terminal Tabs + Live P/L Summary + Hide/Show Graph */}
            <div className="px-3 sm:px-4 pt-2.5 border-b border-[#e4efea] flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 bg-[#f9fcfb]">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar w-full sm:w-auto -mb-px">
                <button
                  type="button"
                  onClick={() => setBottomTab('POSITIONS')}
                  className={`px-3 py-2 rounded-t-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                    bottomTab === 'POSITIONS'
                      ? 'bg-[#009973] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>Active Positions</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${bottomTab === 'POSITIONS' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {enrichedPositions.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab('PENDING')}
                  className={`px-3 py-2 rounded-t-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                    bottomTab === 'PENDING'
                      ? 'bg-[#009973] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>Pending</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${bottomTab === 'PENDING' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {pendingPaperOrders.length}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 pb-2">
                <div className="text-xs font-mono tabular-nums">
                  <span className="text-slate-500 mr-1.5">P/L (Active Positions):</span>
                  <span className={`font-bold ${totalActivePnl >= 0 ? 'text-[#009973]' : 'text-rose-600'}`}>
                    {totalActivePnl >= 0 ? '+' : '-'}₹{Math.abs(totalActivePnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowGraph((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                >
                  {showGraph ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showGraph ? 'Hide Graph' : 'Show Graph'}</span>
                </button>
              </div>
            </div>

            {/* ACTIVE POSITIONS TAB */}
            {bottomTab === 'POSITIONS' && (
              <div>
                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {enrichedPositions.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExitAll}
                        disabled={exitingAll}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        <LogOut className="w-3 h-3" />
                        <span>{exitingAll ? 'Exiting...' : 'Exit All'}</span>
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={fetchPaperOrders}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {ordersLoading && enrichedPositions.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">Loading active paper positions...</div>
                ) : enrichedPositions.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-bold text-slate-700">No Active Paper Positions</p>
                    <p className="text-xs text-slate-400">
                      Click B / S in the Watchlist or Paper BUY / SELL above to open a simulated position.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Mobile Card View (zero horizontal scroll) */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {enrichedPositions.map((pos) => {
                        const isGain = pos.pnl >= 0;
                        const currSym = pos.currencySymbol || '₹';
                        const risk = riskLevels[String(pos.symbol || '').toUpperCase()];
                        const slHit = risk?.sl && pos.ltp <= risk.sl;
                        const tgtHit = risk?.target && pos.ltp >= risk.target;
                        return (
                          <div key={pos.symbol} className="p-3 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <Link
                                    to={`/company/${pos.symbol}?mode=paper`}
                                    className="font-bold text-sm text-slate-900 hover:text-[#009973]"
                                  >
                                    {pos.symbol}
                                  </Link>
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                    {pos.exchange || 'NSE'} · {pos.product || 'CNC'}
                                  </span>
                                </div>
                              </div>
                              <div className={`text-right font-mono tabular-nums ${isGain ? 'text-[#009973]' : 'text-rose-600'}`}>
                                <div className="text-xs font-bold">
                                  {isGain ? '+' : '-'}{currSym}{Math.abs(pos.pnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                <div className="text-[10px] font-semibold">
                                  ({isGain ? '+' : ''}{pos.netChgPct.toFixed(2)}%)
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#fafafa] border border-slate-100 px-2.5 py-1.5 text-[10px] font-mono">
                              <div>
                                <span className="font-sans text-slate-400 block">Qty</span>
                                <span className="font-bold text-slate-900">{pos.shares}</span>
                              </div>
                              <div>
                                <span className="font-sans text-slate-400 block">Avg</span>
                                <span className="font-semibold text-slate-700">{currSym}{pos.avgPrice.toFixed(2)}</span>
                              </div>
                              <div>
                                <span className="font-sans text-slate-400 block">LTP</span>
                                <span className="font-bold text-slate-900">{currSym}{pos.ltp.toFixed(2)}</span>
                              </div>
                              <div className="text-right">
                                <span className="font-sans text-slate-400 block">
                                  {String(pos.product || '').toUpperCase() === 'MIS' ? 'Margin Eq.' : 'Value'}
                                </span>
                                <span className="font-bold text-slate-900">
                                  {currSym}
                                  {(String(pos.product || '').toUpperCase() === 'MIS'
                                    ? Math.max(0, pos.buyValue / 5 + pos.pnl)
                                    : Number(pos.currentValue ?? pos.shares * pos.ltp)
                                  ).toFixed(0)}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openPaperTrade({ symbol: pos.symbol, name: pos.name, currentPrice: pos.ltp, exchange: pos.exchange, currency: currSym === '$' ? 'USD' : 'INR' }, 'BUY')}
                                  className="px-2.5 py-1 rounded bg-[#009973] text-white text-[10px] font-bold cursor-pointer"
                                >
                                  BUY
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openPaperTrade({ symbol: pos.symbol, name: pos.name, currentPrice: pos.ltp, exchange: pos.exchange, currency: currSym === '$' ? 'USD' : 'INR' }, 'SELL')}
                                  className="px-2.5 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  SELL
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleExitPosition(pos)}
                                  className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 text-[10px] font-bold cursor-pointer"
                                >
                                  Exit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => selectChartStock(pos.symbol)}
                                  className="p-1 rounded border border-slate-200 bg-white text-slate-600 cursor-pointer"
                                  title="Open in Chart"
                                >
                                  <BarChart2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRiskPos(pos);
                                  setRiskSlInput(risk?.sl ? String(risk.sl) : '');
                                  setRiskTargetInput(risk?.target ? String(risk.target) : '');
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-mono font-semibold cursor-pointer ${
                                  slHit
                                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                                    : tgtHit
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                              >
                                <Target className="w-3 h-3" />
                                <span>
                                  {risk?.sl || risk?.target
                                    ? `${risk.sl ? `SL ${risk.sl}` : '—'} / ${risk.target ? `T ${risk.target}` : '—'}`
                                    : 'SL / Tgt'}
                                </span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table View */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full min-w-[860px] text-left border-collapse">
                        <thead>
                          <tr className="bg-[#fafafa] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                            <th className="py-2.5 px-4">Actions</th>
                          <th className="py-2.5 px-3">Instrument</th>
                          <th className="py-2.5 px-3">Order Type</th>
                          <th className="py-2.5 px-3 text-right">Quantity</th>
                          <th className="py-2.5 px-3 text-right">Entry Price</th>
                          <th className="py-2.5 px-3 text-right">Investment</th>
                          <th className="py-2.5 px-3 text-right">Current Value</th>
                          <th className="py-2.5 px-3 text-right">LTP</th>
                          <th className="py-2.5 px-3 text-center">SL / Target</th>
                          <th className="py-2.5 px-4 text-right">Profit/Loss</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs font-mono">
                        {enrichedPositions.map((pos) => {
                          const isGain = pos.pnl >= 0;
                          const currSym = pos.currencySymbol || '₹';
                          return (
                            <tr key={pos.symbol} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-4 font-sans whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openPaperTrade({ symbol: pos.symbol, name: pos.name, currentPrice: pos.ltp, exchange: pos.exchange, currency: currSym === '$' ? 'USD' : 'INR' }, 'BUY')}
                                    className="px-2 py-1 rounded bg-[#009973] text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    BUY
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openPaperTrade({ symbol: pos.symbol, name: pos.name, currentPrice: pos.ltp, exchange: pos.exchange, currency: currSym === '$' ? 'USD' : 'INR' }, 'SELL')}
                                    className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    SELL
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleExitPosition(pos)}
                                    className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-bold cursor-pointer"
                                  >
                                    Exit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => selectChartStock(pos.symbol)}
                                    className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                                    title="Open in Chart"
                                  >
                                    <BarChart2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-sans">
                                <Link
                                  to={`/company/${pos.symbol}?mode=paper`}
                                  className="font-bold text-slate-900 hover:text-[#009973]"
                                >
                                  {pos.symbol}
                                </Link>
                                <span className="ml-1.5 text-[10px] text-slate-400">{pos.exchange}</span>
                              </td>
                              <td className="py-2.5 px-3 font-sans text-slate-600">
                                BUY (MARKET) <span className="text-[10px] italic text-slate-400">{pos.product || 'CNC'}</span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">{pos.shares}</td>
                              <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums">
                                {currSym}{pos.avgPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums">
                                {(() => {
                                  const isMisPos = String(pos.product || '').toUpperCase() === 'MIS';
                                  const deployed = isMisPos ? pos.buyValue / 5 : pos.buyValue;
                                  return (
                                    <div>
                                      <span>{currSym}{deployed.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                      {isMisPos && <span className="block text-[9px] text-slate-400">5x Margin</span>}
                                    </div>
                                  );
                                })()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                                {(() => {
                                  const isMisPos = String(pos.product || '').toUpperCase() === 'MIS';
                                  const currEq = isMisPos
                                    ? Math.max(0, pos.buyValue / 5 + pos.pnl)
                                    : Number(pos.currentValue ?? pos.shares * pos.ltp);
                                  return `${currSym}${currEq.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                                })()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                                {currSym}{pos.ltp.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono whitespace-nowrap">
                                {(() => {
                                  const risk = riskLevels[String(pos.symbol || '').toUpperCase()];
                                  const slHit = risk?.sl && pos.ltp <= risk.sl;
                                  const tgtHit = risk?.target && pos.ltp >= risk.target;
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingRiskPos(pos);
                                        setRiskSlInput(risk?.sl ? String(risk.sl) : '');
                                        setRiskTargetInput(risk?.target ? String(risk.target) : '');
                                      }}
                                      className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-semibold cursor-pointer ${
                                        slHit
                                          ? 'bg-rose-50 border-rose-300 text-rose-700'
                                          : tgtHit
                                          ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                      }`}
                                      title="Set Stop-Loss & Target"
                                    >
                                      <Target className="w-3 h-3" />
                                      <span>
                                        {risk?.sl || risk?.target
                                          ? `${risk.sl ? `SL ${risk.sl}` : '—'} / ${risk.target ? `T ${risk.target}` : '—'}`
                                          : 'Set SL/Tgt'}
                                      </span>
                                    </button>
                                  );
                                })()}
                              </td>
                              <td className={`py-2.5 px-4 text-right font-bold tabular-nums ${isGain ? 'text-[#009973]' : 'text-rose-600'}`}>
                                <div>
                                  {isGain ? '+' : '-'}{currSym}{Math.abs(pos.pnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                <div className="text-[10px] font-semibold">
                                  ({isGain ? '+' : ''}{pos.netChgPct.toFixed(2)}%)
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </div>
            )}

            {/* PENDING ORDERS TAB */}
            {bottomTab === 'PENDING' && (
              <div className="p-6">
                {pendingPaperOrders.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-4">No pending paper orders.</p>
                ) : (
                  <div className="space-y-2">
                    {pendingPaperOrders.map((o) => (
                      <div key={o.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-slate-900">{o.action} {o.symbol} × {o.quantity}</span>
                        <span className="font-mono text-amber-700 font-semibold">{o.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <GoogleAdSlot variant="billboard" adSlot="2451942518" slotLabel="Terminal Mid Sponsor" />

      <GoogleAdSlot variant="billboard" adSlot="6766553086" slotLabel="Paper Trading Sponsor" className="pt-1" />
            </>
          )}

      {/* SINGLE UNIFIED POPUP ORDER TICKET MODAL FOR ALL PAPER BUY / SELL ACTIONS (WORKS ON EVERY SIDEBAR PAGE) */}
      {orderPopupOpen && (orderPopupStock || activeStock) && typeof document !== 'undefined' && createPortal(
        (() => {
          const modalStock = orderPopupStock || activeStock;
          const modalSym = String(modalStock?.symbol || '').toUpperCase();
          const modalHeldShares =
            enrichedPositions.find((p) => String(p.symbol || '').toUpperCase() === modalSym)?.shares || 0;
          return (
            <div
              className="fixed inset-0 z-[9999] bg-[#f4f8f6] sm:bg-[#0d1f26]/55 sm:backdrop-blur-[4px] sm:flex sm:items-center sm:justify-center sm:p-4 overflow-y-auto"
              onClick={() => setOrderPopupOpen(false)}
            >
              <div
                className="relative w-full min-h-[100dvh] sm:min-h-0 sm:max-w-[440px] sm:my-auto animate-in fade-in sm:zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
              >
                <NeoStoxOrderTicket
                  stock={modalStock}
                  walletBalance={walletBalance}
                  availableShares={modalHeldShares}
                  initialSide={orderPopupSide}
                  onClose={() => setOrderPopupOpen(false)}
                  onSetRiskLevels={handleSaveRiskLevels}
                  onOrderSuccess={() => {
                    setOrderPopupOpen(false);
                    fetchCurrentUser();
                    fetchPaperOrders();
                  }}
                />
              </div>
            </div>
          );
        })(),
        document.body
      )}

      {/* NeoStox Inline Stop-Loss / Target Editor Modal (WORKS ON EVERY SIDEBAR PAGE) */}
      {editingRiskPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-3"
            onClick={() => setEditingRiskPos(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white w-full max-w-sm rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#009973] text-white flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">Set Stop-Loss &amp; Target</h3>
                  <p className="text-[11px] text-white/85 font-mono">
                    {editingRiskPos.symbol} · LTP ₹{Number(editingRiskPos.ltp || 0).toFixed(2)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingRiskPos(null)}
                  className="text-white/90 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Stop Loss Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={riskSlInput}
                    onChange={(e) => setRiskSlInput(e.target.value)}
                    placeholder={`e.g. ${(Number(editingRiskPos.ltp || 0) * 0.98).toFixed(2)}`}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs focus:border-rose-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Target Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={riskTargetInput}
                    onChange={(e) => setRiskTargetInput(e.target.value)}
                    placeholder={`e.g. ${(Number(editingRiskPos.ltp || 0) * 1.03).toFixed(2)}`}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs focus:border-[#009973] focus:outline-none"
                  />
                </div>
              </div>
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleSaveRiskLevels(editingRiskPos.symbol, { sl: null, target: null });
                    setEditingRiskPos(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSaveRiskLevels(editingRiskPos.symbol, {
                      sl: Number(riskSlInput) > 0 ? Number(riskSlInput) : null,
                      target: Number(riskTargetInput) > 0 ? Number(riskTargetInput) : null,
                    });
                    setEditingRiskPos(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold cursor-pointer"
                >
                  Save Levels
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Important Educational Consent Modal (English, Hindi, Telugu) */}
      {showConsentModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-3">
            <div className="bg-white w-full max-w-[540px] rounded-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
              {/* Green Header Bar */}
              <div className="px-5 py-3.5 bg-[#00a878] text-white flex items-center justify-between">
                <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
                  Important!
                </h2>
                <button
                  type="button"
                  onClick={handleAcceptConsent}
                  aria-label="Close"
                  className="text-white/90 hover:text-white transition-colors p-1 cursor-pointer"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>

              {/* Centered Red Disclaimer Body */}
              <div className="px-6 py-5 sm:px-8 sm:py-6 text-center space-y-4 overflow-y-auto flex-1 text-[#ef1a1a]">
                <div className="inline-flex items-center justify-center gap-2 text-sm sm:text-base font-bold tracking-wide uppercase">
                  <span className="inline-block w-3.5 h-3.5 rounded-[2px] bg-[#ef1a1a] shrink-0" />
                  <span>PLEASE READ THIS CAREFULLY</span>
                </div>

                <p className="text-sm sm:text-[15px] leading-relaxed font-normal">
                  ProfitSheets is a paper trading platform for education purpose. Please note that we do not give any investment ideas or take investments.
                </p>

                <p className="text-sm sm:text-[15px] leading-relaxed font-normal">
                  If anyone approaches you for investment using ProfitSheets name, we are not responsible and liable for it. Please report immediately at{' '}
                  <a
                    href="mailto:support@profitsheets.com"
                    className="underline hover:text-red-700"
                  >
                    support@profitsheets.com
                  </a>
                </p>

                <p className="text-sm sm:text-[15px] leading-relaxed font-normal">
                  कृपया ध्यान दें, हम अपने users से किसी भी प्रकार की investment नहीं मांगते। अगर आप से कोई ProfitSheets का नाम ले कर investment मांग रहा है तो ना दें। अगर आप फिर भी ऐसे व्यक्ति को पैसा देते हैं तो ProfitSheets की कोई ज़िम्मेदारी नहीं है।
                </p>

                <p className="text-sm sm:text-[15px] leading-relaxed font-normal">
                  దయచేసి గమనించండి, మేము మా వినియోగదారుల నుండి ఎలాంటి పెట్టుబడిని (investment) అడగము. ProfitSheets పేరుతో ఎవరైనా మిమ్మల్ని పెట్టుబడి అడిగితే ఇవ్వకండి. అయినప్పటికీ మీరు అలాంటి వ్యక్తికి డబ్బు ఇస్తే ProfitSheets కు ఎటువంటి బాధ్యత ఉండదు.
                </p>
              </div>

              {/* Bottom Centered OK Button */}
              <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex items-center justify-center">
                <button
                  type="button"
                  onClick={handleAcceptConsent}
                  className="px-6 py-2 rounded bg-[#2fa37c] hover:bg-[#258a68] text-white text-sm font-medium transition-colors cursor-pointer min-w-[76px]"
                >
                  OK
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
        </div>
      </div>
    </div>
  );
}
