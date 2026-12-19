import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import OrderExecutionModal from '../components/OrderExecutionModal';
import MarketChart from '../components/ui/market-chart';
import GoogleAdSlot from '../components/GoogleAdSlot';
import { computeHoldingsFromOrders, enrichHoldingsWithQuotes } from '../utils/holdings';
import { fetchWatchlist, getStoredWatchlist } from '../utils/watchlist';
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
  const { user, token, loading: authLoading, fetchCurrentUser } = useAuth();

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
  const [activeTf, setActiveTf] = useState('5M');
  const [showGraph, setShowGraph] = useState(true);

  // Orders & Active Paper Positions
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [enrichedPositions, setEnrichedPositions] = useState([]);
  const [bottomTab, setBottomTab] = useState('POSITIONS'); // 'POSITIONS' | 'PENDING' | 'HISTORY'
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

  // Fetch candles for active chart
  const fetchActiveCandles = useCallback(async (sym, tf = '5M', options = {}) => {
    if (!sym) return;
    const { silent = false } = options || {};
    const cleanTf = String(tf || '5M').toUpperCase();
    if (!silent) setActiveTf(cleanTf);
    const apiTf = ['5M', '1H', '1D'].includes(cleanTf) ? cleanTf : '3Y';
    if (!silent) setChartStatus('loading');
    try {
      const res = await axios.get(
        `/api/stocks/candles?symbol=${encodeURIComponent(sym)}&timeframe=${apiTf}`,
        { timeout: 12000, skipCache: silent }
      );
      const raw = res.data?.candles || [];
      if (raw.length > 0) {
        setChartCandles(
          raw.map((c) => ({
            t: c.t || (c.time ? c.time * 1000 : Date.now()),
            open: Number(c.open || c.close || 0),
            high: Number(c.high || c.close || 0),
            low: Number(c.low || c.close || 0),
            close: Number(c.close || 0),
            volume: Number(c.volume || 0),
          }))
        );
        setChartStatus('ready');
      } else if (!silent) {
        setChartCandles([]);
        setChartStatus('empty');
      }
    } catch (_) {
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

    const pollPaperLive = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        const [quoteRes] = await Promise.all([
          axios.get(`/api/stocks/quote?symbol=${encodeURIComponent(sym)}`, { timeout: 8000, skipCache: true }),
          fetchActiveCandles(sym, activeTf, { silent: true })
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

  // Fetch Watchlist + Quotes
  const loadWatchlistSidebar = useCallback(async () => {
    setWatchlistLoading(true);
    try {
      let syms = [];
      if (user && token) {
        syms = await fetchWatchlist(token);
      } else {
        syms = getStoredWatchlist();
      }
      const listToLoad = Array.isArray(syms) && syms.length > 0 ? syms : DEFAULT_TERMINAL_SYMBOLS;
      const qRes = await axios.post('/api/stocks/batch', { symbols: listToLoad });
      const stocks = qRes.data?.stocks || [];
      setWatchlistQuotes(stocks);
      setActiveStock((prev) => {
        if (prev) return prev;
        const first = stocks[0];
        if (first) {
          fetchActiveCandles(first.symbol, '5M');
          return first;
        }
        return null;
      });
    } catch (_) {
      setWatchlistQuotes([]);
    } finally {
      setWatchlistLoading(false);
    }
  }, [user, token, fetchActiveCandles]);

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
    if (typeof stockOrSymbol === 'string') {
      try {
        const res = await axios.get(`/api/stocks/quote?symbol=${encodeURIComponent(stockOrSymbol)}`);
        setTradeStock(res.data || { symbol: stockOrSymbol, name: stockOrSymbol, currentPrice: 0 });
      } catch (_) {
        setTradeStock({ symbol: stockOrSymbol, name: stockOrSymbol, currentPrice: 0 });
      }
    } else {
      setTradeStock(stockOrSymbol);
    }
    setTradeAction(side);
    setTradeModalOpen(true);
  };

  const handleQuickSearchAction = async (symbol, side) => {
    setPaperSearch('');
    setPaperSearchResults([]);
    await openPaperTrade(symbol, side);
  };

  // Exit a single active paper position at LTP
  const handleExitPosition = async (pos) => {
    if (!pos || pos.shares <= 0) return;
    try {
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
      await fetchCurrentUser();
      await fetchPaperOrders();
    } catch (err) {
      alert(err.response?.data?.error || 'Could not exit position');
    }
  };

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

  if (authLoading) {
    return (
      <div className="w-full max-w-[1720px] mx-auto py-20 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#00b386] animate-spin" />
        <span className="text-xs font-mono text-slate-400">Loading Paper Trading Terminal...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/80 p-10 sm:p-12 text-center max-w-lg mx-auto shadow-sm space-y-4 my-8">
        <div className="w-14 h-14 rounded-2xl bg-[#009973]/10 text-[#009973] flex items-center justify-center mx-auto">
          <Briefcase className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Paper Trading Terminal</h1>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
          Sign in to practice trading with ₹10,000 free virtual cash (or upgrade plans), live candlestick charts, and active paper positions.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/login?redirect=%2Fpaper-trading"
            className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-full transition-all"
          >
            Sign In
          </Link>
          <Link
            to="/signup?redirect=%2Fpaper-trading"
            className="px-6 py-2.5 bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold rounded-full transition-all"
          >
            Create Free Account
          </Link>
        </div>
      </div>
    );
  }

  const walletBalance = Number(user.walletBalance ?? 0);
  const sidebarList = sidebarTab === 'WATCHLIST' ? watchlistQuotes : suggestions;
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
  const showPricingFirst = mustChoosePlan || showPlansGate;

  if (showPricingFirst && pricingConfig?.plans?.length > 0) {
    return (
      <div className="w-full max-w-[1720px] mx-auto space-y-4 pb-10 font-sans">
        {user.paperPlan && (
          <div className="flex items-center justify-between px-4 sm:px-0">
            <span className="text-xs font-semibold text-slate-500">
              Current Plan: <strong className="text-slate-900">{user.paperPlan}</strong>
            </span>
            <button
              type="button"
              onClick={() => setShowPlansGate(false)}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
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
    );
  }

  return (
    <div className="w-full max-w-[1720px] mx-auto space-y-3 pb-10 font-sans">
      {/* TERMINAL TOP STRIP */}
      <div className="bg-white sm:rounded-2xl border-b sm:border border-black/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#009973]/10 text-[#009973] text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>PAPER TRADING TERMINAL</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setConsentChecked(true);
              setShowConsentModal(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold cursor-pointer transition-colors"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Educational Consent</span>
          </button>
          {pricingConfig?.enabled !== false && pricingConfig?.plans?.length > 0 && (
            <button
              type="button"
              onClick={() => setShowPlansGate(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-[11px] font-bold cursor-pointer transition-colors"
            >
              <span>{user.paperPlan || 'Plans'}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2.5">
            <Wallet className="w-4 h-4 text-[#009973]" />
            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-semibold text-slate-500">Virtual Money:</span>
              <span className="text-sm font-bold font-mono text-[#009973] tabular-nums">
                ₹{walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN 2-COLUMN NEOSTOX-STYLE WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* LEFT SIDEBAR: WATCHLIST, ADMIN PICKS & BIG SEARCH */}
        <aside className="lg:col-span-3 bg-white sm:rounded-2xl border border-black/[0.08] overflow-hidden">
          {/* Green Watchlist Header */}
          <div className="bg-[#009973] text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSidebarTab('PICKS')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  sidebarTab === 'PICKS' ? 'bg-white text-[#009973]' : 'text-white/90 hover:bg-white/15'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Admin Picks ({suggestions.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('WATCHLIST')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  sidebarTab === 'WATCHLIST' ? 'bg-white text-[#009973]' : 'text-white/90 hover:bg-white/15'
                }`}
              >
                Watchlist
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                loadWatchlistSidebar();
                fetchAdminSuggestions();
              }}
              className="p-1 rounded hover:bg-white/15 cursor-pointer"
              title="Refresh quotes"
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

          {/* Watchlist / Admin Picks Rows */}
          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {sidebarList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {sidebarTab === 'PICKS' ? 'No admin stock suggestions yet.' : 'Loading watchlist quotes...'}
              </div>
            ) : (
              sidebarList.map((item) => {
                const isUp = Number(item.changePercent || 0) >= 0;
                const curr = item.currency === 'USD' ? '$' : '₹';
                const isSelected = activeStock?.symbol === item.symbol;
                return (
                  <div
                    key={item.symbol}
                    className={`group px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-emerald-50/70 border-l-2 border-l-[#009973]' : 'hover:bg-slate-50'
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

        {/* RIGHT WORKSPACE: CHART + ACTIVE POSITIONS / ORDERS DOCK */}
        <div className="lg:col-span-9 space-y-3">
          {/* LIVE CHART PANEL */}
          {showGraph && (
            <div className="bg-white sm:rounded-2xl border border-black/[0.08] overflow-hidden">
              {activeStock ? (
                <>
                  <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-[#fafafa]/70">
                    <div className="flex items-center gap-3 min-w-0">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm sm:text-base text-slate-900">
                            {activeStock.symbol}
                          </span>
                          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700">
                            {activeStock.exchange || 'NSE'} · STOCK
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">{activeStock.name}</p>
                      </div>
                      <div className="font-mono tabular-nums pl-2 border-l border-slate-200">
                        <span className="text-sm font-bold text-slate-900 block">
                          {activeCurrSym}{Number(activeStock.currentPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className={`text-[11px] font-semibold ${Number(activeStock.changePercent || 0) >= 0 ? 'text-[#009973]' : 'text-rose-600'}`}>
                          {Number(activeStock.changePercent || 0) >= 0 ? '+' : ''}{Number(activeStock.changePercent || 0).toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openPaperTrade(activeStock, 'BUY')}
                        className="px-3.5 py-1.5 rounded-lg bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        Paper BUY
                      </button>
                      <button
                        type="button"
                        onClick={() => openPaperTrade(activeStock, 'SELL')}
                        className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        Paper SELL
                      </button>
                      <Link
                        to={`/company/${activeStock.symbol}?mode=paper`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                      >
                        <span>Company Page</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="p-2 sm:p-3">
                    <MarketChart
                      data={chartCandles}
                      symbol={activeStock.symbol}
                      name={activeStock.name}
                      currencySymbol={activeCurrSym}
                      defaultRange="5M"
                      onRangeChange={(nextTf) => fetchActiveCandles(activeStock.symbol, nextTf)}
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

          {/* BOTTOM TERMINAL DOCK: ACTIVE POSITIONS / PENDING ORDERS / DAY'S HISTORY */}
          <div className="bg-white sm:rounded-2xl border border-black/[0.08] overflow-hidden">
            {/* Terminal Tabs + Live P/L Summary + Hide/Show Graph */}
            <div className="px-3 sm:px-4 pt-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-[#fafafa]/60">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setBottomTab('POSITIONS')}
                  className={`px-3.5 py-2 rounded-t-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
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
                  className={`px-3.5 py-2 rounded-t-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                    bottomTab === 'PENDING'
                      ? 'bg-[#009973] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>Pending Orders</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${bottomTab === 'PENDING' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {pendingPaperOrders.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab('HISTORY')}
                  className={`px-3.5 py-2 rounded-t-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                    bottomTab === 'HISTORY'
                      ? 'bg-[#009973] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>Day&apos;s History</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${bottomTab === 'HISTORY' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {todaysPaperHistory.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab('ORDER_HISTORY')}
                  className={`px-3.5 py-2 rounded-t-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                    bottomTab === 'ORDER_HISTORY'
                      ? 'bg-[#009973] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>Order History</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${bottomTab === 'ORDER_HISTORY' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {paperOrders.length}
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
                  <div className="overflow-x-auto">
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
                                {currSym}{pos.buyValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                                {currSym}{Number(pos.currentValue ?? pos.shares * pos.ltp).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                                {currSym}{pos.ltp.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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

            {/* DAY'S HISTORY TAB */}
            {bottomTab === 'HISTORY' && (
              <div className="overflow-x-auto">
                {todaysPaperHistory.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-8">No paper trades recorded today.</p>
                ) : (
                  <table className="w-full min-w-[680px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#fafafa] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                        <th className="py-2.5 px-4">Order Date</th>
                        <th className="py-2.5 px-3">Instrument</th>
                        <th className="py-2.5 px-3">Side</th>
                        <th className="py-2.5 px-3 text-right">Qty</th>
                        <th className="py-2.5 px-3 text-right">Price</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                        <th className="py-2.5 px-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-mono">
                      {todaysPaperHistory.map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                            {new Date(o.timestamp || o.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2.5 px-3 font-sans font-bold text-slate-900">
                            <Link to={`/company/${o.symbol}?mode=paper`} className="hover:text-[#009973]">
                              {o.symbol}
                            </Link>
                          </td>
                          <td className={`py-2.5 px-3 font-bold ${o.action === 'BUY' ? 'text-[#009973]' : 'text-rose-600'}`}>
                            {o.action}
                          </td>
                          <td className="py-2.5 px-3 text-right">{o.quantity}</td>
                          <td className="py-2.5 px-3 text-right">₹{Number(o.executedPrice || o.price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td className="py-2.5 px-3 text-right font-bold">₹{Number(o.total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td className="py-2.5 px-4 text-right text-[#009973] font-bold">{o.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* FULL PAPER ORDER HISTORY TAB */}
            {bottomTab === 'ORDER_HISTORY' && (
              <div className="overflow-x-auto">
                {paperOrders.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-8">No paper order history recorded yet.</p>
                ) : (
                  <table className="w-full min-w-[760px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#fafafa] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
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
                    <tbody className="divide-y divide-slate-100 text-xs font-mono">
                      {paperOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                            {new Date(o.timestamp || o.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2.5 px-3 font-sans font-bold text-slate-900">
                            <Link to={`/company/${o.symbol}?mode=paper`} className="hover:text-[#009973]">
                              {o.symbol}
                            </Link>
                            <span className="ml-1.5 text-[10px] font-normal text-slate-400">{o.exchange || 'NSE'}</span>
                          </td>
                          <td className={`py-2.5 px-3 font-bold ${o.action === 'BUY' ? 'text-[#009973]' : 'text-rose-600'}`}>
                            {o.action}
                          </td>
                          <td className="py-2.5 px-3 font-sans text-slate-600">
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
                              : 'text-[#009973]'
                          }`}>
                            {o.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <GoogleAdSlot variant="billboard" adSlot="6766553086" slotLabel="Paper Trading Sponsor" className="pt-1" />

      {/* Paper-Trading-Only Order Execution Modal */}
      {tradeStock && (
        <OrderExecutionModal
          isOpen={tradeModalOpen}
          onClose={() => setTradeModalOpen(false)}
          stock={tradeStock}
          initialAction={tradeAction}
          paperOnly
          onTradeComplete={() => {
            fetchCurrentUser();
            fetchPaperOrders();
          }}
        />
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
  );
}
