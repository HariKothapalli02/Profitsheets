import React, { useEffect, useRef, useState } from 'react';

const PEEPS = [
  '381d6479-f5b5-49ca-82f3-474c87c62996',
  '9df39fca-20db-4273-bf7e-488d04a13321',
  '3c8ee64a-67b3-4a2c-84d5-c665c725e7c5',
  '3ccafa92-f479-4885-a6fb-0af92993b7f6',
  '735686b6-9bd5-4ab1-9fe6-59c50b5e2eb0',
  '3f775475-8920-4f55-b7c1-16bf192a0b1f',
  'b56ceaf5-7fb3-40a2-bb1a-d41c547c11ca',
  '4bd0452d-b321-4488-b57a-0c52dc73ceb1',
  '5d3553c5-a46f-4238-bcb5-02ff60b0f907',
  '6669baf9-e6d8-476b-abd4-e3d52517aee8',
  '2a2fffcb-9e4e-4610-a2ec-c2c334e29001',
  '742a5c0b-c77f-4ab3-96eb-dbca387f5ff8',
  'da0b3073-d6fd-46d2-a1f6-747fbfedf2b1',
  'd9738cd5-9685-47c4-9eab-e004c4d83776',
  '706557e0-8408-4b07-bcab-2968cf4c493e',
].map((id) => `https://floo.design/api/a/${id}.svg`);

/**
 * Smooth GPU-composited roaming people crowd background for the Hero section.
 * Automatically pauses when scrolled out of viewport or when tab is hidden.
 */
export default function HeroRoamingCrowd({ className = '' }) {
  const crowdRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(media.matches);
    const updateMotion = () => setReducedMotion(media.matches);
    media.addEventListener('change', updateMotion);
    return () => media.removeEventListener('change', updateMotion);
  }, []);

  useEffect(() => {
    const crowd = crowdRef.current;
    if (!crowd) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    const count = isMobile ? 8 : 14;
    const people = [];
    let mx = 0;
    let tx = 0;
    let last = performance.now();
    let frame = 0;
    let isVisible = true;

    const place = (person, anywhere = false) => {
      // Depth 0 (slightly further back, reaching just above search bar) -> 1 (foreground at bottom)
      const depth = Math.random();
      person.depth = depth;
      const baseScale = isMobile ? 0.68 : 0.92;
      const width = (82 + depth * 32) * baseScale;
      const height = width * 1.35;
      const bottomOffset = Math.round((1 - depth) * (isMobile ? 26 : 42));

      person.dir = Math.random() < 0.5 ? 1 : -1;
      person.speed = 92 / (10 + Math.random() * 24);
      person.x = anywhere
        ? -4 + Math.random() * 108
        : person.dir > 0
        ? -6
        : 106;

      person.wrapper.style.bottom = `${bottomOffset}px`;
      person.wrapper.style.width = `${width.toFixed(1)}px`;
      person.wrapper.style.height = `${height.toFixed(1)}px`;
      person.wrapper.style.zIndex = String(Math.floor(10 + depth * 40));

      person.image.style.visibility = 'hidden';
      person.image.src = PEEPS[Math.floor(Math.random() * PEEPS.length)];
      person.image.style.transform = `scaleX(${person.dir})`;
      person.image.style.opacity = (0.45 + depth * 0.4).toFixed(2);
    };

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const wrapper = document.createElement('div');
      wrapper.className = 'absolute left-0 will-change-transform';

      const element = document.createElement('div');
      element.className = 'h-full w-full will-change-transform [backface-visibility:hidden]';

      const img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      img.decoding = 'async';
      img.loading = 'eager';
      img.className = 'block h-full w-full object-contain';
      img.onload = () => {
        img.style.visibility = 'visible';
      };
      img.onerror = () => {
        img.style.visibility = 'hidden';
      };

      element.appendChild(img);
      wrapper.appendChild(element);
      fragment.appendChild(wrapper);

      const person = { wrapper, element, image: img };
      place(person, true);
      people.push(person);
    }
    crowd.appendChild(fragment);

    const renderFrame = (dt) => {
      mx += (tx - mx) * 0.06;
      for (let i = 0; i < people.length; i++) {
        const person = people[i];
        if (!reducedMotion && dt > 0) {
          person.x += person.dir * person.speed * dt;
          if (person.x > 106 || person.x < -6) {
            place(person, false);
          }
        }
        person.element.style.transform = `translate3d(calc(-50% + ${person.x.toFixed(2)}vw), 0, 0)`;
        person.wrapper.style.transform = `translate3d(${(-mx * person.depth * 2.4).toFixed(2)}vw, 0, 0)`;
      }
    };

    // Initial static paint even if reducedMotion is enabled
    renderFrame(0);

    const handlePointerMove = (event) => {
      tx = event.clientX / window.innerWidth - 0.5;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const animate = (now) => {
      if (!isVisible || document.visibilityState !== 'visible') {
        frame = 0;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      renderFrame(dt);
      frame = window.requestAnimationFrame(animate);
    };

    const startLoop = () => {
      if (reducedMotion || frame || !isVisible || document.visibilityState !== 'visible') return;
      last = performance.now();
      frame = window.requestAnimationFrame(animate);
    };

    const stopLoop = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
              if (isVisible) startLoop();
              else stopLoop();
            },
            { threshold: 0.01 }
          )
        : null;
    if (io) io.observe(crowd);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') startLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    startLoop();

    return () => {
      stopLoop();
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', handlePointerMove);
      crowd.innerHTML = '';
    };
  }, [reducedMotion]);

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 bottom-0 h-[150px] sm:h-[195px] overflow-hidden select-none [contain:layout_style_paint] ${className}`}
      aria-hidden="true"
    >
      <div ref={crowdRef} className="relative w-full h-full opacity-60 sm:opacity-70" />
      {/* Soft bottom ground fade */}
      <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-[#fafafa] to-transparent" />
    </div>
  );
}

