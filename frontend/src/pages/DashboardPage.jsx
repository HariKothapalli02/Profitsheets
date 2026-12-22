import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  Briefcase,
  ReceiptText,
  Bookmark,
  LayoutGrid,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import HoldingsSection from '../components/HoldingsSection';
import OrdersPage from './OrdersPage';
import WatchlistPage from './WatchlistPage';
import GoogleAdSlot from '../components/GoogleAdSlot';
import { getStoredWatchlist } from '../utils/watchlist';

const TABS = [
  { id: 'all', label: 'All Panels', icon: LayoutGrid },
  { id: 'holdings', label: 'Real Holdings', icon: Briefcase },
  { id: 'orders', label: 'Order History', icon: ReceiptText },
  { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
];

export default function DashboardPage({ defaultTab = 'all' }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, token, loading: authLoading } = useAuth();

  const paramTab = searchParams.get('tab');
  const initialTab = TABS.some((t) => t.id === paramTab) ? paramTab : defaultTab;
  const [activeTab, setActiveTab] = useState(initialTab);

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [watchlistCount, setWatchlistCount] = useState(0);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t && TABS.some((tab) => tab.id === t)) {
      setActiveTab(t);
    } else {
      setActiveTab(defaultTab);
    }
  }, [searchParams, defaultTab]);

  useEffect(() => {
    const syncWatchlist = () => {
      setWatchlistCount(getStoredWatchlist(user?.id).length);
    };
    syncWatchlist();
    window.addEventListener('watchlist_updated', syncWatchlist);
    return () => window.removeEventListener('watchlist_updated', syncWatchlist);
  }, [user?.id]);

  const fetchOrders = useCallback(async () => {
    if (!token && !user) {
      setOrdersLoading(false);
      return;
    }
    setOrdersLoading(true);
    try {
      const res = await axios.get(
        '/api/user/orders',
        token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
      );
      setOrders(res.data?.orders || []);
    } catch (_) {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [user, token]);

  useEffect(() => {
    if (token || !authLoading) {
      fetchOrders();
    }
  }, [fetchOrders, token, authLoading]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchParams(tabId === 'all' ? {} : { tab: tabId }, { replace: true });
  };

  if (authLoading) {
    return (
      <div className="w-full max-w-[1720px] mx-auto py-20 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#00b386] animate-spin" />
        <span className="text-xs font-mono text-slate-400">Loading Trading Dashboard...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/80 p-10 sm:p-12 text-center max-w-lg mx-auto shadow-sm space-y-4 my-8">
        <div className="w-14 h-14 rounded-2xl bg-[#009973]/10 text-[#009973] flex items-center justify-center mx-auto">
          <Briefcase className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Real Trading Dashboard</h1>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
          Sign in to view your real Zerodha Kite holdings, order history, and saved watchlist.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/login?redirect=%2Fdashboard"
            className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-full transition-all"
          >
            Sign In
          </Link>
          <Link
            to="/signup?redirect=%2Fdashboard"
            className="px-6 py-2.5 bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold rounded-full transition-all"
          >
            Create Free Account
          </Link>
        </div>
      </div>
    );
  }

  const realOrdersCount = orders.filter((o) => {
    const isVirt = Boolean(
      o.isDemo ||
      (o.broker && (o.broker.toLowerCase().includes('demo') || o.broker.toLowerCase().includes('virtual')))
    );
    return !isVirt;
  }).length;

  const showHoldings = activeTab === 'all' || activeTab === 'holdings';
  const showOrders = activeTab === 'all' || activeTab === 'orders';
  const showWatchlist = activeTab === 'all' || activeTab === 'watchlist';

  return (
    <div className="w-full max-w-[1720px] mx-auto space-y-3 pb-6 font-sans">
      {/* Header */}
      <div className="bg-white sm:rounded-2xl border-b sm:border border-black/[0.08] px-4 py-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>ACTUAL TRADING · ZERODHA KITE PORTFOLIO</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Trading Dashboard
          </h1>
          <p className="text-xs text-slate-500">
            Real trade holdings, Zerodha Kite order history, and your stock watchlist.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/paper-trading"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-colors"
          >
            <span>Paper Trading</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#009973] hover:bg-[#007f5f] text-white text-xs font-bold transition-colors"
          >
            <span>Explore Stocks</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-3 sm:px-0">
        <div className="inline-flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-black/[0.08] shadow-2xs">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            const badge =
              t.id === 'orders'
                ? realOrdersCount
                : t.id === 'watchlist'
                ? watchlistCount
                : null;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabChange(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
                {badge !== null && badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <GoogleAdSlot variant="billboard" adSlot="6766553086" slotLabel="Dashboard Top Sponsor" className="px-3 sm:px-0" />

      {/* 1. REAL TRADES HOLDINGS */}
      {showHoldings && (
        <HoldingsSection orders={orders} ordersLoading={ordersLoading} realOnlyLocked />
      )}

      <GoogleAdSlot variant="rectangle" adSlot="7506474019" slotLabel="Portfolio Mid Sponsor" />

      {/* 2. REAL ORDER HISTORY */}
      {showOrders && (
        <OrdersPage onGoToMarkets={() => navigate('/')} modeLock="REAL" />
      )}

      <GoogleAdSlot variant="rectangle" adSlot="6303077718" slotLabel="Orders Desk Sponsor" />

      {/* 3. WATCHLIST */}
      {showWatchlist && <WatchlistPage />}

      <GoogleAdSlot variant="billboard" adSlot="2451942518" slotLabel="Dashboard Sponsor" />
      <GoogleAdSlot variant="leaderboard" adSlot="4598923859" slotLabel="Dashboard Bottom Sponsor" />
    </div>
  );
}

