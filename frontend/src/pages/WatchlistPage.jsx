import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { 
  Bookmark, 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight, 
  Trash2, 
  Plus, 
  ExternalLink,
  Search,
  Check,
  ShieldCheck,
  Clock,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { 
  fetchWatchlist, 
  addWatchlistSymbol, 
  removeWatchlistSymbol, 
  getStoredWatchlist 
} from '../utils/watchlist';
import { CardGridSkeleton, BrandedSpinner } from '../components/LoadingAnimations';
import { computeHoldingsFromOrders } from '../utils/holdings';

export default function WatchlistPage() {
  const { user, token, loading: authLoading } = useAuth();
  const [symbols, setSymbols] = useState([]);
  const [stockDetails, setStockDetails] = useState([]);
  const [holdingsBySymbol, setHoldingsBySymbol] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const popularSuggestions = ['LALITHAA', 'RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK'];

  const loadWatchlistData = async () => {
    if (!user || !token) {
      setSymbols([]);
      setStockDetails([]);
      setHoldingsBySymbol({});
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const currentList = await fetchWatchlist(token);
      setSymbols(currentList);

      try {
        const ordersRes = await axios.get('/api/user/orders');
        const holdings = computeHoldingsFromOrders(ordersRes.data?.orders || []);
        const hMap = {};
        holdings.forEach((h) => {
          hMap[h.symbol.toUpperCase()] = h;
        });
        setHoldingsBySymbol(hMap);
      } catch (_) {
        setHoldingsBySymbol({});
      }

      if (currentList.length > 0) {
        const res = await axios.post('/api/stocks/batch', { symbols: currentList });
        setStockDetails(res.data?.stocks || []);
      } else {
        setStockDetails([]);
      }
    } catch (e) {
      console.warn('Failed to load watchlist details:', e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWatchlistData();

    const handleUpdate = () => {
      loadWatchlistData();
    };

    window.addEventListener('watchlist_updated', handleUpdate);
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
      <div className="bg-white rounded-2xl border border-black/[0.08] p-10 sm:p-12 text-center max-w-lg mx-auto space-y-4 my-8">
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
    );
  }

  return () => window.removeEventListener('watchlist_updated', handleUpdate);
  }, [user, token]);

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
      <div className="bg-white rounded-2xl border border-black/[0.08] p-10 sm:p-12 text-center max-w-lg mx-auto space-y-4 my-8">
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
    );
  }

  return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleRemove = async (sym) => {
    await removeWatchlistSymbol(sym, token);
    setSymbols(prev => prev.filter(s => s !== sym));
    setStockDetails(prev => prev.filter(s => s.symbol !== sym));
  };

  const handleAddSymbol = async (sym) => {
    await addWatchlistSymbol(sym, token);
    setSearchQuery('');
    setSearchResults([]);
    loadWatchlistData();
  };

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
      <div className="bg-white rounded-2xl border border-black/[0.08] p-10 sm:p-12 text-center max-w-lg mx-auto space-y-4 my-8">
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
    );
  }

  return (
    <div className="space-y-0 sm:space-y-6 w-full max-w-[1720px] mx-auto pb-6 sm:pb-8 font-sans">
      
      {/* 1. Header */}
      <div className="reveal-init bg-white sm:rounded-2xl border-b sm:border border-black/[0.08] px-3.5 py-4 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-medium text-neutral-500 mb-1.5">
            <Bookmark className="w-4 h-4 text-[#009973] fill-[#009973]" />
            <span>Portfolio watchlist</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-neutral-900 tracking-tight">
            My Stock Watchlist ({symbols.length})
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Real-time price tracking, session performance, and one-click company analysis.
          </p>
        </div>

        {/* Quick Add Search Bar */}
        <div className="relative w-full sm:w-80">
          <div className="relative flex items-center bg-[#fafafa] hover:bg-white rounded-xl border border-black/[0.12] focus-within:ring-4 focus-within:ring-[#009973]/12 focus-within:border-[#009973] focus-within:bg-white transition-colors">
            <Search className="w-4 h-4 text-neutral-400 ml-3.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Add stock to watchlist..."
              className="w-full py-2.5 pl-2.5 pr-3.5 text-sm text-neutral-800 placeholder-neutral-400 bg-transparent focus:outline-none"
            />
          </div>

          {/* Autocomplete Dropdown */}
          {searchResults.length > 0 && (
            <div className="absolute top-full right-0 left-0 mt-1.5 bg-white rounded-xl border border-black/[0.08] shadow-lg overflow-hidden z-30 divide-y divide-neutral-100 max-h-64 overflow-y-auto">
              {searchResults.map((item, idx) => {
                const inList = symbols.includes(item.symbol);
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
      <div className="bg-white rounded-2xl border border-black/[0.08] p-10 sm:p-12 text-center max-w-lg mx-auto space-y-4 my-8">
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
    );
  }

  return (
                  <div
                    key={idx}
                    className="p-3 hover:bg-neutral-50 flex items-center justify-between text-sm transition-colors"
                  >
                    <div>
                      <span className="font-semibold text-neutral-900 block">{item.symbol}</span>
                      <span className="text-xs text-neutral-500 block truncate max-w-[190px]">{item.name}</span>
                    </div>
                    {inList ? (
                      <span className="text-xs text-neutral-400 font-medium flex items-center gap-1">
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Added
                      </span>
                    ) : (
                      <button
                        onClick={() => handleAddSymbol(item.symbol)}
                        className="px-2.5 py-1 rounded-lg bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 2. Main Watchlist Grid / Empty State */}
      {loading ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-emerald-50/70 border border-emerald-200/60 rounded-xl text-xs font-semibold text-emerald-800">
            <BrandedSpinner size="sm" />
            <span>Streaming real-time exchange ticks for your watchlist...</span>
          </div>
          <CardGridSkeleton count={6} />
        </div>
      ) : stockDetails.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200/90 p-8 sm:p-12 text-center max-w-lg mx-auto shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto border border-slate-200">
            <Bookmark className="w-6 h-6 text-slate-400" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">Your Watchlist is Empty</h3>
            <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
              Follow stocks like <strong className="text-slate-700">LALITHAA</strong> or <strong className="text-slate-700">RELIANCE</strong> to track real-time exchange quotes and access quick orders.
            </p>
          </div>

          {/* Quick Suggestions */}
          <div className="pt-2">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Popular Stocks to Track:
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {popularSuggestions.map((sym) => (
                <button
                  key={sym}
                  onClick={() => handleAddSymbol(sym)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white text-xs font-mono font-semibold text-slate-700 hover:text-emerald-700 hover:border-emerald-300 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-slate-400" />
                  <span>{sym}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="reveal-init stagger-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stockDetails.map((stock) => {
            const isPos = Number(stock.changePercent) >= 0;
            const isIndian = stock.currency === 'INR' || stock.exchange === 'NSE' || stock.exchange === 'BSE' || (!['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(stock.symbol?.toUpperCase()));
            const currencySymbol = stock.currencySymbol || (isIndian ? '₹' : '$');
            const isUSD = currencySymbol === '$';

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
      <div className="bg-white rounded-2xl border border-black/[0.08] p-10 sm:p-12 text-center max-w-lg mx-auto space-y-4 my-8">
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
    );
  }

  return (
              <div
                key={stock.symbol}
                className="bg-white rounded-2xl border border-black/[0.08] hover:border-black/[0.16] p-5 sm:p-6 transition-colors flex flex-col justify-between space-y-4 group"
              >
                {/* Card Top */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/company/${stock.symbol}`}
                      className="text-lg font-semibold text-neutral-900 hover:text-[#009973] transition-colors flex items-center gap-1.5 group-hover:text-[#009973]"
                    >
                      <span className="font-mono">{stock.symbol}</span>
                      <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-[#009973]" />
                    </Link>
                    <p className="text-xs sm:text-sm text-neutral-500 truncate max-w-[220px] mt-0.5">
                      {stock.name}
                    </p>
                  </div>

                  <button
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
                      {currencySymbol}{Number(stock.currentPrice || 0).toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-neutral-500 font-sans font-medium block">Change</span>
                    <span className={`inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold px-2 py-0.5 rounded-md ${
                      isPos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}>
                      {isPos ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                      {isPos ? '+' : ''}{stock.changePercent || '0.00'}%
                    </span>
                  </div>
                </div>

                {/* Company-Specific Holding Strip (shown only if user holds this stock) */}
                {(() => {
                  const holding = holdingsBySymbol[stock.symbol?.toUpperCase()];
                  if (!holding || holding.shares <= 0) return null;
                  const ltp = Number(stock.currentPrice || holding.lastPrice || 0);
                  const curVal = holding.shares * ltp;
                  const pnlVal = curVal - holding.buyValue;
                  const pnlPct = holding.buyValue > 0 ? (pnlVal / holding.buyValue) * 100 : 0;
                  const isGain = pnlVal >= 0;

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
      <div className="bg-white rounded-2xl border border-black/[0.08] p-10 sm:p-12 text-center max-w-lg mx-auto space-y-4 my-8">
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
    );
  }

  return (
                    <div className="p-3 rounded-xl bg-[#f6f7f9] border border-slate-200/80 space-y-2 text-xs sm:text-sm font-mono">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-sans font-bold text-slate-800 text-xs uppercase tracking-wider">
                          Your Holding
                        </span>
                        <span className="font-bold text-slate-900">
                          {holding.shares} Qty • Avg {currencySymbol}{holding.avgPrice.toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80">
                        <span className="text-slate-700 font-medium">
                          Val: <strong className="text-slate-900">{currencySymbol}{curVal.toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        </span>
                        <span className={`font-bold ${isGain ? 'text-[#00b386]' : 'text-[#eb5b3c]'}`}>
                          {isGain ? '+' : ''}{currencySymbol}{Math.abs(pnlVal).toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({isGain ? '+' : ''}{pnlPct.toFixed(2)}%)
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Card Footer Actions */}
                <div className="flex items-center justify-between text-xs sm:text-sm pt-1.5 border-t border-slate-100">
                  <span className="text-xs font-mono text-slate-600 font-medium">
                    {stock.exchange || 'NSE'} • Vol: {Number(stock.volume || 0).toLocaleString('en-IN')}
                  </span>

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
      )}

    </div>
  );
}
