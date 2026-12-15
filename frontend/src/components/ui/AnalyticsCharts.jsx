import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';

const DEFAULT_PALETTE = [
  '#009973',
  '#0ea5e9',
  '#6366f1',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
  '#64748b',
];

/**
 * Animated interactive SVG Donut / Ring Chart with center KPI and hoverable legend.
 */
export function DonutChart({
  data = [],
  centerLabel = 'Total',
  centerValue,
  valueFormatter = (v) => v.toLocaleString('en-IN'),
  size = 176,
  thickness = 22,
  emptyText = 'No data available yet',
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const cleanData = useMemo(
    () =>
      (data || [])
        .map((d, i) => ({
          ...d,
          value: Math.max(0, Number(d.value) || 0),
          color: d.color || DEFAULT_PALETTE[i % DEFAULT_PALETTE.length],
        }))
        .filter((d) => d.value > 0),
    [data]
  );

  const total = useMemo(
    () => cleanData.reduce((sum, d) => sum + d.value, 0),
    [cleanData]
  );

  if (cleanData.length === 0 || total <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div
          className="rounded-full border-[10px] border-slate-100 flex items-center justify-center"
          style={{ width: size * 0.72, height: size * 0.72 }}
        >
          <span className="text-[11px] font-mono text-slate-400">0%</span>
        </div>
        <p className="mt-3 text-xs text-slate-400">{emptyText}</p>
      </div>
    );
  }

  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const gapPx = cleanData.length > 1 ? 3.5 : 0;

  let cumulativeOffset = 0;
  const segments = cleanData.map((item, idx) => {
    const fraction = item.value / total;
    const rawLength = fraction * circumference;
    const dashLength = Math.max(2, rawLength - gapPx);
    const dashOffset = -cumulativeOffset;
    cumulativeOffset += rawLength;
    return {
      ...item,
      idx,
      fraction,
      pct: fraction * 100,
      dashLength,
      dashOffset,
    };
  });

  const activeItem = hoveredIdx !== null ? segments[hoveredIdx] : null;
  const displayTitle = activeItem ? activeItem.label : centerLabel;
  const displayVal = activeItem
    ? valueFormatter(activeItem.value)
    : centerValue !== undefined
    ? centerValue
    : valueFormatter(total);
  const displaySub = activeItem ? `${activeItem.pct.toFixed(1)}%` : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 overflow-visible"
          role="img"
          aria-label={centerLabel}
        >
          {/* Background track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth={thickness}
          />
          {segments.map((seg) => {
            const isHovered = hoveredIdx === seg.idx;
            const isDimmed = hoveredIdx !== null && !isHovered;
            return (
              <motion.circle
                key={seg.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHovered ? thickness + 4 : thickness}
                strokeLinecap="round"
                strokeDasharray={`${seg.dashLength} ${circumference}`}
                strokeDashoffset={seg.dashOffset}
                initial={{ opacity: 0, strokeDasharray: `0 ${circumference}` }}
                animate={{
                  opacity: isDimmed ? 0.35 : 1,
                  strokeDasharray: `${seg.dashLength} ${circumference}`,
                }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                onMouseEnter={() => setHoveredIdx(seg.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer transition-[stroke-width] duration-150"
              />
            );
          })}
        </svg>

        {/* Center Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 truncate max-w-[100px]">
            {displayTitle}
          </span>
          <span className="text-base sm:text-lg font-bold font-mono text-slate-900 tabular-nums leading-tight mt-0.5 truncate max-w-[115px]">
            {displayVal}
          </span>
          {displaySub && (
            <span className="text-[10px] font-mono font-bold text-emerald-700 mt-0.5">
              {displaySub}
            </span>
          )}
        </div>
      </div>

      {/* Interactive Legend */}
      <div className="flex-1 w-full space-y-1.5 min-w-0">
        {segments.map((seg) => {
          const isHovered = hoveredIdx === seg.idx;
          return (
            <button
              key={seg.label}
              type="button"
              onMouseEnter={() => setHoveredIdx(seg.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(isHovered ? null : seg.idx)}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                isHovered ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-semibold text-slate-700 truncate">
                  {seg.label}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                <span className="font-bold text-slate-900">
                  {valueFormatter(seg.value)}
                </span>
                <span className="text-[10px] text-slate-400 w-10 text-right">
                  {seg.pct.toFixed(1)}%
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Smooth cubic-bezier SVG Area + Line Trend Chart with hover crosshair and tooltip.
 */
export function AreaTrendChart({
  data = [],
  color = '#009973',
  height = 190,
  valueFormatter = (v) => v.toLocaleString('en-IN'),
  secondaryLabel = 'items',
  emptyText = 'Not enough activity data yet',
}) {
  const svgRef = useRef(null);
  const [hoverIdx, setHoverIdx] = useState(null);
  const uid = React.useId().replace(/:/g, '');

  const points = useMemo(
    () =>
      (data || []).map((d) => ({
        label: d.label || '',
        value: Number(d.value) || 0,
        count: d.count,
      })),
    [data]
  );

  if (points.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200"
        style={{ height }}
      >
        {emptyText}
      </div>
    );
  }

  // Pad single point into a flat 2-point baseline so curve renders cleanly
  const chartPoints =
    points.length === 1
      ? [{ ...points[0], label: points[0].label }, { ...points[0] }]
      : points;

  const W = 540;
  const H = height;
  const padX = 16;
  const padTop = 18;
  const padBottom = 26;

  const values = chartPoints.map((p) => p.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const minVal = rawMin === rawMax ? 0 : Math.max(0, rawMin * 0.85);
  const maxVal = rawMax === 0 ? 10 : rawMax * 1.12;

  const getX = (i) =>
    padX + (i / Math.max(1, chartPoints.length - 1)) * (W - padX * 2);
  const getY = (v) =>
    padTop +
    (1 - (v - minVal) / Math.max(1e-6, maxVal - minVal)) *
      (H - padTop - padBottom);

  const coords = chartPoints.map((p, i) => ({
    x: getX(i),
    y: getY(p.value),
    ...p,
  }));

  // Smooth Catmull-Rom / cubic Bezier path
  let linePath = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    linePath += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  const baselineY = (H - padBottom).toFixed(1);
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY} L ${coords[0].x.toFixed(1)} ${baselineY} Z`;

  const activeIdx =
    hoverIdx !== null ? Math.min(coords.length - 1, Math.max(0, hoverIdx)) : null;
  const activeCoord = activeIdx !== null ? coords[activeIdx] : null;

  const handlePointerMove = (e) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const ratio = (relX - padX) / Math.max(1, W - padX * 2);
    const idx = Math.round(
      Math.max(0, Math.min(1, ratio)) * (coords.length - 1)
    );
    setHoverIdx(idx);
  };

  return (
    <div className="relative w-full select-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full overflow-visible touch-pan-y"
        style={{ height }}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverIdx(null)}
        role="img"
        aria-label="Trend visualization chart"
      >
        <defs>
          <linearGradient id={`area-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="85%" stopColor={color} stopOpacity="0.03" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal dashed gridlines */}
        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padTop + frac * (H - padTop - padBottom);
          return (
            <line
              key={frac}
              x1={padX}
              x2={W - padX}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
          );
        })}

        {/* Area Fill */}
        <motion.path
          d={areaPath}
          fill={`url(#area-grad-${uid})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
        />

        {/* Smooth Stroke */}
        <motion.path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        />

        {/* Data dots */}
        {coords.map((pt, idx) => (
          <circle
            key={`${pt.label}-${idx}`}
            cx={pt.x}
            cy={pt.y}
            r={activeIdx === idx ? 5 : 2.8}
            fill={activeIdx === idx ? color : '#ffffff'}
            stroke={color}
            strokeWidth={activeIdx === idx ? 2.5 : 1.8}
            className="transition-all duration-150"
          />
        ))}

        {/* Hover vertical hairline */}
        {activeCoord && (
          <line
            x1={activeCoord.x}
            x2={activeCoord.x}
            y1={padTop}
            y2={H - padBottom}
            stroke="#94a3b8"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
        )}

        {/* X-Axis labels (first, middle, last or all if <= 7) */}
        {coords.map((pt, idx) => {
          const showLabel =
            coords.length <= 7 ||
            idx === 0 ||
            idx === coords.length - 1 ||
            idx === Math.floor(coords.length / 2);
          if (!showLabel || !pt.label) return null;
          return (
            <text
              key={`lbl-${idx}`}
              x={pt.x}
              y={H - 6}
              textAnchor={
                idx === 0 ? 'start' : idx === coords.length - 1 ? 'end' : 'middle'
              }
              className="fill-slate-400 text-[10px] font-mono"
            >
              {pt.label}
            </text>
          );
        })}
      </svg>

      {/* Floating Tooltip */}
      {activeCoord && (
        <div
          className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-xl bg-slate-900 text-white px-2.5 py-1.5 shadow-lg border border-slate-700/80 whitespace-nowrap text-[11px]"
          style={{
            left: `${Math.min(86, Math.max(14, (activeCoord.x / W) * 100))}%`,
          }}
        >
          <div className="font-semibold text-slate-300 text-[10px]">
            {activeCoord.label}
          </div>
          <div className="font-mono font-bold text-emerald-300 tabular-nums">
            {valueFormatter(activeCoord.value)}
          </div>
          {activeCoord.count !== undefined && (
            <div className="text-[10px] text-slate-400 font-mono">
              {activeCoord.count} {secondaryLabel}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Animated horizontal ranked bar chart for top symbols, P&L, or allocations.
 */
export function RankedBarChart({
  data = [],
  valueFormatter = (v) => v.toLocaleString('en-IN'),
  emptyText = 'No breakdown available yet',
  diverging = false,
}) {
  const items = useMemo(
    () =>
      (data || []).map((d, i) => ({
        ...d,
        value: Number(d.value) || 0,
        color: d.color || DEFAULT_PALETTE[i % DEFAULT_PALETTE.length],
      })),
    [data]
  );

  if (items.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
        {emptyText}
      </div>
    );
  }

  const maxAbs = Math.max(
    1e-6,
    ...items.map((item) => Math.abs(item.value))
  );

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const pct = Math.min(100, Math.max(4, (Math.abs(item.value) / maxAbs) * 100));
        const barColor = diverging
          ? item.value >= 0
            ? '#009973'
            : '#e11d48'
          : item.color;

        return (
          <div key={`${item.label}-${idx}`} className="space-y-1.5 group">
            <div className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono font-bold text-slate-900 truncate">
                  {item.label}
                </span>
                {item.sublabel && (
                  <span className="text-[11px] text-slate-400 truncate">
                    {item.sublabel}
                  </span>
                )}
              </div>
              <span
                className={`font-mono font-bold tabular-nums shrink-0 ${
                  diverging
                    ? item.value >= 0
                      ? 'text-[#009973]'
                      : 'text-rose-600'
                    : 'text-slate-900'
                }`}
              >
                {valueFormatter(item.value)}
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: barColor }}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{
                  duration: 0.55,
                  delay: idx * 0.04,
                  ease: [0.16, 1, 0.3, 1],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

