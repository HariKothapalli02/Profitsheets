import React, { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import createGlobe from 'cobe';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const cn = (...inputs) => twMerge(clsx(inputs));

const GLOBE_CONFIG = {
  width: 600,
  height: 600,
  onRender: () => {},
  devicePixelRatio: 2,
  phi: 0,
  theta: 0.3,
  dark: 0,
  diffuse: 0.4,
  mapSamples: 16000,
  mapBrightness: 1.2,
  baseColor: [1, 1, 1],
  markerColor: [0 / 255, 153 / 255, 115 / 255],
  glowColor: [0.95, 0.98, 0.97],
  markers: [
    { location: [19.076, 72.8777], size: 0.1 },   // Mumbai (NSE/BSE)
    { location: [40.7128, -74.006], size: 0.08 },  // New York (NYSE/NASDAQ)
    { location: [51.5074, -0.1278], size: 0.06 },  // London
    { location: [35.6762, 139.6503], size: 0.06 }, // Tokyo
  ],
};

export function Globe({ className, config = GLOBE_CONFIG }) {
  const canvasRef = useRef(null);
  const phiRef = useRef(0);
  const widthRef = useRef(128);

  const onRender = useCallback((state) => {
    phiRef.current += 0.005;
    state.phi = phiRef.current;
    state.width = Math.max(120, widthRef.current * 2);
    state.height = Math.max(120, widthRef.current * 2);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleResize = () => {
      if (canvas.offsetWidth > 0) {
        widthRef.current = canvas.offsetWidth;
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    let globe = null;
    try {
      globe = createGlobe(canvas, {
        ...config,
        width: Math.max(120, widthRef.current * 2),
        height: Math.max(120, widthRef.current * 2),
        onRender,
      });
    } catch (_) {
      // Gracefully skip WebGL globe if headless browser lacks WebGL context
    }

    return () => {
      if (globe) globe.destroy();
      window.removeEventListener('resize', handleResize);
    };
  }, [config, onRender]);

  return (
    <div className={cn('relative aspect-square w-full max-w-md', className)}>
      <canvas
        ref={canvasRef}
        className="size-full [contain:layout_paint_size]"
      />
    </div>
  );
}

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: 'easeOut' } },
};

const globeVariants = {
  hidden: { scale: 0.85, opacity: 0, y: 10 },
  visible: {
    scale: 1,
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: 'easeOut' },
  },
  floating: {
    y: [-4, 4],
    transition: {
      duration: 5,
      ease: 'easeInOut',
      repeat: Infinity,
      repeatType: 'reverse',
    },
  },
};

export function CosmicNotFound({
  codeLeft = '4',
  codeRight = '4',
  title = 'Ups! Lost in space',
  description = "We couldn't find the page you're looking for. It might have been moved or deleted.",
  backText = 'Go Back Home',
  onBack,
}) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (typeof onBack === 'function') {
      onBack();
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="flex flex-col justify-center items-center px-4 min-h-[72vh] py-12">
      <AnimatePresence mode="wait">
        <motion.div
          className="text-center"
          initial="hidden"
          animate="visible"
          exit="hidden"
          variants={fadeUp}
        >
          <div className="flex items-center justify-center gap-4 sm:gap-6 mb-8">
            <motion.span
              className="font-display text-7xl md:text-8xl font-bold text-slate-900/80 select-none"
              variants={fadeUp}
            >
              {codeLeft}
            </motion.span>

            <motion.div
              className="relative w-24 h-24 md:w-32 md:h-32"
              variants={globeVariants}
              animate={['visible', 'floating']}
            >
              <Globe />
              <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_center,rgba(0,153,115,0.08)_0%,transparent_70%)]" />
            </motion.div>

            <motion.span
              className="font-display text-7xl md:text-8xl font-bold text-slate-900/80 select-none"
              variants={fadeUp}
            >
              {codeRight}
            </motion.span>
          </div>

          <motion.h1
            className="font-display mb-3 text-3xl md:text-5xl font-bold tracking-tight text-slate-900"
            variants={fadeUp}
          >
            {title}
          </motion.h1>

          <motion.p
            className="mx-auto mb-8 max-w-md text-sm md:text-base text-slate-500 leading-relaxed"
            variants={fadeUp}
          >
            {description}
          </motion.p>

          <motion.div variants={fadeUp} className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 hover:bg-[#009973] text-white text-sm font-bold shadow-md hover:scale-105 transition-all duration-300 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{backText}</span>
            </button>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default CosmicNotFound;

