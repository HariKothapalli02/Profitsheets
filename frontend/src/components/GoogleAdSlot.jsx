import React, { useEffect, useRef } from 'react';

/**
 * Standard Google AdSense & IAB Display Ad Slot
 *
 * Variants & Exact Pixel Dimensions:
 * - 'leaderboard'     : 728x90 (Desktop) | 320x50 (Mobile)
 * - 'billboard'       : 970x90 (Desktop) | 320x100 (Mobile)
 * - 'rectangle'       : 300x250 (All screens)
 * - 'large-rectangle' : 336x280 (Desktop) | 300x250 (Mobile)
 * - 'native'          : Fluid responsive banner (full width)
 *
 * To activate live Google AdSense:
 * 1. Set VITE_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX in frontend/.env
 * 2. Pass adSlot="YOUR_SLOT_ID" (or set default slot IDs below)
 * 3. Or pass imageSrc="/ads/banner.png" + href="https://..." for direct image ads
 */

const VARIANT_CONFIG = {
  leaderboard: {
    desktopSize: '728 × 90',
    mobileSize: '320 × 50',
    desktopImg: '/ads/ad-728x90.svg',
    mobileImg: '/ads/ad-320x50.svg',
    label: 'Leaderboard Ad',
    containerClass: 'w-full max-w-[320px] sm:max-w-[728px] h-[50px] sm:h-[90px]',
    adFormat: 'horizontal',
  },
  billboard: {
    desktopSize: '970 × 90',
    mobileSize: '320 × 100',
    desktopImg: '/ads/ad-970x90.svg',
    mobileImg: '/ads/ad-320x100.svg',
    label: 'Billboard Ad',
    containerClass: 'w-full max-w-[320px] sm:max-w-[970px] h-[100px] sm:h-[90px]',
    adFormat: 'horizontal',
  },
  rectangle: {
    desktopSize: '300 × 250',
    mobileSize: '300 × 250',
    desktopImg: '/ads/ad-300x250.svg',
    mobileImg: '/ads/ad-300x250.svg',
    label: 'Medium Rectangle Ad',
    containerClass: 'w-[300px] max-w-full h-[250px]',
    adFormat: 'rectangle',
  },
  'large-rectangle': {
    desktopSize: '336 × 280',
    mobileSize: '300 × 250',
    desktopImg: '/ads/ad-336x280.svg',
    mobileImg: '/ads/ad-300x250.svg',
    label: 'Large Rectangle Ad',
    containerClass: 'w-[300px] sm:w-[336px] max-w-full h-[250px] sm:h-[280px]',
    adFormat: 'rectangle',
  },
  native: {
    desktopSize: '970 × 90',
    mobileSize: '320 × 100',
    desktopImg: '/ads/ad-970x90.svg',
    mobileImg: '/ads/ad-320x100.svg',
    label: 'In-Feed Sponsored Ad',
    containerClass: 'w-full max-w-[320px] sm:max-w-[970px] h-[100px] sm:h-[90px]',
    adFormat: 'fluid',
  },
};

function ensureAdSenseScript(client) {
  if (typeof document === 'undefined' || !client || client.includes('XXXX')) return;
  const existing = document.querySelector('script[data-ps-adsense="true"]');
  if (existing) return;
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.psAdsense = 'true';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  document.head.appendChild(script);
}

export default function GoogleAdSlot({
  variant = 'leaderboard',
  adSlot = '',
  adClient = '',
  imageSrc = '',
  href = '',
  slotLabel = '',
  className = '',
}) {
  const insRef = useRef(null);
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.leaderboard;
  const resolvedClient = adClient || import.meta.env.VITE_ADSENSE_CLIENT || '';
  const hasLiveAdSense = Boolean(
    resolvedClient &&
    !resolvedClient.includes('XXXX') &&
    adSlot &&
    !String(adSlot).includes('XXXX')
  );

  useEffect(() => {
    if (!hasLiveAdSense) return;
    ensureAdSenseScript(resolvedClient);
    try {
      if (typeof window !== 'undefined' && insRef.current && !insRef.current.dataset.adLoaded) {
        insRef.current.dataset.adLoaded = 'true';
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (_) {
      // Ignore AdSense push errors when blocked by adblockers
    }
  }, [hasLiveAdSense, resolvedClient, adSlot]);

  // 1. Live Google AdSense unit
  if (hasLiveAdSense) {
    return (
      <div className={`w-full flex flex-col items-center justify-center overflow-hidden ${className}`}>
        <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-400 mb-1 select-none">
          Advertisement
        </span>
        <div className={`${cfg.containerClass} mx-auto flex items-center justify-center overflow-hidden rounded-xl bg-neutral-100/60 border border-black/[0.05]`}>
          <ins
            ref={insRef}
            className="adsbygoogle block w-full h-full"
            style={{ display: 'block' }}
            data-ad-client={resolvedClient}
            data-ad-slot={adSlot}
            data-ad-format={cfg.adFormat}
            data-full-width-responsive="true"
          />
        </div>
      </div>
    );
  }

  // 2. Direct Custom Ad Image Banner (if imageSrc provided)
  if (imageSrc) {
    const imgEl = (
      <img
        src={imageSrc}
        alt={slotLabel || cfg.label}
        loading="lazy"
        className="w-full h-full object-cover rounded-xl"
      />
    );
    return (
      <div className={`w-full flex flex-col items-center justify-center overflow-hidden ${className}`}>
        <div className={`relative ${cfg.containerClass} mx-auto overflow-hidden rounded-xl border border-black/[0.08] bg-white shadow-sm`}>
          <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-mono font-semibold uppercase tracking-wider text-white">
            Ad
          </span>
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer sponsored" className="block w-full h-full">
              {imgEl}
            </a>
          ) : (
            imgEl
          )}
        </div>
      </div>
    );
  }

  // 3. Exact-sized visual ad banner images (so every slot is clearly visible at IAB/AdSense dimensions)
  return (
    <aside
      aria-label={slotLabel || cfg.label}
      className={`w-full flex flex-col items-center justify-center overflow-hidden select-none ${className}`}
    >
      <div className={`relative ${cfg.containerClass} mx-auto overflow-hidden rounded-xl shadow-sm border border-black/[0.08] bg-slate-900`}>
        <img
          src={cfg.mobileImg}
          alt={`${slotLabel || cfg.label} (${cfg.mobileSize})`}
          loading="lazy"
          className="sm:hidden w-full h-full object-cover"
        />
        <img
          src={cfg.desktopImg}
          alt={`${slotLabel || cfg.label} (${cfg.desktopSize})`}
          loading="lazy"
          className="hidden sm:block w-full h-full object-cover"
        />
      </div>
    </aside>
  );
}

