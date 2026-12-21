import React, { useMemo } from 'react';
import { Award, BarChart3, Download, TrendingDown, TrendingUp } from 'lucide-react';

/**
 * NeoStox-style Paper Trading Analytics & Tradebook Summary
 */
export default function NeoStoxAnalyticsTab({
  orders = [],
  positions = [],
  walletBalance = 0,
  totalInvested = 0,
  totalActivePnl = 0,
}) {
  const stats = useMemo(() => {
    const completed = orders.filter((o) =>
      ['COMPLETE', 'EXECUTED', 'FILLED'].includes(String(o.status || '').toUpperCase())
    );
    const buyOrders = completed.filter((o) => o.action === 'BUY');
    const sellOrders = completed.filter((o) => o.action === 'SELL');
    const buyVol = buyOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const sellVol = sellOrders.reduce((s, o) => s + Number(o.total || 0), 0);

    // Estimate realized P&L on closed/partially closed quantities using FIFO average buy cost
    const avgCostBySym = {};
    let realizedPnl = 0;
    let wins = 0;
    let losses = 0;

    const chrono = [...completed].sort(
      (a, b) => new Date(a.timestamp || a.createdAt || 0) - new Date(b.timestamp || b.createdAt || 0)
    );
    chrono.forEach((o) => {
      const sym = String(o.symbol || '').toUpperCase();
      const qty = Number(o.quantity || 0);
      const price = Number(o.executedPrice || o.price || 0);
      if (!avgCostBySym[sym]) avgCostBySym[sym] = { qty: 0, cost: 0 };
      if (o.action === 'BUY') {
        avgCostBySym[sym].cost += qty * price;
        avgCostBySym[sym].qty += qty;
      } else if (o.action === 'SELL' && avgCostBySym[sym].qty > 0) {
        const avg = avgCostBySym[sym].cost / avgCostBySym[sym].qty;
        const closedQty = Math.min(qty, avgCostBySym[sym].qty);
        const pnl = (price - avg) * closedQty;
        realizedPnl += pnl;
        if (pnl >= 0) wins += 1;
        else losses += 1;
        avgCostBySym[sym].qty -= closedQty;
        avgCostBySym[sym].cost = Math.max(0, avgCostBySym[sym].qty * avg);
      }
    });

    const closedCount = wins + losses;
    const winRate = closedCount > 0 ? (wins / closedCount) * 100 : 0;

    const sortedPos = [...positions].sort((a, b) => Number(b.pnl || 0) - Number(a.pnl || 0));
    const bestPos = sortedPos[0] || null;
    const worstPos = sortedPos.length > 1 ? sortedPos[sortedPos.length - 1] : null;

    const totalCapital = Math.max(1, walletBalance + totalInvested);
    const marginUtilPct = Math.min(100, (totalInvested / totalCapital) * 100);

    return {
      totalCompleted: completed.length,
      buyCount: buyOrders.length,
      sellCount: sellOrders.length,
      buyVol,
      sellVol,
      realizedPnl,
      wins,
      losses,
      winRate,
      bestPos,
      worstPos,
      marginUtilPct,
    };
  }, [orders, positions, walletBalance, totalInvested]);

  const handleExportCsv = () => {
    if (!orders.length) return;
    const header = ['Date', 'Symbol', 'Side', 'Product', 'Type', 'Qty', 'Price', 'Total', 'Status'];
    const rows = orders.map((o) => [
      new Date(o.timestamp || o.createdAt || Date.now()).toISOString(),
      o.symbol,
      o.action,
      o.product || 'CNC',
      o.orderType || 'MARKET',
      o.quantity,
      Number(o.executedPrice || o.price || 0).toFixed(2),
      Number(o.total || 0).toFixed(2),
      o.status,
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `profitsheets_paper_trades_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#009973]" />
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Paper Trading Performance &amp; Analytics
          </h3>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={orders.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Tradebook CSV</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 font-mono">
        <div className="p-3 rounded-xl border border-slate-200/80 bg-[#fafafa]">
          <span className="font-sans text-[10px] font-semibold uppercase text-slate-500 block">
            Realized P&amp;L
          </span>
          <span className={`text-sm sm:text-base font-bold ${stats.realizedPnl >= 0 ? 'text-[#009973]' : 'text-rose-600'}`}>
            {stats.realizedPnl >= 0 ? '+' : '-'}₹{Math.abs(stats.realizedPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        <div className="p-3 rounded-xl border border-slate-200/80 bg-[#fafafa]">
          <span className="font-sans text-[10px] font-semibold uppercase text-slate-500 block">
            Unrealized P&amp;L
          </span>
          <span className={`text-sm sm:text-base font-bold ${totalActivePnl >= 0 ? 'text-[#009973]' : 'text-rose-600'}`}>
            {totalActivePnl >= 0 ? '+' : '-'}₹{Math.abs(totalActivePnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        <div className="p-3 rounded-xl border border-slate-200/80 bg-[#fafafa]">
          <span className="font-sans text-[10px] font-semibold uppercase text-slate-500 block">
            Win Rate
          </span>
          <span className="text-sm sm:text-base font-bold text-slate-900">
            {stats.winRate.toFixed(1)}%
          </span>
          <span className="font-sans text-[10px] text-slate-400 block">
            {stats.wins}W / {stats.losses}L closed
          </span>
        </div>

        <div className="p-3 rounded-xl border border-slate-200/80 bg-[#fafafa]">
          <span className="font-sans text-[10px] font-semibold uppercase text-slate-500 block">
            Total Trades
          </span>
          <span className="text-sm sm:text-base font-bold text-slate-900">{stats.totalCompleted}</span>
          <span className="font-sans text-[10px] text-slate-400 block">
            {stats.buyCount} Buy · {stats.sellCount} Sell
          </span>
        </div>

        <div className="p-3 rounded-xl border border-slate-200/80 bg-[#fafafa] col-span-2 md:col-span-1">
          <span className="font-sans text-[10px] font-semibold uppercase text-slate-500 block">
            Total Turnover
          </span>
          <span className="text-sm sm:text-base font-bold text-slate-900">
            ₹{Math.round(stats.buyVol + stats.sellVol).toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Margin Utilization + Top/Bottom Position */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <div className="p-3 rounded-xl border border-slate-200/80 bg-white space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800">Margin Utilization</span>
            <span className="font-mono font-bold text-[#009973]">{stats.marginUtilPct.toFixed(1)}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-[#009973] rounded-full transition-all"
              style={{ width: `${stats.marginUtilPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
            <span>Used: ₹{Math.round(totalInvested).toLocaleString('en-IN')}</span>
            <span>Free: ₹{Math.round(walletBalance).toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="p-3 rounded-xl border border-emerald-200/70 bg-emerald-50/30 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase text-emerald-700 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> Best Open Position
            </span>
            {stats.bestPos ? (
              <>
                <p className="text-xs font-bold text-slate-900 mt-0.5">{stats.bestPos.symbol}</p>
                <p className="text-xs font-mono font-bold text-[#009973]">
                  {stats.bestPos.pnl >= 0 ? '+' : '-'}₹{Math.abs(stats.bestPos.pnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({stats.bestPos.netChgPct.toFixed(2)}%)
                </p>
              </>
            ) : (
              <p className="text-[11px] text-slate-400 mt-1">No open positions yet</p>
            )}
          </div>
          <Award className="w-5 h-5 text-emerald-500/60 shrink-0" />
        </div>

        <div className="p-3 rounded-xl border border-rose-200/70 bg-rose-50/30 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase text-rose-700 flex items-center gap-1">
              <TrendingDown className="w-3 h-3" /> Lagging Open Position
            </span>
            {stats.worstPos ? (
              <>
                <p className="text-xs font-bold text-slate-900 mt-0.5">{stats.worstPos.symbol}</p>
                <p className={`text-xs font-mono font-bold ${stats.worstPos.pnl >= 0 ? 'text-[#009973]' : 'text-rose-600'}`}>
                  {stats.worstPos.pnl >= 0 ? '+' : '-'}₹{Math.abs(stats.worstPos.pnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({stats.worstPos.netChgPct.toFixed(2)}%)
                </p>
              </>
            ) : (
              <p className="text-[11px] text-slate-400 mt-1">Need 2+ open positions</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

