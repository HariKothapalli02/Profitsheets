import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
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
  Clock,
  Newspaper,
  CreditCard,
  Star
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEFAULT_HORIZON = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY'];
const DEFAULT_MARQUEE = [
  { label: 'NIFTY 50', symbol: '^NSEI' },
  { label: 'SENSEX', symbol: '^BSESN' },
  { label: 'BANK NIFTY', symbol: '^NSEBANK' },
  { label: 'NIFTY IT', symbol: '^CNXIT' },
  { label: 'RELIANCE', symbol: 'RELIANCE' },
  { label: 'TCS', symbol: 'TCS' },
  { label: 'HDFCBANK', symbol: 'HDFCBANK' },
  { label: 'INFY', symbol: 'INFY' }
];
const MARQUEE_INDEX_PRESETS = [
  { label: 'NIFTY 50', symbol: '^NSEI' },
  { label: 'SENSEX', symbol: '^BSESN' },
  { label: 'BANK NIFTY', symbol: '^NSEBANK' },
  { label: 'NIFTY IT', symbol: '^CNXIT' },
  { label: 'NIFTY AUTO', symbol: '^CNXAUTO' },
  { label: 'NIFTY PHARMA', symbol: '^CNXPHARMA' },
  { label: 'INDIA VIX', symbol: '^INDIAVIX' },
  { label: 'S&P 500', symbol: '^GSPC' },
  { label: 'NASDAQ', symbol: '^IXIC' }
];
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
const DEFAULT_MOVERS = [
  'LALITHAA', 'RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK',
  'TATAMOTORS', 'SBIN', 'ITC', 'BHARTIARTL', 'LT', 'TATASTEEL',
  'BAJFINANCE', 'ASIANPAINT', 'MARUTI', 'HINDUNILVR', 'AAPL', 'NVDA', 'MSFT', 'TSLA'
];

