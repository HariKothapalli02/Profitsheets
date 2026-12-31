import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useLocation, Link } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowUpRight,
  ArrowDownRight,
  Bookmark,
  Check,
  Zap,
  ExternalLink,
  Info,
  Clock,
  Newspaper,
  Lock,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Download,
  Filter,
  ChevronDown,
  ChevronUp,
  Activity
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { addRecentSearch, setLastScreenSymbol } from '../utils/recentSearches';
import {
  fetchWatchlist,
  addWatchlistSymbol,
  removeWatchlistSymbol,
  isSymbolInWatchlist
} from '../utils/watchlist';
import OrderExecutionModal from '../components/OrderExecutionModal';
import NeoStoxOrderTicket from '../components/paper/NeoStoxOrderTicket';
import AuthRequiredModal from '../components/AuthRequiredModal';
import MarketChart from '../components/ui/market-chart';
import MarketSnapshotCard from '../components/ui/market-snapshot';
import { CompanyPageSkeleton } from '../components/LoadingAnimations';
import GoogleAdSlot from '../components/GoogleAdSlot';

const isValidClientSymbol = (sym) => {
  if (!sym || typeof sym !== 'string') return false;
  const trimmed = sym.trim().toUpperCase();
  if (!trimmed || trimmed.length > 28 || /\s/.test(trimmed)) return false;
  return /^\^?[A-Z0-9][A-Z0-9&.\-=]{0,26}$/.test(trimmed);
};

