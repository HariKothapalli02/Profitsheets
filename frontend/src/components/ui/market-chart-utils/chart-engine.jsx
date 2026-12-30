import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const DAY_MS = 86_400_000;
export const MORPH_SAMPLES = 96;

export const MARKET_RANGES = [
  { label: '30M', bars: 30, intraday: true },
  { label: '1H', bars: 60, intraday: true },
  { label: '1D', bars: null, intraday: true },
  { label: '1M', bars: 22 },
  { label: '3M', bars: 66 },
  { label: '6M', bars: 130 },
  { label: '1Y', bars: 252 },
  { label: 'ALL', bars: null }
];

export const DATE_FULL = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric'
});

export const DATE_TIME_FULL = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true
});

export const TIME_SHORT = new Intl.DateTimeFormat('en-IN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});

export const DATE_SHORT = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short'
});

export function round2(n) {
  return Math.round(n * 100) / 100;
}

export function formatAxisPrice(v) {
  if (!Number.isFinite(v)) return '0';
  if (Math.abs(v) >= 10000) return Math.round(v).toLocaleString('en-IN');
  if (Math.abs(v) >= 100) return v.toFixed(0);
  return v.toFixed(2);
}

export function formatMoney(v, compact = false, currencySymbol = '₹') {
  if (!Number.isFinite(v)) return `${currencySymbol}0.00`;
  const locale = currencySymbol === '$' ? 'en-US' : 'en-IN';
  if (compact) {
    if (Math.abs(v) >= 1e7 && currencySymbol === '₹') {
      return `${currencySymbol}${(v / 1e7).toFixed(2)}Cr`;
    }
    if (Math.abs(v) >= 1e5 && currencySymbol === '₹') {
      return `${currencySymbol}${(v / 1e5).toFixed(2)}L`;
    }
    if (Math.abs(v) >= 1e6) {
      return `${currencySymbol}${(v / 1e6).toFixed(2)}M`;
    }
    if (Math.abs(v) >= 1e3) {
      return `${currencySymbol}${(v / 1e3).toFixed(1)}K`;
    }
  }
  return `${currencySymbol}${Number(v).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatSignedPct(v) {
  if (!Number.isFinite(v)) return '+0.00%';
  const sign = v >= 0 ? '+' : '';
  return `${sign}${v.toFixed(2)}%`;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function niceTicks(min, max, count = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    return [min || 0];
  }
  const span = max - min;
  const rawStep = span / Math.max(1, count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  let step = mag;
  if (norm > 5) step = 10 * mag;
  else if (norm > 2) step = 5 * mag;
  else if (norm > 1) step = 2 * mag;

  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let v = start; v <= max + step * 0.001; v += step) {
    ticks.push(Number(v.toFixed(6)));
  }
  return ticks.length ? ticks : [min, max];
}

export function resample(values, targetLen = MORPH_SAMPLES) {
  if (!values || values.length === 0) return [];
  if (values.length === 1) return Array.from({ length: targetLen }, () => values[0]);
  const out = new Array(targetLen);
  const last = values.length - 1;
  for (let i = 0; i < targetLen; i++) {
    const pos = (i / (targetLen - 1)) * last;
    const lo = Math.floor(pos);
    const hi = Math.min(last, lo + 1);
    const t = pos - lo;
    out[i] = values[lo] + (values[hi] - values[lo]) * t;
  }
  return out;
}

export function monotonePath(points) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;
  let d = `M${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const mx = ((p0.x + p1.x) / 2).toFixed(2);
    d += ` C${mx},${p0.y.toFixed(2)} ${mx},${p1.y.toFixed(2)} ${p1.x.toFixed(2)},${p1.y.toFixed(2)}`;
  }
  return d;
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

export function useElementWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setWidth(Math.round(w));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(() => update());
      obs.observe(el);
      return () => obs.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return [ref, width];
}