const DEFAULT_PRICING_CONFIG = {
  enabled: true,
  currencySymbol: '₹',
  title: 'Paper Trading Virtual Cash Plans',
  description: 'Choose the virtual capital plan that fits your practice goals\nAll plans include live NSE & BSE charts, Admin Picks, and instant simulated execution.',
  plans: [
    {
      name: 'BASE PLAN',
      price: '0',
      yearlyPrice: '0',
      period: 'free',
      features: ['₹10,000 Virtual Cash', 'Live NSE & BSE candlestick charts', 'Admin Picks & Watchlist', 'Day\'s & full order history', 'Educational market access'],
      description: 'Free starter plan with ₹10,000 virtual cash to begin practicing',
      buttonText: 'Start Free (₹10,000)',
      href: '/paper-trading',
      isPopular: false,
    },
    {
      name: 'PRO PLAN',
      price: '299',
      yearlyPrice: '239',
      period: 'per month',
      features: ['₹2,00,000 Virtual Cash', 'Admin Curated Swing & Intraday Picks', 'Unlimited watchlist & multi-timeframe charts', 'Priority strategy alerts & analytics', 'Advanced P&L breakdown & reports'],
      description: 'Best for active traders scaling strategies with ₹2,00,000 virtual cash',
      buttonText: 'Get ₹2,00,000 Cash',
      href: '/support',
      isPopular: true,
    },
    {
      name: 'ELITE PLAN',
      price: '1000',
      yearlyPrice: '799',
      period: 'per month',
      features: ['₹10,00,000 Virtual Cash', 'Everything in Pro Plan', 'Unlimited Virtual Capital resets', 'Dedicated mentoring & custom screeners', '1-hour priority support response'],
      description: 'Maximum ₹10,00,000 virtual capital for serious simulation & desks',
      buttonText: 'Get ₹10,00,000 Cash',
      href: '/support',
      isPopular: false,
    },
  ],
};

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'orders', label: 'Orders', icon: ReceiptText },
  { id: 'logs', label: 'OTP & Audit Logs', icon: KeyRound },
  { id: 'news', label: 'News', icon: Newspaper },
  { id: 'paper', label: 'Paper Picks', icon: Sparkles },
  { id: 'homepage', label: 'Homepage', icon: SlidersHorizontal },
  { id: 'pricing', label: 'Plans & Pricing', icon: CreditCard }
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

  // Manual News state
  const [manualNewsList, setManualNewsList] = useState([]);
  const [loadingNews, setLoadingNews] = useState(false);
  const [newsHeadline, setNewsHeadline] = useState('');
  const [newsPhotoUrl, setNewsPhotoUrl] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsSource, setNewsSource] = useState('ProfitSheets Desk');
  const [newsCategory, setNewsCategory] = useState('Featured');
  const [customCategories, setCustomCategories] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ps_admin_news_categories') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (_) {
      return [];
    }
  });
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newsUrl, setNewsUrl] = useState('');
  const [postingNews, setPostingNews] = useState(false);

  // Admin Paper Trading Suggestions state
  const [paperSuggestions, setPaperSuggestions] = useState([]);
  const [paperQuery, setPaperQuery] = useState('');
  const [paperResults, setPaperResults] = useState([]);
  const [paperTag, setPaperTag] = useState('Swing');
  const [paperNote, setPaperNote] = useState('');
  const [savingPaper, setSavingPaper] = useState(false);

  // Homepage Curation state
  const [marqueeItems, setMarqueeItems] = useState(DEFAULT_MARQUEE);
  const [marqueeQuery, setMarqueeQuery] = useState('');
  const [marqueeResults, setMarqueeResults] = useState([]);
  const [horizonSymbols, setHorizonSymbols] = useState(DEFAULT_HORIZON);
  const [trendingChips, setTrendingChips] = useState(DEFAULT_TRENDING);
  const [marketMoverSymbols, setMarketMoverSymbols] = useState(DEFAULT_MOVERS);
  const [moverInput, setMoverInput] = useState('');
  const [savingHomepage, setSavingHomepage] = useState(false);

  // Pricing Plans Config state
  const [pricingConfig, setPricingConfig] = useState(DEFAULT_PRICING_CONFIG);
  const [savingPricing, setSavingPricing] = useState(false);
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
      if (Array.isArray(hpRes.data?.marqueeItems)) setMarqueeItems(hpRes.data.marqueeItems);
      if (Array.isArray(hpRes.data?.horizonSymbols)) setHorizonSymbols(hpRes.data.horizonSymbols);
      if (Array.isArray(hpRes.data?.trendingChips)) setTrendingChips(hpRes.data.trendingChips);
      if (Array.isArray(hpRes.data?.marketMoverSymbols)) setMarketMoverSymbols(hpRes.data.marketMoverSymbols);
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

  const loadManualNews = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingNews(true);
    try {
      const res = await axios.get('/api/admin/news');
      setManualNewsList(res.data?.news || []);
    } catch (_) {}
    finally {
      setLoadingNews(false);
    }
  }, [isAdmin]);

  const loadPaperSuggestions = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await axios.get('/api/config/paper-suggestions');
      setPaperSuggestions(res.data?.suggestions || []);
    } catch (_) {}
  }, [isAdmin]);

  const loadPricingConfig = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await axios.get('/api/config/pricing');
      if (res.data && Array.isArray(res.data.plans)) {
        setPricingConfig(res.data);
      }
    } catch (_) {}
  }, [isAdmin]);

  const loadedTabsRef = useRef(new Set());

  // Lazy-load only the active admin tab's data instead of firing 9 heavy DB endpoints on initial mount
  useEffect(() => {
    if (!isAdmin) return;
    if (loadedTabsRef.current.has(activeTab)) return;
    loadedTabsRef.current.add(activeTab);

    if (activeTab === 'overview') {
      loadOverview();
    } else if (activeTab === 'users') {
      loadUsers();
    } else if (activeTab === 'orders') {
      loadOrders();
    } else if (activeTab === 'logs') {
      loadSecurityLogs();
    } else if (activeTab === 'news') {
      loadManualNews();
    } else if (activeTab === 'paper') {
      loadPaperSuggestions();
    } else if (activeTab === 'homepage') {
      loadHomepageConfig();
    } else if (activeTab === 'pricing') {
      loadPricingConfig();
    }
  }, [isAdmin, activeTab, loadOverview, loadUsers, loadOrders, loadHomepageConfig, loadSecurityLogs, loadManualNews, loadPaperSuggestions, loadPricingConfig]);

  // Debounced search for Paper Trading Suggestions
  useEffect(() => {
    if (!paperQuery.trim() || paperQuery.trim().length < 2) {
      setPaperResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await axios.get(`/api/stocks/search?q=${encodeURIComponent(paperQuery.trim())}`);
        setPaperResults(res.data || []);
      } catch (_) {}
    }, 200);
    return () => clearTimeout(t);
  }, [paperQuery]);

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

  // Debounced search for Marquee Ticker
  useEffect(() => {
    if (!marqueeQuery.trim() || marqueeQuery.trim().length < 2) {
      setMarqueeResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await axios.get(`/api/stocks/search?q=${encodeURIComponent(marqueeQuery.trim())}`);
        setMarqueeResults(res.data || []);
      } catch (_) {}
    }, 200);
    return () => clearTimeout(t);
  }, [marqueeQuery]);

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

  const addMarqueeItem = (symbol, label) => {
    const cleanSym = String(symbol || '').trim().toUpperCase();
    const cleanLbl = String(label || cleanSym).trim().toUpperCase();
    if (!cleanSym || marqueeItems.some((m) => m.symbol === cleanSym || m.label === cleanLbl)) return;
    setMarqueeItems((prev) => [...prev, { label: cleanLbl, symbol: cleanSym }].slice(0, 20));
    setMarqueeQuery('');
    setMarqueeResults([]);
  };

  const addMoverSymbol = (sym) => {
    const clean = String(sym || '').trim().toUpperCase();
    if (!clean || marketMoverSymbols.includes(clean)) return;
    setMarketMoverSymbols((prev) => [...prev, clean].slice(0, 30));
    setMoverInput('');
  };

  const handleSavePricing = async () => {
    setSavingPricing(true);
    setFeedback(null);
    try {
      const res = await axios.post('/api/config/pricing', pricingConfig);
      if (res.data && Array.isArray(res.data.plans)) {
        setPricingConfig({
          enabled: res.data.enabled !== false,
          currencySymbol: res.data.currencySymbol || '₹',
          title: res.data.title || DEFAULT_PRICING_CONFIG.title,
          description: res.data.description || DEFAULT_PRICING_CONFIG.description,
          plans: res.data.plans,
        });
      }
      setFeedback({ type: 'success', msg: 'Paper Trading pricing plans saved & published!' });
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to save pricing plans.' });
    } finally {
      setSavingPricing(false);
    }
  };

  const updatePlanField = (idx, field, val) => {
    setPricingConfig((prev) => ({
      ...prev,
      plans: prev.plans.map((p, i) => (i === idx ? { ...p, [field]: val } : p)),
    }));
  };

  const handleSaveHomepage = async () => {
    setSavingHomepage(true);
    setFeedback(null);
    try {
      const res = await axios.post('/api/config/homepage', { marqueeItems, horizonSymbols, trendingChips, marketMoverSymbols });
      if (Array.isArray(res.data.marqueeItems)) setMarqueeItems(res.data.marqueeItems);
      setHorizonSymbols(res.data.horizonSymbols);
      setTrendingChips(res.data.trendingChips);
      if (Array.isArray(res.data.marketMoverSymbols)) setMarketMoverSymbols(res.data.marketMoverSymbols);
      setFeedback({ type: 'success', msg: 'Homepage marquee, market movers, stock cards & trending chips published!' });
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

  const handlePublishManualNews = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setPostingNews(true);
    try {
      const res = await axios.post('/api/admin/news', {
        headline: newsHeadline,
        image: newsPhotoUrl,
        summary: newsSummary,
        source: newsSource,
        category: newsCategory,
        url: newsUrl,
      });
      setManualNewsList(res.data?.news || []);
      setNewsHeadline('');
      setNewsPhotoUrl('');
      setNewsSummary('');
      setNewsUrl('');
      setFeedback({ type: 'success', msg: 'News published to the top of the News section!' });
      loadSecurityLogs();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to publish news.' });
    } finally {
      setPostingNews(false);
    }
  };

  const handleDeleteManualNews = async (id) => {
    setFeedback(null);
    try {
      const res = await axios.delete(`/api/admin/news/${id}`);
      setManualNewsList(res.data?.news || []);
      setFeedback({ type: 'success', msg: 'Manual news removed.' });
      loadSecurityLogs();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to delete news.' });
    }
  };

  const addPaperSuggestion = (sym) => {
    const clean = String(sym || '').trim().toUpperCase();
    if (!clean || paperSuggestions.some((p) => p.symbol === clean)) return;
    setPaperSuggestions((prev) => [
      { symbol: clean, tag: paperTag.trim() || 'Paper Pick', note: paperNote.trim() },
      ...prev
    ].slice(0, 20));
    setPaperQuery('');
    setPaperResults([]);
    setPaperNote('');
  };

  const handleSavePaperSuggestions = async () => {
    setSavingPaper(true);
    setFeedback(null);
    try {
      const res = await axios.post('/api/config/paper-suggestions', { suggestions: paperSuggestions });
      setPaperSuggestions(res.data?.suggestions || []);
      setFeedback({ type: 'success', msg: 'Paper Trading suggestions saved!' });
      loadSecurityLogs();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.error || 'Failed to save paper trading suggestions.' });
    } finally {
      setSavingPaper(false);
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
        .sort((a, b) => Number(b.walletBalance ?? 0) - Number(a.walletBalance ?? 0))
        .slice(0, 6)
        .map((u) => ({
          label: u.name || u.email,
          sublabel: u.isAdmin ? 'Admin' : 'Trader',
          value: Number(u.walletBalance ?? 0),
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
      <div className="min-h-screen bg-[#f4f8f6] flex items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden font-sans text-[#142d36]">
        {/* Subtle Soft-Mint Architectural Blueprint Grid */}
        <div
          className="absolute inset-0 opacity-45 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #d7e5de 1px, transparent 1px), linear-gradient(to bottom, #d7e5de 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
        <div className="absolute -top-36 -left-36 w-[460px] h-[460px] rounded-full bg-[#009973]/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-36 -right-36 w-[460px] h-[460px] rounded-full bg-[#14b890]/10 blur-3xl pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-5xl rounded-3xl overflow-hidden border border-[#b6ccc1] grid grid-cols-1 lg:grid-cols-12 bg-[#f9fcfa]"
        >
          {/* Left Soft-Mint Executive Command Panel */}
          <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-between bg-[#edf4f0] border-b lg:border-b-0 lg:border-r border-[#b6ccc1] space-y-8">
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#e4f4ec] border border-[#b6ccc1] text-[#008261] flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div
                      className="text-2xl tracking-wide text-[#009973] leading-none"
                      style={{ fontFamily: "'Pacifico', cursive" }}
                    >
                      ProfitSheets
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#008261] font-semibold mt-1 block">
                      Command Console
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#e4f4ec] border border-[#b6ccc1] text-[10px] font-mono font-bold text-[#008261]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#009973] animate-pulse" />
                  RESTRICTED
                </span>
              </div>

              <div className="space-y-2.5 pt-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142d36] leading-tight">
                  Institutional Administration &amp; Market Controls
                </h1>
                <p className="text-xs sm:text-sm text-[#567079] leading-relaxed">
                  Isolated administrator gateway with scoped JWT verification. Manage user wallets, live orders, OTP audit logs, featured news, and paper-trading picks.
                </p>
              </div>

              {/* Clean Hairline-Divided 2x2 Capability Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 border-y border-[#b6ccc1] divide-y sm:divide-y-0 divide-[#b6ccc1]">
                {[
                  { icon: KeyRound, title: 'OTP & Audit Trail', desc: 'Live 5m OTP monitor & security logs' },
                  { icon: Newspaper, title: 'News Publisher', desc: 'Publish & organize market briefings' },
                  { icon: Sparkles, title: 'Paper Picks & Marquee', desc: 'Curate live ticker & suggestions' },
                  { icon: Activity, title: 'Live Analytics', desc: 'Volume, orders & wallet telemetry' },
                ].map((feat, idx) => {
                  const Icon = feat.icon;
                  return (
                    <motion.div
                      key={feat.title}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 + idx * 0.05, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className={`py-3.5 sm:px-3.5 first:sm:pl-0 ${
                        idx % 2 === 0 ? 'sm:border-r sm:border-[#b6ccc1] sm:pl-0' : 'sm:pr-0'
                      } ${idx < 2 ? 'sm:border-b sm:border-[#b6ccc1]' : ''} space-y-1`}
                    >
                      <div className="flex items-center gap-2 text-[#008261] text-xs font-bold">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{feat.title}</span>
                      </div>
                      <p className="text-[11px] text-[#567079] leading-snug">{feat.desc}</p>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#c2d6cc] flex items-center justify-between text-[11px] font-mono text-[#567079]">
              <span>Encrypted Admin Route</span>
              <span className="text-[#008261] font-bold">JWT Scope: ADMIN</span>
            </div>
          </div>

          {/* Right Clean Authentication Form */}
          <div className="lg:col-span-6 bg-[#f9fcfa] p-7 sm:p-10 flex flex-col justify-center space-y-6">
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#008261]">
                Administrator Sign In
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142d36] tracking-tight">
                Access Control Portal
              </h2>
              <p className="text-xs text-[#567079]">
                Standard user accounts and the public login page cannot sign in here.
              </p>
            </div>

            {user && !isAdmin && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  Signed in as <strong>{user.email}</strong> (standard account). Enter administrator credentials below to switch session.
                </div>
              </div>
            )}

            {adminLoginError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span className="font-medium">{adminLoginError}</span>
              </div>
            )}

            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#4c6872]">
                  Admin Email or Mobile
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6b858e] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={adminIdentifier}
                    onChange={(e) => setAdminIdentifier(e.target.value)}
                    placeholder="admin@profitsheets.com"
                    className="w-full pl-10 pr-4 py-3 bg-[#f4f8f6] border border-[#b6ccc1] focus:bg-white focus:border-[#009973] focus:ring-2 focus:ring-[#009973]/15 rounded-xl text-sm text-[#142d36] placeholder:text-[#7c949c] outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#4c6872]">
                  Administrator Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6b858e] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full pl-10 pr-11 py-3 bg-[#f4f8f6] border border-[#b6ccc1] focus:bg-white focus:border-[#009973] focus:ring-2 focus:ring-[#009973]/15 rounded-xl text-sm text-[#142d36] placeholder:text-[#7c949c] outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6b858e] hover:text-[#142d36] transition-colors cursor-pointer"
                    aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                  >
                    {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.99 }}
                type="submit"
                disabled={adminLoginLoading}
                className="group relative overflow-hidden w-full py-3 px-4 bg-[#009973] hover:bg-[#008261] disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <span className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-[380%]" />
                {adminLoginLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying Admin Session...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Sign In to Admin Console</span>
                  </>
                )}
              </motion.button>
            </form>

            <div className="pt-3 border-t border-[#c2d6cc] flex items-center justify-between text-xs">
              <Link
                to="/"
                className="text-[#567079] hover:text-[#008261] font-semibold transition-colors inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Return to ProfitSheets</span>
              </Link>
              <span className="text-[11px] font-mono text-[#6b858e]">Protected Session</span>
            </div>
          </div>
        </motion.div>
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
    <div className="ps-admin-neu min-h-screen bg-[#f4f8f6] flex flex-col md:flex-row font-sans text-[#142d36]">
      {/* Clean Flat Soft-Mint Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col bg-[#f9fcfa] text-[#142d36] border-r border-[#b6ccc1] min-h-screen sticky top-0 h-screen z-20">
        <div className="px-6 py-5 border-b border-[#c2d6cc] flex items-center justify-between">
          <div>
            <div
              className="text-2xl tracking-wide text-[#009973] leading-none"
              style={{ fontFamily: "'Pacifico', cursive" }}
            >
              ProfitSheets
            </div>
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#008261] font-semibold mt-1.5 block">
              Admin Console
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#e4f4ec] border border-[#b6ccc1] text-[10px] font-mono font-bold text-[#008261]">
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
                className={`relative w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-200 cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-[#4c6872] hover:text-[#142d36] hover:bg-[#eaf2ee]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="adminSidebarActivePill"
                    transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-[#009973]"
                  />
                )}
                <Icon className="w-4 h-4 shrink-0 relative z-10" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#c2d6cc] space-y-2.5">
          <div className="px-3.5 py-2.5 rounded-xl bg-[#edf4f0] border border-[#c2d6cc]">
            <p className="text-xs font-bold text-[#142d36] truncate">{user.name}</p>
            <p className="text-[11px] text-[#567079] truncate">{user.email}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#b6ccc1] bg-[#f4f8f6] hover:bg-[#eaf2ee] text-[#142d36] hover:text-[#008261] text-xs font-semibold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Live Site</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100/70 text-rose-600 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Admin Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Flat Top Admin Header */}
        <header className="sticky top-0 z-30 bg-[#f9fcfa]/95 backdrop-blur-md border-b border-[#b6ccc1] px-4 sm:px-8 py-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="md:hidden w-9 h-9 rounded-xl bg-[#e4f4ec] border border-[#b6ccc1] text-[#009973] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-[#142d36] truncate">
                  {TABS.find((t) => t.id === activeTab)?.label || 'Admin Console'}
                </h1>
                <p className="hidden sm:block text-xs text-[#567079]">
                  ProfitSheets administration portal · Live database &amp; platform controls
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#b6ccc1] bg-[#f4f8f6] hover:bg-[#eaf2ee] text-xs font-semibold text-[#142d36] hover:text-[#008261] transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#009973] ${loadingOverview ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <Link
                to="/"
                className="md:hidden inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#009973] hover:bg-[#008261] text-white text-xs font-semibold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Site</span>
              </Link>
            </div>
          </div>

          {/* Mobile Flat Tab Strip */}
          <div className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-xl bg-[#eaf2ee] border border-[#c2d6cc]">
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
                  className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active ? 'text-white' : 'text-[#4c6872]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="adminMobileActivePill"
                      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-[#009973]"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          <AnimatePresence>
            {feedback && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                  feedback.type === 'success'
                    ? 'bg-[#e3f4ec] border-[#b6d8c8] text-[#0b6e53]'
                    : feedback.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-sky-50 border-sky-200 text-sky-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#009973]" />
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
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >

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
                            ₹{Number(u.walletBalance ?? 0).toLocaleString('en-IN')}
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
                              <span>₹{Number(u.walletBalance ?? 0).toLocaleString('en-IN')}</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-slate-700">{u.ordersCount ?? 0}</td>
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleResetBalance(u.id, Number(u.walletBalance ?? 0) + 100000)}
                                className="px-2 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-semibold text-emerald-700 cursor-pointer"
                                title="Add ₹1,00,000 virtual cash"
                              >
                                +₹1L
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBalanceId(u.id);
                                  setBalanceInput(String(u.walletBalance ?? 0));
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

          {/* TAB 5: MANUAL NEWS PUBLISHER */}
          {activeTab === 'news' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handlePublishManualNews}
                className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4 self-start"
              >
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">Post Featured News</h2>
                  <p className="text-xs text-slate-500">
                    Articles posted here are pinned at the very top of the News section.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Headline *</label>
                  <input
                    type="text"
                    required
                    value={newsHeadline}
                    onChange={(e) => setNewsHeadline(e.target.value)}
                    placeholder="e.g. RBI Holds Repo Rate Steady, Nifty Hits Record High"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Photo Link (URL) *</label>
                  <input
                    type="url"
                    required
                    value={newsPhotoUrl}
                    onChange={(e) => setNewsPhotoUrl(e.target.value)}
                    placeholder="https://images.unsplash.com/..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
                  />
                  {newsPhotoUrl && /^https?:\/\/.+/i.test(newsPhotoUrl) && (
                    <div className="mt-2 rounded-xl overflow-hidden border border-slate-200 h-32 bg-slate-100">
                      <img src={newsPhotoUrl} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Summary / Details</label>
                  <textarea
                    rows={3}
                    value={newsSummary}
                    onChange={(e) => setNewsSummary(e.target.value)}
                    placeholder="Short summary shown under the headline..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">Source</label>
                    <input
                      type="text"
                      value={newsSource}
                      onChange={(e) => setNewsSource(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">Category</label>
                    {creatingCategory ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const clean = newCategoryName.trim();
                              if (clean) {
                                setCustomCategories((prev) => {
                                  const next = [...new Set([...prev, clean])];
                                  try { localStorage.setItem('ps_admin_news_categories', JSON.stringify(next)); } catch (_) {}
                                  return next;
                                });
                                setNewsCategory(clean);
                              }
                              setNewCategoryName('');
                              setCreatingCategory(false);
                            }
                          }}
                          placeholder="New category..."
                          className="w-full px-2.5 py-2 text-xs rounded-xl border border-emerald-500 bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const clean = newCategoryName.trim();
                            if (clean) {
                              setCustomCategories((prev) => {
                                const next = [...new Set([...prev, clean])];
                                try { localStorage.setItem('ps_admin_news_categories', JSON.stringify(next)); } catch (_) {}
                                return next;
                              });
                              setNewsCategory(clean);
                            }
                            setNewCategoryName('');
                            setCreatingCategory(false);
                          }}
                          className="px-2.5 py-2 rounded-xl bg-[#009973] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNewCategoryName('');
                            setCreatingCategory(false);
                          }}
                          className="px-2 py-2 rounded-xl bg-slate-100 text-slate-600 text-[11px] font-semibold shrink-0 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <select
                        value={newsCategory}
                        onChange={(e) => {
                          if (e.target.value === '__CREATE_NEW__') {
                            setCreatingCategory(true);
                          } else {
                            setNewsCategory(e.target.value);
                          }
                        }}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
                      >
                        {Array.from(
                          new Set([
                            'Featured',
                            'Breaking',
                            'Market Pulse',
                            'Earnings',
                            'RBI / Policy',
                            'IPO',
                            'Global Markets',
                            'Corporate',
                            ...customCategories,
                            ...manualNewsList.map((n) => n.category).filter(Boolean),
                          ])
                        ).map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value="__CREATE_NEW__">+ Create New Category...</option>
                      </select>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Article Link (Optional)</label>
                  <input
                    type="url"
                    value={newsUrl}
                    onChange={(e) => setNewsUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={postingNews}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#009973] hover:bg-[#00b386] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{postingNews ? 'Publishing...' : 'Publish to Top of News'}</span>
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Pinned Admin News ({manualNewsList.length})
                    </h2>
                    <p className="text-xs text-slate-500">Shown first in the News section in this order</p>
                  </div>
                  <button
                    type="button"
                    onClick={loadManualNews}
                    disabled={loadingNews}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingNews ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {manualNewsList.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                    No manual news posted yet. Use the form on the left to publish one.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {manualNewsList.map((item) => (
                      <div key={item.id} className="flex items-start gap-3.5 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                        <img
                          src={item.image}
                          alt={item.headline}
                          className="w-20 h-16 rounded-lg object-cover shrink-0 bg-slate-200"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold uppercase">
                              {item.category || 'Featured'}
                            </span>
                            <span>{item.source || 'ProfitSheets Desk'}</span>
                          </div>
                          <h3 className="text-xs font-bold text-slate-900 mt-1 line-clamp-2">{item.headline}</h3>
                          {item.summary && (
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{item.summary}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteManualNews(item.id)}
                          className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer shrink-0"
                          title="Delete news"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: ADMIN PAPER TRADING SUGGESTIONS */}
          {activeTab === 'paper' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Paper Trading Admin Suggestions</h2>
                  <p className="text-xs text-slate-500">
                    Stocks added here appear in the &ldquo;Admin Suggested Stocks&rdquo; panel inside the Paper Trading dashboard.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSavePaperSuggestions}
                  disabled={savingPaper}
                  className="px-4 py-2 rounded-xl bg-[#00b386] hover:bg-[#009973] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingPaper ? 'Saving...' : 'Save Paper Picks'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4 self-start">
                  <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                    Add Stock Suggestion
                  </h3>

                  <div className="relative space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">Search Stock *</label>
                    <div className="flex items-center bg-slate-50 rounded-xl border border-slate-200 px-3">
                      <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={paperQuery}
                        onChange={(e) => setPaperQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && paperQuery.trim()) {
                            e.preventDefault();
                            addPaperSuggestion(paperResults[0]?.symbol || paperQuery);
                          }
                        }}
                        placeholder="Search symbol (e.g. RELIANCE, NVDA)..."
                        className="w-full py-2 px-2.5 text-xs bg-transparent focus:outline-none"
                      />
                    </div>
                    {paperResults.length > 0 && (
                      <div className="absolute top-full inset-x-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg z-30 max-h-52 overflow-y-auto divide-y divide-slate-100">
                        {paperResults.map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => addPaperSuggestion(item.symbol)}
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

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">Strategy Tag</label>
                    <select
                      value={paperTag}
                      onChange={(e) => setPaperTag(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:outline-none"
                    >
                      {['Intraday', 'Swing', 'Breakout', 'Long Term', 'Large Cap', 'Momentum'].map((tg) => (
                        <option key={tg} value={tg}>{tg}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">Admin Note (Optional)</label>
                    <input
                      type="text"
                      value={paperNote}
                      onChange={(e) => setPaperNote(e.target.value)}
                      placeholder="e.g. Strong breakout above 200 DMA"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => addPaperSuggestion(paperQuery)}
                    disabled={!paperQuery.trim()}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add to Suggestions</span>
                  </button>
                </div>

                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                    Active Paper Trading Picks ({paperSuggestions.length})
                  </h3>
                  {paperSuggestions.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                      No suggestions added yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {paperSuggestions.map((item, idx) => (
                        <div key={item.symbol} className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-900">{item.symbol}</span>
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[10px]">
                                {item.tag}
                              </span>
                            </div>
                            {item.note && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{item.note}</p>}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button type="button" onClick={() => moveItem(paperSuggestions, setPaperSuggestions, idx, -1)} disabled={idx === 0} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => moveItem(paperSuggestions, setPaperSuggestions, idx, 1)} disabled={idx === paperSuggestions.length - 1} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => setPaperSuggestions((prev) => prev.filter((p) => p.symbol !== item.symbol))} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: HOMEPAGE CURATION */}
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
                      setMarqueeItems(DEFAULT_MARQUEE);
                      setHorizonSymbols(DEFAULT_HORIZON);
                      setTrendingChips(DEFAULT_TRENDING);
                      setMarketMoverSymbols(DEFAULT_MOVERS);
                      setFeedback({ type: 'info', msg: 'Reset to default marquee & stocks. Click "Save Changes" to publish.' });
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

              {/* Live Scrolling Marquee Ticker Editor */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Top Scrolling Marquee Ticker ({marqueeItems.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Indices &amp; stocks scrolling continuously across the top live bar on the homepage.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 mr-1">Quick Add Index:</span>
                  {MARQUEE_INDEX_PRESETS.map((preset) => {
                    const exists = marqueeItems.some((m) => m.symbol === preset.symbol);
                    return (
                      <button
                        key={preset.symbol}
                        type="button"
                        disabled={exists}
                        onClick={() => addMarqueeItem(preset.symbol, preset.label)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-200 disabled:opacity-40 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="relative max-w-md">
                  <div className="flex items-center bg-slate-50 rounded-xl border border-slate-200 px-3">
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={marqueeQuery}
                      onChange={(e) => setMarqueeQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && marqueeQuery.trim()) {
                          e.preventDefault();
                          addMarqueeItem(marqueeResults[0]?.symbol || marqueeQuery, marqueeResults[0]?.symbol || marqueeQuery);
                        }
                      }}
                      placeholder="Search & add any stock to marquee (e.g. TATAMOTORS, NVDA)..."
                      className="w-full py-2 px-2.5 text-xs bg-transparent focus:outline-none"
                    />
                  </div>
                  {marqueeResults.length > 0 && (
                    <div className="absolute top-full inset-x-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg z-30 max-h-52 overflow-y-auto divide-y divide-slate-100">
                      {marqueeResults.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => addMarqueeItem(item.symbol, item.symbol)}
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

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {marqueeItems.map((m, idx) => (
                    <div key={`${m.symbol}-${idx}`} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                      <div className="min-w-0">
                        <span className="font-bold font-mono text-slate-900 block truncate">{m.label}</span>
                        <span className="text-[10px] font-mono text-slate-400">{m.symbol}</span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button type="button" onClick={() => moveItem(marqueeItems, setMarqueeItems, idx, -1)} disabled={idx === 0} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => moveItem(marqueeItems, setMarqueeItems, idx, 1)} disabled={idx === marqueeItems.length - 1} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => setMarqueeItems((prev) => prev.filter((_, i) => i !== idx))} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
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

              {/* Market Movers & Bluechips Editor */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#00b386]" />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Market Movers &amp; Bluechips ({marketMoverSymbols.length})</h3>
                      <p className="text-[11px] text-slate-500">Controls the stocks displayed in the Homepage &quot;Market movers &amp; bluechips&quot; section (up to 30 symbols).</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={moverInput}
                    onChange={(e) => setMoverInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addMoverSymbol(moverInput);
                      }
                    }}
                    placeholder="Enter symbol (e.g. ZOMATO, WIPRO, NVDA) and press Add..."
                    className="flex-1 bg-slate-50 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#00b386]"
                  />
                  <button
                    type="button"
                    onClick={() => addMoverSymbol(moverInput)}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    + Add Stock
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto">
                  {marketMoverSymbols.map((sym, idx) => (
                    <div key={sym} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                      <span className="font-mono font-bold text-slate-900">{sym}</span>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => moveItem(marketMoverSymbols, setMarketMoverSymbols, idx, -1)} disabled={idx === 0} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => moveItem(marketMoverSymbols, setMarketMoverSymbols, idx, 1)} disabled={idx === marketMoverSymbols.length - 1} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer">
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => setMarketMoverSymbols((prev) => prev.filter((s) => s !== sym))} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: PLANS & PRICING EDITOR (PAPER TRADING) */}
          {activeTab === 'pricing' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Paper Trading Plans &amp; Pricing</h2>
                  <p className="text-xs text-slate-500">Customize plans, monthly/yearly pricing, features, and visibility shown on the Paper Trading page.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPricingConfig(DEFAULT_PRICING_CONFIG);
                      setFeedback({ type: 'info', msg: 'Reset pricing plans to defaults. Click "Save Plans" to publish.' });
                    }}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Defaults</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPricingConfig((prev) => ({
                        ...prev,
                        plans: [
                          ...prev.plans,
                          {
                            name: `PLAN ${prev.plans.length + 1}`,
                            price: '299',
                            yearlyPrice: '239',
                            period: 'per month',
                            description: 'Custom plan description',
                            buttonText: 'Get Started',
                            href: '/support',
                            isPopular: false,
                            features: ['Feature 1', 'Feature 2'],
                          },
                        ],
                      }))
                    }
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Plan</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePricing}
                    disabled={savingPricing}
                    className="px-4 py-2 rounded-xl bg-[#00b386] hover:bg-[#009973] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingPricing ? 'Saving...' : 'Save Plans'}</span>
                  </button>
                </div>
              </div>

              {/* Section Header Settings */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-bold text-slate-900">Section Header &amp; Visibility</h3>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pricingConfig.enabled !== false}
                      onChange={(e) => setPricingConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
                      className="w-4 h-4 accent-[#009973] rounded"
                    />
                    <span>Show Pricing Section on Paper Trading</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className="md:col-span-3">
                    <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Section Title</label>
                    <input
                      type="text"
                      value={pricingConfig.title}
                      onChange={(e) => setPricingConfig((prev) => ({ ...prev, title: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:bg-white focus:border-[#009973] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Currency Symbol</label>
                    <input
                      type="text"
                      value={pricingConfig.currencySymbol}
                      onChange={(e) => setPricingConfig((prev) => ({ ...prev, currencySymbol: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-900 focus:bg-white focus:border-[#009973] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Section Description</label>
                  <textarea
                    rows={2}
                    value={pricingConfig.description}
                    onChange={(e) => setPricingConfig((prev) => ({ ...prev, description: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:bg-white focus:border-[#009973] focus:outline-none"
                  />
                </div>
              </div>

              {/* Plans List Editor */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {pricingConfig.plans.map((plan, idx) => (
                  <div
                    key={idx}
                    className={`bg-white rounded-2xl border p-5 space-y-3 ${
                      plan.isPopular ? 'border-2 border-[#009973]' : 'border-slate-200/90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <span className="text-xs font-mono font-bold text-slate-700">Plan #{idx + 1}</span>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#009973] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(plan.isPopular)}
                            onChange={(e) => updatePlanField(idx, 'isPopular', e.target.checked)}
                            className="accent-[#009973]"
                          />
                          <Star className="w-3 h-3" />
                          <span>Popular</span>
                        </label>
                        {pricingConfig.plans.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPricingConfig((prev) => ({
                                ...prev,
                                plans: prev.plans.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Delete Plan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="col-span-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Plan Name</label>
                        <input
                          type="text"
                          value={plan.name}
                          onChange={(e) => updatePlanField(idx, 'name', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Monthly Price</label>
                        <input
                          type="text"
                          value={plan.price}
                          onChange={(e) => updatePlanField(idx, 'price', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Annual Price/mo</label>
                        <input
                          type="text"
                          value={plan.yearlyPrice}
                          onChange={(e) => updatePlanField(idx, 'yearlyPrice', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Period Label</label>
                        <input
                          type="text"
                          value={plan.period}
                          onChange={(e) => updatePlanField(idx, 'period', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Button Text</label>
                        <input
                          type="text"
                          value={plan.buttonText}
                          onChange={(e) => updatePlanField(idx, 'buttonText', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Button Link (href)</label>
                        <input
                          type="text"
                          value={plan.href}
                          onChange={(e) => updatePlanField(idx, 'href', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Short Description</label>
                        <input
                          type="text"
                          value={plan.description}
                          onChange={(e) => updatePlanField(idx, 'description', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                          Features (one per line)
                        </label>
                        <textarea
                          rows={5}
                          value={(plan.features || []).join('\n')}
                          onChange={(e) =>
                            updatePlanField(
                              idx,
                              'features',
                              e.target.value.split('\n')
                            )
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-900 leading-relaxed"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
