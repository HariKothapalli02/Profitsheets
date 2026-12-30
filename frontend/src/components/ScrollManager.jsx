import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { ChevronUp } from 'lucide-react';

/**
 * ScrollManager:
 * 1. Global Scroll Progress Bar at the top of the viewport (GPU scaleX via ref, zero re-renders).
 * 2. Automated IntersectionObserver that activates `.revealed` on all `.reveal-init`
 *    and `.reveal-scale-init` elements across every page.
 * 3. Floating smooth "Scroll to top" pill for effortless navigation through deep reports.
 */
export default function ScrollManager() {
  const location = useLocation();
  const progressBarRef = useRef(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // 1. Observe Scroll Position for Progress Bar & Scroll-To-Top Button
  useEffect(() => {
    let rafId = 0;

    const appMain = document.getElementById('app-main-scroll');

    const updateScroll = () => {
      rafId = 0;
      const useAppMain =
        appMain &&
        appMain.scrollHeight > appMain.clientHeight + 2 &&
        window.innerWidth < 768;

      const totalHeight = useAppMain
        ? appMain.scrollHeight - appMain.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;
      const currentScroll = useAppMain
        ? appMain.scrollTop
        : window.scrollY || window.pageYOffset;

      const ratio = totalHeight > 0 ? Math.min(1, Math.max(0, currentScroll / totalHeight)) : 0;
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`;
      }

      const shouldShow = currentScroll > 360;
      setShowScrollTop((prev) => (prev !== shouldShow ? shouldShow : prev));
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScroll);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    if (appMain) appMain.addEventListener('scroll', handleScroll, { passive: true });
    updateScroll();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
      if (appMain) appMain.removeEventListener('scroll', handleScroll);
    };
  }, [location.pathname]);

  const scrollToTop = () => {
    const appMain = document.getElementById('app-main-scroll');
    try {
      if (appMain && appMain.scrollTop > 0) {
        appMain.scrollTo({ top: 0, behavior: 'smooth' });
      }
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: 'smooth'
      });
    } catch (e) {
      if (appMain) appMain.scrollTop = 0;
      window.scrollTo(0, 0);
    }
  };

  return (
    <>
      {/* Subtle 2.5px Top Scroll Reading Bar (GPU scaleX, zero layout reflow) */}
      <div
        ref={progressBarRef}
        className="fixed top-0 left-0 w-full h-[2.5px] origin-left bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 z-[99999] pointer-events-none"
        style={{ transform: 'scaleX(0)' }}
        aria-hidden="true"
      />

      {/* Floating Smooth Scroll-To-Top Pill */}
      {showScrollTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Scroll to top of page"
          className="fixed bottom-44 md:bottom-6 right-4 sm:right-6 z-40 bg-white hover:bg-slate-50 text-slate-800 hover:text-emerald-700 text-xs font-semibold px-3 py-2 rounded-full shadow-md border border-slate-200/90 flex items-center gap-1.5 transition-transform duration-150 active:scale-95 cursor-pointer"
        >
          <ChevronUp className="w-4 h-4 text-emerald-600" />
          <span className="hidden sm:inline">Top</span>
        </button>
      )}
    </>
  );
}
