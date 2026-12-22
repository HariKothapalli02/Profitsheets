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
    label: 'Leaderboard Ad',
    containerClass: 'block w-full max-w-[1200px] mx-auto',
    minHeightClass: 'min-h-[90px]',
    desktopFormat: 'auto',
    mobileFormat: 'auto',
  },
  billboard: {
    label: 'Billboard Ad',
    containerClass: 'block w-full max-w-[1200px] mx-auto',
    minHeightClass: 'min-h-[90px] sm:min-h-[100px]',
    desktopFormat: 'auto',
    mobileFormat: 'auto',
  },
  rectangle: {
    label: 'Medium Rectangle Ad',
    containerClass: 'block w-full sm:max-w-[360px] mx-auto',
    minHeightClass: 'min-h-[250px]',
    desktopFormat: 'auto',
    mobileFormat: 'auto',
  },
  'large-rectangle': {
    label: 'Large Rectangle Ad',
    containerClass: 'block w-full sm:max-w-[360px] mx-auto',
    minHeightClass: 'min-h-[250px]',
    desktopFormat: 'auto',
    mobileFormat: 'auto',
  },
  multiplex: {
    label: 'Recommended Sponsored Grid',
    containerClass: 'block w-full max-w-[1200px] mx-auto',
    minHeightClass: 'min-h-[120px]',
    desktopFormat: 'autorelaxed',
    mobileFormat: 'autorelaxed',
  },
  native: {
    label: 'In-Feed Sponsored Ad',
    containerClass: 'block w-full max-w-[1200px] mx-auto',
    minHeightClass: 'min-h-[100px]',
    desktopFormat: 'fluid',
    mobileFormat: 'fluid',
  },
};

// Stagger simultaneous adsbygoogle.push({}) calls slightly so Google doesn't throttle multi-slot pages
let adPushQueueTs = 0;
function getStaggerDelayMs() {
  const now = Date.now();
  const next = Math.max(now, adPushQueueTs + 180);
  adPushQueueTs = next;
  return Math.max(40, next - now);
}

function ensureAdSenseScript(client) {
  if (typeof document === 'undefined' || !client || client.includes('XXXX')) return;
  const existing = document.querySelector(
    'script[data-ps-adsense="true"], script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
  );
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
  mobileAdSlot = '',
  adClient = '',
  imageSrc = '',
  href = '',
  slotLabel = '',
  className = '',
}) {
  const insRef = useRef(null);
  const wrapRef = useRef(null);
  const [adStatus, setAdStatus] = React.useState('pending'); // 'pending' | 'filled' | 'unfilled'
  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
  const effectiveSlot = isMobileViewport && mobileAdSlot ? mobileAdSlot : adSlot;
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.leaderboard;
  const adFormat = isMobileViewport ? cfg.mobileFormat : cfg.desktopFormat;
  const resolvedClient = adClient || import.meta.env.VITE_ADSENSE_CLIENT || 'ca-pub-4276578180024665';
  const hasLiveAdSense = Boolean(
    resolvedClient &&
    !resolvedClient.includes('XXXX') &&
    effectiveSlot &&
    !String(effectiveSlot).includes('XXXX')
  );

  useEffect(() => {
    if (!hasLiveAdSense) return;
    setAdStatus('pending');
    ensureAdSenseScript(resolvedClient);
    const insEl = insRef.current;
    const wrapEl = wrapRef.current;
    if (!insEl) return;

    let cancelled = false;
    let retryTimer = null;
    let io = null;

    const syncStatus = () => {
      if (cancelled || !insEl) return;
      const status = insEl.getAttribute('data-ad-status');
      if (status === 'filled') {
        setAdStatus('filled');
      } else if (status === 'unfilled') {
        setAdStatus('unfilled');
      }
    };

    const observer =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(syncStatus)
        : null;
    if (observer) {
      observer.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });
    }

    // Push ad only once the slot has real visible width and is near/in the viewport
    let attempts = 0;
    const tryPushAd = () => {
      if (cancelled || !insEl || insEl.dataset.adLoaded) return;
      const width = insEl.offsetWidth || insEl.parentElement?.offsetWidth || 0;
      if (width < 120) {
        if (attempts < 10) {
          attempts += 1;
          retryTimer = setTimeout(tryPushAd, 250);
        }
        return;
      }
      try {
        insEl.dataset.adLoaded = 'true';
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        syncStatus();
      } catch (_) {
        delete insEl.dataset.adLoaded;
      }
    };

    const schedulePush = () => {
      if (cancelled || insEl.dataset.adLoaded) return;
      const delay = getStaggerDelayMs();
      retryTimer = setTimeout(tryPushAd, delay);
    };

    // Use IntersectionObserver with generous 500px pre-load margin so above-the-fold ads load
    // immediately and below-the-fold ads request with high Active View viewability as user scrolls
    if (typeof IntersectionObserver !== 'undefined' && wrapEl) {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            schedulePush();
            io?.disconnect();
          }
        },
        { rootMargin: '500px 0px' }
      );
      io.observe(wrapEl);
    } else {
      schedulePush();
    }

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (observer) observer.disconnect();
      if (io) io.disconnect();
    };
  }, [hasLiveAdSense, resolvedClient, effectiveSlot, variant]);

  // 1. Live Google AdSense unit:
  //    MUST stay visible (non-zero height & opacity 1) while pending so AdSense Active View
  //    measures full dimensions and fills the slot. Collapses cleanly ONLY if marked 'unfilled'.
  if (hasLiveAdSense) {
    if (adStatus === 'unfilled') return null;
    const isFilled = adStatus === 'filled';
    return (
      <div
        ref={wrapRef}
        className={`block w-full text-center ${className}`}
      >
        {isFilled && (
          <span className="block text-[10px] font-mono uppercase tracking-widest text-neutral-400 mb-1 select-none">
            Advertisement
          </span>
        )}
        <div className={`${cfg.containerClass} ${isFilled ? '' : cfg.minHeightClass}`}>
          <ins
            key={`${resolvedClient}-${effectiveSlot}-${variant}`}
            ref={insRef}
            className="adsbygoogle"
            style={{ display: 'block', width: '100%' }}
            data-ad-client={resolvedClient}
            data-ad-slot={effectiveSlot}
            data-ad-format={adFormat}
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

  // 3. No placeholder banner when no live adSlot or custom image is configured
  return null;
}

