import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';

const DEMO_STOCKS = [
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd.',
    basePrice: 1228.4,
    entryPrice: 1214.0,
    qty: 10,
    changePct: 1.48,
    points: [20, 24, 22, 29, 27, 34, 33, 40, 38, 46, 44, 52, 55, 53, 60, 65],
  },
  {
    symbol: 'TCS',
    name: 'Tata Consultancy Services',
    basePrice: 3842.6,
    entryPrice: 3805.0,
    qty: 4,
    changePct: 1.12,
    points: [24, 22, 27, 30, 28, 34, 37, 35, 41, 43, 42, 48, 50, 54, 57, 62],
  },
  {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Limited',
    basePrice: 1694.2,
    entryPrice: 1678.5,
    qty: 8,
    changePct: 0.94,
    points: [21, 25, 26, 24, 30, 32, 31, 36, 39, 38, 44, 47, 45, 50, 53, 58],
  },
  {
    symbol: 'INFY',
    name: 'Infosys Limited',
    basePrice: 1568.8,
    entryPrice: 1546.0,
    qty: 12,
    changePct: 1.64,
    points: [18, 22, 21, 27, 30, 29, 35, 38, 42, 41, 48, 50, 54, 57, 61, 67],
  },
];

const FEATURE_CARDS = [
  {
    icon: BarChart3,
    title: 'Live Exchange Charts',
    desc: 'Analyze multi-timeframe candlesticks (5M to 3Y) synced with live NSE & BSE prices.',
    badge: 'Real-Time Feed',
    metric: '5M – 3Y Candles',
    accent: 'text-[#008261] bg-[#e4f4ec] border-[#b6ccc1]',
  },
  {
    icon: Zap,
    title: 'Intraday 5x & Delivery',
    desc: 'Switch effortlessly between leveraged MIS 5x intraday trades and CNC delivery positions.',
    badge: 'MIS & CNC',
    metric: 'Up to 5x Margin',
    accent: 'text-[#0b7a7a] bg-[#e5f3f4] border-[#b6d2d4]',
  },
  {
    icon: Target,
    title: 'Smart Risk & P&L Tracking',
    desc: 'Monitor MTM profit & loss, margin deployed, win rate, and complete trade history.',
    badge: 'Live MTM',
    metric: 'Instant MTM P&L',
    accent: 'text-[#166294] bg-[#e7f1f8] border-[#b8d0e2]',
  },
  {
    icon: ShieldCheck,
    title: '100% Risk-Free Practice',
    desc: 'Test strategies and build trading discipline with virtual cash—zero real money at stake.',
    badge: 'Educational',
    metric: '₹0 Real Exposure',
    accent: 'text-[#008261] bg-[#e4f4ec] border-[#b6ccc1]',
  },
];

const STEPS = [
  { num: '01', tag: '10 sec', title: 'Create Free Account', desc: 'Instant ₹10,000 virtual capital credited to your terminal.' },
  { num: '02', tag: '10 sec', title: 'Pick Any NSE / BSE Stock', desc: 'Open live candlestick charts & inspect audited fundamentals.' },
  { num: '03', tag: '10 sec', title: 'Execute & Track Live P&L', desc: 'Place MIS 5x or CNC orders and review portfolio analytics.' },
];

// Silky smooth cubic Bezier SVG curve
function buildSmoothSvgPath(points, width = 420, height = 140) {
  const min = Math.min(...points) - 8;
  const max = Math.max(...points) + 8;
  const span = max - min || 1;
  const stepX = width / (points.length - 1);

  const coords = points.map((p, idx) => ({
    x: Number((idx * stepX).toFixed(1)),
    y: Number((height - ((p - min) / span) * (height - 24) - 12).toFixed(1)),
  }));

  let line = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = Number(((p0.x + p1.x) / 2).toFixed(1));
    line += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }

  const area = `${line} L ${width} ${height} L 0 ${height} Z`;
  const last = coords[coords.length - 1];
  return { line, area, last };
}

const SMOOTH_EASE = [0.22, 1, 0.36, 1];

