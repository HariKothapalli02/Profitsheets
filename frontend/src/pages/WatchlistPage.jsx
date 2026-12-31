import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  Bookmark,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  Plus,
  ExternalLink,
  Search,
  Check,
  RefreshCw,
  ChevronRight,
  X,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchWatchlist,
  addWatchlistSymbol,
  removeWatchlistSymbol,
} from '../utils/watchlist';
import { CardGridSkeleton, BrandedSpinner } from '../components/LoadingAnimations';
import { computeHoldingsFromOrders } from '../utils/holdings';
import OrderExecutionModal from '../components/OrderExecutionModal';

const POPULAR_SUGGESTIONS = [
  'RELIANCE',
  'TCS',
  'INFY',
  'HDFCBANK',
  'ICICIBANK',
  'TATAMOTORS',
  'SIEMENS',
  'LALITHAA',
];

export default function WatchlistPage() {
  const { user, token, loading: authLoading, fetchCurrentUser } = useAuth();
  const [symbols, setSymbols] = useState([]);
  const [stockDetails, setStockDetails] = useState([]);
  const [starterQuotes, setStarterQuotes] = useState([]);
  const [starterLoading, setStarterLoading] = useState(false);
  const [holdingsBySymbol, setHoldingsBySymbol] = useState({});
  const [loading, setLoading] = useState(true);
  const [addingAll, setAddingAll] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // Direct Kite Trade Modal
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [tradeStock, setTradeStock] = useState(null);
  const [tradeAction, setTradeAction] = useState('BUY');

  const loadStarterQuotes = useCallback(async () => {
    setStarterLoading(true);
    try {
      const res = await axios.post('/api/stocks/batch', { symbols: POPULAR_SUGGESTIONS });
      setStarterQuotes(Array.isArray(res.data?.stocks) ? res.data.stocks : []);
    } catch (_) {
      setStarterQuotes(POPULAR_SUGGESTIONS.map((s) => ({ symbol: s, name: s, currentPrice: 0, changePercent: 0, exchange: 'NSE' })));
    } finally {
      setStarterLoading(false);
    }
  }, []);

  const loadWatchlistData = useCallback(async () => {
    if (!user || !token) {
      setSymbols([]);
      setStockDetails([]);
      setHoldingsBySymbol({});
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Run watchlist + orders in parallel (breaks serial waterfall)
      const [currentList, ordersRes] = await Promise.all([
        fetchWatchlist(token),
        axios.get('/api/user/orders').catch(() => ({ data: { orders: [] } }))
      ]);
      setSymbols(currentList);

      try {
        const holdings = computeHoldingsFromOrders(ordersRes.data?.orders || [], { realOnly: true });
        const hMap = {};
        holdings.forEach((h) => {
          hMap[h.symbol.toUpperCase()] = h;
        });
        setHoldingsBySymbol(hMap);
      } catch (_) {
        setHoldingsBySymbol({});
      }

      if (currentList.length > 0) {
        try {
          const res = await axios.get(`/api/stocks/batch?symbols=${encodeURIComponent(currentList.join(','))}`);
          const fetched = Array.isArray(res.data?.stocks) ? res.data.stocks : [];
          setStockDetails(
            fetched.length > 0
              ? fetched
              : currentList.map((sym) => ({ symbol: sym, name: sym, currentPrice: 0, changePercent: 0, exchange: 'NSE' }))
          );
        } catch (_) {
          setStockDetails(
            currentList.map((sym) => ({ symbol: sym, name: sym, currentPrice: 0, changePercent: 0, exchange: 'NSE' }))
          );
        }
      } else {
        setStockDetails([]);
        loadStarterQuotes();
      }
    } catch (e) {
      console.warn('Failed to load watchlist details:', e.message);
    } finally {
      setLoading(false);
    }
  }, [user, token, loadStarterQuotes]);

  useEffect(() => {
    loadWatchlistData();
    const handleUpdate = () => loadWatchlistData();
    window.addEventListener('watchlist_updated', handleUpdate);
    return () => window.removeEventListener('watchlist_updated', handleUpdate);
  }, [loadWatchlistData]);

  // Quick search to add to watchlist
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await axios.get(`/api/stocks/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(res.data || []);
      } catch (e) {
        console.warn('Search error:', e);
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleRemove = async (sym) => {
    await removeWatchlistSymbol(sym, token);
    setSymbols((prev) => prev.filter((s) => s !== sym));
    setStockDetails((prev) => prev.filter((s) => s.symbol !== sym));
  };

  const handleAddSymbol = async (sym) => {
    await addWatchlistSymbol(sym, token);
    setSearchQuery('');
    setSearchResults([]);
    loadWatchlistData();
  };

  const handleAddTopBluechips = async () => {
    if (addingAll) return;
    setAddingAll(true);
    try {
      for (const sym of POPULAR_SUGGESTIONS.slice(0, 6)) {
        if (!symbols.includes(sym)) {
          await addWatchlistSymbol(sym, token);
        }
      }
      await loadWatchlistData();
    } finally {
      setAddingAll(false);
    }
  };

  const openKiteTrade = (stock, action = 'BUY') => {
    setTradeStock(stock);
    setTradeAction(action);
    setTradeModalOpen(true);
  };

  const { gainersCount, losersCount } = useMemo(() => {
    let g = 0;
    let l = 0;
    stockDetails.forEach((s) => {
      if (Number(s.changePercent || 0) >= 0) g += 1;
      else l += 1;
    });
    return { gainersCount: g, losersCount: l };
  }, [stockDetails]);

  if (authLoading) {
    return (
      <div className="w-full max-w-[1720px] mx-auto py-20 flex flex-col items-center justify-center space-y-3">
        <BrandedSpinner size="md" />
        <span className="text-sm font-mono text-neutral-500">Loading watchlist...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="px-4 sm:px-0 py-8">
        <div className="bg-white rounded-2xl border border-black/[0.08] p-8 sm:p-12 text-center max-w-lg mx-auto space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#009973]/10 text-[#009973] flex items-center justify-center mx-auto">
            <Bookmark className="w-7 h-7" />
          </div>
          <h3 className="font-display text-2xl font-semibold text-neutral-900">Sign In to View Watchlist</h3>
          <p className="text-sm text-neutral-500 leading-relaxed">
            Save and track your favorite stocks with real-time prices, session changes, and portfolio overlays.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              to="/login?redirect=%2Fwatchlist"
              className="px-6 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-semibold rounded-xl transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className="px-6 py-2.5 bg-[#009973] hover:bg-[#007f5f] text-white text-sm font-semibold rounded-xl transition-colors"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 w-full max-w-[1720px] mx-auto px-4 sm:px-0 pb-6 sm:pb-8 font-sans">
      {/* 1. Header */}
      <div className="bg-white sm:rounded-2xl border-b sm:border border-black/[0.08] -mx-4 sm:mx-0 px-4 py-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-medium text-neutral-500 mb-1">
            <Bookmark className="w-4 h-4 text-[#009973] fill-[#009973]" />
            <span>Portfolio watchlist</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
            My Stock Watchlist ({symbols.length})
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Real-time price tracking, session performance, and 1-click Zerodha Kite trading.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
          {/* Bigger Search Bar */}
          <div className="relative w-full sm:w-96">
            <div className="relative flex items-center bg-[#fafafa] hover:bg-white rounded-xl border border-black/[0.12] focus-within:ring-4 focus-within:ring-[#009973]/12 focus-within:border-[#009973] focus-within:bg-white transition-colors">
              <Search className="w-4 h-4 text-neutral-400 ml-3.5 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any stock to add (e.g. RELIANCE, TCS)..."
                className="w-full py-2.5 pl-2.5 pr-9 text-sm text-neutral-800 placeholder-neutral-400 bg-transparent focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                  }}
                  className="p-1 mr-2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {(searchResults.length > 0 || searching) && (
              <div className="absolute top-full right-0 left-0 mt-1.5 bg-white rounded-xl border border-black/[0.08] shadow-xl overflow-hidden z-30 divide-y divide-neutral-100 max-h-72 overflow-y-auto">
                {searching ? (
                  <div className="p-3.5 text-xs text-neutral-400 text-center">Searching stocks...</div>
                ) : (
                  searchResults.map((item, idx) => {
                    const inList = symbols.includes(item.symbol);
                    return (
                      <div
                        key={idx}
                        className="p-3 hover:bg-neutral-50 flex items-center justify-between gap-2 text-sm transition-colors"
                      >
                        <Link to={`/company/${item.symbol}`} className="min-w-0 flex-1 group">
                          <span className="font-mono font-bold text-neutral-900 group-hover:text-[#009973] block">
                            {item.symbol}
                          </span>
                          <span className="text-xs text-neutral-500 block truncate">{item.name}</span>
                        </Link>
                        {inList ? (
                          <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1 shrink-0">
                            <Check className="w-3.5 h-3.5" />
                            Added
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAddSymbol(item.symbol)}
                            className="px-3 py-1.5 rounded-lg bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={loadWatchlistData}
            disabled={loading}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#009973]' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 2. Loading / Empty Starter Grid / Populated Watchlist */}
      {loading ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-emerald-50/70 border border-emerald-200/60 rounded-xl text-xs font-semibold text-emerald-800">
            <BrandedSpinner size="sm" />
            <span>Streaming real-time exchange ticks for your watchlist...</span>
          </div>
          <CardGridSkeleton count={6} />
        </div>
      ) : stockDetails.length === 0 ? (
        <div className="bg-white sm:rounded-2xl border border-black/[0.08] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#009973] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Start Tracking Live Stocks
                </h2>
                <p className="text-xs text-slate-500">
                  Your watchlist is empty. Add popular NSE stocks below with 1 click or search any stock above.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddTopBluechips}
              disabled={addingAll}
              className="self-start sm:self-auto px-4 py-2 rounded-xl bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{addingAll ? 'Adding Bluechips...' : 'Add Top 6 Bluechips'}</span>
            </button>
          </div>

          {starterLoading ? (
            <CardGridSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {starterQuotes.map((stock) => {
                const isUp = Number(stock.changePercent || 0) >= 0;
                const curr = stock.currency === 'USD' ? '$' : '₹';
                return (
                  <div
                    key={stock.symbol}
                    className="rounded-2xl border border-slate-200/90 bg-[#fafafa]/70 hover:bg-white p-4 flex flex-col justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/company/${stock.symbol}`} className="min-w-0 group">
                        <span className="font-mono font-bold text-sm text-slate-900 group-hover:text-[#009973] block">
                          {stock.symbol}
                        </span>
                        <span className="text-[11px] text-slate-500 truncate block">{stock.name}</span>
                      </Link>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="text-sm font-bold text-slate-900">
                          {stock.currentPrice > 0
                            ? `${curr}${Number(stock.currentPrice).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : '—'}
                        </div>
                        <div className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${isUp ? 'text-[#009973]' : 'text-rose-600'}`}>
                          {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          <span>{isUp ? '+' : ''}{Number(stock.changePercent || 0).toFixed(2)}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleAddSymbol(stock.symbol)}
                        className="flex-1 py-2 rounded-xl bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                      <Link
                        to={`/company/${stock.symbol}`}
                        className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <span>View</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-xl border border-black/[0.08] px-4 py-3">
              <span className="text-[11px] text-neutral-500 block">Tracked Stocks</span>
              <span className="text-lg font-bold font-mono text-neutral-900">{stockDetails.length}</span>
            </div>
            <div className="bg-white rounded-xl border border-black/[0.08] px-4 py-3">
              <span className="text-[11px] text-neutral-500 block">Gainers Today</span>
              <span className="text-lg font-bold font-mono text-[#009973]">{gainersCount}</span>
            </div>
            <div className="bg-white rounded-xl border border-black/[0.08] px-4 py-3">
              <span className="text-[11px] text-neutral-500 block">Losers Today</span>
              <span className="text-lg font-bold font-mono text-[#dc2626]">{losersCount}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {stockDetails.map((stock) => {
              const isPos = Number(stock.changePercent) >= 0;
              const isIndian =
                stock.currency === 'INR' ||
                stock.exchange === 'NSE' ||
                stock.exchange === 'BSE' ||
                !['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(stock.symbol?.toUpperCase());
              const currencySymbol = stock.currencySymbol || (isIndian ? '₹' : '$');
              const isUSD = currencySymbol === '$';
              const holding = holdingsBySymbol[stock.symbol?.toUpperCase()];

              return (
                <div
                  key={stock.symbol}
                  className="bg-white rounded-2xl border border-black/[0.08] hover:border-black/[0.16] p-5 transition-colors flex flex-col justify-between space-y-4 group"
                >
                  {/* Card Top */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/company/${stock.symbol}`}
                        className="text-lg font-semibold text-neutral-900 hover:text-[#009973] transition-colors flex items-center gap-1.5"
                      >
                        <span className="font-mono">{stock.symbol}</span>
                        <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-[#009973]" />
                      </Link>
                      <p className="text-xs text-neutral-500 truncate max-w-[220px] mt-0.5">{stock.name}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemove(stock.symbol)}
                      title={`Remove ${stock.symbol} from watchlist`}
                      className="p-2 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Card Price & Performance */}
                  <div className="p-3.5 bg-[#fafafa] rounded-xl border border-black/[0.06] flex items-baseline justify-between font-mono">
                    <div>
                      <span className="text-xs text-neutral-500 font-sans font-medium block">Live price</span>
                      <span className="text-xl font-semibold text-neutral-900 tabular-nums">
                        {currencySymbol}
                        {Number(stock.currentPrice || 0).toLocaleString(isUSD ? 'en-US' : 'en-IN', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-xs text-neutral-500 font-sans font-medium block">Change</span>
                      <span
                        className={`inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold px-2 py-0.5 rounded-md ${
                          isPos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {isPos ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                        {isPos ? '+' : ''}
                        {Number(stock.changePercent || 0).toFixed(2)}%
                      </span>
                    </div>
                  </div>

                  {/* Real Holding Overlay */}
                  {holding && holding.shares > 0 && (() => {
                    const ltp = Number(stock.currentPrice || holding.lastPrice || 0);
                    const curVal = holding.shares * ltp;
                    const pnlVal = curVal - holding.buyValue;
                    const pnlPct = holding.buyValue > 0 ? (pnlVal / holding.buyValue) * 100 : 0;
                    const isGain = pnlVal >= 0;
                    return (
                      <div className="p-3 rounded-xl bg-[#f6f7f9] border border-slate-200/80 space-y-1.5 text-xs font-mono">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans font-bold text-slate-700 text-[11px] uppercase tracking-wider">
                            Kite Holding
                          </span>
                          <span className="font-bold text-slate-900">
                            {holding.shares} Qty · Avg {currencySymbol}
                            {holding.avgPrice.toLocaleString(isUSD ? 'en-US' : 'en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-slate-200/80">
                          <span className="text-slate-700">
                            Val: <strong>{currencySymbol}{curVal.toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                          </span>
                          <span className={`font-bold ${isGain ? 'text-[#00b386]' : 'text-[#eb5b3c]'}`}>
                            {isGain ? '+' : '-'}{currencySymbol}{Math.abs(pnlVal).toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({isGain ? '+' : ''}{pnlPct.toFixed(2)}%)
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Card Footer Actions */}
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openKiteTrade(stock, 'BUY')}
                        className="px-2.5 py-1 rounded-lg bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold cursor-pointer"
                      >
                        BUY
                      </button>
                      <button
                        type="button"
                        onClick={() => openKiteTrade(stock, 'SELL')}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                      >
                        SELL
                      </button>
                    </div>

                    <Link
                      to={`/company/${stock.symbol}`}
                      className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                    >
                      <span>View Screener</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tradeStock && (
        <OrderExecutionModal
          isOpen={tradeModalOpen}
          onClose={() => setTradeModalOpen(false)}
          stock={tradeStock}
          initialAction={tradeAction}
          kiteOnly
          onTradeComplete={() => {
            fetchCurrentUser();
            loadWatchlistData();
          }}
        />
      )}
    </div>
  );
}
