import React, { useMemo } from 'react';
import { Layers } from 'lucide-react';

/**
 * Simulated 5-Level Market Depth (Order Book) matching NeoStox terminal style.
 * Clicking any Bid/Ask price populates the Quick Order Ticket limit price.
 */
export default function NeoStoxMarketDepth({ stock, onPickPrice }) {
  const ltp = Number(stock?.currentPrice || stock?.price || 0);
  const curr = stock?.currency === 'USD' ? '$' : '₹';

  const { bids, asks, totalBidQty, totalAskQty, maxQty } = useMemo(() => {
    if (!ltp || ltp <= 0) {
      return { bids: [], asks: [], totalBidQty: 0, totalAskQty: 0, maxQty: 1 };
    }
    const tick = ltp < 100 ? 0.05 : ltp < 500 ? 0.1 : ltp < 2000 ? 0.25 : 0.5;
    const seedBase = String(stock?.symbol || 'STK')
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const priceSeed = Math.floor(ltp * 10) % 97;

    const nextBids = [];
    const nextAsks = [];
    let bidSum = 0;
    let askSum = 0;
    let highest = 1;

    for (let i = 0; i < 5; i++) {
      const bPrice = Number(Math.max(0.05, ltp - tick * (i + 1)).toFixed(2));
      const aPrice = Number((ltp + tick * (i + 1)).toFixed(2));
      const bQty = 40 + (((seedBase * (i + 3) + priceSeed * (i + 7)) * 17) % 1450);
      const aQty = 40 + (((seedBase * (i + 5) + priceSeed * (i + 11)) * 19) % 1450);
      const bOrders = Math.max(1, Math.floor(bQty / 85));
      const aOrders = Math.max(1, Math.floor(aQty / 85));

      bidSum += bQty;
      askSum += aQty;
      highest = Math.max(highest, bQty, aQty);

      nextBids.push({ price: bPrice, qty: bQty, orders: bOrders });
      nextAsks.push({ price: aPrice, qty: aQty, orders: aOrders });
    }

    return {
      bids: nextBids,
      asks: nextAsks,
      totalBidQty: bidSum,
      totalAskQty: askSum,
      maxQty: highest,
    };
  }, [ltp, stock?.symbol]);

  const totalQty = Math.max(1, totalBidQty + totalAskQty);
  const buyPct = Math.round((totalBidQty / totalQty) * 100);
  const sellPct = 100 - buyPct;

  if (!ltp || ltp <= 0) {
    return (
      <div className="p-4 text-center text-xs text-slate-400">
        Select a stock to view live 5-level Market Depth.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
      <div className="px-3 py-2 bg-[#fafafa] border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-[#009973]" />
          <span className="text-[11px] font-bold text-slate-800">Market Depth (5-Level)</span>
        </div>
        <span className="text-[10px] font-mono text-slate-400">Click price to set Limit</span>
      </div>

      <div className="grid grid-cols-2 divide-x divide-slate-100 text-[11px] font-mono tabular-nums">
        {/* BIDS */}
        <div>
          <div className="grid grid-cols-3 px-2.5 py-1.5 bg-emerald-50/50 text-[10px] font-sans font-semibold text-emerald-800 border-b border-slate-100">
            <span>BID</span>
            <span className="text-center">ORD</span>
            <span className="text-right">QTY</span>
          </div>
          <div className="divide-y divide-slate-50">
            {bids.map((b, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onPickPrice && onPickPrice(b.price)}
                className="relative w-full grid grid-cols-3 px-2.5 py-1.5 hover:bg-emerald-50/70 transition-colors cursor-pointer text-left"
              >
                <div
                  className="absolute inset-y-0 right-0 bg-emerald-500/10 pointer-events-none"
                  style={{ width: `${Math.max(8, (b.qty / maxQty) * 100)}%` }}
                />
                <span className="relative text-[#009973] font-bold">
                  {curr}{b.price.toFixed(2)}
                </span>
                <span className="relative text-center text-slate-400">{b.orders}</span>
                <span className="relative text-right text-slate-700 font-semibold">{b.qty}</span>
              </button>
            ))}
          </div>
          <div className="px-2.5 py-1.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-[10px]">
            <span className="font-sans font-semibold text-slate-500">Total Bid</span>
            <span className="font-bold text-[#009973]">{totalBidQty.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* ASKS */}
        <div>
          <div className="grid grid-cols-3 px-2.5 py-1.5 bg-rose-50/50 text-[10px] font-sans font-semibold text-rose-800 border-b border-slate-100">
            <span>ASK</span>
            <span className="text-center">ORD</span>
            <span className="text-right">QTY</span>
          </div>
          <div className="divide-y divide-slate-50">
            {asks.map((a, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onPickPrice && onPickPrice(a.price)}
                className="relative w-full grid grid-cols-3 px-2.5 py-1.5 hover:bg-rose-50/70 transition-colors cursor-pointer text-left"
              >
                <div
                  className="absolute inset-y-0 left-0 bg-rose-500/10 pointer-events-none"
                  style={{ width: `${Math.max(8, (a.qty / maxQty) * 100)}%` }}
                />
                <span className="relative text-rose-600 font-bold">
                  {curr}{a.price.toFixed(2)}
                </span>
                <span className="relative text-center text-slate-400">{a.orders}</span>
                <span className="relative text-right text-slate-700 font-semibold">{a.qty}</span>
              </button>
            ))}
          </div>
          <div className="px-2.5 py-1.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-[10px]">
            <span className="font-sans font-semibold text-slate-500">Total Ask</span>
            <span className="font-bold text-rose-600">{totalAskQty.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      {/* Buyer vs Seller Strength Bar */}
      <div className="px-3 py-2 bg-[#fafafa] border-t border-slate-100 space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono font-bold">
          <span className="text-[#009973]">Buyers {buyPct}%</span>
          <span className="text-rose-600">Sellers {sellPct}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-200">
          <div className="bg-[#009973] h-full transition-all" style={{ width: `${buyPct}%` }} />
          <div className="bg-rose-500 h-full transition-all" style={{ width: `${sellPct}%` }} />
        </div>
      </div>
    </div>
  );
}

