import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import MobileBottomNav from './components/MobileBottomNav';
import KiteSettingsModal from './components/KiteSettingsModal';
import ScrollToTop from './components/ScrollToTop';
import ScrollManager from './components/ScrollManager';

import HomePage from './pages/HomePage';
import CompanyPage from './pages/CompanyPage';
import OrdersPage from './pages/OrdersPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ProfilePage from './pages/ProfilePage';
import HistoryPage from './pages/HistoryPage';
import WatchlistPage from './pages/WatchlistPage';
import AboutPage from './pages/AboutPage';
import SupportPage from './pages/SupportPage';
import HoldingsPage from './pages/HoldingsPage';
import AdminPage from './pages/AdminPage';

export default function App() {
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
    <div className="min-h-screen flex flex-col bg-[#fafafa] text-[#171717] font-sans antialiased">
      {/* Global Scroll-to-Top Enforcer on all route changes */}
      <ScrollToTop />

      {/* Global Scroll Performance Manager: Reading Progress, Smooth Scroll-to-Top, and Intersection Observer */}
      <ScrollManager />

      {/* Authentic Screener.in Top Header */}
      <Navbar />

      {/* Main Screener Viewport - Expanded container for full screen utilization without awkward side gaps */}
      <main className="flex-1 w-full max-w-[1720px] mx-auto px-2.5 sm:px-6 lg:px-8 xl:px-10 py-2.5 sm:py-5">
        <Routes>
          {/* 1. Root Homepage */}
          <Route path="/" element={<HomePage />} />
          <Route path="/markets" element={<Navigate to="/" replace />} />

          {/* 2. Dedicated Separate Authentication Pages (Not Popups) */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          {/* 3. User Account & Virtual Demo Cash Management */}
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/history" element={<Navigate to="/orders" replace />} />
          <Route path="/watchlist" element={<WatchlistPage />} />
          <Route path="/holdings" element={<HoldingsPage />} />
          <Route path="/admin" element={<AdminPage />} />

          {/* 4. Screener Company Report with Live Ticks & Buy/Sell Terminal */}
          <Route path="/company/:symbol" element={<CompanyPage />} />

          {/* 5. Trade Orders & Journal */}
          <Route path="/orders" element={<OrdersPage />} />

          {/* 6. Static Institutional Pages */}
          <Route path="/about" element={<AboutPage />} />
          <Route path="/support" element={<SupportPage />} />

          {/* Fallback to homepage */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Screener.in Clean Minimalist Footer */}
      <Footer />

      {/* Persistent Mobile Bottom Navigation Bar (Docked on Mobile View) */}
      <MobileBottomNav />

      {/* Modals for Zerodha Kite Config */}
      <KiteSettingsModal />
    </div>
  );
}
