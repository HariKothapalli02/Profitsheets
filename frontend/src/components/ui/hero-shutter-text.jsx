import React, { useEffect, useState, useRef } from 'react';

export default function HeroText({
  text = 'PROFITSHEETS',
  subtitle = 'Investments made simple',
  accentColor = '#009973',
  accentFromIndex = 6,
  durationMs = 1450,
  className = '',
  onComplete
}) {
  const [exiting, setExiting] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const characters = text.split('');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const effectiveDuration = prefersReduced ? 250 : durationMs;

    const fadeTimer = setTimeout(() => {
      setExiting(true);
    }, effectiveDuration);

    const doneTimer = setTimeout(() => {
      if (onCompleteRef.current) onCompleteRef.current();
    }, effectiveDuration + 380);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [durationMs]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center h-screen w-screen overflow-hidden bg-white transition-opacity duration-[380ms] ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      } ${className}`}
      style={{ willChange: 'opacity' }}
    >
      <style>{`
        @keyframes ps-shutter-reveal {
          0% {
            opacity: 0.2;
            transform: translate3d(0, 8px, 0);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        @keyframes ps-slice-right {
          0% {
            opacity: 0;
            transform: translate3d(-105%, 0, 0);
          }
          45% {
            opacity: 0.95;
          }
          100% {
            opacity: 0;
            transform: translate3d(105%, 0, 0);
          }
        }
        @keyframes ps-slice-left {
          0% {
            opacity: 0;
            transform: translate3d(105%, 0, 0);
          }
          45% {
            opacity: 0.95;
          }
          100% {
            opacity: 0;
            transform: translate3d(-105%, 0, 0);
          }
        }
        @keyframes ps-sub-in {
          0% {
            opacity: 0;
            transform: translate3d(0, 6px, 0);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
      `}</style>

      {/* Subtle Background Grid */}
      <div
        className="absolute inset-0 opacity-[0.045] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, #0c324e 1px, transparent 1px), linear-gradient(to bottom, #0c324e 1px, transparent 1px)',
          backgroundSize: 'clamp(24px, 5vw, 60px) clamp(24px, 5vw, 60px)'
        }}
      />

      {/* Main Shutter Text Container */}
      <div className="relative z-10 w-full px-4 flex flex-col items-center">
        <div className="flex justify-center items-center w-full whitespace-nowrap">
          {characters.map((char, i) => {
            const isBrandAccent = i >= accentFromIndex;
            const baseDelay = i * 42;
            const displayChar = char === ' ' ? '\u00A0' : char;

            return (
              <div key={i} className="relative px-[0.12vw] overflow-hidden">
                {/* Main Character */}
                <span
                  className="font-display text-[10.5vw] sm:text-[9vw] leading-none font-bold tracking-tight inline-block"
                  style={{
                    color: isBrandAccent ? accentColor : '#0c324e',
                    willChange: 'transform, opacity',
                    animation: `ps-shutter-reveal 620ms cubic-bezier(0.22, 1, 0.36, 1) ${baseDelay + 140}ms both`
                  }}
                >
                  {displayChar}
                </span>

                {/* Top Slice Layer */}
                <span
                  aria-hidden="true"
                  className="font-display absolute inset-0 text-[10.5vw] sm:text-[9vw] leading-none font-bold tracking-tight z-10 pointer-events-none"
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 35%, 0 35%)',
                    color: accentColor,
                    willChange: 'transform, opacity',
                    animation: `ps-slice-right 780ms cubic-bezier(0.22, 1, 0.36, 1) ${baseDelay}ms both`
                  }}
                >
                  {displayChar}
                </span>

                {/* Middle Slice Layer */}
                <span
                  aria-hidden="true"
                  className="font-display absolute inset-0 text-[10.5vw] sm:text-[9vw] leading-none font-bold tracking-tight text-[#0c324e] z-10 pointer-events-none"
                  style={{
                    clipPath: 'polygon(0 35%, 100% 35%, 100% 65%, 0 65%)',
                    willChange: 'transform, opacity',
                    animation: `ps-slice-left 780ms cubic-bezier(0.22, 1, 0.36, 1) ${baseDelay + 70}ms both`
                  }}
                >
                  {displayChar}
                </span>

                {/* Bottom Slice Layer */}
                <span
                  aria-hidden="true"
                  className="font-display absolute inset-0 text-[10.5vw] sm:text-[9vw] leading-none font-bold tracking-tight z-10 pointer-events-none"
                  style={{
                    clipPath: 'polygon(0 65%, 100% 65%, 100% 100%, 0 100%)',
                    color: accentColor,
                    willChange: 'transform, opacity',
                    animation: `ps-slice-right 780ms cubic-bezier(0.22, 1, 0.36, 1) ${baseDelay + 140}ms both`
                  }}
                >
                  {displayChar}
                </span>
              </div>
            );
          })}
        </div>

        <p
          className="mt-5 text-xs sm:text-sm uppercase tracking-[0.35em] font-medium text-neutral-500 text-center"
          style={{
            willChange: 'transform, opacity',
            animation: 'ps-sub-in 550ms cubic-bezier(0.22, 1, 0.36, 1) 420ms both'
          }}
        >
          {subtitle}
        </p>
      </div>

      {/* Corner Accents */}
      <div className="absolute top-6 left-6 sm:top-8 sm:left-8 border-l border-t border-black/[0.1] w-10 h-10 sm:w-12 sm:h-12" />
      <div className="absolute bottom-6 right-6 sm:bottom-8 sm:right-8 border-r border-b border-black/[0.1] w-10 h-10 sm:w-12 sm:h-12" />
    </div>
  );
}
