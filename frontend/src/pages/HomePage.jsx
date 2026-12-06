import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Search,
  Loader2,
  Building2,
  ChevronRight,
  Clock,
  History,
  X,
  TrendingUp,
  TrendingDown,
  Briefcase,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  ShieldCheck,
  BarChart3,
  FileText,
  Wallet,
  Activity,
  ExternalLink,
  PieChart,
  LayoutGrid,
  List,
  Sparkles
} from 'lucide-react';
import axios from 'axios';
import { getRecentSearches, addRecentSearch, clearRecentSearches } from '../utils/recentSearches';
import { useAuth } from '../context/AuthContext';
import { computeHoldingsFromOrders, enrichHoldingsWithQuotes } from '../utils/holdings';

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Search state
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);

  // User holdings state
  const [boughtStocks, setBoughtStocks] = useState([]);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [totalHoldingsValue, setTotalHoldingsValue] = useState(0);

  // Market indices & popular stocks
  const [indices, setIndices] = useState([]);
  const [indicesLoading, setIndicesLoading] = useState(true);
  const [marketPulse, setMarketPulse] = useState(null);
  const [indexTab, setIndexTab] = useState('BENCHMARK'); // 'BENCHMARK' | 'SECTORS' | 'GLOBAL'
  const [popularStocks, setPopularStocks] = useState([]);
  const [popularLoading, setPopularLoading] = useState(true);
  const [popularTab, setPopularTab] = useState('ALL'); // 'ALL' | 'GAINERS' | 'LOSERS' | 'VOLUME' | 'BLUECHIPS'
  const [stockViewMode, setStockViewMode] = useState('GRID'); // 'GRID' | 'LIST'

  // Admin-controlled homepage Trending chips & Active Market Horizon cards
  const [trendingChips, setTrendingChips] = useState([
    { label: 'Reliance', sym: 'RELIANCE' },
    { label: 'TCS', sym: 'TCS' },
    { label: 'HDFC Bank', sym: 'HDFCBANK' },
    { label: 'Infosys', sym: 'INFY' },
    { label: 'Tata Motors', sym: 'TATAMOTORS' },
    { label: 'SBI', sym: 'SBIN' },
    { label: 'ICICI Bank', sym: 'ICICIBANK' },
    { label: 'Lalithaa', sym: 'LALITHAA' }
  ]);
  const [horizonCards, setHorizonCards] = useState([
    { symbol: 'RELIANCE', currentPrice: 1377.5, changePercent: 2.43 },
    { symbol: 'TCS', currentPrice: 3842.2, changePercent: 1.18 },
    { symbol: 'HDFCBANK', currentPrice: 1724.8, changePercent: 0.85 },
    { symbol: 'INFY', currentPrice: 1892.4, changePercent: 1.64 }
  ]);

  // Kite callback notice
  const [kiteStatusNotice, setKiteStatusNotice] = useState(null);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  // Keyboard shortcut listener: '/' or 'Cmd+K' to focus search
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) &&
        document.activeElement !== searchInputRef.current &&
        !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Check URL query params for Kite Publisher callback (?status=cancelled or ?status=success)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const statusParam = (params.get('status') || '').toLowerCase();

    if (statusParam === 'cancelled') {
      setKiteStatusNotice({
        type: 'cancelled',
        title: 'Zerodha Kite order cancelled',
        message: 'The basket order was cancelled on Zerodha Kite. No trades were executed.'
      });
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (statusParam === 'success') {
      setKiteStatusNotice({
        type: 'success',
        title: 'Zerodha Kite order placed',
        message: 'Basket order placed successfully on Zerodha Kite. Check your journal below.'
      });
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Fetch benchmark Indian indices
  useEffect(() => {
    fetchIndices();
    const interval = setInterval(fetchIndices, 20000);
    return () => clearInterval(interval);
  }, []);

  const fetchIndices = async () => {
    try {
      const res = await axios.get('/api/stocks/market-pulse');
      if (res.data) {
        setMarketPulse(res.data);
        if (Array.isArray(res.data.benchmarks) && res.data.benchmarks.length > 0) {
          setIndices(res.data.benchmarks);
        }
      }
    } catch (err) {
      console.warn('Failed to load market pulse, falling back to indices:', err.message);
      try {
        const fallbackRes = await axios.get('/api/stocks/indices');
        if (Array.isArray(fallbackRes.data)) {
          setIndices(fallbackRes.data);
        }
      } catch (e) { }
    } finally {
      setIndicesLoading(false);
    }
  };

  // Fetch popular stock quotes & admin-configured homepage cards/chips
  useEffect(() => {
    fetchPopularStocks();
    fetchHomepageConfig();
  }, []);

  const fetchHomepageConfig = async () => {
    try {
      const cfgRes = await axios.get('/api/config/homepage');
      const cfg = cfgRes.data || {};
      if (Array.isArray(cfg.trendingChips)) {
        setTrendingChips(cfg.trendingChips);
      }
      if (Array.isArray(cfg.horizonSymbols)) {
        if (cfg.horizonSymbols.length === 0) {
          setHorizonCards([]);
        } else {
          // Immediately show configured symbols, then enrich with live quotes
          setHorizonCards(cfg.horizonSymbols.map((sym) => ({ symbol: sym, currentPrice: null, changePercent: null })));
          try {
            const batchRes = await axios.post('/api/stocks/batch', { symbols: cfg.horizonSymbols });
            if (Array.isArray(batchRes.data?.stocks) && batchRes.data.stocks.length > 0) {
              setHorizonCards(batchRes.data.stocks);
            }
          } catch (_) {}
        }
      }
    } catch (err) {
      console.warn('Failed to load homepage config:', err.message);
    }
  };

  const fetchPopularStocks = async () => {
    setPopularLoading(true);
    try {
      const res = await axios.get('/api/stocks/popular');
      if (Array.isArray(res.data)) {
        setPopularStocks(res.data);
      }
    } catch (err) {
      console.warn('Failed to load popular quotes:', err.message);
    } finally {
      setPopularLoading(false);
    }
  };

  // Load recent searches on mount
  useEffect(() => {
    setRecentSearches(getRecentSearches());
  }, []);

  // Fetch bought stocks only after login
  useEffect(() => {
    if (user) {
      fetchBoughtStocks();
    } else {
      setBoughtStocks([]);
      setPendingOrdersCount(0);
      setTotalHoldingsValue(0);
    }
  }, [user]);

  const fetchBoughtStocks = async () => {
    try {
      const res = await axios.get('/api/user/orders');
      const orders = res.data.orders || [];

      const pending = orders.filter(o => o.status === 'PENDING' || o.status === 'OPEN').length;
      setPendingOrdersCount(pending);

      const baseHoldings = computeHoldingsFromOrders(orders);
      if (baseHoldings.length === 0) {
        setBoughtStocks([]);
        setTotalHoldingsValue(0);
        return;
      }

      let enriched = enrichHoldingsWithQuotes(baseHoldings, []);
      try {
        const batchRes = await axios.post('/api/stocks/batch', {
          symbols: baseHoldings.map(h => h.symbol)
        });
        enriched = enrichHoldingsWithQuotes(baseHoldings, batchRes.data?.stocks || []);
      } catch (_) {}

      setBoughtStocks(enriched);
      const totalCurVal = enriched.reduce((sum, h) => sum + h.currentValue, 0);
      setTotalHoldingsValue(totalCurVal);
    } catch (err) {
      console.warn('Failed to fetch user bought stocks:', err.message);
    }
  };

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsInputFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Global '/' keyboard shortcut to focus search
  useEffect(() => {
    function handleGlobalSlash(e) {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleGlobalSlash);
    return () => window.removeEventListener('keydown', handleGlobalSlash);
  }, []);

  // Debounced live search
  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await axios.get(`/api/stocks/search?q=${encodeURIComponent(query.trim())}`);
        setResults(res.data || []);
      } catch (err) {
        console.warn('Search query error:', err);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectCompany = (symbol) => {
    addRecentSearch(symbol);
    navigate(`/company/${symbol}`);
  };

  const handleClearRecent = (e) => {
    e.stopPropagation();
    clearRecentSearches();
    setRecentSearches([]);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (results.length === 0) return;
      e.preventDefault();
      setSelectedIndex(prev => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      if (results.length === 0) return;
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && results[selectedIndex]) {
        handleSelectCompany(results[selectedIndex].symbol);
      } else if (results.length > 0) {
        handleSelectCompany(results[0].symbol);
      } else if (query.trim()) {
        handleSelectCompany(query.trim().toUpperCase());
      }
    } else if (e.key === 'Escape') {
      setIsInputFocused(false);
    }
  };

  // Sector Performance Radar Data
  const sectorData = [
    { name: 'Nifty IT', change: 0.95, isUp: true, topStock: 'INFY', topReturn: '+1.8%' },
    { name: 'Nifty Bank', change: 1.45, isUp: true, topStock: 'HDFCBANK', topReturn: '+2.3%' },
    { name: 'Nifty Energy', change: 1.54, isUp: true, topStock: 'RELIANCE', topReturn: '+1.5%' },
    { name: 'Nifty Auto', change: 0.60, isUp: true, topStock: 'TATAMOTORS', topReturn: '+1.1%' },
    { name: 'Nifty FMCG', change: 0.50, isUp: true, topStock: 'HINDUNILVR', topReturn: '+0.5%' },
    { name: 'Nifty Metal', change: -0.45, isUp: false, topStock: 'TATASTEEL', topReturn: '-0.4%' },
    { name: 'Nifty Pharma', change: 0.85, isUp: true, topStock: 'SUNPHARMA', topReturn: '+1.4%' },
    { name: 'Nifty Realty', change: 2.10, isUp: true, topStock: 'DLF', topReturn: '+2.8%' }
  ];

  // Filtered & Sorted popular stocks based on active tab
  const filteredPopular = useMemo(() => {
    // Deduplicate by symbol and alias
    const seen = new Set();
    const uniqueList = popularStocks.filter(s => {
      if (!s || !s.symbol || seen.has(s.symbol)) return false;
      if (s.symbol === 'TMCV' && seen.has('TATAMOTORS')) return false;
      seen.add(s.symbol);
      return true;
    });

    let list = [...uniqueList];
    if (popularTab === 'GAINERS') {
      return list.sort((a, b) => (b.changePercent || 0) - (a.changePercent || 0)).slice(0, 8);
    }
    if (popularTab === 'LOSERS') {
      return list.sort((a, b) => (a.changePercent || 0) - (b.changePercent || 0)).slice(0, 8);
    }
    if (popularTab === 'VOLUME') {
      return list.sort((a, b) => (b.volume || 0) - (a.volume || 0)).slice(0, 8);
    }
    if (popularTab === 'BLUECHIPS') {
      return list.filter(s => ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'TATAMOTORS', 'SBIN', 'LT'].includes(s.symbol)).slice(0, 8);
    }
    return list.slice(0, 8);
  }, [popularStocks, popularTab]);

  // Mini Trend Sparkline Generator
  const renderSparkline = (isUp) => {
    const points = isUp
      ? "0,14 10,12 20,13 30,8 40,9 50,5 60,7 70,2 80,1"
      : "0,2 10,4 20,3 30,8 40,7 50,11 60,10 70,13 80,15";
    return (
      <svg className="w-12 sm:w-16 h-3.5 sm:h-4 overflow-visible shrink-0" viewBox="0 0 80 16" aria-hidden="true">
        <polyline
          fill="none"
          stroke={isUp ? "#16a34a" : "#dc2626"}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
    );
  };

  return (
    <div className="space-y-8 sm:space-y-10 pb-8 sm:pb-10 font-sans text-neutral-900">

      {/* 1. TOP MARKET PULSE & BENCHMARK INDICES (Unboxed on Canvas) */}
      <section className="reveal-init space-y-3.5">

        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center justify-between sm:justify-start space-x-3">
            <div className="flex items-center space-x-2 px-3 py-1 rounded-lg bg-[#009973]/10 text-[#009973] text-xs font-mono">
              <span className="inline-flex rounded-full h-2 w-2 bg-[#009973]"></span>
              <span className="font-semibold">Markets live</span>
            </div>

            <div className="flex items-center space-x-2 text-xs text-neutral-500 font-mono">
              <span className="text-[#009973] font-semibold">{marketPulse?.breadth?.advances || '1,482 Adv'}</span>
              <span className="text-neutral-300">/</span>
              <span className="text-[#dc2626] font-semibold">{marketPulse?.breadth?.declines || '984 Dec'}</span>
            </div>
          </div>

          {/* Segmented Tab Control */}
          <div className="grid grid-cols-3 gap-1 bg-neutral-200/70 p-1 rounded-xl text-xs sm:text-sm sm:flex sm:space-x-1 sm:w-auto">
            <button
              onClick={() => setIndexTab('BENCHMARK')}
              className={`py-1.5 px-3.5 rounded-lg text-center transition-colors cursor-pointer font-medium ${indexTab === 'BENCHMARK' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
            >
              Indices
            </button>
            <button
              onClick={() => setIndexTab('SECTORS')}
              className={`py-1.5 px-3.5 rounded-lg text-center transition-colors cursor-pointer font-medium ${indexTab === 'SECTORS' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
            >
              Sectors
            </button>
            <button
              onClick={() => setIndexTab('GLOBAL')}
              className={`py-1.5 px-3.5 rounded-lg text-center transition-colors cursor-pointer font-medium ${indexTab === 'GLOBAL' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
            >
              Global
            </button>
          </div>
        </div>

        {/* Dynamic Indices: 4-Col Grid directly on canvas */}
        {indexTab === 'BENCHMARK' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
            {indicesLoading && indices.length === 0 ? (
              [1, 2, 3, 4].map(n => (
                <div key={n} className="h-24 rounded-xl bg-white border border-black/[0.06] p-5 animate-pulse"></div>
              ))
            ) : (
              indices.map((idx, i) => {
                const isPositive = (idx.changePercent || 0) >= 0;
                return (
                  <div
                    key={i}
                    className="bg-white hover:border-black/[0.16] rounded-xl border border-black/[0.08] p-4 sm:p-5 transition-colors flex flex-col justify-between space-y-2.5 group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span className="font-semibold text-neutral-900 text-sm sm:text-base truncate">
                          {idx.symbol}
                        </span>
                        <span className="text-[11px] font-mono text-neutral-400">
                          {idx.exchange}
                        </span>
                      </div>
                      <div className="shrink-0">
                        {renderSparkline(isPositive)}
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between pt-1">
                      <span className="text-base sm:text-xl font-semibold font-mono text-neutral-900 tabular-nums">
                        {Number(idx.price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className={`text-xs sm:text-[13px] font-mono font-semibold inline-flex items-center px-2 py-0.5 rounded-md ${isPositive ? 'text-[#009973] bg-[#009973]/10' : 'text-[#dc2626] bg-[#dc2626]/10'
                        }`}>
                        {isPositive ? '+' : ''}{Number(idx.changePercent || 0).toFixed(2)}%
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {indexTab === 'SECTORS' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
            {(marketPulse?.sectors || sectorData).slice(0, 4).map((sec, i) => (
              <div
                key={i}
                onClick={() => handleSelectCompany(sec.topStock)}
                className="bg-white hover:border-black/[0.16] rounded-xl border border-black/[0.08] p-4 sm:p-5 flex flex-col justify-between space-y-2 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-neutral-800 truncate">{sec.name}</span>
                  <span className={`font-mono text-xs font-semibold px-2 py-0.5 rounded-md ${sec.isUp ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}>
                    {sec.isUp ? '+' : ''}{Number(sec.change).toFixed(2)}%
                  </span>
                </div>
                <div className="text-xs text-neutral-500 font-mono truncate pt-2 border-t border-black/[0.05] flex items-center justify-between">
                  <span>Top: <strong className="text-neutral-800">{sec.topStock}</strong></span>
                  <span className="text-emerald-700 font-semibold">{sec.topReturn}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {indexTab === 'GLOBAL' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
            {(marketPulse?.macro || [
              { name: 'GIFT Nifty', sub: 'Singapore', price: '25,402', displayChange: '+0.4%', isUp: true },
              { name: 'India VIX', sub: 'Volatility', price: '15.21', displayChange: '-3.0%', isUp: false },
              { name: 'Brent Crude', sub: 'USD/Bbl', price: '$91.74', displayChange: '-0.8%', isUp: false },
              { name: 'USD/INR', sub: 'Forex Spot', price: '₹84.38', displayChange: '+0.0%', isUp: false }
            ]).map((m, i) => (
              <div key={i} className="bg-white hover:border-black/[0.16] rounded-xl border border-black/[0.08] p-4 sm:p-5 flex flex-col justify-between space-y-2 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-neutral-800 truncate">{m.name}</span>
                  <span className="text-xs text-neutral-400 font-mono">{m.sub}</span>
                </div>
                <div className="flex items-baseline justify-between pt-2 border-t border-black/[0.05] font-mono">
                  <span className="text-base sm:text-lg font-semibold text-neutral-900">{m.price}</span>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${m.isUp ? 'text-emerald-700 bg-emerald-50' : 'text-neutral-600 bg-neutral-100'
                    }`}>
                    {m.displayChange}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Market Breadth & Flow */}
        <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between text-xs sm:text-sm text-neutral-500 gap-2">
          <div className="flex items-center space-x-3 flex-wrap gap-y-1">
            <span className="text-neutral-500 font-medium">Inst. flow:</span>
            <span className="text-emerald-700 font-mono text-xs sm:text-[13px] font-semibold">
              FII {marketPulse?.flows?.fii || '+₹1,420 Cr'}
            </span>
            <span className="text-neutral-300">•</span>
            <span className="text-emerald-700 font-mono text-xs sm:text-[13px] font-semibold">
              DII {marketPulse?.flows?.dii || '+₹2,180 Cr'}
            </span>
          </div>
          <div className="flex items-center space-x-2.5 text-neutral-500 font-mono text-xs sm:text-[13px]">
            <span>52W Highs: <strong className="text-neutral-900 font-semibold">{marketPulse?.fiftyTwoWeek?.high || 182}</strong></span>
            <span>•</span>
            <span>Lows: <strong className="text-neutral-900 font-semibold">{marketPulse?.fiftyTwoWeek?.low || 19}</strong></span>
          </div>
        </div>
      </section>

      {/* Kite Status Notification Banner */}
      {kiteStatusNotice && (
        <div className={`p-4 sm:p-5 rounded-xl border flex items-start justify-between ${kiteStatusNotice.type === 'cancelled'
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}>
          <div>
            <h4 className="text-sm font-semibold">{kiteStatusNotice.title}</h4>
            <p className="text-sm mt-1 opacity-90">{kiteStatusNotice.message}</p>
          </div>
          <button
            onClick={() => setKiteStatusNotice(null)}
            className="text-sm font-semibold px-2.5 py-1 rounded-lg hover:bg-black/5 opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. HERO SECTION (Unboxed on Page Canvas) */}
      <section className="reveal-init stagger-1 relative py-4 sm:py-8 text-center space-y-6 sm:space-y-8">
        <div className="relative w-full space-y-5 sm:space-y-6">

          {/* Market Status Tag */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white border border-black/[0.08]">
            <span className="inline-flex rounded-full h-2 w-2 bg-[#009973]"></span>
            <span className="text-xs sm:text-[13px] font-medium text-neutral-700 font-mono">
              NSE &amp; BSE live · Zero-clutter investing
            </span>
          </div>

          {/* Headline & Subtitle */}
          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[52px] font-semibold text-[#171717] tracking-[-0.025em] leading-[1.1]">
              All Things Stocks. <span className="text-[#009973]">Simple &amp; Real-Time.</span>
            </h1>
            <p className="text-base sm:text-lg text-neutral-600 max-w-2xl mx-auto leading-relaxed">
              Live prices, clean candlestick charts, audited financials, and 1-click Zerodha Kite or virtual paper trading across 4,000+ stocks.
            </p>
          </div>

          {/* Command Search Bar */}
          <div className="relative text-left max-w-3xl mx-auto pt-1" ref={searchRef}>
            <div className="relative flex items-center bg-white rounded-2xl border border-black/[0.12] hover:border-black/[0.22] focus-within:border-[#009973] focus-within:ring-4 focus-within:ring-[#009973]/12 transition-colors px-3 py-1.5">
              <div className="pl-2.5 sm:pl-3 pr-2.5 text-neutral-400 flex items-center">
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#009973]" />
                ) : (
                  <Search className="w-5 h-5 text-neutral-400" />
                )}
              </div>

              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setSelectedIndex(-1); }}
                onFocus={() => setIsInputFocused(true)}
                onKeyDown={handleKeyDown}
                placeholder="Search 4,000+ stocks (e.g. Reliance, Tata Motors, TCS, HDFC Bank)..."
                className="w-full py-2.5 sm:py-3 pr-2 text-sm sm:text-base font-medium placeholder-neutral-400 text-neutral-900 bg-transparent focus:outline-none"
              />

              {query.trim().length > 0 ? (
                <button
                  type="button"
                  onClick={() => { setQuery(''); searchInputRef.current?.focus(); }}
                  className="p-1.5 mr-1 text-neutral-400 hover:text-neutral-700 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center gap-0.5 mr-2 px-2.5 py-1 rounded-lg text-xs font-mono font-medium text-neutral-500 border border-black/[0.08] bg-white select-none">
                  <span>/</span>
                </kbd>
              )}
            </div>

            {/* Live Autocomplete Dropdown */}
            {results.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border border-black/[0.08] shadow-xl overflow-hidden z-50 divide-y divide-neutral-100 max-h-80 overflow-y-auto">
                <div className="px-4 py-2.5 bg-neutral-50 flex items-center justify-between text-xs text-neutral-500 font-mono">
                  <span>Matching stocks ({results.length})</span>
                  <span>Press Enter to select</span>
                </div>
                {results.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSelectCompany(item.symbol)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`px-4 py-3 cursor-pointer flex items-center justify-between transition-colors ${selectedIndex === idx ? 'bg-neutral-50 text-neutral-900' : 'hover:bg-neutral-50/70'
                      }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-neutral-100 border border-black/[0.06] flex items-center justify-center text-neutral-700 text-xs shrink-0 font-mono font-semibold">
                        {item.symbol.substring(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-neutral-900 truncate">
                          {item.name || item.symbol}
                        </div>
                        <div className="text-xs text-neutral-500 font-mono flex items-center space-x-1.5 mt-0.5">
                          <span className="font-semibold text-emerald-700">{item.symbol}</span>
                          <span>•</span>
                          <span className="truncate">{item.sector || 'Equities'}</span>
                        </div>
                      </div>
                    </div>

                    <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 border border-black/[0.06] shrink-0">
                      {item.exchange || 'NSE'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Recent Searches Dropdown */}
            {isInputFocused && !query.trim() && recentSearches.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border border-black/[0.08] shadow-lg overflow-hidden z-50 divide-y divide-neutral-100 text-left">
                <div className="px-4 py-2.5 bg-neutral-50 flex items-center justify-between text-xs text-neutral-500">
                  <span className="flex items-center gap-1.5 text-xs font-medium">
                    <Clock className="w-4 h-4 text-neutral-400" />
                    <span>Recent searches</span>
                  </span>
                  <button
                    onClick={handleClearRecent}
                    className="text-xs text-neutral-500 hover:text-rose-600 transition-colors cursor-pointer"
                  >
                    Clear history
                  </button>
                </div>

                {recentSearches.map((sym, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSelectCompany(sym)}
                    className="px-4 py-2.5 cursor-pointer hover:bg-neutral-50 flex items-center justify-between transition-colors"
                  >
                    <div className="flex items-center space-x-2.5">
                      <History className="w-4 h-4 text-neutral-400" />
                      <span className="text-sm font-mono font-semibold text-neutral-800">{sym}</span>
                    </div>
                    <span className="text-xs text-emerald-700 font-medium">Open screener →</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Trending Equities Row */}
          {trendingChips.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-sm text-neutral-500 max-w-4xl mx-auto">
              <span className="text-neutral-500 shrink-0 text-xs font-medium mr-1">
                Trending:
              </span>
              {trendingChips.map((c) => (
                <button
                  key={c.sym}
                  onClick={() => handleSelectCompany(c.sym)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#fafafa] hover:bg-emerald-50 border border-black/[0.08] hover:border-emerald-300 text-neutral-700 hover:text-emerald-800 text-xs sm:text-[13px] font-mono font-medium transition-colors cursor-pointer shrink-0"
                >
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Active Market Horizon (Compact Editorial Ticker Tiles) */}
          {horizonCards.length > 0 && (
            <div className="pt-4 w-full text-left space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-black/[0.08]">
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-[#009973]"></span>
                  <span className="font-display font-semibold text-neutral-900 text-base sm:text-lg">Active Market Horizon</span>
                  <span className="text-xs font-mono text-neutral-400">Live Indian &amp; Global Equities</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs sm:text-[13px] font-mono text-neutral-500 flex-wrap">
                  <span className="text-[#009973] font-semibold">{marketPulse?.breadth?.advances || '1,482 Adv'}</span>
                  <span className="text-neutral-300">/</span>
                  <span className="text-[#dc2626] font-semibold">{marketPulse?.breadth?.declines || '984 Dec'}</span>
                  <span className="text-neutral-300">•</span>
                  <span className="text-neutral-700 font-semibold">Net Inst: {marketPulse?.flows?.dii || '+₹2,180 Cr'}</span>
                </div>
              </div>

              <div className={`grid gap-3.5 ${
                horizonCards.length === 1 ? 'grid-cols-1 max-w-sm' :
                horizonCards.length === 2 ? 'grid-cols-1 sm:grid-cols-2' :
                horizonCards.length === 3 ? 'grid-cols-1 sm:grid-cols-3' :
                horizonCards.length === 5 ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5' :
                horizonCards.length === 6 ? 'grid-cols-2 sm:grid-cols-3' :
                'grid-cols-2 sm:grid-cols-4'
              }`}>
                {horizonCards.map((stock) => {
                  const sym = stock.symbol || stock.sym;
                  const price = stock.currentPrice;
                  const chgPct = Number(stock.changePercent || 0);
                  const isUp = chgPct >= 0;
                  const currSym = stock.currencySymbol || (stock.currency === 'USD' || ['NMS', 'NYQ', 'NGM', 'NASDAQ', 'NYSE'].includes(stock.exchange?.toUpperCase()) ? '$' : '₹');

                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => handleSelectCompany(sym)}
                      className={`group text-left bg-white rounded-xl border border-black/[0.08] hover:border-black/[0.2] border-t-2 ${
                        isUp ? 'border-t-[#009973]' : 'border-t-[#dc2626]'
                      } p-4 sm:p-5 transition-colors cursor-pointer flex flex-col justify-between space-y-3`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="font-mono font-semibold text-sm sm:text-base text-neutral-900 group-hover:text-[#009973] transition-colors">
                          {sym}
                        </span>
                        {renderSparkline(isUp)}
                      </div>

                      <div className="flex items-baseline justify-between gap-2 w-full">
                        <span className="font-mono text-lg sm:text-xl font-semibold text-neutral-900 tabular-nums">
                          {price !== null && price !== undefined
                            ? `${currSym}${Number(price).toLocaleString(currSym === '$' ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : 'Loading...'}
                        </span>
                        <span className={`inline-flex items-center text-xs font-mono font-semibold px-2 py-0.5 rounded-md ${
                          isUp ? 'bg-[#009973]/10 text-[#009973]' : 'bg-[#dc2626]/10 text-[#dc2626]'
                        }`}>
                          {price !== null && price !== undefined ? `${isUp ? '+' : ''}${chgPct.toFixed(2)}%` : '...'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Searches Line */}
          {recentSearches.length > 0 && (
            <div className="flex items-center justify-between sm:justify-center gap-2.5 text-sm text-neutral-400 font-mono pt-2 border-t border-black/[0.06] overflow-x-auto no-scrollbar whitespace-nowrap">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                <span className="flex items-center gap-1.5 text-xs font-sans text-neutral-500 shrink-0 font-medium">
                  <Clock className="w-3.5 h-3.5 text-neutral-400" /> Recent:
                </span>
                {recentSearches.slice(0, 5).map((sym) => (
                  <button
                    key={sym}
                    onClick={() => handleSelectCompany(sym)}
                    className="font-mono text-xs font-semibold text-neutral-700 hover:text-emerald-700 hover:bg-neutral-200/70 transition-colors cursor-pointer shrink-0 bg-neutral-100 px-2.5 py-1 rounded-lg"
                  >
                    {sym}
                  </button>
                ))}
              </div>
              <button
                onClick={handleClearRecent}
                className="text-xs text-neutral-400 hover:text-rose-600 transition-colors font-sans cursor-pointer shrink-0"
              >
                Clear
              </button>
            </div>
          )}

        </div>
      </section>

      {/* 3. USER PORTFOLIO / PAPER TRADING BANNER */}
      {user && (boughtStocks.length > 0 || pendingOrdersCount > 0) && (() => {
        const totalBuyVal = boughtStocks.reduce((s, h) => s + (h.buyValue || 0), 0);
        const totalCurVal = boughtStocks.reduce((s, h) => s + (h.currentValue || 0), 0);
        const totalPnl = totalCurVal - totalBuyVal;
        const totalPnlPct = totalBuyVal > 0 ? (totalPnl / totalBuyVal) * 100 : 0;
        const isPortfolioGain = totalPnl >= 0;

        return (
          <section className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-3 border-b border-black/[0.08] gap-4">
              <div className="flex items-center space-x-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#009973] text-white flex items-center justify-center shrink-0">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-900">
                      Active portfolio &amp; paper positions
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold bg-[#009973]/10 text-[#009973]">
                      {boughtStocks.length} active
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                    Live LTP, Buy Value, Current Value &amp; P&amp;L tracked from executed orders.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 sm:gap-6">
                <div className="text-left sm:text-right">
                  <span className="text-xs text-neutral-500 block">Buy Value</span>
                  <span className="text-sm sm:text-base font-semibold font-mono text-neutral-800">
                    ₹{totalBuyVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-xs text-neutral-500 block">Current Value</span>
                  <span className="text-sm sm:text-base font-semibold font-mono text-neutral-900">
                    ₹{totalCurVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-xs text-neutral-500 block">Total P&amp;L</span>
                  <span className={`text-sm sm:text-base font-semibold font-mono ${isPortfolioGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                    {isPortfolioGain ? '+' : '-'}₹{Math.abs(totalPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({isPortfolioGain ? '+' : ''}{totalPnlPct.toFixed(2)}%)
                  </span>
                </div>

                {pendingOrdersCount > 0 && (
                  <div className="px-3 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-mono font-medium">
                    {pendingOrdersCount} in Kite
                  </div>
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => navigate('/holdings')}
                    className="px-4 py-2 bg-[#009973] hover:bg-[#007f5f] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
                  >
                    Holdings →
                  </button>
                  <button
                    onClick={() => navigate('/orders')}
                    className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium rounded-xl transition-colors flex items-center space-x-1.5 cursor-pointer shrink-0"
                  >
                    <span>Journal</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {boughtStocks.map((stock, i) => {
                const currSym = stock.currencySymbol || '₹';
                const isGain = (stock.pnl || 0) >= 0;
                const isDayUp = (stock.dayChgPct || 0) >= 0;

                return (
                  <div
                    key={i}
                    className="bg-white hover:border-black/[0.16] border border-black/[0.08] rounded-xl p-4 sm:p-5 flex flex-col justify-between transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between pb-2.5 border-b border-black/[0.06]">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-sm sm:text-base text-neutral-900">{stock.symbol}</span>
                          <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-white border border-black/[0.06] text-neutral-500">
                            {stock.exchange || 'NSE'}
                          </span>
                        </div>
                        <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-md ${isGain ? 'bg-[#009973]/10 text-[#009973]' : 'bg-[#dc2626]/10 text-[#dc2626]'}`}>
                          {isGain ? '+' : ''}{Number(stock.netChgPct || 0).toFixed(2)}%
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs sm:text-[13px] font-mono">
                        <div>
                          <span className="text-xs font-sans text-neutral-400 block">Qty</span>
                          <strong className="text-neutral-900 font-semibold">{stock.shares}</strong>
                        </div>
                        <div>
                          <span className="text-xs font-sans text-neutral-400 block">Avg buy</span>
                          <strong className="text-neutral-800 font-semibold">
                            {currSym}{Number(stock.avgPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </strong>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-sans text-neutral-400 block">LTP</span>
                          <strong className="text-neutral-900 font-semibold">
                            {currSym}{Number(stock.ltp || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </strong>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-black/[0.06] text-xs sm:text-[13px] font-mono">
                        <div>
                          <span className="text-xs font-sans text-neutral-400 block">Buy value</span>
                          <span className="text-neutral-700 font-semibold">
                            {currSym}{Number(stock.buyValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-sans text-neutral-400 block">Current value</span>
                          <strong className="text-neutral-900 font-semibold">
                            {currSym}{Number(stock.currentValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 mt-3 border-t border-black/[0.06] flex items-center justify-between text-xs sm:text-[13px]">
                      <div className="font-mono">
                        <span className={`font-semibold ${isGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                          P&amp;L: {isGain ? '+' : '-'}{currSym}{Math.abs(stock.pnl || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className={`ml-1.5 text-xs ${isDayUp ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                          ({isDayUp ? '+' : ''}{Number(stock.dayChgPct || 0).toFixed(2)}% 1D)
                        </span>
                      </div>
                      <button
                        onClick={() => handleSelectCompany(stock.symbol)}
                        className="text-[#009973] font-semibold hover:underline flex items-center gap-0.5 cursor-pointer text-xs sm:text-[13px] shrink-0"
                      >
                        <span>Analyze</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* 4. LIVE MARKET MOVERS (Direct Section Header + Cards on Canvas) */}
      <section className="reveal-init space-y-5">

        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-black/[0.08]">
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <div>
              <div className="flex items-center space-x-2">
                <Activity className="w-5 h-5 text-[#009973]" />
                <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-900">
                  Market movers &amp; bluechips
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                Live quotes, 52-week bounds, and intraday range dynamics
              </p>
            </div>

            {/* Mobile View Mode Switcher (Grid vs List) */}
            <div className="flex items-center gap-1 bg-neutral-200/70 p-1 rounded-xl shrink-0">
              <button
                onClick={() => setStockViewMode('GRID')}
                title="Card Grid view"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${stockViewMode === 'GRID' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-500 hover:text-neutral-800'
                  }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setStockViewMode('LIST')}
                title="List view"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${stockViewMode === 'LIST' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-500 hover:text-neutral-800'
                  }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center space-x-1 bg-neutral-100 p-1 rounded-xl text-xs sm:text-sm overflow-x-auto no-scrollbar whitespace-nowrap shrink-0 max-w-full">
            <button
              onClick={() => setPopularTab('ALL')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer font-medium shrink-0 whitespace-nowrap ${popularTab === 'ALL' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
            >
              All movers
            </button>
            <button
              onClick={() => setPopularTab('GAINERS')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer font-medium flex items-center gap-1.5 shrink-0 whitespace-nowrap ${popularTab === 'GAINERS' ? 'bg-white text-emerald-700 font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
            >
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>Top gainers</span>
            </button>
            <button
              onClick={() => setPopularTab('LOSERS')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer font-medium flex items-center gap-1.5 shrink-0 whitespace-nowrap ${popularTab === 'LOSERS' ? 'bg-white text-rose-700 font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
            >
              <TrendingDown className="w-4 h-4 text-rose-600" />
              <span>Pullbacks</span>
            </button>
            <button
              onClick={() => setPopularTab('VOLUME')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer font-medium shrink-0 whitespace-nowrap ${popularTab === 'VOLUME' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
            >
              Volume spike
            </button>
            <button
              onClick={() => setPopularTab('BLUECHIPS')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer font-medium shrink-0 whitespace-nowrap ${popularTab === 'BLUECHIPS' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
            >
              Nifty 50 core
            </button>
          </div>
        </div>

        {/* Stock List / Grid View Content */}
        {stockViewMode === 'LIST' ? (
          /* High-Density List View */
          <div className="bg-white rounded-xl border border-black/[0.08] divide-y divide-neutral-100 overflow-hidden">
            {popularLoading && filteredPopular.length === 0 ? (
              [1, 2, 3, 4, 5, 6].map(n => (
                <div key={n} className="h-16 p-4 bg-neutral-50 animate-pulse"></div>
              ))
            ) : (
              filteredPopular.map((stock, i) => {
                const isPositive = (stock.changePercent || 0) >= 0;
                const isIndianStock = stock.exchange === 'NSE' || stock.exchange === 'BSE' || stock.currency === 'INR' || (!['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(stock.symbol?.toUpperCase()));
                const cardCurrencySymbol = stock.currencySymbol || (isIndianStock ? '₹' : '$');
                const isUSD = cardCurrencySymbol === '$';

                return (
                  <div
                    key={i}
                    onClick={() => handleSelectCompany(stock.symbol)}
                    className="p-4 hover:bg-neutral-50 transition-colors cursor-pointer flex items-center justify-between gap-4 group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-neutral-900 text-sm sm:text-base group-hover:text-[#009973] transition-colors">
                          {stock.symbol}
                        </span>
                        <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-500">
                          {stock.exchange || 'NSE'}
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-neutral-500 truncate mt-0.5" title={stock.name}>
                        {stock.name || stock.symbol}
                      </p>
                    </div>

                    <div className="text-right shrink-0 font-mono">
                      <span className="text-sm sm:text-base font-semibold text-neutral-900 block tabular-nums">
                        {cardCurrencySymbol}{Number(stock.price || 0).toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className={`inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded-md mt-1 tabular-nums ${isPositive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                        }`}>
                        {isPositive ? '+' : ''}{Number(stock.changePercent || 0).toFixed(2)}%
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* Card Grid View with Enhanced Legibility */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {popularLoading && filteredPopular.length === 0 ? (
              [1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                <div key={n} className="h-40 rounded-xl bg-neutral-50 border border-black/[0.06] animate-pulse"></div>
              ))
            ) : (
              filteredPopular.map((stock, i) => {
                const isPositive = (stock.changePercent || 0) >= 0;
                const range = Math.max((stock.high || stock.price) - (stock.low || stock.price), 0.01);
                const posPct = Math.max(0, Math.min(100, (((stock.price - (stock.low || stock.price)) / range) * 100)));
                const isIndianStock = stock.exchange === 'NSE' || stock.exchange === 'BSE' || stock.currency === 'INR' || (!['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(stock.symbol?.toUpperCase()));
                const cardCurrencySymbol = stock.currencySymbol || (isIndianStock ? '₹' : '$');
                const isUSD = cardCurrencySymbol === '$';

                return (
                  <div
                    key={i}
                    onClick={() => handleSelectCompany(stock.symbol)}
                    className="bg-white hover:bg-[#fafafa] rounded-xl border border-black/[0.08] hover:border-black/[0.16] p-4 sm:p-5 transition-colors cursor-pointer flex flex-col justify-between space-y-3 group"
                  >
                    <div>
                      {/* Header: Symbol & Sector */}
                      <div className="flex items-center justify-between pb-1.5">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono font-semibold text-neutral-900 text-sm sm:text-base group-hover:text-[#009973] transition-colors">
                            {stock.symbol}
                          </span>
                          <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600">
                            {stock.exchange || 'NSE'}
                          </span>
                        </div>
                        <span className={`text-xs font-mono font-semibold inline-flex items-center px-2 py-0.5 rounded-md ${isPositive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                          }`}>
                          {isPositive ? '+' : ''}{Number(stock.changePercent || 0).toFixed(2)}%
                        </span>
                      </div>

                      <p className="text-xs sm:text-[13px] text-neutral-500 truncate" title={stock.name}>
                        {stock.name || stock.symbol}
                      </p>
                    </div>

                    {/* Price & Intraday Range Indicator */}
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between font-mono">
                        <span className="text-lg sm:text-xl font-semibold text-neutral-900 tabular-nums">
                          {cardCurrencySymbol}{Number(stock.price || 0).toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="text-xs text-neutral-400">
                          Vol: {stock.volume >= 10000000 ? `${(stock.volume / 10000000).toFixed(1)}Cr` : stock.volume >= 100000 ? `${(stock.volume / 100000).toFixed(1)}L` : String(stock.volume || 0)}
                        </span>
                      </div>

                      {/* Day's Range Visual Bar */}
                      <div className="space-y-1.5">
                        <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden relative">
                          <div
                            className={`h-full rounded-full ${isPositive ? 'bg-emerald-500' : 'bg-rose-500'}`}
                            style={{ width: `${posPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs font-mono font-medium text-neutral-500">
                          <span>L: {cardCurrencySymbol}{Number(stock.low || stock.price).toFixed(1)}</span>
                          <span className="text-neutral-400 text-[11px] font-sans">Day range</span>
                          <span>H: {cardCurrencySymbol}{Number(stock.high || stock.price).toFixed(1)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Footer Action */}
                    <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-xs sm:text-[13px]">
                      <span className="text-neutral-500 font-mono text-xs">
                        {stock.fiftyTwoWeekHigh ? `52W H: ${cardCurrencySymbol}${stock.fiftyTwoWeekHigh}` : stock.sector || 'Equities'}
                      </span>
                      <span className="text-[#009973] font-semibold flex items-center gap-0.5">
                        <span>Analyze</span>
                        <ChevronRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* 5. SECTOR PERFORMANCE RADAR (Unified Grid Card) */}
      <section className="reveal-init space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-black/[0.08]">
          <div className="flex items-center space-x-2.5">
            <PieChart className="w-5 h-5 text-[#009973]" />
            <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-900">
              Sector performance radar
            </h2>
          </div>
          <span className="text-xs sm:text-[13px] text-neutral-500 font-mono">Ranked by session change</span>
        </div>

        {/* 2-Col Grid on Mobile, 4-Col Grid on Desktop */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
          {(marketPulse?.sectors && marketPulse.sectors.length > 0 ? marketPulse.sectors : sectorData).map((sec, i) => (
            <div
              key={i}
              onClick={() => handleSelectCompany(sec.topStock)}
              className="bg-white hover:border-black/[0.16] p-4 sm:p-5 rounded-xl border border-black/[0.08] transition-colors cursor-pointer flex flex-col justify-between space-y-2.5 group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-neutral-900 truncate">
                  {sec.name}
                </span>
                <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-md shrink-0 ${sec.isUp ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                  }`}>
                  {sec.isUp ? '+' : ''}{sec.change}%
                </span>
              </div>

              {/* Visual Sector Strength Bar */}
              <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${sec.isUp ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.min(100, Math.max(20, Math.abs(parseFloat(sec.change) || 1) * 35))}%` }}
                />
              </div>

              <div className="pt-2 border-t border-black/[0.06] flex items-center justify-between text-xs text-neutral-500 font-mono">
                <span>Top: <strong className="text-neutral-800">{sec.topStock}</strong></span>
                <span className="text-emerald-700 font-semibold">{sec.topReturn}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. PLATFORM WORKFLOW (Centered Editorial Two-Column Split) */}
      <section className="reveal-init border-t border-black/[0.08] pt-8 sm:pt-10 pb-2">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-3">
            <span className="text-xs font-mono font-semibold text-[#009973]">
              ProfitSheets workflow
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-neutral-900 tracking-tight leading-snug">
              Research, screen &amp; execute from one workspace.
            </h3>
            <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
              Built for Indian equity investors who want audited numbers, clean price action, and instant order dispatch without visual noise.
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-black/[0.08] border-y border-black/[0.08]">
            <div className="py-5 flex items-start gap-4 sm:gap-5">
              <span className="font-mono text-sm font-semibold text-neutral-400 pt-0.5 shrink-0">01</span>
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#009973] shrink-0" />
                  <h4 className="font-display text-base sm:text-lg font-semibold text-neutral-900">
                    Direct demat dispatch via Kite Gateway
                  </h4>
                </div>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Connect official Zerodha Kite Publisher to execute basket and single-leg trades directly from company reports.
                </p>
              </div>
            </div>

            <div className="py-5 flex items-start gap-4 sm:gap-5">
              <span className="font-mono text-sm font-semibold text-neutral-400 pt-0.5 shrink-0">02</span>
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-neutral-700 shrink-0" />
                  <h4 className="font-display text-base sm:text-lg font-semibold text-neutral-900">
                    3-year audited statements &amp; filings
                  </h4>
                </div>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Comprehensive balance sheets, P&amp;L, quarterly results, con-call transcripts, and BSE corporate announcements.
                </p>
              </div>
            </div>

            <div className="py-5 flex items-start gap-4 sm:gap-5">
              <span className="font-mono text-sm font-semibold text-neutral-400 pt-0.5 shrink-0">03</span>
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-neutral-700 shrink-0" />
                  <h4 className="font-display text-base sm:text-lg font-semibold text-neutral-900">
                    ₹5,00,000 virtual paper trading ledger
                  </h4>
                </div>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Test strategies against real-time live market quotes with zero financial risk and MongoDB order journal persistence.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