export default function PaperTradingGuestHero() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [productMode, setProductMode] = useState('MIS');
  const [tickDelta, setTickDelta] = useState(0);
  const [tickFlash, setTickFlash] = useState('up');
  const [displayCapital, setDisplayCapital] = useState(0);

  const stock = DEMO_STOCKS[selectedIdx];

  // Smooth cubic ease-out count-up for ₹10,000 free capital
  useEffect(() => {
    let frame;
    const start = performance.now();
    const duration = 900;
    const target = 10000;

    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayCapital(Math.round(eased * target));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  // Gentle live-tick simulation
  useEffect(() => {
    setTickDelta(0);
    const id = setInterval(() => {
      setTickDelta((prev) => {
        const step = Number(((Math.random() - 0.45) * 1.9).toFixed(2));
        const next = Math.max(-6, Math.min(12, Number((prev + step).toFixed(2))));
        setTickFlash(next >= prev ? 'up' : 'down');
        return next;
      });
    }, 2600);
    return () => clearInterval(id);
  }, [selectedIdx]);

  const livePrice = Number((stock.basePrice + tickDelta).toFixed(2));
  const liveChangePct = Number((stock.changePct + (tickDelta / stock.basePrice) * 100).toFixed(2));
  const positionPnl = Number(((livePrice - stock.entryPrice) * stock.qty).toFixed(2));
  const grossOrderVal = livePrice * stock.qty;
  const requiredMargin = productMode === 'MIS' ? grossOrderVal / 5 : grossOrderVal;

  const animatedPoints = [
    ...stock.points.slice(0, -1),
    stock.points[stock.points.length - 1] + tickDelta * 0.55,
  ];
  const { line, area, last } = buildSmoothSvgPath(animatedPoints);

  return (
    <div className="w-full py-6 sm:py-10 space-y-12 sm:space-y-16 font-sans">
      {/* Open Hero Section — No Outer Wrapper Box */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: SMOOTH_EASE }}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
      >
        {/* Left Column: Clean Editorial Pitch + Smooth CTAs */}
        <div className="lg:col-span-6 space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06, duration: 0.4, ease: SMOOTH_EASE }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#eaf7f2] text-[#0b7a5c] text-[11px] font-bold tracking-wide uppercase"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10b981] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#009973]" />
            </span>
            Live Market Simulator · NSE &amp; BSE
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, duration: 0.45, ease: SMOOTH_EASE }}
            className="space-y-3.5"
          >
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold text-[#142d36] tracking-tight leading-[1.12]">
              Paper Trading Terminal.{' '}
              <span className="text-[#009973]">Zero Real Risk.</span>
            </h1>
            <p className="text-sm sm:text-[15px] text-[#526b74] leading-relaxed max-w-xl">
              Practice intraday <span className="font-semibold text-[#1b3a44]">MIS 5x</span> and delivery{' '}
              <span className="font-semibold text-[#1b3a44]">CNC</span> strategies with free virtual cash,
              smooth live charts, and instant MTM P&amp;L tracking before risking a single rupee.
            </p>
          </motion.div>

          {/* Clean Flat CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.45, ease: SMOOTH_EASE }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1"
          >
            <motion.div whileHover={{ y: -1.5 }} whileTap={{ scale: 0.98 }}>
              <Link
                to="/signup?redirect=%2Fpaper-trading"
                className="group relative overflow-hidden inline-flex w-full sm:w-auto items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#009973] hover:bg-[#008261] text-white text-sm font-bold transition-colors duration-200"
              >
                <span className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-[380%]" />
                <span>Create Free Account</span>
                <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </motion.div>

            <motion.div whileHover={{ y: -1.5 }} whileTap={{ scale: 0.98 }}>
              <Link
                to="/login?redirect=%2Fpaper-trading"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#eef4f1] hover:bg-[#e3ede8] text-[#142d36] text-sm font-bold transition-colors duration-200"
              >
                <span>Sign In</span>
              </Link>
            </motion.div>
          </motion.div>

          {/* Clean Borderless Metrics Row */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24, duration: 0.45, ease: SMOOTH_EASE }}
            className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80"
          >
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5b747d]">
                <Wallet className="w-3.5 h-3.5 text-[#009973]" />
                <span>Free Capital</span>
              </div>
              <p className="font-mono text-lg sm:text-xl font-extrabold text-[#142d36] mt-1 tabular-nums">
                ₹{displayCapital.toLocaleString('en-IN')}
              </p>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5b747d]">
                <Layers className="w-3.5 h-3.5 text-[#0d8a8a]" />
                <span>Intraday</span>
              </div>
              <p className="font-mono text-lg sm:text-xl font-extrabold text-[#009973] mt-1 tabular-nums">
                5x Margin
              </p>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5b747d]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1c6ea4]" />
                <span>Real Risk</span>
              </div>
              <p className="font-mono text-lg sm:text-xl font-extrabold text-[#142d36] mt-1 tabular-nums">
                ₹0.00
              </p>
            </div>
          </motion.div>
        </div>

        {/* Right Column: Open Containerless Live Preview */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14, duration: 0.55, ease: SMOOTH_EASE }}
          className="lg:col-span-6 space-y-4"
        >
            {/* Header Bar */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#e5a3a3]" />
                <span className="w-2 h-2 rounded-full bg-[#ecc987]" />
                <span className="w-2 h-2 rounded-full bg-[#6cd2ae]" />
                <span className="ml-1.5 text-[11px] font-mono text-[#607b85]">
                  paper-terminal · live preview
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e4f5ee] text-[10px] font-mono font-bold text-[#0b7a5c]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-pulse" />
                SIMULATOR
              </span>
            </div>

            {/* Flat Stock Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#e9f1ed] overflow-x-auto no-scrollbar">
              {DEMO_STOCKS.map((item, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`relative flex-1 min-w-[76px] px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold transition-colors duration-200 cursor-pointer ${
                      active ? 'text-[#0a6e53]' : 'text-[#5c7882] hover:text-[#142d36]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="cleanPreviewStockPill"
                        transition={{ type: 'spring', stiffness: 340, damping: 30 }}
                        className="absolute inset-0 rounded-lg bg-white border border-[#d7e5de]"
                      />
                    )}
                    <span className="relative z-10">{item.symbol}</span>
                  </button>
                );
              })}
            </div>

            {/* Live Price Header */}
            <div className="flex items-end justify-between gap-3 pt-1">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-base sm:text-lg text-[#142d36] tracking-tight">
                    {stock.symbol}
                  </span>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-white border border-[#dfeae4] text-[#526c75]">
                    NSE
                  </span>
                </div>
                <p className="text-[11px] text-[#607b85] truncate mt-0.5">{stock.name}</p>
              </div>

              <div className="text-right shrink-0">
                <motion.div
                  key={livePrice}
                  initial={{ opacity: 0.72, y: tickFlash === 'up' ? 2 : -2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: SMOOTH_EASE }}
                  className={`font-mono text-xl sm:text-2xl font-extrabold tabular-nums transition-colors duration-300 ${
                    tickFlash === 'up' ? 'text-[#008c68]' : 'text-[#c95264]'
                  }`}
                >
                  ₹{livePrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </motion.div>
                <div className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#009973]">
                  <TrendingUp className="w-3 h-3" />
                  +{liveChangePct.toFixed(2)}% today
                </div>
              </div>
            </div>

            {/* Clean Flat Chart Canvas */}
            <div className="rounded-xl bg-white border border-[#e2ece7] p-3.5">
              <div className="flex items-center justify-between text-[10px] font-mono font-semibold mb-1.5">
                <span className="text-[#0c8b68]">TARGET · ₹{(stock.basePrice * 1.025).toFixed(1)}</span>
                <span className="text-[#c56170]">SL · ₹{(stock.basePrice * 0.985).toFixed(1)}</span>
              </div>

              <svg
                viewBox="0 0 420 140"
                className="w-full h-[126px] sm:h-[142px] overflow-visible"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="cleanPaperChartGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00a87e" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#00a87e" stopOpacity="0" />
                  </linearGradient>
                </defs>

                <line x1="0" y1="24" x2="420" y2="24" stroke="rgba(0,153,115,0.22)" strokeDasharray="4 5" />
                <line x1="0" y1="72" x2="420" y2="72" stroke="rgba(20,45,54,0.06)" />
                <line x1="0" y1="116" x2="420" y2="116" stroke="rgba(197,97,112,0.22)" strokeDasharray="4 5" />

                <motion.path
                  key={`area-${stock.symbol}`}
                  d={area}
                  fill="url(#cleanPaperChartGrad)"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, ease: SMOOTH_EASE }}
                />

                <motion.path
                  key={`line-${stock.symbol}`}
                  d={line}
                  fill="none"
                  stroke="#009e76"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.85, ease: SMOOTH_EASE }}
                />

                <circle cx={last.x} cy={last.y} r="7" fill="rgba(0,158,118,0.2)" className="animate-ping" />
                <circle cx={last.x} cy={last.y} r="3.8" fill="#009e76" stroke="#ffffff" strokeWidth="2" />
              </svg>
            </div>

            {/* Flat Mode Toggle & Margin Readout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
              <div className="flex items-center p-1 rounded-xl bg-[#e9f1ed]">
                {['MIS', 'CNC'].map((mode) => {
                  const isActive = productMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setProductMode(mode)}
                      className={`relative flex-1 py-1.5 rounded-lg text-[11px] font-mono font-bold transition-colors duration-200 cursor-pointer ${
                        isActive ? 'text-[#0a6e53]' : 'text-[#5c7882] hover:text-[#142d36]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="cleanModePill"
                          transition={{ type: 'spring', stiffness: 340, damping: 30 }}
                          className="absolute inset-0 rounded-lg bg-white border border-[#d7e5de]"
                        />
                      )}
                      <span className="relative z-10">{mode === 'MIS' ? 'MIS (5x)' : 'CNC (1x)'}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-white border border-[#e2ece7]">
                <span className="text-[10px] font-mono font-semibold text-[#5c7882]">
                  Margin ({stock.qty} Qty)
                </span>
                <span className="text-xs font-mono font-extrabold text-[#142d36] tabular-nums">
                  ₹{requiredMargin.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>

            {/* Flat Soft-Mint Live Position Bar */}
            <AnimatePresence mode="wait">
              <motion.div
                key={stock.symbol}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#e6f5ee] border border-[#cde9dc]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-[#009973] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-bold text-[#142d36] truncate">
                      BUY {stock.qty} {stock.symbol} · Avg ₹{stock.entryPrice.toFixed(1)}
                    </p>
                    <p className="text-[10px] font-mono text-[#23755d]">
                      Active Virtual Position · {productMode}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0 pl-2">
                  <span className="text-[10px] font-mono text-[#526e76] block">Live P&amp;L</span>
                  <span
                    className={`text-sm font-mono font-extrabold tabular-nums ${
                      positionPnl >= 0 ? 'text-[#008c68]' : 'text-[#c95264]'
                    }`}
                  >
                    {positionPnl >= 0 ? '+' : ''}₹{positionPnl.toFixed(2)}
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
        </motion.div>
      </motion.section>

      {/* Hairline-Divided 4-Column Feature Matrix */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#008261] block">
              Built for Real Practice
            </span>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#142d36] mt-0.5">
              Everything You Need in a Trading Simulator
            </h2>
          </div>
          <span className="text-xs text-[#567079]">
            4,000+ NSE &amp; BSE stocks · Real-time market quotes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#b6ccc1] divide-y sm:divide-y-0 sm:divide-x divide-[#b6ccc1]">
          {FEATURE_CARDS.map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.06, duration: 0.45, ease: SMOOTH_EASE }}
                className="group p-5 sm:p-6 hover:bg-[#eaf2ee]/70 transition-colors flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5 ${card.accent}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#e8f0ec] text-[#4c6872]">
                      {card.badge}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-display text-base font-bold text-[#142d36] group-hover:text-[#008261] transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-xs text-[#567079] leading-relaxed">{card.desc}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#c9dbd2] flex items-center justify-between text-[11px] font-mono">
                  <span className="font-bold text-[#142d36]">{card.metric}</span>
                  <span className="text-[#78929b]">0{i + 1}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Connected 3-Step Onboarding Timeline */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.28, duration: 0.45, ease: SMOOTH_EASE }}
        className="space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#009973]" />
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#142d36]">
                Start Practicing in 30 Seconds
              </h3>
            </div>
            <p className="text-xs text-[#567079]">
              Strictly educational · Simulated virtual cash only, zero financial risk.
            </p>
          </div>

          <Link
            to="/signup?redirect=%2Fpaper-trading"
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#009973] hover:bg-[#008261] text-white text-xs font-bold transition-colors self-start sm:self-auto shrink-0"
          >
            <span>Start Free Simulation</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x divide-[#b6ccc1] border-y border-[#b6ccc1]">
          {STEPS.map((step, idx) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.34 + idx * 0.08, duration: 0.4, ease: SMOOTH_EASE }}
              className="group py-5 md:px-6 first:md:pl-0 last:md:pr-0 hover:bg-[#eaf2ee]/50 transition-colors space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-full bg-[#e4f4ec] border border-[#009973]/40 text-[#008261] font-mono text-xs font-extrabold flex items-center justify-center shrink-0 group-hover:bg-[#009973] group-hover:text-white transition-colors">
                    {step.num}
                  </span>
                  <span className="text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#e8f0ec] text-[#567079]">
                    {step.tag}
                  </span>
                </div>
                {idx < STEPS.length - 1 && (
                  <span className="hidden md:block flex-1 h-px bg-[#b6ccc1]" aria-hidden="true" />
                )}
              </div>

              <div className="space-y-1">
                <p className="font-display text-base font-bold text-[#142d36]">{step.title}</p>
                <p className="text-xs text-[#567079] leading-relaxed">{step.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>
    </div>
  );
}
