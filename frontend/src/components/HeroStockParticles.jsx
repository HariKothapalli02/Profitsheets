import React, { useEffect, useRef } from 'react';

const STOCK_SYMBOLS = [
  'RELIANCE',
  'TCS',
  'HDFCBANK',
  'INFY',
  'ICICIBANK',
  'SBIN',
  'TATAMOTORS',
  'NIFTY 50',
  'SENSEX',
  'ITC',
  'LT',
  '₹'
];

export default function HeroStockParticles() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = null;
    let width = 0;
    let height = 0;
    let particles = [];
    let isVisible = true;
    let lastFrameMs = 0;
    const mouse = { x: -9999, y: -9999, active: false };

    const initParticles = () => {
      const isMobile = width < 640;
      const count = isMobile ? 12 : 22;
      particles = Array.from({ length: count }, (_, i) => {
        const isEmerald = i % 3 !== 0;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.08 - Math.random() * 0.16,
          label: STOCK_SYMBOLS[i % STOCK_SYMBOLS.length],
          fontSize: isMobile ? 10 + (i % 3) * 1.5 : 11 + (i % 4) * 1.5,
          alpha: 0.13 + (i % 4) * 0.03,
          color: isEmerald ? '0, 153, 115' : '12, 50, 78',
          phase: Math.random() * Math.PI * 2
        };
      });
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
    };

    const drawFrame = (time) => {
      animId = null;
      if (!prefersReducedMotion && (!isVisible || document.hidden)) return;
      if (!prefersReducedMotion && time !== 0 && time - lastFrameMs < 33) {
        animId = window.requestAnimationFrame(drawFrame);
        return;
      }
      lastFrameMs = time;
      ctx.clearRect(0, 0, width, height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!prefersReducedMotion) {
          p.x += p.vx + Math.sin(time * 0.0004 + p.phase) * 0.08;
          p.y += p.vy;

          // Soft cursor scatter
          if (mouse.active) {
            const dx = p.x - mouse.x;
            const dy = p.y - mouse.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 14400 && distSq > 1) {
              const dist = Math.sqrt(distSq);
              const force = ((120 - dist) / 120) * 0.45;
              p.x += (dx / dist) * force;
              p.y += (dy / dist) * force;
            }
          }

          // Wrap smoothly around edges
          if (p.y < -20) p.y = height + 20;
          if (p.x < -50) p.x = width + 50;
          if (p.x > width + 50) p.x = -50;
        }

        ctx.font = `600 ${p.fontSize}px Inter, -apple-system, sans-serif`;
        ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
        ctx.fillText(p.label, p.x, p.y);
      }

      if (!prefersReducedMotion && isVisible && !document.hidden) {
        animId = window.requestAnimationFrame(drawFrame);
      }
    };

    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.active = false;
    };

    const handleVisibility = () => {
      if (!document.hidden && isVisible && !prefersReducedMotion && animId === null) {
        animId = window.requestAnimationFrame(drawFrame);
      } else if (document.hidden && animId !== null) {
        window.cancelAnimationFrame(animId);
        animId = null;
      }
    };

    resize();
    if (prefersReducedMotion) {
      drawFrame(0);
    } else {
      animId = window.requestAnimationFrame(drawFrame);
    }

    const parent = canvas.parentElement;
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
              if (!isVisible && animId !== null) {
                window.cancelAnimationFrame(animId);
                animId = null;
              } else if (isVisible && !document.hidden && !prefersReducedMotion && animId === null) {
                animId = window.requestAnimationFrame(drawFrame);
              }
            },
            { threshold: 0.01 }
          )
        : null;
    if (io) io.observe(canvas);

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);
    parent?.addEventListener('mousemove', handleMouseMove, { passive: true });
    parent?.addEventListener('mouseleave', handleMouseLeave, { passive: true });

    return () => {
      if (animId !== null) window.cancelAnimationFrame(animId);
      if (io) io.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      parent?.removeEventListener('mousemove', handleMouseMove);
      parent?.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full select-none"
    />
  );
}

