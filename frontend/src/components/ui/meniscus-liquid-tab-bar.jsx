import React, { useState } from 'react';
import { motion } from 'framer-motion';

export const DEFAULT_ITEMS = [
  {
    label: 'Home',
    accent: '#009973',
    icon: (
      <>
        <path d="M3.5 10.6 12 3.9l8.5 6.7" />
        <path d="M5.7 9.2v9.1a1.6 1.6 0 0 0 1.6 1.6h9.4a1.6 1.6 0 0 0 1.6-1.6V9.2" />
        <path d="M9.9 19.9v-4.8a1.2 1.2 0 0 1 1.2-1.2h1.8a1.2 1.2 0 0 1 1.2 1.2v4.8" />
      </>
    )
  },
  {
    label: 'Holdings',
    accent: '#009973',
    icon: (
      <>
        <path d="M3 3v18h18" />
        <path d="m7 14 4-4 3 3 5-6" />
      </>
    )
  },
  {
    label: 'Watchlist',
    accent: '#009973',
    icon: (
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
    )
  },
  {
    label: 'Orders',
    accent: '#009973',
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 10h18" />
      </>
    )
  },
  {
    label: 'Profile',
    accent: '#009973',
    icon: (
      <>
        <circle cx="12" cy="8.5" r="3.7" />
        <path d="M4.9 20.1a7.35 7.35 0 0 1 14.2 0" />
      </>
    )
  }
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const SPRING_ORB = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.72
};

const SPRING_ICON = {
  type: 'spring',
  stiffness: 460,
  damping: 30,
  mass: 0.65
};

/**
 * Butter-smooth GPU-composited Mobile Bottom Tab Bar powered by Framer Motion springs.
 * Animates ONLY transform + opacity (zero SVG path rasterization, zero CSS-variable repaint storms).
 */
export default function MeniscusTabBar({
  items = DEFAULT_ITEMS,
  value,
  defaultValue = 0,
  onChange,
  theme = 'light',
  height = 68,
  ariaLabel = 'Sections',
  className = ''
}) {
  const [inner, setInner] = useState(defaultValue);
  const count = Math.max(1, items.length);
  const current = clamp(value ?? inner, 0, count - 1);
  const activeAccent = items[current]?.accent || '#009973';
  const isDark = theme === 'dark';

  // Exact dead-center math: 48px orb at top -22px -> center at y = +2px.
  // Icon rests centered at y = height / 2 -> exact lift = -(height / 2 - 2)px.
  const beadSize = 48;
  const beadTop = -22;
  const beadCenterY = beadTop + beadSize / 2;
  const iconLiftPx = -(height / 2 - beadCenterY);

  const select = (i) => {
    const next = (i + count) % count;
    if (value === undefined) setInner(next);
    onChange?.(next);
  };

  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let next = null;
    if (step) next = current + step;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = count - 1;
    if (next === null) return;
    e.preventDefault();
    select(next);
  };

  return (
    <div
      className={`relative w-full max-w-[460px] mx-auto select-none ${className}`}
      style={{
        height,
        WebkitTapHighlightColor: 'transparent'
      }}
    >
      {/* Dock Surface */}
      <div
        className={`absolute inset-0 rounded-[22px] border backdrop-blur-md ${
          isDark
            ? 'bg-[#141020]/95 border-white/10 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.65)]'
            : 'bg-white/95 border-[#cde0d7] shadow-[0_10px_26px_-10px_rgba(20,45,54,0.16)]'
        }`}
      />

      {/* Spring-Animated Sliding Active Orb + Soft Halo */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-full px-2"
      >
        <motion.div
          className="h-full will-change-transform"
          style={{ width: `${100 / count}%` }}
          initial={false}
          animate={{ x: `${current * 100}%` }}
          transition={SPRING_ORB}
        >
          <div className="relative mx-auto flex justify-center" style={{ marginTop: beadTop }}>
            {/* Soft ambient glow behind orb */}
            <span
              className="absolute inset-0 mx-auto rounded-full opacity-30 blur-[8px]"
              style={{
                width: beadSize,
                height: beadSize,
                backgroundColor: activeAccent
              }}
            />
            {/* Crisp floating emerald orb */}
            <div
              className="relative flex items-center justify-center rounded-full"
              style={{
                width: beadSize,
                height: beadSize,
                background: `linear-gradient(160deg, #00b889 0%, ${activeAccent} 68%, #007d5e 100%)`,
                boxShadow: isDark
                  ? '0 0 0 4px #141020, 0 8px 18px -6px rgba(0,0,0,0.6), inset 0 1px 1px rgba(255,255,255,0.35)'
                  : '0 0 0 4px #f4f8f6, 0 8px 18px -6px rgba(0,153,115,0.42), inset 0 1px 1px rgba(255,255,255,0.4)'
              }}
            />
          </div>
        </motion.div>
      </div>

      {/* Interactive Tab Buttons */}
      <div
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={onKeyDown}
        className="relative z-10 flex h-full w-full px-2"
      >
        {items.map((it, i) => {
          const isActive = i === current;
          return (
            <motion.button
              key={it.label}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              whileTap={{ scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 550, damping: 28 }}
              onClick={() => select(i)}
              className="relative flex h-full flex-1 flex-col items-center justify-center cursor-pointer border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#009973]/40 rounded-[14px]"
              style={{ touchAction: 'manipulation' }}
            >
              <motion.svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-[22px] w-[22px] will-change-transform"
                fill="none"
                stroke="currentColor"
                strokeWidth={isActive ? 2.15 : 1.85}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={false}
                animate={{
                  y: isActive ? iconLiftPx : 0,
                  scale: isActive ? 1.06 : 1,
                  color: isActive ? '#ffffff' : isDark ? '#a79eb8' : '#567079'
                }}
                transition={SPRING_ICON}
              >
                {it.icon}
              </motion.svg>

              <motion.span
                className="pointer-events-none absolute bottom-[8px] whitespace-nowrap text-[10.5px] font-bold tracking-[0.02em] will-change-transform"
                style={{ color: isDark ? activeAccent : '#008261' }}
                initial={false}
                animate={{
                  opacity: isActive ? 1 : 0,
                  y: isActive ? 0 : 7,
                  scale: isActive ? 1 : 0.88
                }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              >
                {it.label}
              </motion.span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
