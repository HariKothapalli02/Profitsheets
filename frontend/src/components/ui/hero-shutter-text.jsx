import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';

export default function HeroText({
  text = 'PROFITSHEETS',
  subtitle = 'Investments made simple',
  accentColor = '#009973',
  accentFromIndex = 6,
  durationMs = 2100,
  className = '',
  onComplete
}) {
  const [started, setStarted] = useState(false);
  const [exiting, setExiting] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const characters = text.split('');

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let fadeTimer = null;
    let doneTimer = null;

    // Wait 2 animation frames so the browser paints frame 0 before starting the shutter motion
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setStarted(true);
        fadeTimer = setTimeout(() => {
          setExiting(true);
        }, durationMs);
        doneTimer = setTimeout(() => {
          if (onCompleteRef.current) onCompleteRef.current();
        }, durationMs + 420);
      });
    });

    return () => {
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      if (fadeTimer) clearTimeout(fadeTimer);
      if (doneTimer) clearTimeout(doneTimer);
    };
  }, [durationMs]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: 0.42, ease: 'easeOut' }}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center h-screen w-screen overflow-hidden bg-white ${
        exiting ? 'pointer-events-none' : ''
      } ${className}`}
    >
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
            const delay = i * 0.05;
            const displayChar = char === ' ' ? '\u00A0' : char;

            return (
              <div key={i} className="relative px-[0.12vw] overflow-hidden">
                {/* Main Character */}
                <motion.span
                  initial={{ opacity: 0, y: 18, scale: 0.92, filter: 'blur(6px)' }}
                  animate={
                    started
                      ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
                      : { opacity: 0, y: 18, scale: 0.92, filter: 'blur(6px)' }
                  }
                  transition={{
                    duration: 0.65,
                    delay: delay + 0.18,
                    ease: [0.22, 1, 0.36, 1]
                  }}
                  className="font-display text-[10.5vw] sm:text-[9vw] leading-none font-bold tracking-tight inline-block"
                  style={{ color: isBrandAccent ? accentColor : '#0c324e' }}
                >
                  {displayChar}
                </motion.span>

                {/* Top Slice Layer */}
                <motion.span
                  aria-hidden="true"
                  initial={{ x: '-115%', opacity: 0 }}
                  animate={
                    started
                      ? { x: ['-115%', '0%', '115%'], opacity: [0, 1, 0] }
                      : { x: '-115%', opacity: 0 }
                  }
                  transition={{
                    duration: 0.8,
                    delay,
                    ease: [0.22, 1, 0.36, 1]
                  }}
                  className="font-display absolute inset-0 text-[10.5vw] sm:text-[9vw] leading-none font-bold tracking-tight z-10 pointer-events-none"
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 35%, 0 35%)',
                    color: accentColor
                  }}
                >
                  {displayChar}
                </motion.span>

                {/* Middle Slice Layer */}
                <motion.span
                  aria-hidden="true"
                  initial={{ x: '115%', opacity: 0 }}
                  animate={
                    started
                      ? { x: ['115%', '0%', '-115%'], opacity: [0, 1, 0] }
                      : { x: '115%', opacity: 0 }
                  }
                  transition={{
                    duration: 0.8,
                    delay: delay + 0.08,
                    ease: [0.22, 1, 0.36, 1]
                  }}
                  className="font-display absolute inset-0 text-[10.5vw] sm:text-[9vw] leading-none font-bold tracking-tight text-[#0c324e] z-10 pointer-events-none"
                  style={{
                    clipPath: 'polygon(0 35%, 100% 35%, 100% 65%, 0 65%)'
                  }}
                >
                  {displayChar}
                </motion.span>

                {/* Bottom Slice Layer */}
                <motion.span
                  aria-hidden="true"
                  initial={{ x: '-115%', opacity: 0 }}
                  animate={
                    started
                      ? { x: ['-115%', '0%', '115%'], opacity: [0, 1, 0] }
                      : { x: '-115%', opacity: 0 }
                  }
                  transition={{
                    duration: 0.8,
                    delay: delay + 0.16,
                    ease: [0.22, 1, 0.36, 1]
                  }}
                  className="font-display absolute inset-0 text-[10.5vw] sm:text-[9vw] leading-none font-bold tracking-tight z-10 pointer-events-none"
                  style={{
                    clipPath: 'polygon(0 65%, 100% 65%, 100% 100%, 0 100%)',
                    color: accentColor
                  }}
                >
                  {displayChar}
                </motion.span>
              </div>
            );
          })}
        </div>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={started ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.55, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 text-xs sm:text-sm uppercase tracking-[0.35em] font-medium text-neutral-500 text-center"
        >
          {subtitle}
        </motion.p>

        {/* Smooth Brand Accent Sweep Bar */}
        <div className="mt-4 w-36 sm:w-48 h-[2px] rounded-full bg-neutral-200 overflow-hidden">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={started ? { scaleX: 1 } : { scaleX: 0 }}
            transition={{ duration: (durationMs - 250) / 1000, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full origin-left rounded-full"
            style={{ backgroundColor: accentColor }}
          />
        </div>
      </div>

      {/* Corner Accents */}
      <div className="absolute top-6 left-6 sm:top-8 sm:left-8 border-l border-t border-black/[0.1] w-10 h-10 sm:w-12 sm:h-12" />
      <div className="absolute bottom-6 right-6 sm:bottom-8 sm:right-8 border-r border-b border-black/[0.1] w-10 h-10 sm:w-12 sm:h-12" />
    </motion.div>
  );
}