export default function CompanyPage() {
  const { symbol } = useParams();
  const location = useLocation();
  const isPaperMode = new URLSearchParams(location.search).get('mode') === 'paper';
  const currentSymbol = (symbol || 'LALITHAA').trim().toUpperCase();
  const { user, token, fetchCurrentUser } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [chartCandles, setChartCandles] = useState([]);
  const [chartStatus, setChartStatus] = useState('loading');
  const [isWatchlisted, setIsWatchlisted] = useState(false);
  const [news, setNews] = useState([]);
  const [loadingNews, setLoadingNews] = useState(true);

  // Financial tabs state
  // 'quarters' | 'pnl' | 'balancesheet' | 'cashflow' | 'ratios' | 'bse' | 'delivery'
  const [activeTab, setActiveTab] = useState('quarters');
  const [bseCategoryFilter, setBseCategoryFilter] = useState('ALL');

  // Auth gate modal for BUY / SELL
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authAction, setAuthAction] = useState('BUY');

  // Trade execution modal state
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [orderModalAction, setOrderModalAction] = useState('BUY');
  const [paperHeldShares, setPaperHeldShares] = useState(0);

  // Sync user's held virtual paper shares for this symbol when opening paper order ticket
  useEffect(() => {
    if (!isPaperMode || !isOrderModalOpen || !token) return;
    let active = true;
    axios
      .get('/api/user/orders', { params: { limit: 250 } })
      .then((res) => {
        if (!active) return;
        const orders = Array.isArray(res.data?.orders) ? res.data.orders : [];
        const targetSym = currentSymbol.toUpperCase();
        let qty = 0;
        orders
          .filter((o) => {
            const isVirt = Boolean(
              o.isDemo ||
              (o.broker && /demo|virtual/i.test(String(o.broker)))
            );
            return isVirt && String(o.symbol || '').toUpperCase() === targetSym && (o.status === 'COMPLETE' || o.status === 'EXECUTED');
          })
          .sort((a, b) => new Date(a.timestamp || a.createdAt || 0) - new Date(b.timestamp || b.createdAt || 0))
          .forEach((o) => {
            const filled = Number(o.filledQuantity || o.quantity || 0);
            if (filled <= 0) return;
            if (o.action === 'BUY') qty += filled;
            else if (o.action === 'SELL') qty = Math.max(0, qty - filled);
          });
        setPaperHeldShares(qty);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isPaperMode, isOrderModalOpen, token, currentSymbol]);

  // Toast feedback state
  const [toast, setToast] = useState(null);
  const [showQuickTrade, setShowQuickTrade] = useState(true);
  const [isTopTradeHidden, setIsTopTradeHidden] = useState(false);
  const [mobileHoverPoint, setMobileHoverPoint] = useState(null);
  const [mobilePeriod, setMobilePeriod] = useState('3M');
  const topTradeRef = useRef(null);
  const activeChartTfRef = useRef('3M');
  const candleReqIdRef = useRef(0);
  const currentSymbolRef = useRef(currentSymbol);
  currentSymbolRef.current = currentSymbol;

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Remember last viewed stock screen per user only when symbol actually loaded
  useEffect(() => {
    if (symbol && data?.symbol && !notFound) {
      setLastScreenSymbol(data.symbol, user?.id);
    }
  }, [symbol, data?.symbol, notFound, user?.id]);

  // Watchlist synchronization
  useEffect(() => {
    const checkStatus = async () => {
      if (user && token) {
        await fetchWatchlist(token);
      }
      setIsWatchlisted(isSymbolInWatchlist(currentSymbol));
    };
    checkStatus();

    const handleWatchlistUpdated = () => {
      setIsWatchlisted(isSymbolInWatchlist(currentSymbol));
    };

    window.addEventListener('watchlist_updated', handleWatchlistUpdated);
    return () => window.removeEventListener('watchlist_updated', handleWatchlistUpdated);
  }, [currentSymbol, user, token]);

  const fetchCompanyCandles = async (tf = activeChartTfRef.current, options = {}) => {
    const { silent = false } = options || {};
    const targetSymbol = currentSymbol;
    const cleanTf = String(tf || activeChartTfRef.current || '3Y').toUpperCase();
    activeChartTfRef.current = cleanTf;
    const apiTf = ['30M', '5M', '1H', '1D'].includes(cleanTf) ? cleanTf : '3Y';
    const reqId = ++candleReqIdRef.current;
    if (!silent) setChartStatus('loading');
    try {
      const res = await axios.get(
        `/api/stocks/candles?symbol=${encodeURIComponent(targetSymbol)}&timeframe=${apiTf}${silent ? `&fresh=1&_t=${Date.now()}` : ''}`,
        {
          timeout: 12000,
          skipCache: silent
        }
      );
      // Discard stale/out-of-order responses from previous symbol or timeframe
      if (reqId !== candleReqIdRef.current || targetSymbol !== currentSymbolRef.current) return;
      const raw = res.data?.candles || [];
      if (raw.length > 0) {
        const normalized = raw
          .map((c) => ({
            t: c.t || (c.time ? c.time * 1000 : Date.now()),
            open: Number(c.open || c.close || 0),
            high: Number(c.high || c.close || 0),
            low: Number(c.low || c.close || 0),
            close: Number(c.close || 0),
            volume: Number(c.volume || 0)
          }))
          .filter((c) => Number.isFinite(c.close) && c.close > 0)
          .sort((a, b) => a.t - b.t);
        if (normalized.length > 0) {
          setChartCandles(normalized);
          setChartStatus('ready');
        }
      } else if (!silent) {
        setChartCandles([]);
        setChartStatus('empty');
      }
    } catch (err) {
      if (reqId !== candleReqIdRef.current || targetSymbol !== currentSymbolRef.current) return;
      console.warn('Candle fetch failed:', err.message);
      if (!silent) {
        setChartCandles([]);
        setChartStatus('error');
      }
    }
  };

  useEffect(() => {
    const topEl = topTradeRef.current;
    if (!topEl) {
      setIsTopTradeHidden(false);
      return;
    }

    let rafId = 0;
    const checkVisibility = () => {
      rafId = 0;
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      const topRect = topEl.getBoundingClientRect();
      const topVisible = topRect.bottom > 72 && topRect.top < vh - 96;
      const nextHidden = !topVisible;
      setIsTopTradeHidden((prev) => (prev !== nextHidden ? nextHidden : prev));
    };

    const scheduleCheck = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(checkVisibility);
      }
    };

    checkVisibility();

    const mainScroller = document.getElementById('app-main-scroll');
    let observer = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        scheduleCheck,
        { root: mainScroller || null, threshold: [0, 0.1, 1] }
      );
      observer.observe(topEl);
    }

    document.addEventListener('scroll', scheduleCheck, { capture: true, passive: true });
    window.addEventListener('resize', scheduleCheck, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      document.removeEventListener('scroll', scheduleCheck, { capture: true });
      window.removeEventListener('resize', scheduleCheck);
    };
  }, [loading, data?.symbol]);

  useEffect(() => {
    setData(null);
    setActiveTab('quarters');
    setBseCategoryFilter('ALL');
    setShowQuickTrade(true);
    setMobileHoverPoint(null);
    setMobilePeriod('3M');
    activeChartTfRef.current = '3M';
    if (!isValidClientSymbol(currentSymbol)) {
      setNotFound(true);
      setLoading(false);
      setChartCandles([]);
      setChartStatus('empty');
      return;
    }
    setNotFound(false);
    setLoading(true);
    fetchCompanyData();
    fetchCompanyNews();
    fetchCompanyCandles();
  }, [currentSymbol]);

  // Automatic 10-second live quote polling (patches last candle in place; full intraday candle refresh only every 60s)
  useEffect(() => {
    if (!currentSymbol || notFound || !data?.symbol) return;
    let isMounted = true;
    let pollCount = 0;

    const pollLiveQuoteAndChart = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      pollCount += 1;
      try {
        const isIntraday = ['30M', '5M', '1H', '1D'].includes(String(activeChartTfRef.current || '').toUpperCase());
        const shouldRefreshCandles = isIntraday && pollCount % 6 === 0;
        const [quoteRes] = await Promise.all([
          axios.get(`/api/stocks/quote?symbol=${encodeURIComponent(currentSymbol)}&fresh=1&_t=${Date.now()}`, { timeout: 8000, skipCache: true }),
          shouldRefreshCandles ? fetchCompanyCandles(activeChartTfRef.current, { silent: true }) : Promise.resolve()
        ]);
        const q = quoteRes.data;
        const rawPrice = q?.currentPrice ?? q?.price;
        if (!isMounted || !q || rawPrice === undefined) return;
        const nextPrice = Number(rawPrice);
        setData((prev) => {
          if (!prev) return prev;
          const resolvedPrice = Number.isFinite(nextPrice) ? nextPrice : prev.currentPrice;
          const nextChange = q.change ?? prev.change;
          const nextChangePct = q.changePercent ?? prev.changePercent;
          const nextPrevClose = q.previousClose ?? prev.previousClose;
          const nextOpen = q.open ?? prev.todayOpen;
          const nextHigh = q.high ?? prev.todayHigh;
          const nextLow = q.low ?? prev.todayLow;
          const nextVol = q.volume ?? prev.volume;

          if (
            prev.currentPrice === resolvedPrice &&
            prev.changePercent === nextChangePct &&
            prev.todayHigh === nextHigh &&
            prev.todayLow === nextLow
          ) {
            return prev;
          }

          return {
            ...prev,
            currentPrice: resolvedPrice,
            change: nextChange,
            changePercent: nextChangePct,
            previousClose: nextPrevClose,
            todayOpen: nextOpen,
            todayHigh: nextHigh,
            todayLow: nextLow,
            volume: nextVol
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
              low: Math.min(last.low, nextPrice)
            };
            return next;
          });
        }
      } catch (_) { }
    };

    const intervalId = setInterval(pollLiveQuoteAndChart, 10000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        pollLiveQuoteAndChart();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [currentSymbol, notFound, data?.symbol]);

  const fetchCompanyData = async (retryCount = 0) => {
    setLoading(true);
    try {
      const res = await axios.get(`/api/stocks/financials?symbol=${encodeURIComponent(currentSymbol)}`, { timeout: 15000 });
      if (res.data && res.data.symbol) {
        setData(res.data);
        setNotFound(false);
        addRecentSearch(res.data.symbol);
        setLoading(false);
        return;
      }
      throw new Error('Invalid or empty payload');
    } catch (err) {
      const status = err?.response?.status;
      if (status === 400 || status === 404 || err?.response?.data?.notFound) {
        setData(null);
        setNotFound(true);
        setLoading(false);
        return;
      }
      console.warn(`Failed to load company financials for ${currentSymbol} (attempt ${retryCount + 1}):`, err);
      if (retryCount < 3) {
        setTimeout(() => fetchCompanyData(retryCount + 1), 1000);
        return;
      }
      setLoading(false);
    }
  };

  const fetchCompanyNews = async (companyName = '') => {
    setLoadingNews(true);
    try {
      const qs = companyName
        ? `symbol=${encodeURIComponent(currentSymbol)}&name=${encodeURIComponent(companyName)}`
        : `symbol=${encodeURIComponent(currentSymbol)}`;
      const res = await axios.get(`/api/stocks/news?${qs}`);
      setNews(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.warn('Failed to load company news:', err);
      setNews([]);
    } finally {
      setLoadingNews(false);
    }
  };

  const handleToggleWatchlist = async () => {
    if (!data) return;
    if (!user) {
      setAuthAction('WATCHLIST');
      setIsAuthModalOpen(true);
      return;
    }
    try {
      if (isWatchlisted) {
        await removeWatchlistSymbol(data.symbol, token);
        setIsWatchlisted(false);
        showToast(`Removed ${data.symbol} from your Watchlist`);
      } else {
        await addWatchlistSymbol(data.symbol, token);
        setIsWatchlisted(true);
        showToast(`Added ${data.symbol} to your Watchlist`);
      }
    } catch (e) {
      console.error('Failed to update watchlist:', e);
    }
  };

  // Auth gate enforcement for BUY / SELL
  const handleOpenOrder = (actionType) => {
    if (!user) {
      setAuthAction(actionType);
      setIsAuthModalOpen(true);
      return;
    }
    setOrderModalAction(actionType);
    setIsOrderModalOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] w-full overflow-x-clip">
        <CompanyPageSkeleton symbol={currentSymbol} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-20 px-4 text-center space-y-4 max-w-md mx-auto">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto ${notFound ? 'bg-amber-50 text-amber-600 border border-amber-200/70' : 'bg-slate-100 text-slate-600'}`}>
          <Info className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-slate-900">
            {notFound ? 'Stock / Company Not Found' : 'Financial Data Temporarily Unavailable'}
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {notFound
              ? `"${currentSymbol}" does not match a valid listed stock symbol on NSE, BSE, or US exchanges. Please search and select a verified company from the search bar.`
              : `Could not retrieve live quote for symbol ${currentSymbol}. Please retry or check your connection.`}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          {!notFound && (
            <button
              onClick={() => fetchCompanyData(0)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 transition-colors shadow-sm cursor-pointer"
            >
              Retry Loading
            </button>
          )}
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#009973] text-white rounded-lg text-xs font-semibold hover:bg-[#007f5f] transition-colors shadow-sm"
          >
            Back to Homepage
          </Link>
        </div>
      </div>
    );
  }

  const isPositive = Number(data.changePercent) >= 0;

  // Filter BSE Announcements
  const filteredBseAnnouncements = (data.bseAnnouncements || []).filter(item => {
    if (bseCategoryFilter === 'ALL') return true;
    if (bseCategoryFilter === 'CONCALL') return item.type === 'Concall Transcript';
    if (bseCategoryFilter === 'PRESENTATION') return item.type === 'Investor Presentation';
    if (bseCategoryFilter === 'RESULTS') return item.type === 'Financial Results';
    if (bseCategoryFilter === 'BOARD') return item.type === 'Board Meeting' || item.type === 'Corporate Action';
    return true;
  });

  const isIndian = data?.currency === 'INR' || data?.exchange === 'NSE' || data?.exchange === 'BSE' || (!['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(data?.symbol?.toUpperCase()));
  const currencySymbol = data?.currencySymbol || (isIndian ? '₹' : '$');
  const isUSD = currencySymbol === '$';

  return (
    <div className="space-y-2 sm:space-y-3 w-full max-w-[1720px] mx-auto pb-4 md:pb-6 font-sans">

      {/* 1. TOP HEADER & LIVE EXCHANGE TICK CARD */}
      <div className="reveal-init bg-white sm:rounded-2xl border-b sm:border border-black/[0.08] px-3 py-3 sm:p-4 space-y-2.5 sm:space-y-3">

        {/* Main Header Container */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-4 pb-2.5 sm:pb-3 border-b border-black/[0.06]">

          {/* Left Column: Identity & Badges */}
          <div className="flex items-start space-x-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#fafafa] border border-black/[0.08] text-neutral-900 flex items-center justify-center font-semibold text-sm sm:text-base shrink-0 select-none">
              {data.symbol === 'RELIANCE' ? '₹' : (data.symbol === 'NVDA' ? '$' : data.symbol.substring(0, 2))}
            </div>

            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl sm:text-2xl lg:text-[28px] font-bold text-neutral-900 tracking-tight leading-tight">
                  {data.name}
                </h1>
                <span className="text-xs sm:text-sm font-semibold text-neutral-600 bg-neutral-100 px-2.5 py-0.5 rounded-lg border border-black/[0.06]">
                  {data.symbol}
                </span>
                {data.bseScripCode && data.bseScripCode !== '-' && (
                  <span className="hidden sm:inline font-mono text-xs font-medium text-neutral-500 bg-[#fafafa] px-2.5 py-0.5 rounded-lg border border-black/[0.06]">
                    BSE: {data.bseScripCode}
                  </span>
                )}
              </div>

              {/* Status Pips & Meta Info (Clean & light on mobile) */}
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-[13px] text-neutral-500 font-medium">
                {data.isLiveQuote !== false && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                    <span className="inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    {isIndian ? `${data.exchange || 'NSE'} Live` : `${data.exchange || 'NASDAQ'} Live`}
                  </span>
                )}
                {data.exchange && (
                  <>
                    <span className="hidden sm:inline text-neutral-300">•</span>
                    <span className="hidden sm:inline text-neutral-700 font-semibold">{data.exchange}</span>
                  </>
                )}
                {isIndian ? (
                  <>
                    {data.token && data.token !== '-' && (
                      <>
                        <span className="hidden sm:inline text-neutral-300">•</span>
                        <span className="hidden sm:inline text-neutral-500 text-xs">Token: {data.token}</span>
                      </>
                    )}
                    {data.bseVerified && (
                      <>
                        <span className="hidden sm:inline text-neutral-300">•</span>
                        <span className="hidden sm:inline-flex text-emerald-700 font-medium text-xs items-center gap-1">
                          <ShieldCheck className="w-4 h-4" />
                          BSE filings verified
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  data.isLiveQuote !== false && (
                    <>
                      <span className="hidden sm:inline text-neutral-300">•</span>
                      <span className="hidden sm:inline-flex text-emerald-700 font-medium text-xs items-center gap-1">
                        <ShieldCheck className="w-4 h-4" />
                        US Exchange Verified
                      </span>
                    </>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Price Display & Quick Trade Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between md:justify-end gap-3.5 sm:gap-5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-black/[0.06]">

            {/* Live Price Block & Follow Button */}
            <div className="flex items-center justify-between sm:justify-end gap-3.5 w-full sm:w-auto">
              <div className="text-left sm:text-right">
                <div className="flex items-baseline sm:justify-end gap-2 font-mono">
                  <span className="text-xl sm:text-2xl lg:text-3xl font-semibold text-neutral-900 tracking-tight tabular-nums">
                    {currencySymbol}{Number(data.currentPrice).toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className={`inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold px-2.5 py-0.5 rounded-lg tabular-nums ${isPositive
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                    : 'bg-rose-50 text-rose-700 border border-rose-200/80'
                    }`}>
                    {isPositive ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                    {isPositive ? '+' : ''}{data.changePercent || '0.00'}%
                  </span>
                </div>
                <p className="text-xs text-neutral-500 font-mono mt-1">
                  Prev close: {currencySymbol}{Number(data.previousClose || 0).toFixed(2)}
                </p>
              </div>

              {/* Follow / Watchlist Button */}
              <button
                onClick={handleToggleWatchlist}
                aria-label={isWatchlisted ? `Unfollow ${data.symbol}` : `Follow ${data.symbol}`}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer select-none shrink-0 ${isWatchlisted
                  ? 'bg-neutral-900 hover:bg-neutral-800 text-white border border-neutral-900'
                  : 'bg-white hover:bg-neutral-50 text-neutral-700 hover:text-neutral-900 border border-black/[0.15]'
                  }`}
              >
                {isWatchlisted ? (
                  <>
                    <Bookmark className="w-4 h-4 fill-emerald-400 text-emerald-400" />
                    <span>Following</span>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4 text-neutral-500" />
                    <span>+ Follow</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick Action Buttons Group */}
            <div ref={topTradeRef} className="grid grid-cols-2 gap-2.5 w-full sm:w-auto sm:flex sm:items-center">
              <button
                type="button"
                onClick={() => handleOpenOrder('BUY')}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#009973] hover:bg-[#007f5f] text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[44px]"
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>Buy</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenOrder('SELL')}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[44px]"
              >
                <ArrowDownRight className="w-4 h-4" />
                <span>Sell</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. KEY STATS MATRIX */}
        <div className="reveal-init stagger-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-0.5">
          <div className="bg-[#fafafa] hover:bg-neutral-100/70 p-2.5 rounded-xl border border-black/[0.06] transition-colors">
            <span className="text-xs sm:text-[13px] font-semibold text-neutral-600 block truncate">Market cap</span>
            <p className="font-mono font-bold text-neutral-900 text-base sm:text-lg mt-0.5 tabular-nums truncate">{data.marketCap && data.marketCap !== '-' ? data.marketCap : '—'}</p>
          </div>

          <div className="bg-[#fafafa] hover:bg-neutral-100/70 p-2.5 rounded-xl border border-black/[0.06] transition-colors">
            <span className="text-xs sm:text-[13px] font-semibold text-neutral-600 block truncate">Stock P/E</span>
            <p className="font-mono font-bold text-neutral-900 text-base sm:text-lg mt-0.5 tabular-nums truncate">{data.stockPE && data.stockPE !== '-' ? data.stockPE : '—'}</p>
          </div>

          <div className="bg-[#fafafa] hover:bg-neutral-100/70 p-2.5 rounded-xl border border-black/[0.06] transition-colors">
            <span className="text-xs sm:text-[13px] font-semibold text-neutral-600 block truncate">ROCE / ROE</span>
            <p className="font-mono font-bold text-[#009973] text-base sm:text-lg mt-0.5 tabular-nums truncate">
              {data.roce && data.roce !== '-' ? data.roce : '—'} / {data.roe && data.roe !== '-' ? data.roe : '—'}
            </p>
          </div>

          <div className="bg-[#fafafa] hover:bg-neutral-100/70 p-2.5 rounded-xl border border-black/[0.06] transition-colors">
            <span className="text-xs sm:text-[13px] font-semibold text-neutral-600 block truncate">Book value</span>
            <p className="font-mono font-bold text-neutral-900 text-base sm:text-lg mt-0.5 tabular-nums truncate">
              {data.bookValue && data.bookValue !== '-' ? data.bookValue.replace(/₹/g, currencySymbol) : '—'}
            </p>
          </div>

          <div className="bg-[#fafafa] hover:bg-neutral-100/70 p-2.5 rounded-xl border border-black/[0.06] transition-colors">
            <span className="text-xs sm:text-[13px] font-semibold text-neutral-600 block truncate">52-week range</span>
            <p className="font-mono font-bold text-neutral-900 text-sm sm:text-base mt-0.5 tabular-nums truncate">
              {data.highLow && data.highLow !== '-' ? data.highLow.replace(/₹/g, currencySymbol) : '—'}
            </p>
          </div>

          <div className="bg-[#fafafa] hover:bg-neutral-100/70 p-2.5 rounded-xl border border-black/[0.06] transition-colors">
            <span className="text-xs sm:text-[13px] font-semibold text-neutral-600 block truncate">Delivery %</span>
            <p className="font-mono font-bold text-emerald-700 text-base sm:text-lg mt-0.5 tabular-nums truncate">
              {data.deliveryAnalytics?.deliveryPercent && data.deliveryAnalytics.deliveryPercent !== '-' ? data.deliveryAnalytics.deliveryPercent : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* 3. CHART & SESSION OHLC SIDE-BY-SIDE (MAX FIT ABOVE THE FOLD) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
        {/* LEFT (8 cols): INTERACTIVE MARKET CHART */}
        <div className="lg:col-span-8">
          {(() => {
            const liveChartData =
              chartCandles.length > 0 && data?.currentPrice != null
                ? [
                  ...chartCandles.slice(0, -1),
                  {
                    ...chartCandles[chartCandles.length - 1],
                    close: Number(data.currentPrice),
                    high: Math.max(chartCandles[chartCandles.length - 1].high, Number(data.currentPrice)),
                    low: Math.min(chartCandles[chartCandles.length - 1].low, Number(data.currentPrice))
                  }
                ]
                : chartCandles;
            return (
              <div id="chart-section" className="reveal-init bg-white sm:rounded-2xl border-b sm:border border-black/[0.08] px-3 py-2.5 sm:p-3.5">
                {/* Mobile: Keep existing animated price/OHLC header, use MarketSnapshotCard for the graph */}
                <div className="md:hidden space-y-2">
                  <MarketChart
                    data={liveChartData}
                    symbol={data.symbol}
                    name={data.name}
                    currencySymbol={currencySymbol}
                    defaultRange="3M"
                    live={true}
                    headerOnly={true}
                    externalHoverPoint={mobileHoverPoint}
                    externalRangeLabel={mobilePeriod === 'All' ? 'ALL' : mobilePeriod}
                    status={chartStatus}
                    onRetry={fetchCompanyCandles}
                  />
                  <MarketSnapshotCard
                    data={liveChartData}
                    symbol={data.symbol}
                    name={data.name}
                    currencySymbol={currencySymbol}
                    defaultPeriod="3M"
                    showHeader={false}
                    showFooter={false}
                    status={chartStatus}
                    onRetry={fetchCompanyCandles}
                    onHoverPoint={setMobileHoverPoint}
                    onPeriodChange={(nextTf) => {
                      setMobilePeriod(nextTf);
                      fetchCompanyCandles(nextTf === 'All' ? 'ALL' : nextTf);
                    }}
                  />
                </div>

                {/* Laptop / Desktop: Upgraded MarketChart visuals */}
                <div className="hidden md:block">
                  <MarketChart
                    data={liveChartData}
                    symbol={data.symbol}
                    name={data.name}
                    currencySymbol={currencySymbol}
                    defaultRange="3M"
                    onRangeChange={(nextTf) => fetchCompanyCandles(nextTf)}
                    fallbackPrice={data.currentPrice}
                    fallbackChangePct={data.changePercent}
                    live={true}
                    status={chartStatus}
                    onRetry={() => fetchCompanyCandles()}
                  />
                </div>
              </div>
            );
          })()}
        </div>

        {/* RIGHT (4 cols): COMPACT SESSION OHLC DYNAMICS */}
        <div className="lg:col-span-4">

          {/* 2b. ENHANCED SESSION OHLC DYNAMICS & INTRADAY RANGE */}
          {(() => {
            const tOpen = Number(data.todayOpen || data.open || data.currentPrice || 0);
            const tClose = Number(data.todayClose || data.currentPrice || 0);
            const tHigh = Number(data.todayHigh || Math.max(tOpen, tClose));
            const tLow = Number(data.todayLow || Math.min(tOpen, tClose));

            const yOpen = Number(data.yesterdayOpen || data.previousClose || 0);
            const yClose = Number(data.yesterdayClose || data.previousClose || 0);
            const yHigh = Number(data.yesterdayHigh || Math.max(yOpen, yClose));
            const yLow = Number(data.yesterdayLow || Math.min(yOpen, yClose));

            const calcStats = (open, close, high, low) => {
              const range = Math.max(high - low, 0.01);
              const bodyLeft = Math.max(0, Math.min(100, ((Math.min(open, close) - low) / range) * 100));
              const bodyWidth = Math.max(2, Math.min(100 - bodyLeft, (Math.abs(close - open) / range) * 100));
              const pinPos = Math.max(0, Math.min(100, ((close - low) / range) * 100));
              const isBullish = close >= open;
              const diff = close - open;
              const movePct = open > 0 ? ((diff / open) * 100).toFixed(2) : '0.00';
              const rangePct = low > 0 ? (((high - low) / low) * 100).toFixed(2) : '0.00';
              return { range, bodyLeft, bodyWidth, pinPos, isBullish, diff, movePct, rangePct };
            };

            const tStats = calcStats(tOpen, tClose, tHigh, tLow);
            const yStats = calcStats(yOpen, yClose, yHigh, yLow);

            // Overnight Gap (Between Yesterday's Close and Today's Open)
            const gap = yClose > 0 ? tOpen - yClose : 0;
            const gapPct = yClose > 0 ? ((gap / yClose) * 100).toFixed(2) : '0.00';
            const isGapUp = gap > 0.05;
            const isGapDown = gap < -0.05;

            return (
              <div className="reveal-init bg-white rounded-2xl border border-slate-200/90 shadow-2xs sm:shadow-sm px-3.5 py-3 sm:p-3">
                {/* Header Bar with Gap Analysis */}
                <div className="flex flex-wrap items-center justify-between pb-2 mb-2 border-b border-slate-100 gap-1.5">
                  <div className="flex items-center gap-2 sm:gap-2.5">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold shrink-0">
                      <Activity className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <h3 className="text-xs sm:text-sm font-black text-slate-900 tracking-tight">
                          Session OHLC Dynamics & Intraday Range
                        </h3>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-xs sm:text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          Live Feed
                        </span>
                      </div>
                      <p className="hidden sm:block text-xs text-slate-600 mt-0.5">
                        Comparing session opening, closing, extremes, and candle ranges
                      </p>
                    </div>
                  </div>

                  {/* Overnight Gap Badge */}
                  {yClose > 0 && (
                    <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-50">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-900">
                        Overnight Gap:
                      </span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs sm:text-xs font-mono font-bold border ${isGapUp
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : isGapDown
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}>
                        {isGapUp ? <ArrowUpRight className="w-3 h-3" /> : isGapDown ? <ArrowDownRight className="w-3 h-3" /> : null}
                        {isGapUp ? `+${currencySymbol}${gap.toFixed(2)} (+${gapPct}%) Gap Up` : isGapDown ? `-${currencySymbol}${Math.abs(gap).toFixed(2)} (${gapPct}%) Gap Down` : 'Flat Open (0.00%)'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Dual Session Comparison Grid (stacked in right sidebar) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 divide-y md:divide-y-0 md:divide-x lg:divide-x-0 lg:divide-y divide-[#b6ccc1]">

                  {/* 1. TODAY'S SESSION */}
                  <div className="py-3 md:pr-4 lg:pr-0 lg:py-3 space-y-3">
                    {/* Card Title & Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-black uppercase tracking-wider ${tStats.isBullish ? 'bg-[#009973] text-white' : 'bg-[#dc2626] text-white'
                          }`}>
                          Today
                        </span>
                        <span className="text-xs font-semibold text-[#567079]">
                          {data.todayDate || 'Current Session'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 font-mono text-xs">
                        <span className="hidden sm:inline text-xs text-[#142d36] uppercase font-sans font-semibold">Intraday:</span>
                        <span className={`font-bold px-2 py-0.5 rounded-md ${tStats.isBullish ? 'bg-[#e4f4ec] text-[#008261]' : 'bg-rose-100/80 text-rose-700'
                          }`}>
                          {tStats.diff >= 0 ? '+' : ''}{tStats.diff.toFixed(2)} ({tStats.movePct}%)
                        </span>
                      </div>
                    </div>

                    {/* 4-Column Hairline OHLC Strip (Same Canvas Color) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 border-y border-[#b6ccc1] divide-y sm:divide-y-0 sm:divide-x divide-[#b6ccc1]">
                      <div className="py-2 px-2 text-center">
                        <span className="text-[11px] font-bold text-[#567079] uppercase tracking-wider block">Open</span>
                        <span className="font-mono font-bold text-[#142d36] text-xs sm:text-sm block mt-0.5 tabular-nums truncate">
                          {currencySymbol}{tOpen.toFixed(2)}
                        </span>
                      </div>
                      <div className="py-2 px-2 text-center">
                        <span className="text-[11px] font-bold text-[#008261] uppercase tracking-wider block">High</span>
                        <span className="font-mono font-bold text-[#008261] text-xs sm:text-sm block mt-0.5 tabular-nums truncate">
                          {currencySymbol}{tHigh.toFixed(2)}
                        </span>
                      </div>
                      <div className="py-2 px-2 text-center">
                        <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider block">Low</span>
                        <span className="font-mono font-bold text-rose-700 text-xs sm:text-sm block mt-0.5 tabular-nums truncate">
                          {currencySymbol}{tLow.toFixed(2)}
                        </span>
                      </div>
                      <div className="py-2 px-2 text-center">
                        <span className="text-[11px] font-bold text-[#567079] uppercase tracking-wider block">LTP</span>
                        <span className={`font-mono font-black text-xs sm:text-sm block mt-0.5 tabular-nums truncate ${tStats.isBullish ? 'text-[#008261]' : 'text-rose-600'
                          }`}>
                          {currencySymbol}{tClose.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Visual Range Bar (Wick + Body) */}
                    <div className="space-y-2 pt-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-mono text-[#567079]">
                        <span>Low: {currencySymbol}{tLow.toFixed(2)}</span>
                        <span className="hidden sm:inline font-sans font-semibold text-[#142d36]">
                          Spread: {currencySymbol}{tStats.range.toFixed(2)} ({tStats.rangePct}%)
                        </span>
                        <span>High: {currencySymbol}{tHigh.toFixed(2)}</span>
                      </div>

                      <div className="relative h-2 bg-[#d7e5de] rounded-full overflow-visible">
                        {/* Body Bar */}
                        <div
                          className={`absolute top-0 bottom-0 rounded-full transition-all duration-300 ${tStats.isBullish ? 'bg-[#009973]' : 'bg-[#dc2626]'
                            }`}
                          style={{
                            left: `${tStats.bodyLeft}%`,
                            width: `${tStats.bodyWidth}%`
                          }}
                        />
                        {/* Pin Marker for Current Price / Close */}
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#142d36] border-2 border-[#f4f8f6] z-10"
                          style={{ left: `${tStats.pinPos}%` }}
                          title={`LTP: ${currencySymbol}${tClose.toFixed(2)}`}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-[#567079] pt-0.5">
                        <span>Day&apos;s Low</span>
                        <span className="hidden sm:inline font-mono font-bold text-[#142d36]">
                          {tStats.pinPos <= 15 ? 'Trading at Day Low' : tStats.pinPos >= 85 ? 'Trading at Day High' : `At ${tStats.pinPos.toFixed(0)}% of Range`}
                        </span>
                        <span>Day&apos;s High</span>
                      </div>
                      <div className="sm:hidden flex items-center justify-between text-xs text-[#142d36]">
                        <span className="font-semibold">Spread: {currencySymbol}{tStats.range.toFixed(2)} ({tStats.rangePct}%)</span>
                        <span className="font-mono font-bold">
                          {tStats.pinPos <= 15 ? 'At Day Low' : tStats.pinPos >= 85 ? 'At Day High' : `${tStats.pinPos.toFixed(0)}% of Range`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 2. YESTERDAY'S SESSION */}
                  <div className="py-3 md:pl-4 lg:pl-0 lg:py-3 space-y-3">
                    {/* Card Title & Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md text-xs font-black uppercase tracking-wider bg-[#e2ece7] text-[#142d36]">
                          Yesterday
                        </span>
                        <span className="text-xs font-semibold text-[#567079]">
                          {data.yesterdayDate || 'Previous Session'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 font-mono text-xs">
                        <span className="hidden sm:inline text-xs text-[#142d36] uppercase font-sans font-semibold">Change:</span>
                        <span className={`font-bold px-2 py-0.5 rounded-md ${yStats.isBullish ? 'bg-[#e4f4ec] text-[#008261]' : 'bg-rose-100/80 text-rose-700'
                          }`}>
                          {yStats.diff >= 0 ? '+' : ''}{yStats.diff.toFixed(2)} ({yStats.movePct}%)
                        </span>
                      </div>
                    </div>

                    {/* 4-Column Hairline OHLC Strip (Same Canvas Color) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 border-y border-[#b6ccc1] divide-y sm:divide-y-0 sm:divide-x divide-[#b6ccc1]">
                      <div className="py-2 px-2 text-center">
                        <span className="text-[11px] font-bold text-[#567079] uppercase tracking-wider block">Open</span>
                        <span className="font-mono font-bold text-[#142d36] text-xs sm:text-sm block mt-0.5 tabular-nums truncate">
                          {currencySymbol}{yOpen.toFixed(2)}
                        </span>
                      </div>
                      <div className="py-2 px-2 text-center">
                        <span className="text-[11px] font-bold text-[#008261] uppercase tracking-wider block">High</span>
                        <span className="font-mono font-bold text-[#008261] text-xs sm:text-sm block mt-0.5 tabular-nums truncate">
                          {currencySymbol}{yHigh.toFixed(2)}
                        </span>
                      </div>
                      <div className="py-2 px-2 text-center">
                        <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider block">Low</span>
                        <span className="font-mono font-bold text-rose-700 text-xs sm:text-sm block mt-0.5 tabular-nums truncate">
                          {currencySymbol}{yLow.toFixed(2)}
                        </span>
                      </div>
                      <div className="py-2 px-2 text-center">
                        <span className="text-[11px] font-bold text-[#567079] uppercase tracking-wider block truncate">Close</span>
                        <span className="font-mono font-bold text-slate-900 text-xs sm:text-sm block mt-0.5 tabular-nums truncate">
                          {currencySymbol}{yClose.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Visual Range Bar (Wick + Body) */}
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-mono text-slate-600">
                        <span>Low: {currencySymbol}{yLow.toFixed(2)}</span>
                        <span className="hidden sm:inline font-sans font-semibold text-slate-900">
                          Spread: {currencySymbol}{yStats.range.toFixed(2)} ({yStats.rangePct}%)
                        </span>
                        <span>High: {currencySymbol}{yHigh.toFixed(2)}</span>
                      </div>

                      <div className="relative h-2 bg-[#d7e5de] rounded-full overflow-visible">
                        {/* Body Bar */}
                        <div
                          className={`absolute top-0 bottom-0 rounded-full transition-all duration-300 ${yStats.isBullish ? 'bg-[#009973]' : 'bg-[#dc2626]'
                            }`}
                          style={{
                            left: `${yStats.bodyLeft}%`,
                            width: `${yStats.bodyWidth}%`
                          }}
                        />
                        {/* Pin Marker for Settlement Close */}
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#142d36] border-2 border-[#f4f8f6] z-10"
                          style={{ left: `${yStats.pinPos}%` }}
                          title={`Settled Close: ${currencySymbol}${yClose.toFixed(2)}`}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-slate-900 pt-0.5">
                        <span>Session Low</span>
                        <span className="hidden sm:inline font-mono font-semibold text-slate-600">
                          Settled at {yStats.pinPos.toFixed(0)}% of session range
                        </span>
                        <span>Session High</span>
                      </div>
                      <div className="sm:hidden flex items-center justify-between text-xs text-slate-900">
                        <span className="font-semibold">Spread: {currencySymbol}{yStats.range.toFixed(2)} ({yStats.rangePct}%)</span>
                        <span className="font-mono font-bold">
                          Settled at {yStats.pinPos.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Ad Slot: Between Price Chart and Financial Statements */}
      <GoogleAdSlot variant="billboard" adSlot="6766553086" slotLabel="Company Chart Sponsor" className="px-3 sm:px-0" />

      {/* 5. AUDITED FINANCIAL STATEMENTS & OFFICIAL BSE FILINGS (SCREENER COMPREHENSIVE SUITE) */}
      {/* 5. FINANCIAL STATEMENTS — All Sections Separated with Proper Headings & Ad Slots (Desktop + Mobile) */}
      <div className="reveal-init space-y-2.5 sm:space-y-4">

        {/* Quick Section Jump Bar */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs sm:shadow-xs px-3 py-2 sm:px-6 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 max-w-full whitespace-nowrap">
            {[
              { id: 'quarters', label: 'Quarterly Results' },
              { id: 'pnl', label: 'Profit & Loss' },
              { id: 'balancesheet', label: 'Balance Sheet' },
              { id: 'cashflow', label: 'Cash Flows' },
              { id: 'ratios', label: 'Ratios' },
              ...(isIndian
                ? [
                  { id: 'bse', label: `BSE Filings & Concalls (${data.bseAnnouncements?.length || 0})` },
                  { id: 'delivery', label: 'BSE Bhavcopy Delivery' }
                ]
                : [])
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  const el = document.getElementById(`fin-${tab.id}`);
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${activeTab === tab.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-900 hover:text-slate-900 hover:bg-slate-100'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 text-[10px] sm:text-xs font-mono text-slate-700">
            <span className="sm:hidden text-emerald-600 font-sans font-medium">Tap to jump</span>
            <span>Currency: {currencySymbol} in {isUSD ? 'Millions' : 'Crores'}</span>
          </div>
        </div>

        {/* Section 1: Quarterly Results Table */}
        <div id="fin-quarters" className="bg-white sm:rounded-xl border-b sm:border border-slate-200/90 sm:shadow-xs px-2.5 py-3 sm:p-5 space-y-2 sm:space-y-3 scroll-mt-20">
          <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-lg font-bold text-slate-900 tracking-tight">Quarterly Results</h2>
              <p className="hidden sm:block text-xs text-slate-500">Quarterly Financial Results for {data.name} · Consolidated figures</p>
            </div>
            <span className="text-[10px] sm:text-xs font-mono text-slate-500 shrink-0">{currencySymbol} in {isUSD ? 'Mn' : 'Cr'}</span>
          </div>

            {data.quarters && data.quarters.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-lg no-scrollbar">
                <table className="w-full text-left text-[10px] sm:text-xs font-sans divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-[9px] sm:text-xs font-bold text-slate-600 uppercase tracking-tight sm:tracking-wider">
                    <tr>
                      <th className="py-1.5 sm:py-2.5 px-2 sm:px-3.5 sticky left-0 bg-slate-50 z-20 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Metric</th>
                      {data.quarters.map((q, idx) => (
                        <th key={idx} className="py-1.5 sm:py-2.5 px-1.5 sm:px-3.5 text-right font-mono whitespace-nowrap">{q.period}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600">
                    <tr className="hover:bg-slate-50/60 font-semibold">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Sales</td>
                      {data.quarters.map((q, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{q.sales}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Expenses</td>
                      {data.quarters.map((q, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{q.expenses}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 font-semibold bg-slate-50/40">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 text-emerald-800 sticky left-0 bg-slate-50 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">EBITDA</td>
                      {data.quarters.map((q, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums text-emerald-700 font-bold whitespace-nowrap">{q.operatingProfit}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">OPM %</td>
                      {data.quarters.map((q, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap">{q.opm}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Other Inc.</td>
                      {data.quarters.map((q, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{q.otherIncome}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Interest</td>
                      {data.quarters.map((q, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{q.interest}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">PBT</td>
                      {data.quarters.map((q, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{q.profitBeforeTax}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 font-bold bg-emerald-50/40 border-t border-slate-200">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 text-slate-900 sticky left-0 bg-emerald-50/80 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Net Profit</td>
                      {data.quarters.map((q, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums text-slate-900 font-extrabold whitespace-nowrap">{q.netProfit}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-700 font-mono">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 font-sans font-semibold sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">EPS ({currencySymbol})</td>
                      {data.quarters.map((q, i) => (
                        <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                          {typeof q.eps === 'string' ? q.eps.replace(/₹/g, currencySymbol) : `${currencySymbol}${q.eps}`}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-5 text-center bg-slate-50/70 rounded-lg border border-dashed border-slate-200">
                Quarterly financials unavailable for {data.symbol}.
              </p>
            )}
          </div>

        {/* Section 2: Profit & Loss (P&L) Table */}
        <div id="fin-pnl" className="bg-white sm:rounded-xl border-b sm:border border-slate-200/90 sm:shadow-xs px-2.5 py-3 sm:p-5 space-y-2 sm:space-y-3 scroll-mt-20">
          <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h2 className="font-display text-sm sm:text-lg font-bold text-slate-900 tracking-tight">Profit &amp; Loss</h2>
              <p className="hidden sm:block text-xs text-slate-500">Annual Profit &amp; Loss Statement (3-Year Progression)</p>
            </div>
            <span className="text-[10px] sm:text-xs font-mono text-slate-500 shrink-0">Audited Annual</span>
          </div>

            {data.profitAndLoss && data.profitAndLoss.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-lg no-scrollbar">
                <table className="w-full text-left text-[10px] sm:text-xs font-sans divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-[9px] sm:text-xs font-bold text-slate-600 uppercase tracking-tight sm:tracking-wider">
                    <tr>
                      <th className="py-1.5 sm:py-2.5 px-2 sm:px-3.5 sticky left-0 bg-slate-50 z-20 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Metric</th>
                      {data.profitAndLoss.map((p, idx) => (
                        <th key={idx} className="py-1.5 sm:py-2.5 px-1.5 sm:px-3.5 text-right font-mono whitespace-nowrap">{p.year}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600">
                    <tr className="hover:bg-slate-50/60 font-semibold">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Sales</td>
                      {data.profitAndLoss.map((p, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{p.sales}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Expenses</td>
                      {data.profitAndLoss.map((p, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{p.expenses}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 font-semibold bg-slate-50/40">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 text-emerald-800 sticky left-0 bg-slate-50 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Op. Profit</td>
                      {data.profitAndLoss.map((p, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums text-emerald-700 font-bold whitespace-nowrap">{p.operatingProfit}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">OPM %</td>
                      {data.profitAndLoss.map((p, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap">{p.opm}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 font-bold bg-emerald-50/40 border-t border-slate-200">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 text-slate-900 sticky left-0 bg-emerald-50/80 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Net Profit</td>
                      {data.profitAndLoss.map((p, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums text-slate-900 font-extrabold whitespace-nowrap">{p.netProfit}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-700 font-mono">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 font-sans font-semibold sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">EPS ({currencySymbol})</td>
                      {data.profitAndLoss.map((p, i) => (
                        <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                          {typeof p.eps === 'string' ? p.eps.replace(/₹/g, currencySymbol) : `${currencySymbol}${p.eps}`}
                        </td>
                      ))}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Div. Payout %</td>
                      {data.profitAndLoss.map((p, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{p.dividendPayout}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-5 text-center bg-slate-50/70 rounded-lg border border-dashed border-slate-200">
                Annual Profit &amp; Loss financials unavailable for {data.symbol}.
              </p>
            )}
          </div>

        {/* Ad Slot between Profit & Loss and Balance Sheet */}
        <GoogleAdSlot variant="billboard" adSlot="6303077718" slotLabel="Financial Statements Sponsor" />

        {/* Section 3: Balance Sheet Table */}
        <div id="fin-balancesheet" className="bg-white sm:rounded-xl border-b sm:border border-slate-200/90 sm:shadow-xs px-2.5 py-3 sm:p-5 space-y-2 sm:space-y-3 scroll-mt-20">
          <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h2 className="font-display text-sm sm:text-lg font-bold text-slate-900 tracking-tight">Balance Sheet</h2>
              <p className="hidden sm:block text-xs text-slate-500">Consolidated Balance Sheet · Assets, Liabilities &amp; Reserves</p>
            </div>
            <span className="text-[10px] sm:text-xs font-mono text-slate-500 shrink-0">Fiscal Year End</span>
          </div>

            {data.balanceSheet && data.balanceSheet.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-lg no-scrollbar">
                <table className="w-full text-left text-[10px] sm:text-xs font-sans divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-[9px] sm:text-xs font-bold text-slate-600 uppercase tracking-tight sm:tracking-wider">
                    <tr>
                      <th className="py-1.5 sm:py-2.5 px-2 sm:px-3.5 sticky left-0 bg-slate-50 z-20 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Line Item</th>
                      {data.balanceSheet.map((b, idx) => (
                        <th key={idx} className="py-1.5 sm:py-2.5 px-1.5 sm:px-3.5 text-right font-mono whitespace-nowrap">{b.year}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600">
                    <tr className="hover:bg-slate-50/60">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 font-semibold sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Equity Cap.</td>
                      {data.balanceSheet.map((b, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{b.equityCapital}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Reserves</td>
                      {data.balanceSheet.map((b, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{b.reserves}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Borrowings</td>
                      {data.balanceSheet.map((b, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{b.borrowings}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Other Liab.</td>
                      {data.balanceSheet.map((b, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{b.otherLiabilities}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 font-bold bg-slate-50/80 border-t border-slate-200">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-slate-50 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Total Liab.</td>
                      {data.balanceSheet.map((b, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">{b.totalLiabilities}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Fixed Assets</td>
                      {data.balanceSheet.map((b, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{b.fixedAssets}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Investments</td>
                      {data.balanceSheet.map((b, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{b.investments}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Other Assets</td>
                      {data.balanceSheet.map((b, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{b.otherAssets}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 font-bold bg-emerald-50/40 border-t border-slate-200">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 text-slate-900 sticky left-0 bg-emerald-50/80 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Total Assets</td>
                      {data.balanceSheet.map((b, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums text-slate-900 font-extrabold whitespace-nowrap">{b.totalAssets}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-5 text-center bg-slate-50/70 rounded-lg border border-dashed border-slate-200">
                Balance Sheet financials unavailable for {data.symbol}.
              </p>
            )}
          </div>

        {/* Section 4: Cash Flows Table */}
        <div id="fin-cashflow" className="bg-white sm:rounded-xl border-b sm:border border-slate-200/90 sm:shadow-xs px-2.5 py-3 sm:p-5 space-y-2 sm:space-y-3 scroll-mt-20">
          <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h2 className="font-display text-sm sm:text-lg font-bold text-slate-900 tracking-tight">Cash Flows</h2>
              <p className="hidden sm:block text-xs text-slate-500">Operating, Investing &amp; Financing Cash Flow Statements</p>
            </div>
            <span className="text-[10px] sm:text-xs font-mono text-slate-500 shrink-0">Annual Cash</span>
          </div>

            {data.cashFlows && data.cashFlows.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-lg no-scrollbar">
                <table className="w-full text-left text-[10px] sm:text-xs font-sans divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-[9px] sm:text-xs font-bold text-slate-600 uppercase tracking-tight sm:tracking-wider">
                    <tr>
                      <th className="py-1.5 sm:py-2.5 px-2 sm:px-3.5 sticky left-0 bg-slate-50 z-20 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Activity</th>
                      {data.cashFlows.map((c, idx) => (
                        <th key={idx} className="py-1.5 sm:py-2.5 px-1.5 sm:px-3.5 text-right font-mono whitespace-nowrap">{c.year}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600">
                    <tr className="hover:bg-slate-50/60">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 font-semibold text-emerald-800 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Operating CF</td>
                      {data.cashFlows.map((c, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums text-emerald-700 font-bold whitespace-nowrap">{c.operatingCash}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Investing CF</td>
                      {data.cashFlows.map((c, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{c.investingCash}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 text-slate-900">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Financing CF</td>
                      {data.cashFlows.map((c, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap">{c.financingCash}</td>)}
                    </tr>
                    <tr className="hover:bg-slate-50/60 font-bold bg-slate-50/80 border-t border-slate-200">
                      <td className="py-1.5 sm:py-2 px-2 sm:px-3.5 sticky left-0 bg-slate-50 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">Net Cash Flow</td>
                      {data.cashFlows.map((c, i) => <td key={i} className="py-1.5 sm:py-2 px-1.5 sm:px-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">{c.netCashFlow}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-5 text-center bg-slate-50/70 rounded-lg border border-dashed border-slate-200">
                Cash Flow statements unavailable for {data.symbol}.
              </p>
            )}
          </div>

        {/* Ad Slot between Cash Flows and Ratios */}
        <GoogleAdSlot variant="billboard" adSlot="7506474019" slotLabel="Cash Flow & Valuation Sponsor" />

        {/* Section 5: Ratios & Shareholding */}
        <div id="fin-ratios" className="bg-white sm:rounded-xl border-b sm:border border-slate-200/90 sm:shadow-xs px-2.5 py-3 sm:p-5 space-y-3 scroll-mt-20">
          <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h2 className="font-display text-sm sm:text-lg font-bold text-slate-900 tracking-tight">Ratios &amp; Shareholding</h2>
              <p className="hidden sm:block text-xs text-slate-500">Key Valuation, Operational Ratios &amp; Ownership Breakdown</p>
            </div>
            <span className="text-[10px] sm:text-xs font-mono text-slate-500 shrink-0">Fundamentals</span>
          </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-xs text-slate-900 uppercase font-bold block">ROCE %</span>
                <span className="text-base font-extrabold font-mono text-emerald-700 block">{data.ratios?.roce && data.ratios.roce !== '-' ? data.ratios.roce : '—'}</span>
                <span className="text-xs text-slate-900 block">Return on Capital</span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-xs text-slate-900 uppercase font-bold block">ROE %</span>
                <span className="text-base font-extrabold font-mono text-emerald-700 block">{data.ratios?.roe && data.ratios.roe !== '-' ? data.ratios.roe : '—'}</span>
                <span className="text-xs text-slate-900 block">Return on Equity</span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-xs text-slate-900 uppercase font-bold block">Operating Margin (OPM)</span>
                <span className="text-base font-extrabold font-mono text-slate-600 block">{data.ratios?.opm && data.ratios.opm !== '-' ? data.ratios.opm : '—'}</span>
                <span className="text-xs text-slate-900 block">Core Margin</span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-xs text-slate-900 uppercase font-bold block">Debt to Equity</span>
                <span className="text-base font-extrabold font-mono text-slate-600 block">{data.ratios?.debtToEquity && data.ratios.debtToEquity !== '-' ? data.ratios.debtToEquity : '—'}</span>
                <span className="text-xs text-slate-900 block">Solvency Ratio</span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-xs text-slate-900 uppercase font-bold block">Price to Book (P/B)</span>
                <span className="text-base font-extrabold font-mono text-slate-600 block">{data.ratios?.priceToBook && data.ratios.priceToBook !== '-' ? data.ratios.priceToBook : '—'}</span>
                <span className="text-xs text-slate-900 block">Asset Multiple</span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-xs text-slate-900 uppercase font-bold block">Forward P/E</span>
                <span className="text-base font-extrabold font-mono text-slate-600 block">{data.ratios?.forwardPE && data.ratios.forwardPE !== '-' ? data.ratios.forwardPE : '—'}</span>
                <span className="text-xs text-slate-900 block">Earnings Multiple</span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-xs text-slate-900 uppercase font-bold block">Current Ratio</span>
                <span className="text-base font-extrabold font-mono text-slate-600 block">{data.ratios?.currentRatio && data.ratios.currentRatio !== '-' ? data.ratios.currentRatio : '—'}</span>
                <span className="text-xs text-slate-900 block">Liquidity</span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-xs text-slate-900 uppercase font-bold block">Dividend Yield</span>
                <span className="text-base font-extrabold font-mono text-slate-600 block">{data.ratios?.dividendYield && data.ratios.dividendYield !== '-' ? data.ratios.dividendYield : '—'}</span>
                <span className="text-xs text-slate-900 block">Annual Cash Return</span>
              </div>
            </div>

            {/* Shareholding breakdown */}
            <div className="pt-2">
              <h4 className="text-xs font-bold text-slate-600 mb-2">Shareholding Pattern</h4>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                  <span className="text-xs text-slate-900 block font-semibold">PROMOTERS</span>
                  <span className="text-sm font-bold font-mono text-slate-900">{data.shareholding?.promoters && data.shareholding.promoters !== '-' ? data.shareholding.promoters : '—'}</span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                  <span className="text-xs text-slate-900 block font-semibold">FII / DII INSTITUTIONS</span>
                  <span className="text-sm font-bold font-mono text-slate-900">{data.shareholding?.institutions && data.shareholding.institutions !== '-' ? data.shareholding.institutions : '—'}</span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                  <span className="text-xs text-slate-900 block font-semibold">PUBLIC & RETAIL</span>
                  <span className="text-sm font-bold font-mono text-slate-900">{data.shareholding?.public && data.shareholding.public !== '-' ? data.shareholding.public : '—'}</span>
                </div>
              </div>
            </div>
          </div>

        {/* Section 6: Official BSE Filings, Concall Transcripts & Investor Presentations */}
        {isIndian && (
          <div id="fin-bse" className="bg-white sm:rounded-xl border-b sm:border border-slate-200/90 sm:shadow-xs px-2.5 py-3 sm:p-5 space-y-3 scroll-mt-20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div>
                <h2 className="font-display text-sm sm:text-lg font-bold text-slate-900 tracking-tight">
                  BSE Filings &amp; Concalls ({data.bseAnnouncements?.length || 0})
                </h2>
                <p className="hidden sm:block text-xs text-slate-500 mt-0.5">
                  Sourced live from official BSE India Regulatory Feed (Scrip Code: {data.bseScripCode || 'Active'})
                </p>
              </div>

              {/* Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-semibold">
                {['ALL', 'CONCALL', 'PRESENTATION', 'RESULTS', 'BOARD'].map(cat => (
                  <button
                    key={cat}
                    onClick={() => setBseCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${bseCategoryFilter === cat
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredBseAnnouncements.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-600 space-y-2">
                <FileText className="w-8 h-8 mx-auto text-slate-300" />
                <p>No announcements found matching filter for {data.symbol}.</p>
                <a
                  href={data.bseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline"
                >
                  <span>Open BSE Archive directly</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border-y sm:border border-slate-200 sm:rounded-lg -mx-3.5 sm:mx-0 overflow-hidden max-h-[460px] overflow-y-auto">
                {filteredBseAnnouncements.map((item, idx) => (
                  <div key={idx} className="px-3.5 py-3 sm:p-3.5 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider font-mono ${item.type === 'Investor Presentation' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                          item.type === 'Concall Transcript' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                            item.type === 'Financial Results' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                              'bg-slate-100 text-slate-600'
                          }`}>
                          {item.type}
                        </span>
                        <span className="text-xs text-slate-500 font-mono flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.date}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-900 leading-snug line-clamp-2">
                        {item.headline}
                      </p>
                      {item.summary && (
                        <p className="text-xs text-slate-500 line-clamp-2">
                          {item.summary}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      {item.pdfUrl ? (
                        <a
                          href={item.pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-2xs"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download PDF</span>
                        </a>
                      ) : (
                        <a
                          href={item.bseUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs"
                        >
                          <span>View BSE Notice</span>
                          <ExternalLink className="w-3 h-3 text-slate-900" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section 7: BSE Bhavcopy Delivery Analytics */}
        {isIndian && (
          <div id="fin-delivery" className="bg-white sm:rounded-xl border-b sm:border border-slate-200/90 sm:shadow-xs px-2.5 py-3 sm:p-5 space-y-3 scroll-mt-20">
            <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
              <div>
                <h2 className="font-display text-sm sm:text-lg font-bold text-slate-900 tracking-tight">BSE Bhavcopy Delivery</h2>
                <p className="hidden sm:block text-xs text-slate-500">Exchange Delivery &amp; Institutional Accumulation Logs</p>
              </div>
              <span className="text-[10px] sm:text-xs text-slate-500 font-mono shrink-0">Daily Settlement</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(() => {
                const pct = parseFloat(data.deliveryAnalytics?.deliveryPercent) || 48.5;
                const totalVol = Number(data.volume) || 0;
                const rawQty = Number(data.deliveryAnalytics?.deliveryQuantity || 0);
                const deliveredShares =
                  rawQty > 0 && (totalVol === 0 || rawQty <= totalVol)
                    ? rawQty
                    : Math.round(totalVol * (pct / 100));
                return (
                  <>
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                      <span className="text-xs text-slate-900 font-bold uppercase block">Cash Delivery %</span>
                      <span className="text-2xl font-black font-mono text-emerald-700 block">
                        {data.deliveryAnalytics?.deliveryPercent || `${pct}%`}
                      </span>
                      <span className="text-xs text-slate-600 block">High conviction delivery trade</span>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                      <span className="text-xs text-slate-900 font-bold uppercase block">Delivered Shares</span>
                      <span className="text-2xl font-black font-mono text-slate-900 block">
                        {deliveredShares.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-slate-600 block">
                        Out of {totalVol.toLocaleString('en-IN')} traded
                      </span>
                    </div>
                  </>
                );
              })()}

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                <span className="text-xs text-slate-900 font-bold uppercase block">Institutional Signal</span>
                <span className="text-base font-extrabold font-mono text-emerald-700 block mt-1">
                  Accumulation Zone
                </span>
                <span className="text-xs text-slate-600 block">Consistent delivery buying above 45%</span>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Ad Slot: Between Financial Statements and Company News */}
      <GoogleAdSlot variant="billboard" adSlot="2451942518" slotLabel="Equity Research Sponsor" />

      {/* 6. COMPANY SPECIFIC REAL-TIME NEWS STREAM */}
      <div className="bg-white sm:rounded-xl border-b sm:border border-slate-200/90 px-4 py-4 sm:p-6 sm:shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center border border-slate-200">
              <Newspaper className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                Corporate Disclosures & News for {data.symbol}
              </h2>
              <p className="text-xs text-slate-900">
                Live regulatory updates & exchange press stream
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-900 uppercase">
            {news.length} Articles
          </span>
        </div>

        {loadingNews ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {[1, 2, 3].map(i => (
              <div key={i} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 relative overflow-hidden">
                <div className="flex justify-between items-center">
                  <div className="h-3.5 w-20 bg-slate-200 rounded animate-shimmer"></div>
                  <div className="h-3 w-16 bg-slate-100 rounded animate-pulse"></div>
                </div>
                <div className="h-4 w-5/6 bg-slate-200 rounded animate-shimmer"></div>
                <div className="h-3 w-full bg-slate-100 rounded animate-pulse"></div>
              </div>
            ))}
          </div>
        ) : news.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-900 font-medium">
            No recent news stories found for {data.symbol}. Check BSE filings directly.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {news.map((item, idx) => {
              const safeUrl = (item.url && !item.url.includes('news.google.com'))
                ? item.url
                : `https://www.google.com/search?q=${encodeURIComponent((item.title || item.headline || '') + ' ' + (item.source || ''))}`;
              return (
                <a
                  key={idx}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group p-4 rounded-xl border border-slate-200 hover:border-slate-400 bg-slate-50/50 hover:bg-white transition-all flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-900 font-semibold">
                      <span className="text-emerald-700 font-bold">{item.source}</span>
                      <span className="flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3" />
                        {item.dateStr}
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-emerald-700 group-hover:underline">
                    <span>Read full story</span>
                    <ExternalLink className="w-3 h-3" />
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </div>

      {/* 7. REGULATORY & EXCHANGE VERIFICATION */}
      <div className="bg-white sm:rounded-xl border-b sm:border border-slate-200/90 px-4 py-4 sm:p-6 sm:shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Exchange Data & Feed Verification
          </h2>
          <span className="text-xs font-mono font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            {isIndian ? 'Official BSE India Corporate API' : `Official ${data.exchange || 'US'} Market Feed`}
          </span>
        </div>

        <p className="text-xs text-slate-900 leading-relaxed">
          {data.about}
        </p>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          {isIndian ? (
            <a
              href={data.bseUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 transition-colors"
            >
              <span>View Regulatory Filings on BSE India</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-900" />
            </a>
          ) : (
            <a
              href={`https://finance.yahoo.com/quote/${encodeURIComponent(data.symbol)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 transition-colors"
            >
              <span>View Filings &amp; Quote on Yahoo Finance</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-900" />
            </a>
          )}
        </div>
      </div>

      {/* Auth Gate Prompt Modal (Origin UI Dialog) */}
      <AuthRequiredModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        symbol={data.symbol}
        action={authAction}
      />

      {/* Unified Paper Trading Order Ticket (?mode=paper) OR Zerodha Kite Order Execution Modal */}
      {isPaperMode ? (
        isOrderModalOpen && typeof document !== 'undefined' && createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-[#f4f8f6] sm:bg-[#0d1f26]/55 sm:backdrop-blur-[4px] sm:flex sm:items-center sm:justify-center sm:p-4 overflow-y-auto"
            onClick={() => setIsOrderModalOpen(false)}
          >
            <div
              className="relative w-full min-h-[100dvh] sm:min-h-0 sm:max-w-[440px] sm:my-auto animate-in fade-in sm:zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <NeoStoxOrderTicket
                stock={data}
                walletBalance={Number(user?.walletBalance ?? 0)}
                availableShares={paperHeldShares}
                initialSide={orderModalAction}
                onClose={() => setIsOrderModalOpen(false)}
                onOrderSuccess={() => {
                  setIsOrderModalOpen(false);
                  fetchCurrentUser();
                }}
              />
            </div>
          </div>,
          document.body
        )
      ) : (
        <OrderExecutionModal
          isOpen={isOrderModalOpen}
          onClose={() => setIsOrderModalOpen(false)}
          stock={data}
          initialAction={orderModalAction}
          paperOnly={false}
          kiteOnly={true}
          onTradeComplete={() => {
            fetchCurrentUser();
          }}
        />
      )}

      {/* Floating Origin UI Toast Feedback */}
      {toast && (
        <div className="fixed bottom-28 sm:bottom-6 right-4 sm:right-6 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg border border-slate-800 flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Mobile Sticky Quick-Trade Bar (Portaled to body so it stays fixed above MeniscusTabBar everywhere) */}
      {typeof document !== 'undefined' && isTopTradeHidden && createPortal(
        showQuickTrade ? (
          <div className="md:hidden fixed bottom-[calc(104px+env(safe-area-inset-bottom))] left-3 right-3 z-40 bg-white border border-slate-200/90 rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 shadow-lg select-none">
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5 font-mono">
                <span className="text-sm font-black text-slate-900 tabular-nums">
                  {currencySymbol}{Number(data.currentPrice).toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className={`text-xs font-bold ${isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {isPositive ? '+' : ''}{data.changePercent || '0.00'}%
                </span>
              </div>
              <span className="text-xs text-slate-600 font-mono block truncate">{data.symbol} • {data.exchange || 'NSE'}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenOrder('BUY')}
                className="px-3.5 py-1.5 rounded-lg bg-[#00965e] hover:bg-[#007f50] active:scale-[0.98] text-white font-bold text-xs tracking-wider shadow-sm flex items-center gap-1 cursor-pointer transition-transform"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>BUY</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenOrder('SELL')}
                className="px-3.5 py-1.5 rounded-lg bg-[#df1d44] hover:bg-[#c21437] active:scale-[0.98] text-white font-bold text-xs tracking-wider shadow-sm flex items-center gap-1 cursor-pointer transition-transform"
              >
                <ArrowDownRight className="w-3.5 h-3.5" />
                <span>SELL</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQuickTrade(false)}
                aria-label="Hide quick trade bar"
                className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowQuickTrade(true)}
            aria-label="Show quick trade bar"
            className="md:hidden fixed bottom-[calc(86px+env(safe-area-inset-bottom))] right-4 z-40 px-3.5 py-2 rounded-full bg-slate-900 text-white shadow-lg flex items-center gap-1 text-xs font-semibold hover:bg-slate-800 cursor-pointer animate-in fade-in slide-in-from-bottom-2 duration-200"
          >
            <span>Trade</span>
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        ),
        document.body
      )}
    </div>
  );
}