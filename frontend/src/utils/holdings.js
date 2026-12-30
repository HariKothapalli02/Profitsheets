/**
 * Compute net open holdings from a list of orders (Kite-style weighted average cost).
 * @param {Array} orders - List of user orders
 * @param {Object} options
 * @param {boolean} [options.paperOnly=false] - If true, include only Virtual Demo / Paper Trading orders
 * @param {boolean} [options.realOnly=false] - If true, include only Real (Zerodha Kite) orders
 * @returns {Array} Active holdings with symbol, shares, avgPrice, buyValue, lastPrice, exchange
 */
export function computeHoldingsFromOrders(orders = [], { paperOnly = false, realOnly = false } = {}) {
  const isVirtual = (o) =>
    Boolean(
      o.isDemo ||
      (o.broker &&
        (o.broker.toLowerCase().includes('demo') ||
          o.broker.toLowerCase().includes('virtual')))
    );

  const completed = (orders || [])
    .filter((o) => {
      const okStatus = o.status === 'COMPLETE' || o.status === 'EXECUTED';
      if (!okStatus) return false;
      if (paperOnly) return isVirtual(o);
      if (realOnly) return !isVirtual(o);
      return true;
    })
    .slice()
    .sort((a, b) => new Date(a.timestamp || a.createdAt || 0) - new Date(b.timestamp || b.createdAt || 0));

  const map = {};

  for (const o of completed) {
    const sym = (o.symbol || '').trim().toUpperCase();
    if (!sym) continue;
    const prod = String(o.product || 'CNC').toUpperCase() === 'MIS' ? 'MIS' : 'CNC';
    const key = paperOnly ? `${sym}:${prod}` : sym;

    if (!map[key]) {
      map[key] = {
        symbol: sym,
        shares: 0,
        buyValue: 0,
        lastPrice: Number(o.executedPrice || o.price || 0),
        exchange: o.exchange || 'NSE',
        product: prod
      };
    }

    const qty = Number(o.filledQuantity || o.quantity || 0);
    const execPrice = Number(o.executedPrice || o.price || 0);
    if (qty <= 0) continue;

    map[key].lastPrice = execPrice || map[key].lastPrice;

    if (o.action === 'BUY') {
      map[key].shares += qty;
      map[key].buyValue += qty * execPrice;
    } else if (o.action === 'SELL') {
      const avg = map[key].shares > 0 ? map[key].buyValue / map[key].shares : 0;
      const sellQty = Math.min(map[key].shares, qty);
      map[key].shares = Math.max(0, map[key].shares - sellQty);
      map[key].buyValue = Math.max(0, map[key].buyValue - avg * sellQty);
    }
  }

  return Object.values(map)
    .filter((h) => h.shares > 0)
    .map((h) => ({
      ...h,
      avgPrice: h.shares > 0 ? h.buyValue / h.shares : h.lastPrice
    }));
}

/**
 * Merge computed holdings with live quotes from /api/stocks/batch.
 */
export function enrichHoldingsWithQuotes(holdings = [], quotes = []) {
  const quoteMap = {};
  for (const q of quotes || []) {
    if (q?.symbol) {
      quoteMap[q.symbol.toUpperCase()] = q;
    }
  }

  return holdings.map((h) => {
    const q = quoteMap[h.symbol.toUpperCase()];
    const livePx = Number(q?.currentPrice);
    const ltp = Number.isFinite(livePx) && livePx > 0 ? livePx : Number(h.lastPrice ?? 0);
    const currentValue = h.shares * ltp;
    const pnl = currentValue - h.buyValue;
    const netChgPct = h.buyValue > 0 ? (pnl / h.buyValue) * 100 : 0;
    const dayChgPct = Number(q?.changePercent ?? 0);
    const prevClose = Number(q?.previousClose ?? (dayChgPct !== -100 ? ltp / (1 + dayChgPct / 100) : ltp));
    const dayPnl = (ltp - prevClose) * h.shares;

    return {
      ...h,
      name: q?.name || h.symbol,
      currency: q?.currency,
      currencySymbol: q?.currencySymbol,
      ltp,
      currentValue,
      pnl,
      netChgPct,
      dayChgPct,
      dayPnl
    };
  });
}

