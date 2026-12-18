import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Briefcase, Search, RefreshCw, ArrowUpRight, PieChart as PieChartIcon, TrendingUp, X } from 'lucide-react';
import { computeHoldingsFromOrders, enrichHoldingsWithQuotes } from '../utils/holdings';
import { DonutChart, RankedBarChart } from './ui/AnalyticsCharts';
import OrderExecutionModal from './OrderExecutionModal';
import { useAuth } from '../context/AuthContext';

export default function HoldingsSection({ orders = [], ordersLoading = false, paperOnlyLocked = false, realOnlyLocked = false, onTradeComplete }) {
  const { fetchCurrentUser } = useAuth();
  const [holdings, setHoldings] = useState([]);
  const [holdingsLoading, setHoldingsLoading] = useState(true);
  const [holdingSearch, setHoldingSearch] = useState('');
  const [portfolioScope, setPortfolioScope] = useState('PAPER'); // 'PAPER' | 'REAL' | 'ALL'
  const [openTradeSymbol, setOpenTradeSymbol] = useState(null);
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [tradeStock, setTradeStock] = useState(null);
  const [tradeAction, setTradeAction] = useState('BUY');

  const effectiveScope = paperOnlyLocked ? 'PAPER' : realOnlyLocked ? 'REAL' : portfolioScope;

  const handleOpenHoldingTrade = (h, action) => {
    setTradeStock({
      symbol: h.symbol,
      name: h.name || h.symbol,
      currentPrice: h.ltp,
      price: h.ltp,
      exchange: h.exchange || 'NSE',
      currency: h.currencySymbol === '$' ? 'USD' : 'INR',
      currencySymbol: h.currencySymbol || '₹',
    });
    setTradeAction(action);
    setTradeModalOpen(true);
    setOpenTradeSymbol(null);
  };

  const refreshHoldingsQuotes = async (orderList = orders, scope = effectiveScope) => {
    const baseHoldings = computeHoldingsFromOrders(orderList, {
      paperOnly: scope === 'PAPER',
      realOnly: scope === 'REAL',
    });
    if (baseHoldings.length === 0) {
      setHoldings([]);
      setHoldingsLoading(false);
      return;
    }
    setHoldingsLoading(true);
    try {
      const syms = baseHoldings.map((h) => h.symbol);
      const batchRes = await axios.post('/api/stocks/batch', { symbols: syms });
      setHoldings(enrichHoldingsWithQuotes(baseHoldings, batchRes.data?.stocks || []));
    } catch (_) {
      setHoldings(enrichHoldingsWithQuotes(baseHoldings, []));
    } finally {
      setHoldingsLoading(false);
    }
  };

  useEffect(() => {
    if (!ordersLoading) {
      refreshHoldingsQuotes(orders, effectiveScope);
    }
  }, [orders, effectiveScope, ordersLoading]);

  const totalInvested = holdings.reduce((s, h) => s + h.buyValue, 0);
  const totalCurrent = holdings.reduce((s, h) => s + h.currentValue, 0);
  const totalPnl = totalCurrent - totalInvested;
  const totalPnlPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;
  const totalDayPnl = holdings.reduce((s, h) => s + h.dayPnl, 0);
  const prevDayBase = totalCurrent - totalDayPnl;
  const totalDayPct = prevDayBase > 0 ? (totalDayPnl / prevDayBase) * 100 : 0;
  const isTotalGain = totalPnl >= 0;
  const isDayGain = totalDayPnl >= 0;

  const filteredHoldings = holdings.filter(
    (h) =>
      !holdingSearch.trim() ||
      h.symbol.toLowerCase().includes(holdingSearch.trim().toLowerCase()) ||
      (h.name && h.name.toLowerCase().includes(holdingSearch.trim().toLowerCase()))
  );

  const allocationData = useMemo(() => {
    const sorted = [...holdings].sort((a, b) => (b.currentValue || 0) - (a.currentValue || 0));
    const top = sorted.slice(0, 6);
    const restVal = sorted.slice(6).reduce((s, h) => s + (h.currentValue || 0), 0);
    const items = top.map((h) => ({
      label: h.symbol,
      value: Math.round(h.currentValue || 0),
    }));
    if (restVal > 0) items.push({ label: 'Others', value: Math.round(restVal), color: '#94a3b8' });
    return items;
  }, [holdings]);

  const pnlRankedData = useMemo(
    () =>
      [...holdings]
        .sort((a, b) => Math.abs(b.pnl || 0) - Math.abs(a.pnl || 0))
        .slice(0, 6)
        .map((h) => ({
          label: h.symbol,
          sublabel: `${h.shares ?? h.qty ?? 0} qty`,
          value: Number((h.pnl || 0).toFixed(2)),
        })),
    [holdings]
  );

  return (
    <section className="bg-white sm:rounded-2xl border-b sm:border border-black/[0.08] px-3 py-3 sm:p-4 space-y-3">
      {/* Kite Holdings Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 pb-4 border-b border-black/[0.08]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#009973]/10 text-[#009973] flex items-center justify-center shrink-0">
            <Briefcase className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg sm:text-2xl font-bold text-neutral-900 tracking-tight">
              Holdings ({holdings.length})
            </h3>
            <p className="font-sans text-xs sm:text-sm font-medium text-neutral-600 mt-0.5">
              Live Kite-style equity portfolio valuation &amp; P&amp;L
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Paper vs All Toggle */}
          {!paperOnlyLocked && !realOnlyLocked && (
            <div className="inline-flex bg-[#f4f4f5] p-1 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setPortfolioScope('PAPER')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  portfolioScope === 'PAPER' ? 'bg-white text-neutral-900 font-semibold shadow-2xs' : 'text-neutral-800'
                }`}
              >
                Paper
              </button>
              <button
                type="button"
                onClick={() => setPortfolioScope('ALL')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  portfolioScope === 'ALL' ? 'bg-white text-neutral-900 font-semibold shadow-2xs' : 'text-neutral-800'
                }`}
              >
                All
              </button>
            </div>
          )}

          {/* Search Input */}
          <div className="relative flex items-center bg-[#f4f4f5] rounded-lg px-3 py-1.5 flex-1 sm:flex-initial sm:w-52 min-w-[140px]">
            <Search className="w-3.5 h-3.5 text-neutral-800 mr-2 shrink-0" />
            <input
              type="text"
              value={holdingSearch}
              onChange={(e) => setHoldingSearch(e.target.value)}
              placeholder="Search instrument..."
              className="bg-transparent text-xs sm:text-sm text-neutral-900 placeholder-neutral-600 focus:outline-none w-full"
            />
          </div>

          <button
            type="button"
            onClick={() => refreshHoldingsQuotes(orders, effectiveScope)}
            disabled={holdingsLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f4f4f5] hover:bg-neutral-200/70 text-neutral-900 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${holdingsLoading ? 'animate-spin text-[#009973]' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Kite 4-Metric Portfolio Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-black/[0.08] rounded-xl divide-x divide-y lg:divide-y-0 divide-black/[0.08] bg-[#fafafa]/60">
        <div className="p-2.5 sm:p-3 space-y-0.5">
          <span className="text-xs font-medium text-neutral-800 block">Total investment</span>
          <p className="text-base sm:text-xl font-semibold font-mono text-neutral-900 tabular-nums">
            ₹{totalInvested.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="p-2.5 sm:p-3 space-y-0.5">
          <span className="text-xs font-medium text-neutral-800 block">Current value</span>
          <p className="text-base sm:text-xl font-semibold font-mono text-neutral-900 tabular-nums">
            ₹{totalCurrent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="p-2.5 sm:p-3 space-y-0.5">
          <span className="text-xs font-medium text-neutral-800 block">Day&apos;s P&amp;L</span>
          <div className="flex items-baseline gap-1.5 flex-wrap font-mono">
            <p className={`text-base sm:text-xl font-semibold tabular-nums ${isDayGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
              {isDayGain ? '+' : '-'}₹{Math.abs(totalDayPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <span className={`text-xs font-semibold ${isDayGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
              ({isDayGain ? '+' : ''}{totalDayPct.toFixed(2)}%)
            </span>
          </div>
        </div>

        <div className="p-2.5 sm:p-3 space-y-0.5">
          <span className="text-xs font-medium text-neutral-800 block">Total P&amp;L</span>
          <div className="flex items-baseline gap-1.5 flex-wrap font-mono">
            <p className={`text-base sm:text-xl font-semibold tabular-nums ${isTotalGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
              {isTotalGain ? '+' : '-'}₹{Math.abs(totalPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <span className={`text-xs font-semibold ${isTotalGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
              ({isTotalGain ? '+' : ''}{totalPnlPct.toFixed(2)}%)
            </span>
          </div>
        </div>
      </div>

      {/* Portfolio Visualization Charts */}
      {holdings.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-xl border border-black/[0.08] bg-[#fafafa]/50 p-3 sm:p-4 space-y-2">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-2.5">
              <div>
                <h4 className="text-sm font-bold text-neutral-900">Portfolio Allocation</h4>
                <p className="text-[11px] text-neutral-500">Weight by current market value</p>
              </div>
              <PieChartIcon className="w-4 h-4 text-[#009973]" />
            </div>
            <DonutChart
              data={allocationData}
              centerLabel="Portfolio"
              centerValue={`₹${Math.round(totalCurrent).toLocaleString('en-IN')}`}
              valueFormatter={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
              size={164}
              thickness={20}
            />
          </div>

          <div className="rounded-xl border border-black/[0.08] bg-[#fafafa]/50 p-3 sm:p-4 space-y-2">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-2.5">
              <div>
                <h4 className="text-sm font-bold text-neutral-900">Holdings P&amp;L Breakdown</h4>
                <p className="text-[11px] text-neutral-500">Unrealized gain / loss per instrument</p>
              </div>
              <TrendingUp className="w-4 h-4 text-[#009973]" />
            </div>
            <RankedBarChart
              data={pnlRankedData}
              diverging
              valueFormatter={(v) => `${v >= 0 ? '+' : '-'}₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`}
              emptyText="No active positions to plot"
            />
          </div>
        </div>
      )}

      {/* Kite Holdings Table (Mobile & Desktop) */}
      {holdingsLoading && holdings.length === 0 ? (
        <div className="space-y-2.5 py-2">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : filteredHoldings.length === 0 ? (
        <div className="py-6 px-4 text-center space-y-2 bg-[#fafafa] border border-black/[0.08] rounded-xl">
          <p className="font-display text-base sm:text-xl font-semibold text-neutral-900">
            {holdings.length === 0 ? 'No Active Holdings Yet' : 'No Matching Holdings'}
          </p>
          <p className="text-xs sm:text-sm text-neutral-800 max-w-md mx-auto leading-relaxed">
            {holdings.length === 0
              ? realOnlyLocked
                ? 'Place a real Zerodha Kite BUY order on any stock to view your live portfolio holdings, LTP, and P&L here.'
                : 'Place a Demo (Virtual Cash) BUY order on any stock to see your Kite-style portfolio table, live LTP, and P&L here.'
              : 'Try clearing your symbol filter.'}
          </p>
          {holdings.length === 0 && (
            <div className="pt-1">
              <Link
                to={realOnlyLocked ? '/' : '/company/RELIANCE'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#009973] hover:bg-[#007f5f] text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <span>{realOnlyLocked ? 'Explore Stocks' : 'Start Paper Trading'}</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Kite Holdings Table (3 clear, labeled columns, zero horizontal scroll) */}
          <div className="md:hidden -mx-4 border-y border-black/[0.08] bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.08] text-xs font-semibold text-neutral-700 bg-[#fafafa]">
                  <th className="py-2.5 pl-4 pr-2">Instrument ({filteredHoldings.length})</th>
                  <th className="py-2.5 px-2 text-right">Invested / Cur. val</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">P&amp;L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-xs font-mono">
                {filteredHoldings.map((h) => {
                  const isGain = h.pnl >= 0;
                  const currSym = h.currencySymbol || '₹';

                  return (
                    <tr key={h.symbol} className="hover:bg-[#fafafa] transition-colors">
                      <td className="py-3 pl-4 pr-2 font-sans align-top">
                        <Link to={`/company/${h.symbol}`} className="font-semibold text-sm text-neutral-900 hover:text-[#009973] block leading-tight">
                          {h.symbol}
                        </Link>
                        <span className="text-xs font-mono text-neutral-600 block mt-1">
                          {h.shares} Qty · Avg {currSym}{h.avgPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="text-xs font-mono text-neutral-600 block mt-0.5">
                          LTP {currSym}{h.ltp.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right tabular-nums align-top">
                        <span className="text-xs text-neutral-600 block">
                          Inv {currSym}{h.buyValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="font-semibold text-neutral-900 block mt-1">
                          Cur {currSym}{h.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-3 pl-2 pr-4 text-right font-semibold tabular-nums align-top">
                        <span className={`text-sm block ${isGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                          {isGain ? '+' : '-'}{currSym}{Math.abs(h.pnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className={`text-xs block mt-1 ${isGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                          {isGain ? '+' : ''}{h.netChgPct.toFixed(2)}%
                        </span>
                        {openTradeSymbol === h.symbol ? (
                          <div className="inline-flex items-center gap-1 mt-1.5 font-sans">
                            <button
                              type="button"
                              onClick={() => handleOpenHoldingTrade(h, 'BUY')}
                              className="px-2 py-0.5 rounded bg-[#009973] text-white text-[10px] font-bold cursor-pointer"
                            >
                              BUY
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenHoldingTrade(h, 'SELL')}
                              className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                            >
                              SELL
                            </button>
                            <button
                              type="button"
                              onClick={() => setOpenTradeSymbol(null)}
                              className="p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                              aria-label="Close trade options"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setOpenTradeSymbol(h.symbol)}
                            className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-sans font-semibold cursor-pointer"
                          >
                            TRADE
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-black/[0.1] bg-[#fafafa] text-xs font-mono font-semibold">
                  <td className="py-3 pl-4 pr-2 font-sans text-neutral-900 align-top">Total</td>
                  <td className="py-3 px-2 text-right text-neutral-900 tabular-nums align-top">
                    <span className="text-xs text-neutral-600 font-normal block">
                      Inv ₹{totalInvested.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="block mt-0.5">
                      Cur ₹{totalCurrent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </td>
                  <td className={`py-3 pl-2 pr-4 text-right tabular-nums align-top ${isTotalGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                    <span className="block">
                      {isTotalGain ? '+' : '-'}₹{Math.abs(totalPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="text-xs block mt-0.5">
                      {isTotalGain ? '+' : ''}{totalPnlPct.toFixed(2)}%
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Desktop Kite Holdings Table */}
          <div className="hidden md:block overflow-x-auto border border-black/[0.08] rounded-xl bg-white">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="border-b border-black/[0.08] text-xs font-semibold text-neutral-900 bg-[#fafafa]">
                <th className="sticky left-0 z-10 bg-[#fafafa] py-3 pl-3.5 sm:pl-5 pr-3 whitespace-nowrap border-r border-black/[0.06] sm:border-r-0">
                  Instrument ({filteredHoldings.length})
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Qty.</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Avg. cost</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">LTP</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Invested</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Cur. val</th>
                <th className="py-3 px-3 text-right whitespace-nowrap bg-[#f4f4f5]/70">P&amp;L</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Net chg.</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Day chg.</th>
                <th className="py-3 pl-3 pr-3.5 sm:pr-5 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] text-xs sm:text-sm font-mono">
              {filteredHoldings.map((h) => {
                const isGain = h.pnl >= 0;
                const isDayUp = h.dayChgPct >= 0;
                const currSym = h.currencySymbol || '₹';

                return (
                  <tr key={h.symbol} className="group hover:bg-[#fafafa] transition-colors">
                    <td className="sticky left-0 z-10 bg-white group-hover:bg-[#fafafa] py-3 pl-3.5 sm:pl-5 pr-3 font-sans whitespace-nowrap border-r border-black/[0.06] sm:border-r-0 transition-colors">
                      <div className="flex items-center gap-1.5">
                        <Link to={`/company/${h.symbol}`} className="font-semibold text-neutral-900 hover:text-[#009973] transition-colors">
                          {h.symbol}
                        </Link>
                        <span className="text-[10px] font-semibold text-neutral-700 bg-neutral-100 px-1.5 py-0.5 rounded">
                          {h.exchange}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-neutral-900 tabular-nums whitespace-nowrap">{h.shares}</td>
                    <td className="py-3 px-3 text-right text-neutral-900 tabular-nums whitespace-nowrap">
                      {currSym}{h.avgPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-neutral-900 tabular-nums whitespace-nowrap">
                      {currSym}{h.ltp.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-right text-neutral-900 tabular-nums whitespace-nowrap">
                      {currSym}{h.buyValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-neutral-900 tabular-nums whitespace-nowrap">
                      {currSym}{h.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className={`py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap bg-[#fafafa]/80 ${isGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                      {isGain ? '+' : '-'}{currSym}{Math.abs(h.pnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className={`py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${isGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                      {isGain ? '+' : ''}{h.netChgPct.toFixed(2)}%
                    </td>
                    <td className={`py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${isDayUp ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                      {isDayUp ? '+' : ''}{h.dayChgPct.toFixed(2)}%
                    </td>
                    <td className="py-3 pl-3 pr-3.5 sm:pr-5 text-right font-sans whitespace-nowrap">
                      {openTradeSymbol === h.symbol ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenHoldingTrade(h, 'BUY')}
                            className="px-2.5 py-1 rounded-md bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            BUY
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenHoldingTrade(h, 'SELL')}
                            className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            SELL
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenTradeSymbol(null)}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                            aria-label="Close trade options"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setOpenTradeSymbol(h.symbol)}
                          className="inline-flex items-center px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold tracking-wide transition-colors cursor-pointer"
                        >
                          TRADE
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-black/[0.1] bg-[#fafafa] text-xs sm:text-sm font-mono font-semibold">
                <td className="sticky left-0 z-10 bg-[#fafafa] py-3 pl-3.5 sm:pl-5 pr-3 font-sans text-neutral-900 border-r border-black/[0.06] sm:border-r-0">
                  Total
                </td>
                <td className="py-3 px-3" />
                <td className="py-3 px-3" />
                <td className="py-3 px-3" />
                <td className="py-3 px-3 text-right text-neutral-900 tabular-nums whitespace-nowrap">
                  ₹{totalInvested.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className="py-3 px-3 text-right text-neutral-900 tabular-nums whitespace-nowrap">
                  ₹{totalCurrent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className={`py-3 px-3 text-right tabular-nums whitespace-nowrap bg-[#f4f4f5]/70 ${isTotalGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                  {isTotalGain ? '+' : '-'}₹{Math.abs(totalPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className={`py-3 px-3 text-right tabular-nums whitespace-nowrap ${isTotalGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                  {isTotalGain ? '+' : ''}{totalPnlPct.toFixed(2)}%
                </td>
                <td className={`py-3 px-3 text-right tabular-nums whitespace-nowrap ${isDayGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                  {isDayGain ? '+' : ''}{totalDayPct.toFixed(2)}%
                </td>
                <td className="py-3 pl-3 pr-3.5 sm:pr-5" />
              </tr>
            </tfoot>
          </table>
          </div>
        </>
      )}

      {tradeStock && (
        <OrderExecutionModal
          isOpen={tradeModalOpen}
          onClose={() => setTradeModalOpen(false)}
          stock={tradeStock}
          initialAction={tradeAction}
          paperOnly={effectiveScope === 'PAPER'}
          kiteOnly={effectiveScope === 'REAL'}
          onTradeComplete={() => {
            fetchCurrentUser();
            if (onTradeComplete) onTradeComplete();
          }}
        />
      )}
    </section>
  );
}
