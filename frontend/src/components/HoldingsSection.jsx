import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Briefcase, Search, RefreshCw, ArrowUpRight } from 'lucide-react';
import { computeHoldingsFromOrders, enrichHoldingsWithQuotes } from '../utils/holdings';

export default function HoldingsSection({ orders = [], ordersLoading = false }) {
  const [holdings, setHoldings] = useState([]);
  const [holdingsLoading, setHoldingsLoading] = useState(true);
  const [holdingSearch, setHoldingSearch] = useState('');
  const [portfolioScope, setPortfolioScope] = useState('PAPER'); // 'PAPER' | 'ALL'

  const refreshHoldingsQuotes = async (orderList = orders, scope = portfolioScope) => {
    const baseHoldings = computeHoldingsFromOrders(orderList, { paperOnly: scope === 'PAPER' });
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
      refreshHoldingsQuotes(orders, portfolioScope);
    }
  }, [orders, portfolioScope, ordersLoading]);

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

  return (
    <section className="bg-white rounded-2xl border border-black/[0.08] p-5 sm:p-7 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-black/[0.06]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#009973]/10 text-[#009973] flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg sm:text-xl font-semibold text-neutral-900 tracking-tight">
              Holdings ({holdings.length})
            </h3>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Zerodha Kite-style portfolio with live LTP, Buy Value, Current Value &amp; P&amp;L
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Paper vs All Toggle */}
          <div className="inline-flex bg-[#f4f4f5] p-1 rounded-xl text-xs sm:text-[13px] font-medium">
            <button
              type="button"
              onClick={() => setPortfolioScope('PAPER')}
              className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                portfolioScope === 'PAPER' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-500'
              }`}
            >
              Paper Trading
            </button>
            <button
              type="button"
              onClick={() => setPortfolioScope('ALL')}
              className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                portfolioScope === 'ALL' ? 'bg-white text-neutral-900 font-semibold' : 'text-neutral-500'
              }`}
            >
              All Holdings
            </button>
          </div>

          {/* Filter Input */}
          <div className="relative flex items-center bg-[#f4f4f5] rounded-xl px-3.5 py-2 w-48 sm:w-56">
            <Search className="w-4 h-4 text-neutral-400 mr-2 shrink-0" />
            <input
              type="text"
              value={holdingSearch}
              onChange={(e) => setHoldingSearch(e.target.value)}
              placeholder="Filter symbol..."
              className="bg-transparent text-sm text-neutral-800 placeholder-neutral-400 focus:outline-none w-full"
            />
          </div>

          <button
            type="button"
            onClick={() => refreshHoldingsQuotes(orders, portfolioScope)}
            disabled={holdingsLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f4f4f5] hover:bg-neutral-200/70 text-neutral-700 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${holdingsLoading ? 'animate-spin text-[#009973]' : ''}`} />
            <span>Refresh LTP</span>
          </button>
        </div>
      </div>

      {/* 4-Metric Portfolio Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 sm:p-5 rounded-xl bg-[#fafafa] border border-black/[0.06] space-y-1.5">
          <span className="text-xs sm:text-[13px] font-medium text-neutral-500 block">Total investment (Buy val)</span>
          <p className="text-xl sm:text-2xl font-semibold font-mono text-neutral-900 tabular-nums">
            ₹{totalInvested.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-[#fafafa] border border-black/[0.06] space-y-1.5">
          <span className="text-xs sm:text-[13px] font-medium text-neutral-500 block">Current value</span>
          <p className="text-xl sm:text-2xl font-semibold font-mono text-neutral-900 tabular-nums">
            ₹{totalCurrent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-[#fafafa] border border-black/[0.06] space-y-1.5">
          <span className="text-xs sm:text-[13px] font-medium text-neutral-500 block">Day&apos;s P&amp;L</span>
          <div className="flex items-baseline gap-2 flex-wrap font-mono">
            <p className={`text-xl sm:text-2xl font-semibold tabular-nums ${isDayGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
              {isDayGain ? '+' : '-'}₹{Math.abs(totalDayPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <span className={`text-xs sm:text-sm font-semibold ${isDayGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
              ({isDayGain ? '+' : ''}{totalDayPct.toFixed(2)}%)
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-[#fafafa] border border-black/[0.06] space-y-1.5">
          <span className="text-xs sm:text-[13px] font-medium text-neutral-500 block">Total P&amp;L</span>
          <div className="flex items-baseline gap-2 flex-wrap font-mono">
            <p className={`text-xl sm:text-2xl font-semibold tabular-nums ${isTotalGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
              {isTotalGain ? '+' : '-'}₹{Math.abs(totalPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <span className={`text-xs sm:text-sm font-semibold ${isTotalGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
              ({isTotalGain ? '+' : ''}{totalPnlPct.toFixed(2)}%)
            </span>
          </div>
        </div>
      </div>

      {/* Holdings Table / Empty State */}
      {holdingsLoading && holdings.length === 0 ? (
        <div className="space-y-2.5 py-2">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : filteredHoldings.length === 0 ? (
        <div className="py-14 px-6 text-center space-y-4 bg-[#fafafa] border border-black/[0.06] rounded-2xl">
          <p className="font-display text-xl sm:text-2xl font-semibold text-neutral-900">
            {holdings.length === 0 ? 'No Active Holdings Yet' : 'No Matching Holdings'}
          </p>
          <p className="text-sm sm:text-base text-neutral-500 max-w-md mx-auto leading-relaxed">
            {holdings.length === 0
              ? 'Place a Demo (Virtual Cash) BUY order on any stock to see your Kite-style portfolio, live LTP, and P&L here.'
              : 'Try clearing your symbol filter.'}
          </p>
          {holdings.length === 0 && (
            <div className="pt-1">
              <Link
                to="/company/RELIANCE"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#009973] hover:bg-[#007f5f] text-white text-sm sm:text-base font-semibold transition-colors"
              >
                <span>Start Paper Trading</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Kite Holdings Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.08] text-xs font-semibold text-neutral-500">
                  <th className="py-3 pr-4">Instrument</th>
                  <th className="py-3 px-3 text-right">Qty.</th>
                  <th className="py-3 px-3 text-right">Avg. cost</th>
                  <th className="py-3 px-3 text-right">LTP</th>
                  <th className="py-3 px-3 text-right">Buy value</th>
                  <th className="py-3 px-3 text-right">Cur. val</th>
                  <th className="py-3 px-3 text-right">P&amp;L</th>
                  <th className="py-3 px-3 text-right">Net chg.</th>
                  <th className="py-3 px-3 text-right">Day chg.</th>
                  <th className="py-3 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm font-mono">
                {filteredHoldings.map((h) => {
                  const isGain = h.pnl >= 0;
                  const isDayUp = h.dayChgPct >= 0;
                  const currSym = h.currencySymbol || '₹';

                  return (
                    <tr key={h.symbol} className="hover:bg-[#fafafa] transition-colors">
                      <td className="py-3.5 pr-4 font-sans">
                        <Link to={`/company/${h.symbol}`} className="font-semibold text-neutral-900 hover:text-[#009973] transition-colors">
                          {h.symbol}
                        </Link>
                        <span className="ml-2 text-xs font-mono px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-500">
                          {h.exchange}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-neutral-900">{h.shares}</td>
                      <td className="py-3.5 px-3 text-right text-neutral-700">{currSym}{h.avgPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3.5 px-3 text-right font-semibold text-neutral-900">{currSym}{h.ltp.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3.5 px-3 text-right text-neutral-600">{currSym}{h.buyValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3.5 px-3 text-right font-semibold text-neutral-900">{currSym}{h.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className={`py-3.5 px-3 text-right font-semibold ${isGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                        {isGain ? '+' : '-'}{currSym}{Math.abs(h.pnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className={`py-3.5 px-3 text-right font-semibold ${isGain ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                        {isGain ? '+' : ''}{h.netChgPct.toFixed(2)}%
                      </td>
                      <td className={`py-3.5 px-3 text-right font-medium ${isDayUp ? 'text-[#009973]' : 'text-[#dc2626]'}`}>
                        {isDayUp ? '+' : ''}{h.dayChgPct.toFixed(2)}%
                      </td>
                      <td className="py-3.5 pl-3 text-right font-sans">
                        <Link
                          to={`/company/${h.symbol}`}
                          className="px-3.5 py-1.5 rounded-lg bg-[#009973]/10 hover:bg-[#009973] text-[#009973] hover:text-white text-xs font-semibold transition-colors"
                        >
                          Trade
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Kite Holdings Cards */}
          <div className="md:hidden space-y-2.5">
            {filteredHoldings.map((h) => {
              const isGain = h.pnl >= 0;
              const isDayUp = h.dayChgPct >= 0;
              const currSym = h.currencySymbol || '₹';

              return (
                <Link
                  key={h.symbol}
                  to={`/company/${h.symbol}`}
                  className="block p-3.5 rounded-2xl bg-[#f6f7f9]/80 hover:bg-[#f6f7f9] space-y-2 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-500">
                      <strong className="text-slate-900">{h.shares}</strong> Qty • Avg {currSym}{h.avgPrice.toFixed(2)}
                    </span>
                    <span className={`font-bold ${isGain ? 'text-[#00b386]' : 'text-[#eb5b3c]'}`}>
                      {isGain ? '+' : ''}{h.netChgPct.toFixed(2)}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-sm text-slate-900 font-sans">{h.symbol}</span>
                      <span className="ml-1.5 text-[10px] font-mono text-slate-400">{h.exchange}</span>
                    </div>
                    <span className={`font-mono font-bold text-sm ${isGain ? 'text-[#00b386]' : 'text-[#eb5b3c]'}`}>
                      {isGain ? '+' : '-'}{currSym}{Math.abs(h.pnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-1.5 border-t border-slate-200/60">
                    <span>Buy: {currSym}{h.buyValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                    <span>Cur: {currSym}{h.currentValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                    <span>LTP: <strong className="text-slate-800">{currSym}{h.ltp.toFixed(2)}</strong> (<span className={isDayUp ? 'text-[#00b386]' : 'text-[#eb5b3c]'}>{isDayUp ? '+' : ''}{h.dayChgPct.toFixed(2)}%</span>)</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

