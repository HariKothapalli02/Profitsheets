import React, { useEffect, useState, Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import MobileBottomNav from './components/MobileBottomNav';
import KiteSettingsModal from './components/KiteSettingsModal';
import ScrollToTop from './components/ScrollToTop';
import ScrollManager from './components/ScrollManager';
import HeroText from './components/ui/hero-shutter-text';
import { ReceiptCheckout } from './components/ui/receipt-checkout';
import GoogleAdSlot from './components/GoogleAdSlot';
import { ADMIN_PORTAL_PATH } from './utils/adminRoute';

import HomePage from './pages/HomePage';
import OrdersPage from './pages/OrdersPage';
import AuthPage from './pages/AuthPage';
import ProfilePage from './pages/ProfilePage';
import DashboardPage from './pages/DashboardPage';
import PaperTradingPage from './pages/PaperTradingPage';
const CompanyPage = lazy(() => import('./pages/CompanyPage'));
const NewsPage = lazy(() => import('./pages/NewsPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

export default function App() {
  const location = useLocation();
  const isAuthRoute = location.pathname === '/login' || location.pathname === '/signup';
  const isAdminRoute = location.pathname.startsWith(ADMIN_PORTAL_PATH);
  const isStandaloneRoute = isAuthRoute || isAdminRoute;
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return typeof window !== 'undefined' && !window.sessionStorage.getItem('ps_intro_v2');
    } catch (_) {
      return false;
    }
  });
  const [orderReceipt, setOrderReceipt] = useState(null);

  useEffect(() => {
    const handleOrderReceipt = (e) => {
      if (e?.detail?.items?.length) {
        setOrderReceipt(e.detail);
      }
    };
    window.addEventListener('ps_order_receipt', handleOrderReceipt);
    return () => window.removeEventListener('ps_order_receipt', handleOrderReceipt);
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
    <div className="min-h-[100dvh] flex flex-col bg-[#fafafa] text-[#171717] font-sans antialiased">
      {showIntro && (
        <HeroText
          text="PROFITSHEETS"
          onComplete={() => {
            try { window.sessionStorage.setItem('ps_intro_v2', '1'); } catch (_) {}
            setShowIntro(false);
          }}
        />
      )}
      {orderReceipt && (
        <div
          className="fixed inset-0 z-[100] bg-[#081e30]/85 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setOrderReceipt(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[460px] flex justify-center">
            <ReceiptCheckout
              items={orderReceipt.items}
              storeName="PROFITSHEETS"
              orderNumber={orderReceipt.orderNumber}
              currency={orderReceipt.currency}
              locale={orderReceipt.locale}
              stampLabel={orderReceipt.stampLabel}
              successMessage={orderReceipt.successMessage}
              initialPaid={true}
              onClose={() => setOrderReceipt(null)}
            />
          </div>
        </div>
      )}
      {/* Global Scroll-to-Top Enforcer on all route changes */}
      <ScrollToTop />

      {/* Global Scroll Performance Manager: Reading Progress, Smooth Scroll-to-Top, and Intersection Observer */}
      <ScrollManager />

      {/* Top Header (hidden on fullscreen auth & admin routes) */}
      {!isStandaloneRoute && <Navbar />}

      {/* Main Viewport */}
      <main
        id="app-main-scroll"
        className={
          isStandaloneRoute
            ? 'flex-1 w-full'
            : 'flex-1 w-full max-w-[1720px] mx-auto px-0 sm:px-6 lg:px-8 xl:px-10 pt-[72px] md:pt-0 pb-24 sm:py-6'
        }
      >
        {!isStandaloneRoute && (
          <GoogleAdSlot
            variant="leaderboard"
            slotLabel="Top Banner Advertisement"
            className="py-2 sm:pb-4 px-3 sm:px-0"
          />
        )}
        <Suspense fallback={<div className="py-16 text-center text-sm text-neutral-400">Loading...</div>}>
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

          {/* Fallback to homepage */}
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        {!isStandaloneRoute && (
          <GoogleAdSlot
            variant="billboard"
            slotLabel="Bottom Page Advertisement"
            className="pt-5 pb-2 px-3 sm:px-0"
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
