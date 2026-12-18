import React, { useEffect, useRef } from 'react';

const DEFAULT_CONFIG = {
  renderMode: 'lego',
  bgMode: 'solid',
  bgBlur: 12,
  bgOpacity: 90,
  bgColor: '#fafafa',
  cellSize: 16,
  coverage: 100,
  invert: false,
  styleBlend: 'source-over',
  charSet: 'standard',
  customChars: '',
  brightness: 12,
  contrast: 115,
  edgeEmphasis: 0,
  density: 0,
  tint: '#3ca6ff',
  tintOpacity: 0,
  overlayBlend: 'multiply',
  saturation: 100,
  grayscale: 0,
  blurType: 'off',
  blurAmount: 35,
  pfx: {
    vignette: { enabled: true, intensity: 38 },
    scanLines: { enabled: false, intensity: 40 },
    chromatic: { enabled: false, intensity: 15 },
    bloom: { enabled: true, intensity: 25 },
    filmGrain: { enabled: false, intensity: 30 },
    glitch: { enabled: false, intensity: 20 },
    pixelate: { enabled: false, intensity: 15 },
    halftone: { enabled: false, intensity: 20 },
    filmDust: { enabled: false, intensity: 20 },
  },
  animated: true,
  animStyle: 'wave',
  animSpeed: { enabled: true, intensity: 100 },
  animIntensity: { enabled: true, intensity: 60 },
};

function clamp(v, min = 0, max = 255) {
  return Math.max(min, Math.min(max, v));
}

function adjustPixel(r, g, b, cfg) {
  const brightOffset = (cfg.brightness || 0) * 1.4;
  const contrastFactor = (cfg.contrast ?? 100) / 100;
  let nr = (r - 128) * contrastFactor + 128 + brightOffset;
  let ng = (g - 128) * contrastFactor + 128 + brightOffset;
  let nb = (b - 128) * contrastFactor + 128 + brightOffset;

  const sat = (cfg.saturation ?? 100) / 100;
  const gray = 0.299 * nr + 0.587 * ng + 0.114 * nb;
  nr = gray + (nr - gray) * sat;
  ng = gray + (ng - gray) * sat;
  nb = gray + (nb - gray) * sat;

  const gs = clamp(cfg.grayscale || 0, 0, 100) / 100;
  if (gs > 0) {
    const g2 = 0.299 * nr + 0.587 * ng + 0.114 * nb;
    nr = nr + (g2 - nr) * gs;
    ng = ng + (g2 - ng) * gs;
    nb = nb + (g2 - nb) * gs;
  }

  return [clamp(Math.round(nr)), clamp(Math.round(ng)), clamp(Math.round(nb))];
}

function drawCandlestickSource(ctx, w, h) {
  // Clean light background matching ProfitSheets (#fafafa)
  ctx.fillStyle = '#fafafa';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal grid bands
  ctx.strokeStyle = 'rgba(12, 50, 78, 0.08)';
  ctx.lineWidth = 2;
  for (let y = h * 0.2; y < h; y += h * 0.2) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Generate balanced upward-trending candlestick sequence (ProfitSheets emerald & rose)
  const bars = Math.max(16, Math.floor(w / 28));
  const step = w / bars;
  let price = 0.58;
  for (let i = 0; i < bars; i++) {
    const wave = Math.sin(i * 0.48) * 0.11 + Math.cos(i * 0.27) * 0.07;
    const open = clamp(price, 0.18, 0.82);
    const close = clamp(0.5 - wave - (i / bars) * 0.12 + Math.sin(i * 1.3) * 0.08, 0.15, 0.84);
    price = close;

    const isBull = close <= open; // smaller Y = higher price on canvas
    const topBody = Math.min(open, close) * h;
    const botBody = Math.max(open, close) * h;
    const bodyH = Math.max(18, botBody - topBody);
    const wickTop = Math.max(h * 0.08, topBody - (12 + ((i * 17) % 28)));
    const wickBot = Math.min(h * 0.92, topBody + bodyH + (12 + ((i * 23) % 28)));
    const cx = i * step + step * 0.5;
    const bodyW = Math.max(12, step * 0.58);

    const color = isBull ? '#009973' : '#e11d48';
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(3, step * 0.14);
    ctx.beginPath();
    ctx.moveTo(cx, wickTop);
    ctx.lineTo(cx, wickBot);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.fillRect(cx - bodyW / 2, topBody, bodyW, bodyH);
  }
}

