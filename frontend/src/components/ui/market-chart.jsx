import * as React from 'react';
import {
  cn,
  ChartState,
  Keyframes,
  MARKET_RANGES,
  MORPH_SAMPLES,
  RollingNumber,
  RangeSelector,
  SOL_MARKET,
  DATE_FULL,
  DATE_SHORT,
  DATE_TIME_FULL,
  TIME_SHORT,
  formatAxisPrice,
  formatMoney,
  formatSignedPct,
  marketVarsClassName,
  monotonePath,
  niceTicks,
  resample,
  useElementWidth,
  usePrefersReducedMotion,
  useTween,
  useTweenNumber
} from './market-chart-utils/chart-engine';

const PAD = { top: 10, right: 56, bottom: 24, left: 8 };
const VOLUME_SHARE = 0.2;
const VOLUME_GAP = 12;

export function MarketChart({
  className,
  data = SOL_MARKET,
  symbol = 'RELIANCE',
  name = 'Reliance Industries',
  currencySymbol = '₹',
  variant: initialVariant = 'area',
  showVolume = true,
  hollowUp = false,
  ranges = MARKET_RANGES,
  defaultRange = '3M',
  showRangeSelector = true,
  live = true,
  height = 380,
  compactPrice = false,
  headerOnly = false,
  externalHoverPoint = null,
  externalRangeLabel = null,
  onRangeChange,
  fallbackPrice = null,
  fallbackChangePct = null,
  status = 'ready',
  onRetry
}) {
  const reduce = usePrefersReducedMotion();
  const [wrapRef, width] = useElementWidth();
  const [variant, setVariant] = React.useState(initialVariant);
  const [rangeLabel, setRangeLabel] = React.useState(
    () =>
      ranges.find((r) => r.label === defaultRange)?.label ??
      ranges[ranges.length - 1].label
  );
  const [hoverIndex, setHoverIndex] = React.useState(null);
  const [hoverY, setHoverY] = React.useState(null);
  const [flash, setFlash] = React.useState(null);
  const [zoomWindow, setZoomWindow] = React.useState(null); // { start, end } indices into baseView
  const [isDragging, setIsDragging] = React.useState(false);
  const prevPriceRef = React.useRef(null);
  const dragStateRef = React.useRef(null);
  const wheelStepCooldownRef = React.useRef(0);
  const chartBoxRef = React.useRef(null);

  const series = data && data.length > 0 ? data : [];
  const latestClose = series.length ? series[series.length - 1].close : 0;

  // Flash directional highlight whenever live price changes
  React.useEffect(() => {
    if (prevPriceRef.current !== null && latestClose !== prevPriceRef.current) {
      setFlash(latestClose >= prevPriceRef.current ? 'up' : 'down');
    }
    prevPriceRef.current = latestClose;
  }, [latestClose]);

  React.useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(null), 650);
    return () => window.clearTimeout(id);
  }, [flash]);

  const activeRangeLabel = externalRangeLabel ?? rangeLabel;
  const range =
    ranges.find((r) => r.label === activeRangeLabel) ??
    (activeRangeLabel === '1W' ? { label: '1W', bars: 7 } : ranges[ranges.length - 1]);
  const isIntraday = Boolean(range?.intraday);
  const handleSelectRange = React.useCallback(
    (next) => {
      setRangeLabel(next);
      setHoverIndex(null);
      setZoomWindow(null);
      onRangeChange?.(next);
    },
    [onRangeChange]
  );

  // Reset zoom only when switching to a different stock symbol (NOT when stepping timeframes smoothly)
  React.useEffect(() => {
    setZoomWindow(null);
    setHoverIndex(null);
  }, [symbol]);

  const baseView = React.useMemo(() => {
    const bars = range.bars;
    if (bars == null || bars >= series.length) return series;
    return series.slice(series.length - bars);
  }, [series, range.bars]);

  // Continuous zoom window operates directly over `series` so scrolling between 30M ↔ 1H ↔ 1D (or 1M ↔ ALL) is 100% seamless
  const view = React.useMemo(() => {
    if (!zoomWindow || series.length <= 4) return baseView;
    const maxIdx = series.length - 1;
    const start = Math.max(0, Math.min(maxIdx - 1, zoomWindow.start));
    const end = Math.max(start + 2, Math.min(series.length, zoomWindow.end));
    if (start === 0 && end >= series.length) return series;
    return series.slice(start, end);
  }, [series, baseView, zoomWindow]);

  const isZoomed = zoomWindow != null && view.length < series.length;
  const atLiveEdge = !zoomWindow || zoomWindow.end >= series.length;

  const n = view.length;
  const isMobile = width > 0 && width < 640;
  const padLeft = isMobile ? 8 : PAD.left;
  const padRight = isMobile ? 48 : PAD.right;
  const w = Math.max(width, 280);
  const h = isMobile ? Math.min(height, 260) : height;
  const plotX0 = padLeft;
  const plotX1 = w - padRight;
  const plotW = Math.max(1, plotX1 - plotX0);
  const innerTop = PAD.top;
  const innerBottom = h - PAD.bottom;
  const volH = showVolume
    ? Math.round((innerBottom - innerTop) * VOLUME_SHARE)
    : 0;
  const priceY0 = innerTop;
  const priceY1 = innerBottom - (showVolume ? volH + VOLUME_GAP : 0);
  const volY0 = innerBottom - volH;
  const volY1 = innerBottom;
  const priceH = Math.max(1, priceY1 - priceY0);

  // At the live right edge, keep a clean TradingView future-price margin; when panned left into history, fill 100% edge-to-edge so candles never hide on the right
  const liveRightSpace = atLiveEdge ? (isMobile ? 20 : Math.min(84, Math.round(plotW * 0.1))) : 4;
  const usablePlotW = Math.max(40, plotW - liveRightSpace);
  const maxBarStep = isMobile ? 16 : 22;
  const step = Math.min(usablePlotW / Math.max(n, 1), maxBarStep);
  const contentW = Math.min(usablePlotW, step * Math.max(n, 1));
  const bodyW = Math.max(1.5, Math.min(step * 0.66, 14));
  const cx = React.useCallback(
    (i) => {
      if (variant === 'area') {
        if (n <= 1) return plotX0 + step * 0.5;
        return plotX0 + (i / (n - 1)) * Math.max(step, contentW - step * 0.5);
      }
      return plotX0 + step * (i + 0.5);
    },
    [variant, n, plotX0, step, contentW]
  );

  const rawDomain = React.useMemo(() => {
    if (!n) return [0, 1];
    let lo = Infinity;
    let hi = -Infinity;
    for (const c of view) {
      const low = variant === 'area' ? c.close : c.low;
      const high = variant === 'area' ? c.close : c.high;
      if (low < lo) lo = low;
      if (high > hi) hi = high;
    }
    const pad = (hi - lo) * 0.12 || Math.abs(hi) * 0.02 || 1;
    return [lo - pad, hi + pad];
  }, [view, n, variant]);

  // Always auto-fit Y-axis directly to the visible candles so bars never drift off-screen during rapid zoom/pan
  const [domLo, domHi] = rawDomain;

  const priceY = React.useCallback(
    (v) => {
      const span = domHi - domLo || 1;
      return priceY1 - ((v - domLo) / span) * priceH;
    },
    [domHi, domLo, priceY1, priceH]
  );

  const priceAt = React.useCallback(
    (y) => domLo + ((priceY1 - y) / priceH) * (domHi - domLo),
    [domLo, domHi, priceY1, priceH]
  );

  const maxVolume = React.useMemo(
    () => view.reduce((max, c) => Math.max(max, c.volume || 0), 1),
    [view]
  );

  const first = view[0];
  const last = view[n - 1];
  const active = externalHoverPoint ?? (hoverIndex != null ? view[hoverIndex] : null);
  const shown = active ?? last;
  const effectiveShownClose = shown?.close ?? (Number(fallbackPrice) > 0 ? Number(fallbackPrice) : 0);
  const baseline = first?.close ?? 0;
  const delta = baseline
    ? ((effectiveShownClose - baseline) / baseline) * 100
    : Number.isFinite(Number(fallbackChangePct))
    ? Number(fallbackChangePct)
    : 0;
  const up = delta >= 0;
  const dirColor = up
    ? 'var(--spectrum-chart-up)'
    : 'var(--spectrum-chart-down)';

  const lastUp = last ? last.close >= last.open : true;
  const lastColor = lastUp
    ? 'var(--spectrum-chart-up)'
    : 'var(--spectrum-chart-down)';

  const displayPrice = useTweenNumber(effectiveShownClose, {
    duration: 280,
    enabled: !reduce && hoverIndex == null
  });

  const svgRef = React.useRef(null);

  const pointerToIndex = React.useCallback(
    (clientX, clientY) => {
      const svg = svgRef.current;
      if (!svg) return;
      const box = svg.getBoundingClientRect();
      if (!(box.width > 0) || !(box.height > 0)) return;
      const x = ((clientX - box.left) / box.width) * w;
      const y = ((clientY - box.top) / box.height) * h;
      const i =
        variant === 'area' && n > 1
          ? Math.round(((x - plotX0) / Math.max(step, contentW - step * 0.5)) * (n - 1))
          : Math.floor((x - plotX0) / Math.max(1, step));
      setHoverIndex(Math.max(0, Math.min(n - 1, i)));
      setHoverY(Math.max(priceY0, Math.min(priceY1, y)));
    },
    [w, h, plotX0, contentW, step, n, variant, priceY0, priceY1]
  );

  const clearHover = React.useCallback(() => {
    setHoverIndex(null);
    setHoverY(null);
    dragStateRef.current = null;
    setIsDragging(false);
  }, []);

  // TradingView-style Continuous Mouse Wheel Zoom IN (1-min close-up) & Zoom OUT (ALL)
  React.useEffect(() => {
    const el = chartBoxRef.current;
    if (!el) return;

    const onWheel = (event) => {
      if (Math.abs(event.deltaY) < 1) return;
      event.preventDefault();
      event.stopPropagation();

      const total = series.length;
      if (total < 2) return;

      const zoomIn = event.deltaY < 0;
      // Keep enough visible bars to fill the chart width cleanly at maxBarStep so zooming never leaves a blank right half
      const fitMinBars = Math.max(12, Math.floor((plotW * 0.9) / maxBarStep));
      const minBars = Math.min(total, fitMinBars);

      // Compute current visible slice inside `series`
      const defaultStart = range.bars != null && range.bars < total ? total - range.bars : 0;
      const curStart = zoomWindow ? Math.max(0, Math.min(total - 2, zoomWindow.start)) : defaultStart;
      const curEnd = zoomWindow ? Math.max(curStart + 2, Math.min(total, zoomWindow.end)) : total;
      const curLen = Math.max(2, curEnd - curStart);

      const now = Date.now();
      const box = el.getBoundingClientRect();
      const relX =
        box.width > 0
          ? Math.max(0, Math.min(1, (event.clientX - box.left - plotX0) / Math.max(1, plotW)))
          : 0.7;

      const intradayIdx = ranges.findIndex((r) => r.label === '1D');
      const firstDailyIdx = ranges.findIndex((r) => !r.intraday);

      if (zoomIn) {
        // Crossing from Daily (1M..ALL) into Intraday (1D -> 1m candles) when zoomed all the way into daily bars
        if (!isIntraday && curLen <= minBars) {
          if (intradayIdx >= 0 && now - wheelStepCooldownRef.current > 320) {
            wheelStepCooldownRef.current = now;
            handleSelectRange(ranges[intradayIdx].label);
          }
          return;
        }
        if (curLen <= minBars) return;

        const nextLen = Math.max(minBars, Math.floor(curLen * 0.84));
        const anchorIdx = curStart + relX * curLen;
        let nextStart = Math.round(anchorIdx - relX * nextLen);
        let nextEnd = nextStart + nextLen;
        if (nextStart < 0) {
          nextStart = 0;
          nextEnd = nextLen;
        }
        if (nextEnd > total) {
          nextEnd = total;
          nextStart = Math.max(0, total - nextLen);
        }
        setZoomWindow({ start: nextStart, end: nextEnd });
      } else {
        // Zoom OUT: expand smoothly across the entire continuous series first
        if (curLen >= total) {
          // Crossing from full 1D intraday out into Daily (1M -> 3M -> 6M -> 1Y -> ALL)
          if (isIntraday && firstDailyIdx >= 0 && now - wheelStepCooldownRef.current > 320) {
            wheelStepCooldownRef.current = now;
            handleSelectRange(ranges[firstDailyIdx].label);
          }
          return;
        }

        const nextLen = Math.min(total, Math.ceil(curLen * 1.2));
        if (nextLen >= total) {
          setZoomWindow({ start: 0, end: total });
          return;
        }
        const anchorIdx = curStart + relX * curLen;
        let nextStart = Math.round(anchorIdx - relX * nextLen);
        let nextEnd = nextStart + nextLen;
        if (nextStart < 0) {
          nextStart = 0;
          nextEnd = nextLen;
        }
        if (nextEnd > total) {
          nextEnd = total;
          nextStart = Math.max(0, total - nextLen);
        }
        setZoomWindow({ start: nextStart, end: nextEnd });
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [series.length, range.bars, zoomWindow, isIntraday, ranges, plotX0, plotW, maxBarStep, handleSelectRange]);

  const handlePointerDown = React.useCallback(
    (e) => {
      pointerToIndex(e.clientX, e.clientY);
      if (isZoomed && zoomWindow) {
        dragStateRef.current = {
          startX: e.clientX,
          origStart: zoomWindow.start,
          origEnd: zoomWindow.end
        };
        setIsDragging(true);
      }
    },
    [pointerToIndex, isZoomed, zoomWindow]
  );

  const handlePointerMove = React.useCallback(
    (e) => {
      if (dragStateRef.current && isZoomed) {
        const { startX, origStart, origEnd } = dragStateRef.current;
        const winLen = origEnd - origStart;
        const deltaPx = e.clientX - startX;
        const barsPerPx = winLen / Math.max(1, plotW);
        const shift = Math.round(-deltaPx * barsPerPx);
        const total = series.length;
        let nextStart = origStart + shift;
        let nextEnd = nextStart + winLen;
        if (nextStart < 0) {
          nextStart = 0;
          nextEnd = winLen;
        }
        if (nextEnd > total) {
          nextEnd = total;
          nextStart = Math.max(0, total - winLen);
        }
        setZoomWindow({ start: nextStart, end: nextEnd });
        return;
      }
      pointerToIndex(e.clientX, e.clientY);
    },
    [isZoomed, plotW, series.length, pointerToIndex]
  );

  const handlePointerUp = React.useCallback(() => {
    dragStateRef.current = null;
    setIsDragging(false);
  }, []);

  const onKeyDown = React.useCallback(
    (event) => {
      if (
        event.key !== 'ArrowLeft' &&
        event.key !== 'ArrowRight' &&
        event.key !== 'Escape'
      ) {
        return;
      }
      event.preventDefault();
      if (event.key === 'Escape') return clearHover();
      const dir = event.key === 'ArrowRight' ? 1 : -1;
      setHoverIndex((current) => {
        const next = (current ?? n - 1) + dir;
        return Math.max(0, Math.min(n - 1, next));
      });
      setHoverY(null);
    },
    [n, clearHover]
  );

  const priceTicks = React.useMemo(
    () => niceTicks(domLo, domHi, 5),
    [domLo, domHi]
  );

  const spansMultipleDays = React.useMemo(() => {
    if (view.length < 2) return false;
    const a = new Date(view[0].t);
    const b = new Date(view[view.length - 1].t);
    return (
      a.getFullYear() !== b.getFullYear() ||
      a.getMonth() !== b.getMonth() ||
      a.getDate() !== b.getDate()
    );
  }, [view]);

  const formatAxisTime = React.useCallback(
    (ts, forHover = false) => {
      if (!isIntraday) return DATE_SHORT.format(ts);
      if (spansMultipleDays) {
        return forHover
          ? `${DATE_SHORT.format(ts)}, ${TIME_SHORT.format(ts)}`
          : `${DATE_SHORT.format(ts)} ${TIME_SHORT.format(ts)}`;
      }
      return TIME_SHORT.format(ts);
    },
    [isIntraday, spansMultipleDays]
  );

  const timeTicks = React.useMemo(() => {
    if (!n) return [];
    const minSpacing = isIntraday && spansMultipleDays ? 118 : 88;
    const want = Math.max(2, Math.min(6, Math.floor(contentW / minSpacing) + 1));
    const gap = Math.max(1, Math.floor((n - 1) / (want - 1 || 1)));
    const out = [];
    for (let i = 0; i < n; i += gap) out.push(i);
    const minGap = isIntraday && spansMultipleDays ? 86 : 58;
    if (out[out.length - 1] !== n - 1) {
      while (out.length > 1 && cx(n - 1) - cx(out[out.length - 1]) < minGap) {
        out.pop();
      }
      if (out.length === 0 || cx(n - 1) - cx(out[out.length - 1]) >= minGap * 0.7) {
        out.push(n - 1);
      }
    }
    return out;
  }, [n, contentW, cx, isIntraday, spansMultipleDays]);

  const uid = React.useId().replace(/:/g, '');
  const ready = width > 0 && n > 0;

  const areaPoints = React.useMemo(() => {
    return view.map((c, i) => ({
      x: cx(i),
      y: priceY(c.close)
    }));
  }, [view, cx, priceY]);

  const linePath = React.useMemo(() => {
    if (variant !== 'area' || areaPoints.length === 0) return '';
    return areaPoints
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
      .join(' ');
  }, [variant, areaPoints]);

  const areaPath = React.useMemo(() => {
    if (variant !== 'area' || !linePath || areaPoints.length === 0) return '';
    const firstX = areaPoints[0].x.toFixed(2);
    const lastX = areaPoints[areaPoints.length - 1].x.toFixed(2);
    return `${linePath} L${lastX},${priceY1} L${firstX},${priceY1} Z`;
  }, [variant, linePath, areaPoints, priceY1]);

  const staggerFor = (i) => (n <= 1 ? 0 : (i / (n - 1)) * 280);
  const introKey = `${rangeLabel}-${variant}`;

  return (
    <div
      ref={wrapRef}
      className={cn(
        'flex w-full flex-col text-neutral-600',
        marketVarsClassName,
        className
      )}
    >
      <Keyframes />

      <div className="mb-4 px-2.5 sm:px-0 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold tracking-wide text-neutral-900">
              {symbol}
            </span>
            <span className="truncate text-xs text-neutral-600">{name}</span>
            {live ? (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#009973]/10 px-2 py-0.5 text-xs font-semibold text-[#009973]">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    background: 'var(--spectrum-chart-up)',
                    animation: reduce
                      ? undefined
                      : 'spectrum-mc-fade 1.1s ease-in-out infinite alternate'
                  }}
                />
                Live
              </span>
            ) : null}
          </div>

          <div className="mt-1 flex items-end gap-2.5">
            <RollingNumber
              value={active != null ? (shown?.close ?? 0) : displayPrice}
              format={(v) => formatMoney(v, compactPrice, currencySymbol)}
              animate={!reduce}
              className="font-mono text-2xl sm:text-[28px] font-semibold text-neutral-950 transition-colors duration-300"
            />
            <span
              className="mb-1 rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums transition-colors duration-300"
              style={{
                color: dirColor,
                background: flash
                  ? `color-mix(in srgb, ${dirColor} 18%, transparent)`
                  : 'transparent'
              }}
            >
              {formatSignedPct(delta)}
            </span>
          </div>

          <div className="mt-2 flex min-h-[18px] flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
            {shown ? (
              <>
                <span className="w-full sm:w-auto font-semibold text-neutral-600">
                  {(isIntraday ? DATE_TIME_FULL : DATE_FULL).format(shown.t)}
                </span>
                {['open', 'high', 'low', 'close'].map((key) => (
                  <span key={key} className="text-neutral-600">
                    {key[0].toUpperCase()}{' '}
                    <span
                      className="text-neutral-900 font-semibold"
                      style={{ color: key === 'close' ? dirColor : undefined }}
                    >
                      {formatMoney(shown[key], compactPrice, currencySymbol)}
                    </span>
                  </span>
                ))}
                <span className="text-neutral-600">
                  V{' '}
                  <span className="text-neutral-900 font-semibold">
                    {formatMoney(shown.volume || 0, true, '')}
                  </span>
                </span>
              </>
            ) : null}
          </div>
        </div>

        {!headerOnly && (
          <div className="w-full sm:w-auto flex flex-wrap items-center justify-between sm:justify-start gap-2">
            {/* Variant Toggle (Area vs Candles) */}
            <div className="inline-flex items-center gap-1 rounded-xl bg-neutral-100/90 p-1">
              <button
                type="button"
                onClick={() => setVariant('area')}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                  variant === 'area'
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900'
                )}
              >
                Area
              </button>
              <button
                type="button"
                onClick={() => setVariant('candles')}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                  variant === 'candles'
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900'
                )}
              >
                Candles
              </button>
            </div>

            {showRangeSelector ? (
              <RangeSelector
                ranges={ranges}
                value={activeRangeLabel}
                onChange={handleSelectRange}
              />
            ) : null}
          </div>
        )}
      </div>

      {!headerOnly && (
      <ChartState
        status={status}
        height={h}
        empty={{
          title: 'No price data',
          description:
            'Point the chart at a candle feed and it will render as soon as bars arrive.'
        }}
        onRetry={onRetry}
      >
        <div
          ref={chartBoxRef}
          className={cn(
            'relative w-full',
            isZoomed ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-crosshair'
          )}
          style={{ height: h }}
          onDoubleClick={() => setZoomWindow(null)}
        >
          {isZoomed && (
            <button
              type="button"
              onClick={() => setZoomWindow(null)}
              title="Reset chart zoom (or double-click chart)"
              className="absolute top-1.5 right-[72px] z-20 px-2 py-0.5 rounded-md bg-white/95 hover:bg-[#e3f5ec] border border-[#cde1d8] text-[10px] font-mono font-bold text-[#008261] shadow-xs transition-colors cursor-pointer"
            >
              Reset Zoom ({view.length} bars)
            </button>
          )}
          {!ready ? null : (
            <svg
              ref={svgRef}
              width={w}
              height={h}
              viewBox={`0 0 ${w} ${h}`}
              className="block w-full touch-pan-y select-none overflow-hidden focus:outline-none"
              role="img"
              aria-label={`${symbol} ${name} price chart, ${activeRangeLabel} range. ${formatMoney(
                last?.close ?? 0,
                false,
                currencySymbol
              )}, ${formatSignedPct(delta)}.`}
              tabIndex={0}
              onKeyDown={onKeyDown}
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={clearHover}
              onBlur={clearHover}
            >
              <defs>
                <linearGradient id={`${uid}-area`} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={dirColor}
                    stopOpacity={0.22}
                  />
                  <stop
                    offset="100%"
                    stopColor={dirColor}
                    stopOpacity={0.01}
                  />
                </linearGradient>
              </defs>

              <g shapeRendering="crispEdges">
                {priceTicks.map((tick) => {
                  const y = priceY(tick);
                  if (y < priceY0 - 1 || y > priceY1 + 1) return null;
                  return (
                    <line
                      key={tick}
                      x1={plotX0}
                      x2={plotX1}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={0.09}
                    />
                  );
                })}
                {timeTicks.map((i) => {
                  const x = cx(i);
                  if (x <= plotX0 + 2 || x >= plotX1 - 2) return null;
                  return (
                    <line
                      key={`v-${i}`}
                      x1={x}
                      x2={x}
                      y1={priceY0}
                      y2={innerBottom}
                      stroke="currentColor"
                      strokeOpacity={0.06}
                    />
                  );
                })}
              </g>

              <g className="font-mono">
                {priceTicks.map((tick) => {
                  const y = priceY(tick);
                  if (y < priceY0 - 1 || y > priceY1 + 1) return null;
                  const collides =
                    (last != null && Math.abs(y - priceY(last.close)) < 13) ||
                    (hoverY != null && Math.abs(y - hoverY) < 13);
                  if (collides) return null;
                  return (
                    <text
                      key={tick}
                      x={plotX1 + 8}
                      y={y}
                      dominantBaseline="middle"
                      fontSize={12}
                      fill="currentColor"
                      className="tabular-nums"
                    >
                      {formatAxisPrice(tick)}
                    </text>
                  );
                })}
              </g>

              <g className="font-mono">
                {timeTicks.map((i) => {
                  const candle = view[i];
                  if (!candle) return null;
                  const pad = isIntraday && spansMultipleDays ? 38 : 18;
                  const x = Math.max(plotX0 + pad, Math.min(plotX1 - pad, cx(i)));
                  return (
                    <text
                      key={i}
                      x={x}
                      y={innerBottom + 14}
                      textAnchor="middle"
                      fontSize={isMobile ? 10 : 11}
                      fill="currentColor"
                      className="tabular-nums"
                    >
                      {formatAxisTime(candle.t, false)}
                    </text>
                  );
                })}
              </g>

              {/* Top Section Label: Price */}
              <g className="pointer-events-none">
                <rect
                  x={plotX0 + 4}
                  y={priceY0 + 2}
                  width={isMobile ? 96 : 114}
                  height={18}
                  rx={5}
                  fill="rgba(255,255,255,0.88)"
                  stroke="rgba(15,23,42,0.08)"
                />
                <text
                  x={plotX0 + 10}
                  y={priceY0 + 11.5}
                  dominantBaseline="middle"
                  fontSize={10}
                  fontWeight={700}
                  fill="#0f172a"
                  className="font-mono uppercase tracking-wider"
                >
                  PRICE ({currencySymbol}) · {activeRangeLabel}
                </text>
              </g>

              {hoverIndex != null && view[hoverIndex] ? (
                <rect
                  x={cx(hoverIndex) - Math.min(step, 20) / 2}
                  y={priceY0}
                  width={Math.min(step, 20)}
                  height={innerBottom - priceY0}
                  fill="currentColor"
                  opacity={0.05}
                />
              ) : null}

              {variant === 'area' ? (
                <g>
                  <path
                    d={areaPath}
                    fill={`url(#${uid}-area)`}
                  />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={dirColor}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              ) : (
                <g>
                  {view.map((candle, i) => {
                    const isUp = candle.close >= candle.open;
                    const color = isUp
                      ? 'var(--spectrum-chart-up)'
                      : 'var(--spectrum-chart-down)';
                    const x = cx(i);
                    const yHigh = priceY(candle.high);
                    const yLow = priceY(candle.low);
                    const yOpen = priceY(candle.open);
                    const yClose = priceY(candle.close);
                    const top = Math.min(yOpen, yClose);
                    const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
                    const dim = hoverIndex != null && hoverIndex !== i;
                    const hollow = hollowUp && isUp && bodyH > 2;

                    return (
                      <g
                        key={candle.t}
                        style={{
                          opacity: dim ? 0.32 : 1,
                          transition: reduce
                            ? undefined
                            : 'opacity 160ms ease-out',
                          transformBox: 'fill-box',
                          transformOrigin: 'bottom center',
                          animation: reduce
                            ? undefined
                            : `spectrum-mc-rise 380ms cubic-bezier(0.22, 1, 0.36, 1) ${staggerFor(i)}ms both`
                        }}
                      >
                        <line
                          x1={x}
                          x2={x}
                          y1={yHigh}
                          y2={yLow}
                          stroke={color}
                          strokeWidth={Math.min(1.5, Math.max(1, bodyW * 0.14))}
                        />
                        <rect
                          x={x - bodyW / 2}
                          y={top}
                          width={bodyW}
                          height={bodyH}
                          rx={Math.min(1.5, bodyW * 0.18)}
                          fill={
                            hollow ? 'var(--spectrum-chart-surface)' : color
                          }
                          stroke={color}
                          strokeWidth={hollow ? 1.25 : 0}
                        />
                      </g>
                    );
                  })}
                </g>
              )}

              {showVolume ? (
                <g key={`${introKey}-vol`}>
                  {view.map((candle, i) => {
                    const isUp = candle.close >= candle.open;
                    const barH = Math.max(
                      1,
                      ((candle.volume || 0) / maxVolume) * volH * 0.88
                    );
                    const dim = hoverIndex != null && hoverIndex !== i;
                    return (
                      <rect
                        key={candle.t}
                        x={cx(i) - bodyW / 2}
                        y={volY1 - barH}
                        width={bodyW}
                        height={barH}
                        rx={Math.min(1.5, bodyW * 0.18)}
                        fill={
                          isUp
                            ? 'var(--spectrum-chart-up)'
                            : 'var(--spectrum-chart-down)'
                        }
                        opacity={dim ? 0.12 : 0.3}
                        style={{
                          transition: reduce
                            ? undefined
                            : 'opacity 160ms ease-out',
                          transformBox: 'fill-box',
                          transformOrigin: 'bottom center',
                          animation: reduce
                            ? undefined
                            : `spectrum-mc-rise 380ms cubic-bezier(0.22, 1, 0.36, 1) ${staggerFor(i)}ms both`
                        }}
                      />
                    );
                  })}
                  <line
                    x1={plotX0}
                    x2={plotX1}
                    y1={volY0 - VOLUME_GAP / 2}
                    y2={volY0 - VOLUME_GAP / 2}
                    stroke="currentColor"
                    strokeOpacity={0.14}
                    shapeRendering="crispEdges"
                  />
                  {/* Bottom Section Label: Volume */}
                  <text
                    x={plotX0 + 6}
                    y={volY0 + 8}
                    fontSize={10}
                    fontWeight={700}
                    fill="#475569"
                    className="font-mono uppercase tracking-wider pointer-events-none"
                  >
                    VOLUME (SHARES)
                  </text>
                  {maxVolume > 0 && (
                    <text
                      x={plotX1 + 8}
                      y={volY0 + 8}
                      fontSize={10}
                      fontWeight={600}
                      fill="#64748b"
                      className="font-mono tabular-nums pointer-events-none"
                    >
                      {formatMoney(maxVolume, true, '')}
                    </text>
                  )}
                </g>
              ) : null}

              {last ? (
                <g>
                  <line
                    x1={plotX0}
                    x2={plotX1}
                    y1={priceY(last.close)}
                    y2={priceY(last.close)}
                    stroke={lastColor}
                    strokeOpacity={0.55}
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                  <rect
                    x={plotX1 + 3}
                    y={priceY(last.close) - 9}
                    width={padRight - 8}
                    height={18}
                    rx={4}
                    fill={lastColor}
                  />
                  <text
                    x={plotX1 + 3 + (padRight - 8) / 2}
                    y={priceY(last.close)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={12}
                    fontWeight={600}
                    fill="var(--spectrum-chart-surface)"
                    className="font-mono tabular-nums"
                  >
                    {formatAxisPrice(last.close)}
                  </text>
                  {live && !reduce ? (
                    <>
                      <circle
                        cx={cx(n - 1)}
                        cy={priceY(last.close)}
                        r={4}
                        fill={lastColor}
                        style={{
                          transformBox: 'fill-box',
                          transformOrigin: 'center',
                          animation: 'spectrum-mc-ping 1.6s ease-out infinite'
                        }}
                      />
                      <circle
                        cx={cx(n - 1)}
                        cy={priceY(last.close)}
                        r={3}
                        fill={lastColor}
                      />
                    </>
                  ) : null}
                </g>
              ) : null}

              {hoverIndex != null && view[hoverIndex] ? (
                <g
                  style={{
                    transition: reduce
                      ? undefined
                      : 'transform 110ms cubic-bezier(0.22, 1, 0.36, 1)'
                  }}
                >
                  <line
                    x1={cx(hoverIndex)}
                    x2={cx(hoverIndex)}
                    y1={priceY0}
                    y2={innerBottom}
                    stroke="currentColor"
                    strokeOpacity={0.45}
                    strokeDasharray="3 3"
                  />
                  {hoverY != null ? (
                    <>
                      <line
                        x1={plotX0}
                        x2={plotX1}
                        y1={hoverY}
                        y2={hoverY}
                        stroke="currentColor"
                        strokeOpacity={0.45}
                        strokeDasharray="3 3"
                      />
                      <rect
                        x={plotX1 + 3}
                        y={hoverY - 9}
                        width={padRight - 8}
                        height={18}
                        rx={4}
                        className="fill-neutral-900"
                      />
                      <text
                        x={plotX1 + 3 + (padRight - 8) / 2}
                        y={hoverY}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={12}
                        fontWeight={600}
                        className="fill-white font-mono tabular-nums"
                      >
                        {formatAxisPrice(priceAt(hoverY))}
                      </text>
                    </>
                  ) : null}

                  {(() => {
                    const pillW = isIntraday && spansMultipleDays ? 96 : 56;
                    const halfPill = pillW / 2;
                    return (
                      <g
                        transform={`translate(${Math.max(
                          plotX0 + halfPill,
                          Math.min(plotX1 - halfPill, cx(hoverIndex))
                        )}, ${innerBottom + 4})`}
                      >
                        <rect
                          x={-halfPill}
                          y={0}
                          width={pillW}
                          height={16}
                          rx={4}
                          className="fill-neutral-900"
                        />
                        <text
                          x={0}
                          y={8.5}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={10}
                          fontWeight={600}
                          className="fill-white font-mono tabular-nums"
                        >
                          {formatAxisTime(view[hoverIndex].t, true)}
                        </text>
                      </g>
                    );
                  })()}

                  <circle
                    cx={cx(hoverIndex)}
                    cy={priceY(view[hoverIndex].close)}
                    r={4}
                    fill={
                      view[hoverIndex].close >= view[hoverIndex].open
                        ? 'var(--spectrum-chart-up)'
                        : 'var(--spectrum-chart-down)'
                    }
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                </g>
              ) : null}
            </svg>
          )}
        </div>
      </ChartState>
      )}
    </div>
  );
}

export default MarketChart;

