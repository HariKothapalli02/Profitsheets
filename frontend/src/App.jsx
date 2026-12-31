import React, { useEffect, useState, Suspense, lazy } from 'react';
import { createPortal } from 'react-dom';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import MobileBottomNav from './components/MobileBottomNav';
import KiteSettingsModal from './components/KiteSettingsModal';
import ScrollToTop from './components/ScrollToTop';
import ScrollManager from './components/ScrollManager';
import HeroText from './components/ui/hero-shutter-text';
import { CheckCircle2, X } from 'lucide-react';
import GoogleAdSlot from './components/GoogleAdSlot';
import { ADMIN_PORTAL_PATH } from './utils/adminRoute';
import ErrorBoundary from './components/ErrorBoundary';
import CosmicNotFound from './components/ui/cosmic-404';
import { RoutePageSkeleton } from './components/LoadingAnimations';
import { prefetchCommonEndpoints } from './utils/apiCache';

import HomePage from './pages/HomePage';
const AuthPage = lazy(() => import('./pages/AuthPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const PaperTradingPage = lazy(() => import('./pages/PaperTradingPage'));
const CompanyPage = lazy(() => import('./pages/CompanyPage'));
const NewsPage = lazy(() => import('./pages/NewsPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

const INTRO_SESSION_KEY = 'ps_intro_seen_at';
const INTRO_TTL_MS = 30 * 60 * 1000; // Re-show on every new tab/visit, or after 30 mins in the same tab

function shouldShowEntryIntro(isStandalone) {
  if (isStandalone || typeof window === 'undefined') return false;
  try {
    // sessionStorage is per-tab, so every new tab / fresh website open plays the animated intro
    const raw = window.sessionStorage.getItem(INTRO_SESSION_KEY);
    if (!raw) return true;
    const seenAt = Number(raw);
    if (!Number.isFinite(seenAt)) return true;
    return Date.now() - seenAt > INTRO_TTL_MS;
  } catch {
    return false;
  }
}

export default function App() {
  const location = useLocation();
  const isAuthRoute = location.pathname === '/login' || location.pathname === '/signup';
  const isAdminRoute = location.pathname.startsWith(ADMIN_PORTAL_PATH);
  const isStandaloneRoute = isAuthRoute || isAdminRoute;
  const [showIntro, setShowIntro] = useState(() => shouldShowEntryIntro(isStandaloneRoute));
  const [orderReceipt, setOrderReceipt] = useState(null);

  useEffect(() => {
    if (showIntro && !isStandaloneRoute) {
      try {
        window.sessionStorage.setItem(INTRO_SESSION_KEY, String(Date.now()));
      } catch {
        // ignore storage restrictions
      }
    }
  }, [showIntro, isStandaloneRoute]);

  useEffect(() => {
    const warm = () => {
      prefetchCommonEndpoints();
      if (typeof navigator !== 'undefined' && navigator.connection?.saveData) return;
      import('./pages/CompanyPage').catch(() => {});
      import('./pages/PaperTradingPage').catch(() => {});
      import('./pages/NewsPage').catch(() => {});
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warm, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(warm, 400);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    let dismissTimer = null;
    const handleOrderReceipt = (e) => {
      if (e?.detail?.items?.length || e?.detail?.successMessage) {
        setOrderReceipt(e.detail);
        if (dismissTimer) window.clearTimeout(dismissTimer);
        dismissTimer = window.setTimeout(() => {
          setOrderReceipt(null);
        }, 4200);
      }
    };
    window.addEventListener('ps_order_receipt', handleOrderReceipt);
    return () => {
      window.removeEventListener('ps_order_receipt', handleOrderReceipt);
      if (dismissTimer) window.clearTimeout(dismissTimer);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const key = (e.key || '').toUpperCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      // Block DevTools shortcuts (F12, Ctrl/Cmd+Shift+I/J/C, Cmd+Opt+I/J/C, Ctrl/Cmd+U)
      if (
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && ['I', 'J', 'C', 'K'].includes(key)) ||
        (e.metaKey && e.altKey && ['I', 'J', 'C'].includes(key)) ||
        (ctrlOrMeta && key === 'U')
      ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Block browser zoom keyboard shortcuts (Ctrl/Cmd + +/-/=/0)
      if (ctrlOrMeta && ['+', '-', '=', '_', '0'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    const handleWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };

    const handleGesture = (e) => {
      e.preventDefault();
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    document.addEventListener('gesturestart', handleGesture, { passive: false });
    document.addEventListener('gesturechange', handleGesture, { passive: false });
    document.addEventListener('gestureend', handleGesture, { passive: false });
    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('wheel', handleWheel, { capture: true });
      document.removeEventListener('gesturestart', handleGesture);
      document.removeEventListener('gesturechange', handleGesture);
      document.removeEventListener('gestureend', handleGesture);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  return (
    <div className="ps-app-shell min-h-[100dvh] flex flex-col bg-[#f4f8f6] text-[#142d36] font-sans antialiased">
      {showIntro && !isStandaloneRoute && (
        <HeroText
          text="PROFITSHEETS"
          onComplete={() => {
            setShowIntro(false);
          }}
        />
      )}
      {orderReceipt && typeof document !== 'undefined' && createPortal(
        (() => {
          const item = orderReceipt.items?.[0];
          const headline = item
            ? `${item.name}${item.quantity ? ` × ${item.quantity}` : ''}`
            : (orderReceipt.successMessage || 'Order Executed');
          const badge = orderReceipt.stampLabel || 'EXECUTED';
          const subtitle = item?.description || orderReceipt.successMessage || '';
          return (
            <div
              role="status"
              aria-live="polite"
              className="fixed top-[74px] left-1/2 -translate-x-1/2 z-[10050] w-[calc(100%-24px)] max-w-[440px] pointer-events-auto"
            >
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white/95 backdrop-blur-md border border-[#b6dccb] shadow-[0_10px_28px_-10px_rgba(20,45,54,0.2)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-[#dff5eb] text-[#008261] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-[13px] font-bold text-[#142d36] truncate">
                        {headline}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-[#009973] text-white text-[9.5px] font-mono font-bold uppercase tracking-wider shrink-0">
                        {badge}
                      </span>
                    </div>
                    {subtitle && (
                      <p className="text-[11px] text-[#567079] truncate mt-0.5">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOrderReceipt(null)}
                  aria-label="Dismiss notification"
                  className="p-1 rounded-lg text-[#567079] hover:text-[#142d36] hover:bg-[#edf5f1] transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })(),
        document.body
      )}
      {/* Global Scroll-to-Top Enforcer on all route changes */}
      <ScrollToTop />

      {/* Global Scroll Performance Manager: Reading Progress, Smooth Scroll-to-Top, and Intersection Observer */}
      <ScrollManager />

      {/* Top Header (hidden on fullscreen auth & admin routes) */}
      {!isStandaloneRoute && <Navbar />}

      {/* Main Viewport — dynamic screen-proportional left & right gutters */}
      <main
        id="app-main-scroll"
        className={
          isStandaloneRoute
            ? 'ps-standalone-main flex-1 w-full'
            : 'flex-1 w-full max-w-[1800px] mx-auto px-[clamp(12px,4.5vw,96px)] pt-[56px] md:pt-2 pb-3 md:pb-6'
        }
      >
        {!isStandaloneRoute && (
          <GoogleAdSlot
            key={`top-ad-${location.pathname}`}
            variant="leaderboard"
            adSlot="4598923859"
            slotLabel="Top Banner Advertisement"
            className="py-1 sm:pb-2"
          />
        )}
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<RoutePageSkeleton />}>
            <div className={isStandaloneRoute ? '' : 'ps-route-transition'}>
            <Routes>
          {/* 1. Root Homepage */}
          <Route path="/" element={<HomePage />} />
          <Route path="/markets" element={<Navigate to="/" replace />} />

          {/* 2. Unified Sliding Authentication Page */}
          <Route path="/login" element={<AuthPage />} />
          <Route path="/signup" element={<AuthPage />} />

          {/* 3. User Account, Real Trades Dashboard & Paper Trading */}
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/dashboard" element={<DashboardPage defaultTab="all" />} />
          <Route path="/paper-trading" element={<PaperTradingPage />} />
          <Route path="/history" element={<DashboardPage defaultTab="orders" />} />
          <Route path="/watchlist" element={<DashboardPage defaultTab="watchlist" />} />
          <Route path="/holdings" element={<DashboardPage defaultTab="holdings" />} />
          <Route path={`${ADMIN_PORTAL_PATH}/*`} element={<AdminPage />} />

          {/* 4. Screener Company Report with Live Ticks & Buy/Sell Terminal */}
          <Route path="/company/:symbol" element={<CompanyPage />} />

          {/* 5. Trade Orders & News */}
          <Route path="/orders" element={<DashboardPage defaultTab="orders" />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:id" element={<NewsPage />} />

          {/* 6. Static Institutional Pages */}
          <Route path="/about" element={<AboutPage />} />
          <Route path="/support" element={<SupportPage />} />

          {/* 404 Cosmic Not Found Page */}
          <Route path="*" element={<CosmicNotFound />} />
          </Routes>
            </div>
          </Suspense>
        </ErrorBoundary>
        {!isStandaloneRoute && (
          <GoogleAdSlot
            key={`bot-ad-${location.pathname}`}
            variant="multiplex"
            adSlot="3210010513"
            slotLabel="Bottom Page Advertisement"
            className="pt-3 pb-1"
          />
        )}
      </main>

      {/* Footer & Mobile Dock (hidden on fullscreen auth & admin routes) */}
      {!isStandaloneRoute && <Footer />}
      {!isStandaloneRoute && <MobileBottomNav />}

      {/* Modals for Zerodha Kite Config */}
      <KiteSettingsModal />
    </div>
  );
}