export default function CandlestickAsciiCanvas({ config: userConfig, className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const cfg = {
      ...DEFAULT_CONFIG,
      ...(userConfig || {}),
      pfx: {
        ...DEFAULT_CONFIG.pfx,
        ...(userConfig?.pfx || {}),
      },
    };

    const srcCanvas = document.createElement('canvas');
    const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    const bloomCanvas = document.createElement('canvas');
    const bloomCtx = bloomCanvas.getContext('2d');

    let rafId = null;
    let width = 0;
    let height = 0;
    let bloomW = 0;
    let bloomH = 0;
    let cells = [];
    let cachedVignetteGrad = null;
    let isVisible = true;
    let lastFrameMs = 0;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const rebuildGrid = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect.width || 960));
      height = Math.max(220, Math.floor(rect.height || 380));

      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      srcCanvas.width = width;
      srcCanvas.height = height;
      // Downscale bloom buffer to 0.25x for 16x faster blur without losing visual glow
      bloomW = Math.max(1, Math.floor(width * 0.25));
      bloomH = Math.max(1, Math.floor(height * 0.25));
      bloomCanvas.width = bloomW;
      bloomCanvas.height = bloomH;

      // Pre-build vignette gradient on resize instead of per-frame
      if (cfg.pfx?.vignette?.enabled && cfg.pfx.vignette.intensity > 0) {
        const vAlpha = clamp((cfg.pfx.vignette.intensity / 100) * 0.9, 0.1, 0.85);
        const grad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.24,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.68
        );
        grad.addColorStop(0, 'rgba(250, 250, 250, 0.55)');
        grad.addColorStop(1, `rgba(250, 250, 250, ${vAlpha})`);
        cachedVignetteGrad = grad;
      } else {
        cachedVignetteGrad = null;
      }

      drawCandlestickSource(srcCtx, width, height);
      const img = srcCtx.getImageData(0, 0, width, height).data;

      const cellSize = Math.max(8, Number(cfg.cellSize) || 16);
      const cols = Math.ceil(width / cellSize);
      const rows = Math.ceil(height / cellSize);
      const nextCells = [];

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x0 = col * cellSize;
          const y0 = row * cellSize;
          const xEnd = Math.min(width, x0 + cellSize);
          const yEnd = Math.min(height, y0 + cellSize);

          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let count = 0;
          // Sample stride 2px inside cell for fast initialization
          for (let y = y0; y < yEnd; y += 2) {
            for (let x = x0; x < xEnd; x += 2) {
              const idx = (y * width + x) * 4;
              rSum += img[idx];
              gSum += img[idx + 1];
              bSum += img[idx + 2];
              count++;
            }
          }

          if (count === 0) continue;
          const [r, g, b] = adjustPixel(rSum / count, gSum / count, bSum / count, cfg);
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

          // Skip near-white background cells so only candlestick bricks pop cleanly
          const isBg = r > 238 && g > 238 && b > 238;
          if (isBg) continue;
          nextCells.push({
            col,
            row,
            x: x0,
            y: y0,
            size: cellSize,
            r,
            g,
            b,
            fillRgb: `rgb(${r},${g},${b})`,
            studRgb: `rgb(${clamp(r + 22)},${clamp(g + 22)},${clamp(b + 22)})`,
            lum: cfg.invert ? 1 - lum : lum,
          });
        }
      }

      cells = nextCells;
    };

    const renderFrame = (timeMs) => {
      rafId = null;
      if (!width || !height) return;

      const isAnim = cfg.animated && !prefersReduced && isVisible && !document.hidden;
      // Throttle ambient background wave to ~30fps for smooth scrolling & input
      if (isAnim && timeMs !== 0 && timeMs - lastFrameMs < 33) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }
      lastFrameMs = timeMs;

      // 1. Background layer (solid)
      ctx.clearRect(0, 0, width, height);
      if (cfg.bgMode === 'solid') {
        ctx.save();
        ctx.globalAlpha = clamp(cfg.bgOpacity ?? 90, 0, 100) / 100;
        ctx.fillStyle = cfg.bgColor || '#fafafa';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      const speedMult = ((cfg.animSpeed?.enabled ? cfg.animSpeed.intensity : 0) || 100) / 100;
      const amp = ((cfg.animIntensity?.enabled ? cfg.animIntensity.intensity : 0) || 60) / 100;
      const t = isAnim ? (timeMs / 1000) * speedMult * 2.2 : 0;

      // 2. Render Lego / Primitive Grid
      ctx.save();
      ctx.globalCompositeOperation = cfg.styleBlend || 'source-over';

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];

        const waveOffset = isAnim
          ? Math.sin(t + c.col * 0.35 + c.row * 0.18) * amp
          : 0;
        const pad = Math.max(1, c.size * 0.08);
        const bw = c.size - pad * 2;
        const bh = c.size - pad * 2;
        const x = c.x + pad;
        const y = c.y + pad + waveOffset * 2.5;
        const alpha = clamp(0.75 + waveOffset * 0.25, 0.35, 1);

        if (cfg.renderMode === 'characters') {
          const chars = cfg.customChars || ' .:-=+*#%@';
          const ch = chars[Math.min(chars.length - 1, Math.floor((1 - c.lum) * chars.length))];
          ctx.globalAlpha = alpha;
          ctx.fillStyle = c.fillRgb;
          ctx.font = `700 ${Math.max(9, c.size - 2)}px monospace`;
          ctx.fillText(ch, x + 2, y + c.size - 4);
        } else {
          // Lego brick tile + circular stud
          ctx.globalAlpha = alpha;
          ctx.fillStyle = c.fillRgb;
          ctx.beginPath();
          ctx.roundRect(x, y, bw, bh, Math.max(2, c.size * 0.18));
          ctx.fill();

          // Top bevel highlight
          ctx.globalAlpha = 0.24 * alpha;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + 1, y + 1, bw - 2, Math.max(1.5, bh * 0.18));

          // Lego stud circle
          const studR = Math.max(2, bw * 0.26);
          const cx = x + bw / 2;
          const cy = y + bh / 2;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = c.studRgb;
          ctx.beginPath();
          ctx.arc(cx, cy, studR, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 0.14 * alpha;
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      ctx.restore();

      // 3. Post-Effect: Bloom (on 0.25x downscaled buffer)
      if (cfg.pfx?.bloom?.enabled && cfg.pfx.bloom.intensity > 0 && bloomCtx) {
        bloomCtx.clearRect(0, 0, bloomW, bloomH);
        bloomCtx.filter = `blur(${Math.max(2, cfg.pfx.bloom.intensity * 0.12)}px)`;
        bloomCtx.drawImage(canvas, 0, 0, bloomW, bloomH);
        bloomCtx.filter = 'none';

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = clamp(cfg.pfx.bloom.intensity / 100, 0, 0.5);
        ctx.drawImage(bloomCanvas, 0, 0, width, height);
        ctx.restore();
      }

      // 4. Post-Effect: Soft Theme-Matched Vignette (cached gradient)
      if (cachedVignetteGrad) {
        ctx.fillStyle = cachedVignetteGrad;
        ctx.fillRect(0, 0, width, height);
      }

      if (isAnim) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const startIfVisible = () => {
      if (cfg.animated && !prefersReduced && isVisible && !document.hidden && rafId === null) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handleVisibility = () => {
      if (document.hidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else {
        startIfVisible();
      }
    };

    rebuildGrid();
    renderFrame(0);

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => rebuildGrid()) : null;
    if (ro) ro.observe(canvas);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
              if (!isVisible && rafId !== null) {
                window.cancelAnimationFrame(rafId);
                rafId = null;
              } else if (isVisible) {
                startIfVisible();
              }
            },
            { threshold: 0.01 }
          )
        : null;
    if (io) io.observe(canvas);

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [userConfig]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}

