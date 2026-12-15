import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { DonutChart, AreaTrendChart, RankedBarChart } from '../components/ui/AnalyticsCharts';
import {
  LayoutDashboard,
  Users,
  ReceiptText,
  SlidersHorizontal,
  Search,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  Database,
  Activity,
  ExternalLink,
  LogOut,
  RefreshCw,
  Wallet,
  Eye,
  EyeOff,
  Mail,
  KeyRound,
  Clock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEFAULT_HORIZON = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY'];
const DEFAULT_TRENDING = [
  { label: 'Reliance', sym: 'RELIANCE' },
  { label: 'TCS', sym: 'TCS' },
  { label: 'HDFC Bank', sym: 'HDFCBANK' },
  { label: 'Infosys', sym: 'INFY' },
  { label: 'Tata Motors', sym: 'TATAMOTORS' },
  { label: 'SBI', sym: 'SBIN' },
  { label: 'ICICI Bank', sym: 'ICICIBANK' },
  { label: 'Lalithaa', sym: 'LALITHAA' }
];

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'orders', label: 'Orders', icon: ReceiptText },
  { id: 'logs', label: 'OTP & Audit Logs', icon: KeyRound },
  { id: 'homepage', label: 'Homepage', icon: SlidersHorizontal }
];

export default function AdminPage() {
  const { user, loading: authLoading, adminLogin, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [feedback, setFeedback] = useState(null);
  const [orderMixMode, setOrderMixMode] = useState('status'); // 'status' | 'channel'

  // Dedicated Admin Login state
  const [adminIdentifier, setAdminIdentifier] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState('');
  const [adminLoginLoading, setAdminLoginLoading] = useState(false);

  // Overview state
  const [overview, setOverview] = useState(null);
  const [loadingOverview, setLoadingOverview] = useState(false);

  // Users state
  const [usersList, setUsersList] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [editingBalanceId, setEditingBalanceId] = useState(null);
  const [balanceInput, setBalanceInput] = useState('');

  // Orders state
  const [ordersList, setOrdersList] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');

  // OTP & Audit Logs state
  const [activeOtps, setActiveOtps] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logCategory, setLogCategory] = useState('ALL');
  const [logSearch, setLogSearch] = useState('');

  // Homepage Curation state
  const [horizonSymbols, setHorizonSymbols] = useState(DEFAULT_HORIZON);
  const [trendingChips, setTrendingChips] = useState(DEFAULT_TRENDING);
  const [savingHomepage, setSavingHomepage] = useState(false);
  const [horizonQuery, setHorizonQuery] = useState('');
  const [horizonResults, setHorizonResults] = useState([]);
  const [trendingQuery, setTrendingQuery] = useState('');
  const [trendingResults, setTrendingResults] = useState([]);
  const [customChipLabel, setCustomChipLabel] = useState('');
  const [customChipSym, setCustomChipSym] = useState('');

  const isAdmin = Boolean(user && (user.isAdmin || user.role === 'admin'));

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingOverview(true);
    try {
      const ovRes = await axios.get('/api/admin/overview');
      setOverview(ovRes.data);
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to load admin overview.' });
    } finally {
      setLoadingOverview(false);
    }
  }, [isAdmin]);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    try {
      const res = await axios.get('/api/admin/users');
      setUsersList(res.data?.users || []);
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to load users.' });
    } finally {
      setLoadingUsers(false);
    }
  }, [isAdmin]);

  const loadOrders = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingOrders(true);
    try {
      const res = await axios.get('/api/admin/orders');
      setOrdersList(res.data?.orders || []);
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to load orders.' });
    } finally {
      setLoadingOrders(false);
    }
  }, [isAdmin]);

  const loadHomepageConfig = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const hpRes = await axios.get('/api/config/homepage');
      if (Array.isArray(hpRes.data?.horizonSymbols)) setHorizonSymbols(hpRes.data.horizonSymbols);
      if (Array.isArray(hpRes.data?.trendingChips)) setTrendingChips(hpRes.data.trendingChips);
    } catch (_) {}
  }, [isAdmin]);

  const loadSecurityLogs = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingLogs(true);
    try {
      const [otpRes, auditRes] = await Promise.all([
        axios.get('/api/admin/otp-logs'),
        axios.get('/api/admin/audit-logs?category=ALL'),
      ]);
      setActiveOtps(otpRes.data?.activeOtps || []);
      setAuditLogs(auditRes.data?.logs || []);
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to load OTP & audit logs.' });
    } finally {
      setLoadingLogs(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    loadOverview();
    loadUsers();
    loadOrders();
    loadHomepageConfig();
    loadSecurityLogs();
  }, [isAdmin, loadOverview, loadUsers, loadOrders, loadHomepageConfig, loadSecurityLogs]);

  // Debounced search for Horizon cards
  useEffect(() => {
    if (!horizonQuery.trim() || horizonQuery.trim().length < 2) {
      setHorizonResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await axios.get(`/api/stocks/search?q=${encodeURIComponent(horizonQuery.trim())}`);
        setHorizonResults(res.data || []);
      } catch (_) {}
    }, 200);
    return () => clearTimeout(t);
  }, [horizonQuery]);

  // Debounced search for Trending chips
  useEffect(() => {
    const q = (trendingQuery || customChipLabel).trim();
    if (!q || q.length < 2) {
      setTrendingResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await axios.get(`/api/stocks/search?q=${encodeURIComponent(q)}`);
        setTrendingResults(res.data || []);
      } catch (_) {}
    }, 200);
    return () => clearTimeout(t);
  }, [trendingQuery, customChipLabel]);

  const moveItem = (list, setList, index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const copy = [...list];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setList(copy);
  };

  const addHorizonSymbol = (sym) => {
    const clean = (sym || '').trim().toUpperCase();
    if (!clean || horizonSymbols.includes(clean)) return;
    setHorizonSymbols((prev) => [...prev, clean].slice(0, 12));
    setHorizonQuery('');
    setHorizonResults([]);
  };

  const addTrendingChip = (sym, label) => {
    const cleanSym = (sym || '').trim().toUpperCase();
    const cleanLabel = (label || cleanSym).trim();
    if (!cleanSym || trendingChips.some((c) => c.sym === cleanSym)) return;
    setTrendingChips((prev) => [...prev, { sym: cleanSym, label: cleanLabel }].slice(0, 16));
    setTrendingQuery('');
    setTrendingResults([]);
    setCustomChipLabel('');
    setCustomChipSym('');
  };

  const handleSaveHomepage = async () => {
    setSavingHomepage(true);
    setFeedback(null);
    try {
      const res = await axios.post('/api/config/homepage', { horizonSymbols, trendingChips });
      setHorizonSymbols(res.data.horizonSymbols);
      setTrendingChips(res.data.trendingChips);
      setFeedback({ type: 'success', msg: 'Homepage stock cards & trending chips published!' });
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to save homepage configuration.' });
    } finally {
      setSavingHomepage(false);
    }
  };

  const handleResetBalance = async (targetUserId, amount) => {
    setFeedback(null);
    try {
      await axios.patch(`/api/admin/users/${targetUserId}/balance`, { walletBalance: Number(amount) });
      setEditingBalanceId(null);
      setBalanceInput('');
      setFeedback({ type: 'success', msg: `Updated virtual cash balance to ₹${Number(amount).toLocaleString('en-IN')}` });
      loadUsers();
      loadOverview();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to update balance.' });
    }
  };

  const handleToggleRole = async (u) => {
    const nextRole = u.isAdmin || u.role === 'admin' ? 'user' : 'admin';
    setFeedback(null);
    try {
      await axios.patch(`/api/admin/users/${u.id}/role`, { role: nextRole });
      setFeedback({ type: 'success', msg: `${u.name} is now ${nextRole.toUpperCase()}.` });
      loadUsers();
      loadOverview();
      loadSecurityLogs();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to update user role.' });
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete user "${u.name}" (${u.email})? This cannot be undone.`)) return;
    setFeedback(null);
    try {
      await axios.delete(`/api/admin/users/${u.id}`);
      setFeedback({ type: 'success', msg: `Deleted account ${u.email}.` });
      loadUsers();
      loadOverview();
      loadSecurityLogs();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to delete user.' });
    }
  };

  const handleAdminOrderStatus = async (orderId, nextStatus) => {
    setFeedback(null);
    try {
      await axios.patch(`/api/admin/orders/${orderId}/status`, { status: nextStatus });
      setFeedback({ type: 'success', msg: `Order ${orderId} marked ${nextStatus}.` });
      loadOrders();
      loadOverview();
      loadSecurityLogs();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to update order status.' });
    }
  };

  const handleRevokeOtp = async (otpKey) => {
    setFeedback(null);
    try {
      await axios.delete(`/api/admin/otps/${encodeURIComponent(otpKey)}`);
      setFeedback({ type: 'success', msg: `Revoked active OTP (${otpKey}).` });
      loadSecurityLogs();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to revoke OTP.' });
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setAdminLoginError('');
    setAdminLoginLoading(true);
    try {
      await adminLogin(adminIdentifier.trim(), adminPassword);
      setAdminPassword('');
    } catch (err) {
      setAdminLoginError(err.response?.data?.error || err.message || 'Administrator authentication failed.');
    } finally {
      setAdminLoginLoading(false);
    }
  };

  const volumeTrendData = useMemo(() => {
    const byDay = new Map();
    ordersList.forEach((o) => {
      const dt = o.timestamp ? new Date(o.timestamp) : null;
      if (!dt || Number.isNaN(dt.getTime())) return;
      const key = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const prev = byDay.get(key) || { key, label, value: 0, count: 0 };
      prev.value += Number(o.total || 0);
      prev.count += 1;
      byDay.set(key, prev);
    });
    return Array.from(byDay.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-12);
  }, [ordersList]);

  const orderStatusData = useMemo(() => {
    const counts = { COMPLETE: 0, PENDING: 0, CANCELLED: 0, REJECTED: 0 };
    ordersList.forEach((o) => {
      const st = String(o.status || '').toUpperCase();
      if (st === 'COMPLETE' || st === 'EXECUTED') counts.COMPLETE += 1;
      else if (st === 'PENDING' || st === 'OPEN') counts.PENDING += 1;
      else if (st === 'CANCELLED') counts.CANCELLED += 1;
      else if (st === 'REJECTED') counts.REJECTED += 1;
    });
    return [
      { label: 'Executed', value: counts.COMPLETE, color: '#009973' },
      { label: 'Pending', value: counts.PENDING, color: '#f59e0b' },
      { label: 'Cancelled', value: counts.CANCELLED, color: '#64748b' },
      { label: 'Rejected', value: counts.REJECTED, color: '#e11d48' },
    ];
  }, [ordersList]);

  const orderChannelData = useMemo(
    () => [
      { label: 'Virtual Demo', value: overview?.stats?.demoOrders ?? 0, color: '#6366f1' },
      { label: 'Zerodha Kite', value: overview?.stats?.realOrders ?? 0, color: '#009973' },
    ],
    [overview]
  );

  const topSymbolsData = useMemo(() => {
    const bySym = new Map();
    ordersList.forEach((o) => {
      const sym = String(o.symbol || '').toUpperCase();
      if (!sym) return;
      const prev = bySym.get(sym) || { label: sym, value: 0, count: 0 };
      prev.value += Number(o.total || 0);
      prev.count += 1;
      bySym.set(sym, prev);
    });
    return Array.from(bySym.values())
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
      .map((item) => ({
        label: item.label,
        sublabel: `${item.count} order${item.count === 1 ? '' : 's'}`,
        value: item.value,
      }));
  }, [ordersList]);

  const topAccountsData = useMemo(
    () =>
      [...usersList]
        .sort((a, b) => Number(b.walletBalance ?? 500000) - Number(a.walletBalance ?? 500000))
        .slice(0, 6)
        .map((u) => ({
          label: u.name || u.email,
          sublabel: u.isAdmin ? 'Admin' : 'Trader',
          value: Number(u.walletBalance ?? 500000),
          color: u.isAdmin ? '#6366f1' : '#009973',
        })),
    [usersList]
  );

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center space-y-3 text-slate-300">
        <div className="w-8 h-8 rounded-full border-2 border-slate-700 border-t-emerald-400 animate-spin" />
        <span className="text-xs font-mono">Loading Admin Console...</span>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden font-sans">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.12),_transparent_55%)] pointer-events-none" />
        <div className="relative bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-slate-800 p-7 sm:p-9 max-w-md w-full shadow-2xl space-y-6">
          <div className="text-center space-y-2.5">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-400 font-semibold">
              Restricted Portal
            </div>
            <h1 className="font-display text-2xl font-bold text-white tracking-tight">
              ProfitSheets Admin Login
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Dedicated administrator authentication. Standard user accounts and the public login page cannot access this console.
            </p>
          </div>

          {user && !isAdmin && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <div>
                Signed in as <strong className="text-white">{user.email}</strong> (standard account). Enter administrator credentials below to switch session.
              </div>
            </div>
          )}

          {adminLoginError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{adminLoginError}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Admin Email or Mobile
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={adminIdentifier}
                  onChange={(e) => setAdminIdentifier(e.target.value)}
                  placeholder="admin@profitsheets.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-700/80 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 rounded-xl text-sm text-white placeholder:text-slate-600 outline-none transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Administrator Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showAdminPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-950/80 border border-slate-700/80 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 rounded-xl text-sm text-white placeholder:text-slate-600 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                  aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                >
                  {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={adminLoginLoading}
              className="w-full py-2.5 px-4 bg-[#009973] hover:bg-[#00b386] disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors shadow-lg shadow-emerald-950/40 cursor-pointer flex items-center justify-center gap-2"
            >
              {adminLoginLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying Admin Session...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Sign In to Admin Console</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <Link
              to="/"
              className="text-slate-400 hover:text-white font-medium transition-colors inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Back to Live Site</span>
            </Link>
            <span className="text-[10px] font-mono text-slate-500">Encrypted Admin Route</span>
          </div>
        </div>
      </div>
    );
  }

  const filteredUsers = usersList.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.mobile || '').toLowerCase().includes(q)
    );
  });

  const filteredOrders = ordersList.filter((o) => {
    const q = orderSearch.trim().toLowerCase();
    const statusMatch = orderStatusFilter === 'ALL' || String(o.status || '').toUpperCase() === orderStatusFilter;
    const textMatch =
      !q ||
      (o.symbol || '').toLowerCase().includes(q) ||
      (o.userName || '').toLowerCase().includes(q) ||
      (o.userEmail || '').toLowerCase().includes(q) ||
      (o.id || '').toLowerCase().includes(q);
    return statusMatch && textMatch;
  });

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex flex-col md:flex-row font-sans">
      {/* Standalone Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col bg-[#081e30] text-slate-200 border-r border-slate-800 min-h-screen sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="font-display text-xl font-bold text-white tracking-tight">
              Profit<span className="text-[#00d084]">Sheets</span>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-emerald-400 font-semibold">
              Admin Console
            </span>
          </div>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono font-bold text-emerald-300">
            ADMIN
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setFeedback(null);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#009973] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <p className="text-xs font-bold text-white truncate">{user.name}</p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Live Site</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Admin Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Admin Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="md:hidden w-8 h-8 rounded-lg bg-[#081e30] text-emerald-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {TABS.find((t) => t.id === activeTab)?.label || 'Admin Console'}
                </h1>
                <p className="hidden sm:block text-xs text-slate-500">
                  Separate ProfitSheets administration portal · Live database &amp; platform controls
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  loadOverview();
                  loadUsers();
                  loadOrders();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <Link
                to="/"
                className="md:hidden inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Site</span>
              </Link>
            </div>
          </div>

          {/* Mobile Tab Strip */}
          <div className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    setFeedback(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'bg-[#081e30] text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : feedback.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-blue-50 border-blue-200 text-blue-800'
              }`}
            >
              <div className="flex items-center gap-2">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.msg}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-xs underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1.5">
                  <span className="text-xs font-semibold text-slate-500">Total Users</span>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-slate-900">
                    {overview?.stats?.totalUsers ?? usersList.length}
                  </div>
                  <span className="text-[11px] text-emerald-700 font-medium block">
                    {overview?.stats?.adminUsers ?? 1} Admin account(s)
                  </span>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1.5">
                  <span className="text-xs font-semibold text-slate-500">Total Orders</span>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-slate-900">
                    {overview?.stats?.totalOrders ?? ordersList.length}
                  </div>
                  <span className="text-[11px] text-slate-600 font-medium block">
                    {overview?.stats?.completedOrders ?? 0} Complete · {overview?.stats?.pendingOrders ?? 0} Pending
                  </span>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1.5">
                  <span className="text-xs font-semibold text-slate-500">Executed Volume</span>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-emerald-700 truncate">
                    ₹{Number(overview?.stats?.totalTradedVolume || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </div>
                  <span className="text-[11px] text-slate-500 block">
                    Demo: {overview?.stats?.demoOrders ?? 0} · Kite: {overview?.stats?.realOrders ?? 0}
                  </span>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1.5">
                  <span className="text-xs font-semibold text-slate-500">Database &amp; Uptime</span>
                  <div className="flex items-center gap-2 pt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                        overview?.mongoConnected
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      <Database className="w-3.5 h-3.5" />
                      {overview?.mongoConnected ? 'MongoDB Connected' : 'Local Fallback'}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 block pt-1">
                    Uptime: {Math.floor((overview?.uptimeSeconds || 0) / 60)}m {(overview?.uptimeSeconds || 0) % 60}s
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Trading Volume Trend */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Trading Volume &amp; Activity</h2>
                      <p className="text-[11px] text-slate-500">Daily platform order value across recent sessions</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-mono font-bold">
                      {volumeTrendData.length} Day{volumeTrendData.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <AreaTrendChart
                    data={volumeTrendData}
                    color="#009973"
                    height={200}
                    secondaryLabel="orders"
                    valueFormatter={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
                    emptyText="Place orders to visualize daily trading volume"
                  />
                </div>

                {/* Order Breakdown Donut */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Order Distribution</h2>
                      <p className="text-[11px] text-slate-500">Execution status &amp; broker mix</p>
                    </div>
                    <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setOrderMixMode('status')}
                        className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                          orderMixMode === 'status' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                        }`}
                      >
                        Status
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderMixMode('channel')}
                        className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                          orderMixMode === 'channel' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                        }`}
                      >
                        Channel
                      </button>
                    </div>
                  </div>
                  <DonutChart
                    data={orderMixMode === 'status' ? orderStatusData : orderChannelData}
                    centerLabel="Orders"
                    centerValue={String(overview?.stats?.totalOrders ?? ordersList.length)}
                    valueFormatter={(v) => String(v)}
                    emptyText="No orders recorded yet"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Top Traded Symbols */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Top Traded Symbols</h2>
                      <p className="text-[11px] text-slate-500">Ranked by total order value</p>
                    </div>
                    <TrendingUp className="w-4 h-4 text-[#009973]" />
                  </div>
                  <RankedBarChart
                    data={topSymbolsData}
                    valueFormatter={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
                    emptyText="No symbol volume yet"
                  />
                </div>

                {/* Top Virtual Capital Accounts */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Account Liquidity Distribution</h2>
                      <p className="text-[11px] text-slate-500">Top user virtual cash balances</p>
                    </div>
                    <Wallet className="w-4 h-4 text-indigo-600" />
                  </div>
                  <RankedBarChart
                    data={topAccountsData}
                    valueFormatter={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
                    emptyText="No user accounts found"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Users */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="text-base font-bold text-slate-900">Newest Users</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('users')}
                      className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Manage All →
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(overview?.recentUsers || usersList.slice(0, 6)).map((u) => (
                      <div key={u.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{u.name}</p>
                          <p className="text-slate-500 truncate">{u.email}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono font-bold text-slate-900 block">
                            ₹{Number(u.walletBalance ?? 500000).toLocaleString('en-IN')}
                          </span>
                          <span className={`text-[10px] font-mono uppercase ${u.isAdmin ? 'text-emerald-700 font-bold' : 'text-slate-400'}`}>
                            {u.isAdmin ? 'admin' : 'user'}
                          </span>
                        </div>
                      </div>
                    ))}
                    {(overview?.recentUsers || usersList).length === 0 && (
                      <p className="py-6 text-center text-xs text-slate-400">No users registered yet.</p>
                    )}
                  </div>
                </div>

                {/* Recent Orders */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="text-base font-bold text-slate-900">Latest Orders</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(overview?.recentOrders || ordersList.slice(0, 6)).map((o) => (
                      <div key={o.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${o.action === 'BUY' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                              {o.action}
                            </span>
                            <span className="font-bold text-slate-900">{o.symbol}</span>
                            <span className="text-slate-400 font-mono">× {o.quantity}</span>
                          </div>
                          <span className="text-[11px] text-slate-500 block mt-0.5">{o.broker || 'Demo'}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono font-bold text-slate-900 block">
                            ₹{Number(o.total || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">{o.status}</span>
                        </div>
                      </div>
                    ))}
                    {(overview?.recentOrders || ordersList).length === 0 && (
                      <p className="py-6 text-center text-xs text-slate-400">No orders placed yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USERS MANAGEMENT */}
          {activeTab === 'users' && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Registered Users ({filteredUsers.length})</h2>
                  <p className="text-xs text-slate-500">Manage user roles and virtual paper-trading balances</p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email or mobile..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                      <th className="py-2.5 pr-4">User</th>
                      <th className="py-2.5 px-3">Mobile</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3 text-right">Virtual Cash</th>
                      <th className="py-2.5 px-3 text-right">Orders</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => {
                      const uIsAdmin = Boolean(u.isAdmin || u.role === 'admin');
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4">
                            <p className="font-bold text-slate-900">{u.name}</p>
                            <p className="text-[11px] text-slate-500">{u.email}</p>
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600">{u.mobile || '—'}</td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase ${
                                uIsAdmin
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {uIsAdmin ? 'admin' : 'user'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                            {editingBalanceId === u.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="number"
                                  value={balanceInput}
                                  onChange={(e) => setBalanceInput(e.target.value)}
                                  className="w-28 px-2 py-1 rounded border border-slate-300 text-right font-mono text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleResetBalance(u.id, balanceInput)}
                                  className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingBalanceId(null)}
                                  className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[11px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <span>₹{Number(u.walletBalance ?? 500000).toLocaleString('en-IN')}</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-slate-700">{u.ordersCount ?? 0}</td>
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleResetBalance(u.id, Number(u.walletBalance ?? 500000) + 100000)}
                                className="px-2 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-semibold text-emerald-700 cursor-pointer"
                                title="Add ₹1,00,000 virtual cash"
                              >
                                +₹1L
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBalanceId(u.id);
                                  setBalanceInput(String(u.walletBalance ?? 500000));
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                              >
                                <Wallet className="w-3 h-3" />
                                <span>Balance</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleRole(u)}
                                disabled={u.id === user.id}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-[11px] font-semibold text-slate-700 cursor-pointer"
                              >
                                {uIsAdmin ? 'Make User' : 'Make Admin'}
                              </button>
                              {!uIsAdmin && u.id !== user.id && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(u)}
                                  className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                                  title="Delete user account"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!loadingUsers && filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          No matching users found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: PLATFORM ORDERS MONITOR */}
          {activeTab === 'orders' && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Platform Orders ({filteredOrders.length})</h2>
                  <p className="text-xs text-slate-500">Real-time journal across Demo Paper Trading &amp; Zerodha Kite</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Filter symbol or user..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700"
                  >
                    {['ALL', 'COMPLETE', 'PENDING', 'CANCELLED', 'REJECTED'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                      <th className="py-2.5 pr-3">Symbol</th>
                      <th className="py-2.5 px-3">User</th>
                      <th className="py-2.5 px-3">Side</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Price</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3">Mode</th>
                      <th className="py-2.5 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3 font-bold text-slate-900">{o.symbol}</td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-slate-800">{o.userName}</p>
                          <p className="text-[11px] text-slate-400">{o.userEmail}</p>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${o.action === 'BUY' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            {o.action}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono">{o.quantity}</td>
                        <td className="py-3 px-3 text-right font-mono">₹{Number(o.price || 0).toFixed(2)}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                          ₹{Number(o.total || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-3 text-[11px] text-slate-600">{o.broker || 'Demo'}</td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-bold text-slate-700">{o.status}</span>
                            {['PENDING', 'OPEN'].includes(String(o.status || '').toUpperCase()) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleAdminOrderStatus(o.id, 'COMPLETE')}
                                  className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold cursor-pointer"
                                >
                                  Complete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAdminOrderStatus(o.id, 'CANCELLED')}
                                  className="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!loadingOrders && filteredOrders.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-400">
                          No orders match the current filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: OTP & AUDIT LOGS */}
          {activeTab === 'logs' && (
            <div className="space-y-6">
              {/* Live Active OTPs */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Live Active OTPs ({activeOtps.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Unverified 5-minute OTP sessions currently active in MongoDB / store
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadSecurityLogs}
                    disabled={loadingLogs}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer self-start"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin text-emerald-600' : ''}`} />
                    <span>Refresh Logs</span>
                  </button>
                </div>

                {activeOtps.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                    No active unverified OTPs right now.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {activeOtps.map((otp) => {
                      const secsLeft = Math.max(0, Math.floor((new Date(otp.expiresAt).getTime() - Date.now()) / 1000));
                      const mins = Math.floor(secsLeft / 60);
                      const secs = secsLeft % 60;
                      return (
                        <div key={otp.key} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase ${
                              otp.purpose === 'signup'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}>
                              {otp.purpose === 'signup' ? 'Signup OTP' : 'Password Reset'}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700">
                              <Clock className="w-3 h-3" />
                              {mins}m {secs}s
                            </span>
                          </div>
                          <div className="text-xs space-y-0.5">
                            {otp.email && <p className="font-semibold text-slate-900 truncate">{otp.email}</p>}
                            {otp.mobile && <p className="font-mono text-[11px] text-slate-600">{otp.mobile}</p>}
                          </div>
                          <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 text-[11px]">
                            <span className="text-slate-500 font-mono">Attempts: {otp.attempts}/5</span>
                            <button
                              type="button"
                              onClick={() => handleRevokeOtp(otp.key)}
                              className="text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                            >
                              Revoke
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Full OTP & Security Audit Trail */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">OTP &amp; Security Audit Trail</h2>
                    <p className="text-xs text-slate-500">Permanent log of OTP issuance/verification, logins, and admin changes</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-semibold">
                      {['ALL', 'OTP', 'AUTH', 'ADMIN'].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setLogCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                            logCategory === cat ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={logSearch}
                        onChange={(e) => setLogSearch(e.target.value)}
                        placeholder="Search email, action, IP..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                        <th className="py-2.5 pr-3">Time</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Action</th>
                        <th className="py-2.5 px-3">Target / User</th>
                        <th className="py-2.5 px-3">Details</th>
                        <th className="py-2.5 pl-3 text-right">IP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs
                        .filter((l) => logCategory === 'ALL' || l.category === logCategory)
                        .filter((l) => {
                          const q = logSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            (l.action || '').toLowerCase().includes(q) ||
                            (l.email || '').toLowerCase().includes(q) ||
                            (l.mobile || '').toLowerCase().includes(q) ||
                            (l.target || '').toLowerCase().includes(q) ||
                            (l.actorEmail || '').toLowerCase().includes(q) ||
                            (l.details || '').toLowerCase().includes(q) ||
                            (l.ip || '').toLowerCase().includes(q)
                          );
                        })
                        .map((l) => (
                          <tr key={l.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                              {l.timestamp ? new Date(l.timestamp).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                                l.category === 'OTP'
                                  ? 'bg-indigo-50 text-indigo-700'
                                  : l.category === 'AUTH'
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}>
                                {l.category}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-800">
                              <span className={l.status === 'FAILED' ? 'text-rose-600' : ''}>{l.action}</span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              <span className="font-semibold block">{l.email || l.target || l.actorEmail || '—'}</span>
                              {l.mobile && <span className="text-[10px] font-mono text-slate-400">{l.mobile}</span>}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{l.details || '—'}</td>
                            <td className="py-2.5 pl-3 text-right font-mono text-[11px] text-slate-400">{l.ip || '—'}</td>
                          </tr>
                        ))}
                      {auditLogs.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No audit or OTP events recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: HOMEPAGE CURATION */}
          {activeTab === 'homepage' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Homepage Market Horizon &amp; Quick Chips</h2>
                  <p className="text-xs text-slate-500">Control which featured stock cards and quick chips appear on the homepage</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setHorizonSymbols(DEFAULT_HORIZON);
                      setTrendingChips(DEFAULT_TRENDING);
                      setFeedback({ type: 'info', msg: 'Reset to default stocks. Click "Save Changes" to publish.' });
                    }}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Defaults</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveHomepage}
                    disabled={savingHomepage}
                    className="px-4 py-2 rounded-xl bg-[#00b386] hover:bg-[#009973] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingHomepage ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Active Market Horizon */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#00b386]" />
                      <h3 className="text-sm font-bold text-slate-900">Active Market Horizon ({horizonSymbols.length})</h3>
                    </div>
                  </div>

                  <div className="relative">
                    <div className="flex items-center bg-slate-50 rounded-xl border border-slate-200 px-3">
                      <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={horizonQuery}
                        onChange={(e) => setHorizonQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && horizonQuery.trim()) {
                            e.preventDefault();
                            addHorizonSymbol(horizonQuery);
                          }
                        }}
                        placeholder="Search & add symbol (e.g. ZOMATO, NVDA)..."
                        className="w-full py-2 px-2.5 text-xs bg-transparent focus:outline-none"
                      />
                    </div>
                    {horizonResults.length > 0 && (
                      <div className="absolute top-full inset-x-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg z-30 max-h-52 overflow-y-auto divide-y divide-slate-100">
                        {horizonResults.map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => addHorizonSymbol(item.symbol)}
                            className="w-full px-3 py-2 text-left hover:bg-emerald-50/70 flex items-center justify-between text-xs cursor-pointer"
                          >
                            <div>
                              <span className="font-bold text-slate-900 mr-2">{item.symbol}</span>
                              <span className="text-slate-500">{item.name}</span>
                            </div>
                            <Plus className="w-3.5 h-3.5 text-[#00b386]" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    {horizonSymbols.map((sym, idx) => (
                      <div key={sym} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                        <span className="font-bold font-mono text-slate-900">{sym}</span>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => moveItem(horizonSymbols, setHorizonSymbols, idx, -1)} disabled={idx === 0} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => moveItem(horizonSymbols, setHorizonSymbols, idx, 1)} disabled={idx === horizonSymbols.length - 1} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => setHorizonSymbols((prev) => prev.filter((s) => s !== sym))} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Trending Quick Chips */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#00b386]" />
                      <h3 className="text-sm font-bold text-slate-900">Trending Quick Chips ({trendingChips.length})</h3>
                    </div>
                  </div>

                  <div className="relative">
                    <div className="flex items-center bg-slate-50 rounded-xl border border-slate-200 px-3">
                      <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={trendingQuery}
                        onChange={(e) => setTrendingQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && trendingQuery.trim()) {
                            e.preventDefault();
                            if (trendingResults.length > 0) {
                              const first = trendingResults[0];
                              addTrendingChip(first.symbol, first.name || first.symbol);
                            } else {
                              addTrendingChip(trendingQuery, trendingQuery);
                            }
                          }
                        }}
                        placeholder="Search & add chip (e.g. NVDA, Zomato)..."
                        className="w-full py-2 px-2.5 text-xs bg-transparent focus:outline-none"
                      />
                    </div>
                    {trendingQuery.trim().length >= 2 && trendingResults.length > 0 && (
                      <div className="absolute top-full inset-x-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg z-30 max-h-52 overflow-y-auto divide-y divide-slate-100">
                        {trendingResults.map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => addTrendingChip(item.symbol, item.name || item.symbol)}
                            className="w-full px-3 py-2 text-left hover:bg-emerald-50/70 flex items-center justify-between text-xs cursor-pointer"
                          >
                            <div className="min-w-0 pr-2">
                              <span className="font-bold text-slate-900 mr-2">{item.symbol}</span>
                              <span className="text-slate-500 truncate">{item.name}</span>
                            </div>
                            <Plus className="w-3.5 h-3.5 text-[#00b386] shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="relative flex gap-2">
                    <input
                      type="text"
                      value={customChipLabel}
                      onChange={(e) => setCustomChipLabel(e.target.value)}
                      placeholder="Label (e.g. Zomato)"
                      className="flex-1 py-2 px-3 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="text"
                      value={customChipSym}
                      onChange={(e) => setCustomChipSym(e.target.value.toUpperCase())}
                      placeholder="Symbol"
                      className="w-28 py-2 px-3 text-xs font-mono uppercase rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => addTrendingChip(customChipSym, customChipLabel)}
                      disabled={!customChipSym.trim()}
                      className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Add
                    </button>

                    {!trendingQuery.trim() && customChipLabel.trim().length >= 2 && trendingResults.length > 0 && (
                      <div className="absolute top-full left-0 right-16 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg z-30 max-h-52 overflow-y-auto divide-y divide-slate-100">
                        {trendingResults.map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setCustomChipLabel(item.name || item.symbol);
                              setCustomChipSym(item.symbol);
                              setTrendingResults([]);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-emerald-50/70 flex items-center justify-between text-xs cursor-pointer"
                          >
                            <div className="min-w-0 pr-2">
                              <span className="font-bold text-slate-900 mr-2">{item.symbol}</span>
                              <span className="text-slate-500 truncate">{item.name}</span>
                            </div>
                            <span className="text-[10px] font-mono text-emerald-700 font-semibold shrink-0">Select</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {trendingChips.map((chip, idx) => (
                      <div key={chip.sym} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                        <div>
                          <span className="font-bold text-slate-900 mr-2">{chip.label}</span>
                          <span className="font-mono text-slate-500">({chip.sym})</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => moveItem(trendingChips, setTrendingChips, idx, -1)} disabled={idx === 0} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => moveItem(trendingChips, setTrendingChips, idx, 1)} disabled={idx === trendingChips.length - 1} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => setTrendingChips((prev) => prev.filter((c) => c.sym !== chip.sym))} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
