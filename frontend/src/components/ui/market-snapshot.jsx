import { useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const CHART = {
  blue: 'var(--chart-1, #489ffa)',
  green: 'var(--chart-2, #009973)',
  red: '#dc2626',
  amber: 'var(--chart-3, #c27c58)',
  yellow: 'var(--chart-4, #e9ec89)',
  purple: 'var(--chart-5, #c88fcf)'
};
const EASE = [0.16, 1, 0.3, 1];
const HAIRLINE = '#c2d6cc';
const GRID_LINE = 'rgba(20, 45, 54, 0.09)';
const SURFACE = 'transparent';
const CANVAS_BG = '#f4f8f6';
const TEXT = '#142d36';
const TEXT_MUTED = '#567079';

const DEFAULT_VALUES = [
  178.52, 176.84, 180.15, 181.42, 179.96, 184.22, 187.61, 190.04, 188.72, 194.85,
  202.14, 198.93, 211.75, 224.68, 219.42, 236.18, 248.06, 243.44, 268.31, 284.12,
  276.88, 301.45
];

const PERIOD_DAYS = {
  '1W': 7,
  '1M': 30,
  '3M': 90,
  '6M': 180,
  '1Y': 365,
  All: null
};
const PERIODS = ['1W', '1M', '3M', '6M', '1Y', 'All'];

const W = 340;
const H = 165;

export default function MarketSnapshotCard({
  data: externalData = null,
  symbol = 'AMZN',
  name = 'Amazon.com Inc.',
  currencySymbol = '$',
  exchangeLabel = 'NASDAQ · USD',
  defaultPeriod = '3M',
  showHeader = true,
  showFooter = true,
  status = 'ready',
  onRetry,
  onHoverPoint,
  onPeriodChange,
  className = ''
}) {
  const reduced = useReducedMotion();
  const svgRef = useRef(null);
  const uid = useId().replace(/:/g, '');
  const [period, setPeriod] = useState(defaultPeriod);
  const [hover, setHover] = useState(null);

  const normalizedSeries = useMemo(() => {
    if (externalData !== undefined) {
      if (!Array.isArray(externalData) || externalData.length === 0) return [];
      return externalData
        .filter((d) => Number.isFinite(Number(d?.close)))
        .map((d) => ({
          t: d.t || Date.now(),
          open: Number(d.open ?? d.close),
          high: Number(d.high ?? d.close),
          low: Number(d.low ?? d.close),
          close: Number(d.close),
          volume: Number(d.volume || 0)
        }));
    }
    const end = new Date(2026, 6, 29, 16, 0).getTime();
    return DEFAULT_VALUES.map((v, i) => ({
      t: end - (DEFAULT_VALUES.length - 1 - i) * 30 * 86400000,
      open: v,
      high: v,
      low: v,
      close: v,
      volume: 0
    }));
  }, [externalData]);

  const series = useMemo(() => {
    if (!normalizedSeries.length) return [];
    const days = PERIOD_DAYS[period];
    if (days == null) return normalizedSeries;
    const lastTs = normalizedSeries[normalizedSeries.length - 1].t;
    const cutoff = lastTs - days * 86400000;
    const filtered = normalizedSeries.filter((d) => d.t >= cutoff);
    return filtered.length >= 2 ? filtered : normalizedSeries.slice(-Math.min(7, normalizedSeries.length));
  }, [normalizedSeries, period]);

  const values = useMemo(() => series.map((d) => d.close), [series]);
  const hasData = values.length >= 2;
  const min = hasData ? Math.min(...values) * 0.985 : 0;
  const max = hasData ? Math.max(...values) * 1.015 : 1;

  const x = (i) => 8 + (i / Math.max(1, values.length - 1)) * (W - 16);
  const y = (v) => 12 + (1 - (v - min) / (max - min || 1)) * (H - 22);

  const path = hasData
    ? values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
    : '';
  const areaPath = hasData
    ? `${path} L${x(values.length - 1).toFixed(1)} ${(H - 10).toFixed(1)} L${x(0).toFixed(1)} ${(H - 10).toFixed(1)} Z`
    : '';

  const active = hasData ? (hover == null ? values.length - 1 : Math.min(hover, values.length - 1)) : 0;
  const price = hasData ? values[active] : 0;
  const firstPrice = hasData ? values[0] : 0;
  const delta = price - firstPrice;
  const pct = firstPrice ? (delta / firstPrice) * 100 : 0;
  const strokeColor = delta >= 0 ? CHART.green : CHART.red;
  const locale = currencySymbol === '$' ? 'en-US' : 'en-IN';

  const handleMove = (event) => {
    if (!hasData) return;
    const bounds = svgRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width <= 0) return;
    const idx = Math.max(
      0,
      Math.min(values.length - 1, Math.round(((event.clientX - bounds.left) / bounds.width) * (values.length - 1)))
    );
    setHover(idx);
    onHoverPoint?.(series[idx] || null);
  };

  const handleLeave = () => {
    setHover(null);
    onHoverPoint?.(null);
  };

  const formatStamp = (i) => {
    const point = series[i];
    if (!point?.t) return '';
    const d = new Date(point.t);
    return d.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: period === 'All' || period === '1Y' ? '2-digit' : undefined
    });
  };

  if (status === 'loading' && !hasData) {
    return (
      <div className={`w-full border-y border-[#c2d6cc] bg-transparent p-4 space-y-3 ${className}`}>
        <div className="h-36 w-full rounded-lg bg-[#e4eee9] animate-pulse" />
        <div className="flex justify-between gap-2">
          {PERIODS.map((p) => (
            <div key={p} className="h-6 flex-1 rounded bg-[#e4eee9] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (status === 'error' && !hasData) {
    return (
      <div className={`w-full border-y border-[#c2d6cc] bg-transparent p-6 text-center space-y-2 ${className}`}>
        <p className="text-xs font-medium text-[#567079]">Unable to load chart candles right now.</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 rounded-lg bg-[#009973] text-white text-xs font-semibold cursor-pointer"
          >
            Retry Chart
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`w-full overflow-hidden ${showHeader ? 'max-w-[340px] rounded-xl border' : ''} ${className}`}
      style={{ background: SURFACE, borderColor: HAIRLINE }}
    >
      {showHeader && (
        <div className="flex items-start justify-between px-5 pb-2 pt-5">
          <div>
            <p className="text-[11px] font-medium" style={{ color: TEXT_MUTED }}>{name}</p>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={price.toFixed(2)}
                  className="text-[22px] font-semibold tracking-[-0.035em]"
                  style={{ color: TEXT }}
                  initial={reduced ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  {currencySymbol}{price.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </motion.span>
              </AnimatePresence>
              <span className="text-[11px] font-semibold" style={{ color: strokeColor }}>
                {delta >= 0 ? '+' : ''}{delta.toFixed(2)} ({pct >= 0 ? '+' : ''}{pct.toFixed(2)}%)
              </span>
            </div>
          </div>
          <span className="text-[12px] font-semibold" style={{ color: TEXT }}>{symbol}</span>
        </div>
      )}

      <div className={`relative ${showHeader ? 'px-3' : 'px-2 pt-3'}`}>
        {hasData ? (
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="w-full touch-pan-y select-none"
            onPointerMove={handleMove}
            onPointerDown={handleMove}
            onPointerUp={handleLeave}
            onPointerCancel={handleLeave}
            onPointerLeave={handleLeave}
            role="img"
            aria-label={`${symbol} price chart over ${period}`}
          >
            <defs>
              <linearGradient id={`msnap-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
                <stop offset="70%" stopColor={strokeColor} stopOpacity="0.05" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map((p) => (
              <line
                key={p}
                x1="8"
                x2={W - 8}
                y1={12 + p * (H - 22)}
                y2={12 + p * (H - 22)}
                stroke={GRID_LINE}
                strokeDasharray="2 5"
              />
            ))}
            <path d={areaPath} fill={`url(#msnap-grad-${uid})`} />
            <motion.path
              key={`${symbol}-${period}`}
              d={path}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduced ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.55, ease: EASE }}
            />
            {hover != null && (
              <>
                <line
                  x1={x(active)}
                  x2={x(active)}
                  y1="10"
                  y2={H - 10}
                  stroke="rgba(15, 23, 42, 0.18)"
                />
                <circle
                  cx={x(active)}
                  cy={y(price)}
                  r="3.5"
                  fill={strokeColor}
                  stroke={CANVAS_BG}
                  strokeWidth="1.75"
                />
              </>
            )}
          </svg>
        ) : (
          <div className="h-[165px] flex items-center justify-center text-xs text-slate-500">
            No historical chart data available
          </div>
        )}

        {hover != null && hasData && (
          <div
            className="pointer-events-none absolute top-1.5 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-mono tabular-nums"
            style={{
              left: `${((x(active) / W) * 100).toFixed(1)}%`,
              background: '#0f172a',
              borderColor: 'rgba(255,255,255,0.12)',
              color: '#f8fafc',
              boxShadow: '0 6px 18px rgba(15,23,42,0.22)'
            }}
            role="status"
          >
            {formatStamp(active)} · {currencySymbol}{price.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        )}
      </div>

      <div className="border-t px-3 pb-3 pt-2.5" style={{ borderColor: HAIRLINE }}>
        <div className="flex items-center justify-between gap-1">
          {PERIODS.map((item) => {
            const activePeriod = item === period;
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setPeriod(item);
                  setHover(null);
                  onHoverPoint?.(null);
                  onPeriodChange?.(item);
                }}
                className="relative rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer"
                style={{
                  color: activePeriod ? (delta >= 0 ? '#008261' : '#dc2626') : TEXT_MUTED,
                  background: activePeriod
                    ? (delta >= 0 ? 'rgba(0, 153, 115, 0.12)' : 'rgba(220, 38, 38, 0.10)')
                    : 'transparent'
                }}
              >
                {item}
                {activePeriod && (
                  <motion.span
                    layoutId={`msnap-period-tab-${uid}`}
                    className="absolute inset-x-1.5 -bottom-[4px] h-[2.5px] rounded-t-full"
                    style={{ background: strokeColor }}
                    transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                  />
                )}
              </button>
            );
          })}
        </div>
        {showFooter && (
          <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono tabular-nums" style={{ color: TEXT_MUTED }}>
            <span>{hasData ? `${series.length} sessions` : 'Live feed'}</span>
            <span>{exchangeLabel}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div className="flex min-h-[420px] w-full items-center justify-center p-4">
      <MarketSnapshotCard />
    </div>
  );
}

export { MarketSnapshotCard as Component };

