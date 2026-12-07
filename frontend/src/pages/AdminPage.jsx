import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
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
  TrendingUp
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

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const [horizonSymbols, setHorizonSymbols] = useState(DEFAULT_HORIZON);
  const [trendingChips, setTrendingChips] = useState(DEFAULT_TRENDING);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Search inputs for adding stocks
  const [horizonQuery, setHorizonQuery] = useState('');
  const [horizonResults, setHorizonResults] = useState([]);
  const [trendingQuery, setTrendingQuery] = useState('');
  const [trendingResults, setTrendingResults] = useState([]);
  const [customChipLabel, setCustomChipLabel] = useState('');
  const [customChipSym, setCustomChipSym] = useState('');

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const res = await axios.get('/api/config/homepage');
        if (Array.isArray(res.data?.horizonSymbols)) setHorizonSymbols(res.data.horizonSymbols);
        if (Array.isArray(res.data?.trendingChips)) setTrendingChips(res.data.trendingChips);
      } catch (err) {
        console.warn('Failed to load homepage config:', err.message);
      } finally {
        setLoading(false);
      }
    };
    loadConfig();
  }, []);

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
    if (!trendingQuery.trim() || trendingQuery.trim().length < 2) {
      setTrendingResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await axios.get(`/api/stocks/search?q=${encodeURIComponent(trendingQuery.trim())}`);
        setTrendingResults(res.data || []);
      } catch (_) {}
    }, 200);
    return () => clearTimeout(t);
  }, [trendingQuery]);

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

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await axios.post('/api/config/homepage', {
        horizonSymbols,
        trendingChips
      });
      setHorizonSymbols(res.data.horizonSymbols);
      setTrendingChips(res.data.trendingChips);
      setFeedback({ type: 'success', msg: 'Homepage stock cards & trending chips saved to MongoDB!' });
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: err.response?.data?.error || 'Failed to save configuration.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setHorizonSymbols(DEFAULT_HORIZON);
    setTrendingChips(DEFAULT_TRENDING);
    setFeedback({ type: 'info', msg: 'Reset to default stocks. Click "Save Changes" to publish.' });
  };

  if (authLoading || loading) {
    return (
      <div className="w-full max-w-[1720px] mx-auto py-20 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#00b386] animate-spin" />
        <span className="text-xs font-mono text-slate-400">Loading Admin Panel...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-white rounded-3xl border border-slate-100 p-10 text-center max-w-lg mx-auto shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-4 my-8">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-bold text-slate-900">Sign In Required for Admin Panel</h3>
        <p className="text-xs text-slate-500">
          Sign in to customize the Active Market Horizon stock cards and Trending chips on the Home page.
        </p>
        <Link
          to="/login?redirect=%2Fadmin"
          className="inline-flex items-center px-6 py-2.5 bg-[#00b386] hover:bg-[#009973] text-white text-xs font-bold rounded-full transition-colors"
        >
          Sign In to Continue
        </Link>
      </div>
    );
  }

  if (!user.isAdmin) {
    return (
      <div className="bg-white rounded-3xl border border-slate-100 p-10 text-center max-w-lg mx-auto shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-4 my-8">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-bold text-slate-900">403 — Admin Access Required</h3>
        <p className="text-xs text-slate-500">
          Your account (<span className="font-mono font-semibold text-slate-700">{user.email}</span>) does not have administrator privileges to modify homepage configuration.
        </p>
        <Link
          to="/"
          className="inline-flex items-center px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-full transition-colors"
        >
          Return to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-0 pt-4 sm:pt-0 space-y-6 pb-8 font-sans">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-100 p-5 sm:p-6 shadow-[0_2px_16px_rgba(0,0,0,0.03)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#00b386]/10 text-[#00b386] flex items-center justify-center">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Homepage Stock Cards Admin
            </h1>
            <p className="text-xs text-slate-500">
              Control which companies appear in Active Market Horizon cards &amp; Trending chips on the Home page.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f6f7f9] hover:bg-slate-200/70 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#00b386] hover:bg-[#009973] text-white text-xs font-bold transition-colors shadow-xs cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>

          <Link
            to="/"
            className="px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            View Home →
          </Link>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border flex items-center gap-2 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-sky-50 border-sky-200 text-sky-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Active Market Horizon Cards Manager */}
        <section className="bg-white rounded-3xl border border-slate-100 p-5 sm:p-6 shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#00b386]" />
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Active Market Horizon Cards ({horizonSymbols.length}/12)
              </h2>
            </div>
            <span className="text-[11px] font-mono text-slate-400">Live quotes auto-fetched</span>
          </div>

          {/* Search & Add Stock */}
          <div className="relative">
            <div className="flex items-center bg-[#f6f7f9] rounded-full px-3.5 py-2 focus-within:ring-2 focus-within:ring-[#00b386]/30 focus-within:bg-white border border-transparent focus-within:border-[#00b386]">
              <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <input
                type="text"
                value={horizonQuery}
                onChange={(e) => setHorizonQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && horizonQuery.trim()) {
                    e.preventDefault();
                    addHorizonSymbol(horizonResults[0]?.symbol || horizonQuery);
                  }
                }}
                placeholder="Search or type symbol to add (e.g. ZOMATO, TATAMOTORS)..."
                className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              {horizonQuery.trim() && (
                <button
                  type="button"
                  onClick={() => addHorizonSymbol(horizonQuery)}
                  className="ml-2 px-2.5 py-1 rounded-full bg-[#00b386] text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              )}
            </div>

            {horizonResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-2xl border border-slate-200 shadow-xl z-20 max-h-56 overflow-y-auto divide-y divide-slate-100">
                {horizonResults.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => addHorizonSymbol(item.symbol)}
                    className="px-3.5 py-2 hover:bg-[#f6f7f9] cursor-pointer flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-slate-900">{item.symbol}</span>
                      <span className="text-slate-500 ml-2">{item.name}</span>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-[#00b386]" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Current Horizon Cards List */}
          <div className="space-y-2">
            {horizonSymbols.map((sym, idx) => (
              <div
                key={sym}
                className="flex items-center justify-between p-3 rounded-2xl bg-[#f6f7f9]/80 hover:bg-[#f6f7f9] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-white text-slate-500 text-[11px] font-mono font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="font-mono font-bold text-sm text-slate-900">{sym}</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveItem(horizonSymbols, setHorizonSymbols, idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-white disabled:opacity-30 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(horizonSymbols, setHorizonSymbols, idx, 1)}
                    disabled={idx === horizonSymbols.length - 1}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-white disabled:opacity-30 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHorizonSymbols((prev) => prev.filter((s) => s !== sym))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#eb5b3c] hover:bg-rose-50 cursor-pointer"
                    title="Remove"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Trending Chips Manager */}
        <section className="bg-white rounded-3xl border border-slate-100 p-5 sm:p-6 shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#00b386]" />
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Trending Stock Chips ({trendingChips.length}/16)
              </h2>
            </div>
            <span className="text-[11px] font-mono text-slate-400">Shown below search bar</span>
          </div>

          {/* Search to add chip */}
          <div className="relative">
            <div className="flex items-center bg-[#f6f7f9] rounded-full px-3.5 py-2 focus-within:ring-2 focus-within:ring-[#00b386]/30 focus-within:bg-white border border-transparent focus-within:border-[#00b386]">
              <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <input
                type="text"
                value={trendingQuery}
                onChange={(e) => setTrendingQuery(e.target.value)}
                placeholder="Search company to add to Trending..."
                className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
              />
            </div>

            {trendingResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-2xl border border-slate-200 shadow-xl z-20 max-h-56 overflow-y-auto divide-y divide-slate-100">
                {trendingResults.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => addTrendingChip(item.symbol, item.name?.split(' ')[0] || item.symbol)}
                    className="px-3.5 py-2 hover:bg-[#f6f7f9] cursor-pointer flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-slate-900">{item.symbol}</span>
                      <span className="text-slate-500 ml-2">{item.name}</span>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-[#00b386]" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Or add custom label + symbol */}
          <div className="grid grid-cols-5 gap-2">
            <input
              type="text"
              value={customChipLabel}
              onChange={(e) => setCustomChipLabel(e.target.value)}
              placeholder="Label (e.g. Zomato)"
              className="col-span-2 px-3 py-2 rounded-xl bg-[#f6f7f9] text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00b386]/30"
            />
            <input
              type="text"
              value={customChipSym}
              onChange={(e) => setCustomChipSym(e.target.value)}
              placeholder="Symbol (e.g. ZOMATO)"
              className="col-span-2 px-3 py-2 rounded-xl bg-[#f6f7f9] text-xs font-mono text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00b386]/30"
            />
            <button
              type="button"
              onClick={() => addTrendingChip(customChipSym, customChipLabel)}
              className="col-span-1 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>

          {/* Current Chips List */}
          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {trendingChips.map((chip, idx) => (
              <div
                key={chip.sym}
                className="flex items-center justify-between p-3 rounded-2xl bg-[#f6f7f9]/80 hover:bg-[#f6f7f9] transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-white text-slate-500 text-[11px] font-mono font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <div>
                    <span className="font-semibold text-xs text-slate-900">{chip.label}</span>
                    <span className="ml-2 font-mono text-[11px] text-[#00b386] font-bold">{chip.sym}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveItem(trendingChips, setTrendingChips, idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(trendingChips, setTrendingChips, idx, 1)}
                    disabled={idx === trendingChips.length - 1}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendingChips((prev) => prev.filter((c) => c.sym !== chip.sym))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#eb5b3c] hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
