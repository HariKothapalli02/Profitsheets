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
    containerClass: 'w-full max-w-full sm:max-w-[728px] min-h-[50px] sm:min-h-[90px]',
    adFormat: 'auto',
  },
  billboard: {
    label: 'Billboard Ad',
    containerClass: 'w-full max-w-full sm:max-w-[970px] min-h-[90px]',
    adFormat: 'auto',
  },
  rectangle: {
    label: 'Medium Rectangle Ad',
    containerClass: 'w-full max-w-[336px] min-h-[250px]',
    adFormat: 'auto',
  },
  'large-rectangle': {
    label: 'Large Rectangle Ad',
    containerClass: 'w-full max-w-[336px] min-h-[250px] sm:min-h-[280px]',
    adFormat: 'auto',
  },
  multiplex: {
    label: 'Recommended Sponsored Grid',
    containerClass: 'w-full max-w-full min-h-[250px]',
    adFormat: 'autorelaxed',
  },
  native: {
    label: 'In-Feed Sponsored Ad',
    containerClass: 'w-full max-w-full sm:max-w-[970px] min-h-[90px]',
    adFormat: 'fluid',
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
  adClient = '',
  imageSrc = '',
  href = '',
  slotLabel = '',
  className = '',
}) {
  const insRef = useRef(null);
  const [unfilled, setUnfilled] = React.useState(false);
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.leaderboard;
  const resolvedClient = adClient || import.meta.env.VITE_ADSENSE_CLIENT || 'ca-pub-4276578180024665';
  const hasLiveAdSense = Boolean(
    resolvedClient &&
    !resolvedClient.includes('XXXX') &&
    adSlot &&
    !String(adSlot).includes('XXXX')
  );

  useEffect(() => {
    if (!hasLiveAdSense) return;
    setUnfilled(false);
    ensureAdSenseScript(resolvedClient);
    const insEl = insRef.current;
    if (!insEl) return;

    const triggerAdPush = () => {
      try {
        if (typeof window !== 'undefined' && !insEl.dataset.adLoaded) {
          insEl.dataset.adLoaded = 'true';
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        }
      } catch (_) {
        setUnfilled(true);
      }
    };

    const statusObserver =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            if (insEl.getAttribute('data-ad-status') === 'unfilled') {
              setUnfilled(true);
            }
          })
        : null;
    if (statusObserver) {
      statusObserver.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });
    }

    // Load ad as soon as it nears the viewport (250px) to maximize viewability & fill rate without blocking initial render
    let viewObserver = null;
    if (typeof IntersectionObserver !== 'undefined') {
      viewObserver = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            triggerAdPush();
            viewObserver?.disconnect();
          }
        },
        { rootMargin: '250px 0px' }
      );
      viewObserver.observe(insEl);
    } else {
      triggerAdPush();
    }

    return () => {
      if (statusObserver) statusObserver.disconnect();
      if (viewObserver) viewObserver.disconnect();
    };
  }, [hasLiveAdSense, resolvedClient, adSlot, variant]);

  // 1. Live Google AdSense unit
  if (hasLiveAdSense) {
    if (unfilled) return null;
    return (
      <div className={`w-full flex flex-col items-center justify-center ${className}`}>
        <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-400 mb-1 select-none">
          Advertisement
        </span>
        <div className={`${cfg.containerClass} mx-auto flex items-center justify-center rounded-xl`}>
          <ins
            key={`${resolvedClient}-${adSlot}-${variant}`}
            ref={insRef}
            className="adsbygoogle block w-full"
            style={{ display: 'block', width: '100%' }}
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

  // 3. No placeholder banner when no live adSlot or custom image is configured
  return null;
}