export function useTweenNumber(target, { duration = 320, enabled = true } = {}) {
  const [val, setVal] = useState(target);
  const valRef = useRef(target);
  valRef.current = val;

  useEffect(() => {
    if (!enabled || !Number.isFinite(target)) {
      setVal(target);
      return;
    }
    const from = Number.isFinite(valRef.current) ? valRef.current : target;
    if (Math.abs(target - from) < 1e-6) {
      setVal(target);
      return;
    }
    let raf = null;
    if (!enabled || duration <= 0) {
      setVal(target);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(from + (target - from) * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, [target, duration, enabled]);

  return val;
}

export function useTween(targetArr, { duration = 520, enabled = true } = {}) {
  const [arr, setArr] = useState(targetArr);
  const arrRef = useRef(targetArr);
  arrRef.current = arr;

  useEffect(() => {
    if (!enabled || !targetArr || targetArr.length === 0) {
      setArr(targetArr);
      return;
    }
    const from =
      arrRef.current && arrRef.current.length === targetArr.length
        ? arrRef.current
        : targetArr;
    let raf = null;
    if (!enabled || duration <= 0) {
      setArr(targetArr);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setArr(targetArr.map((v, i) => from[i] + (v - from[i]) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, [targetArr, duration, enabled]);

  return arr;
}

export function RollingNumber({ value, format, animate = true, className }) {
  const tweened = useTweenNumber(value, { duration: 380, enabled: animate });
  return <span className={cn('tabular-nums', className)}>{format(tweened)}</span>;
}

export function RangeSelector({ ranges, value, onChange }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl bg-neutral-100/90 p-1">
      {ranges.map((r) => {
        const active = r.label === value;
        return (
          <button
            key={r.label}
            type="button"
            onClick={() => onChange(r.label)}
            className={cn(
              'relative px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
              active
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            )}
          >
            {r.label}
            {active && (
              <motion.span
                layoutId="mc-range-tab"
                className="absolute inset-x-2 -bottom-0.5 h-[2.5px] rounded-full bg-[#009973]"
                transition={{ type: 'spring', stiffness: 400, damping: 34 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ChartState({ status = 'ready', height = 380, empty, onRetry, children }) {
  if (status === 'loading') {
    return (
      <div
        className="w-full rounded-xl bg-neutral-50 border border-black/[0.06] flex items-end justify-between gap-2 p-6 animate-pulse"
        style={{ height }}
      >
        {[40, 62, 50, 78, 55, 85, 68, 90, 74, 82].map((pct, i) => (
          <div
            key={i}
            className="flex-1 rounded-t bg-neutral-200/70"
            style={{ height: `${pct}%` }}
          />
        ))}
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        className="w-full rounded-xl bg-neutral-50 border border-black/[0.06] flex flex-col items-center justify-center text-center p-6 space-y-3"
        style={{ height }}
      >
        <p className="text-sm font-semibold text-neutral-800">Chart data unavailable</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 rounded-lg bg-[#009973] text-white text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (status === 'empty') {
    return (
      <div
        className="w-full rounded-xl bg-neutral-50 border border-black/[0.06] flex flex-col items-center justify-center text-center p-6 space-y-1.5"
        style={{ height }}
      >
        <p className="text-sm font-semibold text-neutral-800">{empty?.title || 'No price data'}</p>
        <p className="text-xs text-neutral-900 max-w-sm">{empty?.description}</p>
      </div>
    );
  }

  return children;
}

export const marketVarsClassName = 'ps-market-chart-vars';

export function Keyframes() {
  return (
    <style>{`
      .ps-market-chart-vars {
        --spectrum-chart-up: #009973;
        --spectrum-chart-down: #dc2626;
        --spectrum-chart-surface: #ffffff;
      }
      @keyframes spectrum-mc-fade {
        from { opacity: 0.35; }
        to { opacity: 1; }
      }
      @keyframes spectrum-mc-draw {
        from { stroke-dashoffset: 1; }
        to { stroke-dashoffset: 0; }
      }
      @keyframes spectrum-mc-rise {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes spectrum-mc-ping {
        0% { transform: scale(1); opacity: 0.75; }
        100% { transform: scale(2.6); opacity: 0; }
      }
    `}</style>
  );
}

function buildSampleSeries(startPrice, count = 120, seed = 42) {
  const rand = mulberry32(seed);
  const out = [];
  let p = startPrice;
  const now = Date.now();
  for (let i = count - 1; i >= 0; i--) {
    const t = now - i * DAY_MS;
    const open = round2(p);
    const delta = (rand() - 0.48) * 0.028;
    const close = round2(Math.max(1, open * (1 + delta)));
    const high = round2(Math.max(open, close) * (1 + rand() * 0.01));
    const low = round2(Math.min(open, close) * (1 - rand() * 0.01));
    const volume = Math.round((0.5 + rand() * 1.5) * 1_000_000);
    out.push({ t, open, high, low, close, volume });
    p = close;
  }
  return out;
}

export const SOL_MARKET = buildSampleSeries(140, 140, 101);
export const AAPL_MARKET = buildSampleSeries(210, 140, 202);
export const BTC_MARKET = buildSampleSeries(82000, 140, 303);

