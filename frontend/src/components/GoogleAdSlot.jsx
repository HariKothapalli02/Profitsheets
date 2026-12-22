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
    desktopFormat: 'auto',
    mobileFormat: 'auto',
  },
  billboard: {
    label: 'Billboard Ad',
    containerClass: 'block w-full max-w-[1200px] mx-auto',
    desktopFormat: 'auto',
    mobileFormat: 'auto',
  },
  rectangle: {
    label: 'Medium Rectangle Ad',
    containerClass: 'block w-full max-w-[970px] mx-auto',
    desktopFormat: 'auto',
    mobileFormat: 'auto',
  },
  'large-rectangle': {
    label: 'Large Rectangle Ad',
    containerClass: 'block w-full max-w-[970px] mx-auto',
    desktopFormat: 'auto',
    mobileFormat: 'auto',
  },
  multiplex: {
    label: 'Recommended Sponsored Grid',
    containerClass: 'block w-full max-w-[1200px] mx-auto',
    desktopFormat: 'autorelaxed',
    mobileFormat: 'autorelaxed',
  },
  native: {
    label: 'In-Feed Sponsored Ad',
    containerClass: 'block w-full max-w-[1200px] mx-auto',
    desktopFormat: 'fluid',
    mobileFormat: 'fluid',
  },
};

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
    if (!insEl) return;

    let cancelled = false;
    let retryTimer = null;
    let unfilledTimeout = null;

    const syncStatus = () => {
      if (cancelled || !insEl) return;
      const status = insEl.getAttribute('data-ad-status');
      if (status === 'filled') {
        if (unfilledTimeout) clearTimeout(unfilledTimeout);
        setAdStatus('filled');
      } else if (status === 'unfilled') {
        if (unfilledTimeout) clearTimeout(unfilledTimeout);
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

    // Wait for layout paint so AdSense always sees full desktop/mobile width (prevents availableWidth=0)
    let attempts = 0;
    const tryPushAd = () => {
      if (cancelled || !insEl || insEl.dataset.adLoaded) return;
      const width = insEl.offsetWidth || insEl.parentElement?.offsetWidth || 0;
      if (width < 120) {
        if (attempts < 15) {
          attempts += 1;
          retryTimer = setTimeout(tryPushAd, 200);
        } else {
          setAdStatus('unfilled');
        }
        return;
      }
      try {
        insEl.dataset.adLoaded = 'true';
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        syncStatus();
        // If no ad fills promptly (e.g. blocked or no inventory), hide immediately
        unfilledTimeout = setTimeout(() => {
          if (!cancelled && insEl.getAttribute('data-ad-status') !== 'filled') {
            setAdStatus('unfilled');
          }
        }, 2500);
      } catch (_) {
        delete insEl.dataset.adLoaded;
        setAdStatus('unfilled');
      }
    };

    const rafId = window.requestAnimationFrame(() => {
      retryTimer = setTimeout(tryPushAd, 60);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (retryTimer) clearTimeout(retryTimer);
      if (unfilledTimeout) clearTimeout(unfilledTimeout);
      if (observer) observer.disconnect();
    };
  }, [hasLiveAdSense, resolvedClient, effectiveSlot, variant]);

  // 1. Live Google AdSense unit:
  //    - Stays collapsed (0px height, zero blank gap) until data-ad-status="filled"
  //    - Unmounts immediately if unfilled or not placed
  if (hasLiveAdSense) {
    if (adStatus === 'unfilled') return null;
    const isFilled = adStatus === 'filled';
    return (
      <div
        className={
          isFilled
            ? `block w-full text-center ${className}`
            : 'block w-full max-h-0 overflow-hidden pointer-events-none m-0 p-0'
        }
      >
        {isFilled && (
          <span className="block text-[10px] font-mono uppercase tracking-widest text-neutral-400 mb-1 select-none">
            Advertisement
          </span>
        )}
        <div className={cfg.containerClass}>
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

