import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  ChevronRight,
  ChevronLeft,
  ArrowUpDown,
  Search,
  RefreshCw,
  TrendingUp,
  BarChart3,
} from 'lucide-react';
import { Skeleton } from './LoadingAnimations';

const INDEX_GROUPS = [
  { id: 'NIFTY 50', label: 'NIFTY 50', group: 'Key Indices' },
  { id: 'NIFTY BANK', label: 'NIFTY BANK', group: 'Key Indices' },
  { id: 'NIFTY NEXT 50', label: 'NIFTY NEXT 50', group: 'Key Indices' },
  { id: 'Nifty IT', label: 'NIFTY IT', group: 'Sectoral' },
  { id: 'Nifty Energy', label: 'NIFTY ENERGY', group: 'Sectoral' },
  { id: 'Nifty Auto', label: 'NIFTY AUTO', group: 'Sectoral' },
  { id: 'Nifty FMCG', label: 'NIFTY FMCG', group: 'Sectoral' },
  { id: 'Nifty Metal', label: 'NIFTY METAL', group: 'Sectoral' },
  { id: 'Nifty Pharma', label: 'NIFTY PHARMA', group: 'Sectoral' },
  { id: 'Nifty Realty', label: 'NIFTY REALTY', group: 'Sectoral' },
];

const PAGE_SIZE = 15;

export default function MarketIndicesBoard({ onSelectCompany }) {
  const [categoryFilter, setCategoryFilter] = useState('ALL'); // 'ALL' | 'Key Indices' | 'Sectoral'
  const [selectedIndex, setSelectedIndex] = useState('NIFTY 50');
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewTab, setViewTab] = useState('OVERVIEW'); // 'OVERVIEW' | 'GAINERS' | 'LOSERS' | 'ACTIVE'
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState({ key: 'name', dir: 'asc' });
  const [page, setPage] = useState(1);

  const visibleIndices = useMemo(() => {
    if (categoryFilter === 'ALL') return INDEX_GROUPS;
    return INDEX_GROUPS.filter((g) => g.group === categoryFilter);
  }, [categoryFilter]);

  const fetchConstituents = async (idxName) => {
    setLoading(true);
    try {
      const res = await axios.get(`/api/stocks/sector/${encodeURIComponent(idxName)}`);
      setCompanies(res.data?.companies || []);
    } catch (err) {
      console.warn('Failed to load index constituents:', err);
      setCompanies([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchConstituents(selectedIndex);
  }, [selectedIndex]);

  const toggleSort = (key) => {
    setPage(1);
    setSortBy((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'name' ? 'asc' : 'desc' }
    );
  };

  const processed = useMemo(() => {
    let list = [...companies];

    if (viewTab === 'GAINERS') {
      list = list.filter((c) => Number(c.changePercent || 0) > 0);
    } else if (viewTab === 'LOSERS') {
      list = list.filter((c) => Number(c.changePercent || 0) < 0);
    } else if (viewTab === 'ACTIVE') {
      list = [...list].sort((a, b) => Number(b.volume || 0) - Number(a.volume || 0));
    }

    const q = searchTerm.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          c.symbol.toLowerCase().includes(q) ||
          (c.name || '').toLowerCase().includes(q)
      );
    }

    if (viewTab !== 'ACTIVE' || sortBy.key !== 'name') {
      list.sort((a, b) => {
        const dir = sortBy.dir === 'asc' ? 1 : -1;
        if (sortBy.key === 'name') {
          return String(a.name || a.symbol).localeCompare(String(b.name || b.symbol)) * dir;
        }
        const av = Number(a[sortBy.key] || 0);
        const bv = Number(b[sortBy.key] || 0);
        return (av - bv) * dir;
      });
    }

    return list;
  }, [companies, viewTab, searchTerm, sortBy]);

  const totalPages = Math.max(1, Math.ceil(processed.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = processed.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section className="reveal-init border-t border-black/[0.08] pt-6 sm:pt-8 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <BarChart3 className="w-4 h-4 text-[#009973]" />
          <h2 className="font-display text-lg sm:text-xl font-bold text-neutral-900 tracking-tight">
            Indices &amp; Constituent Companies
          </h2>
        </div>
        <span className="text-xs text-neutral-500">
          Select an index or sector to view all constituent companies with live NSE quotes
        </span>
      </div>

      {/* Mobile Horizontal Index Selector */}
      <div className="lg:hidden flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {INDEX_GROUPS.map((item) => {
          const active = selectedIndex === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedIndex(item.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#009973] text-white border-[#009973] shadow-xs'
                  : 'bg-white text-neutral-700 border-black/[0.08] hover:bg-neutral-50'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Split Container (Sidebar + Data Table) */}
      <div className="bg-white rounded-2xl border border-black/[0.08] shadow-2xs overflow-hidden flex flex-col lg:flex-row">
        {/* Left Sidebar (Desktop) */}
        <aside className="hidden lg:flex lg:w-60 shrink-0 flex-col border-r border-black/[0.08] bg-[#fafafa]/70">
          <div className="p-3 border-b border-black/[0.06]">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-black/[0.1] bg-white text-xs font-semibold text-neutral-800 focus:outline-none focus:border-[#009973]"
            >
              <option value="ALL">All Indices &amp; Sectors</option>
              <option value="Key Indices">Key Indices</option>
              <option value="Sectoral">Sectoral Indices</option>
            </select>
          </div>

          <div className="flex-1 divide-y divide-black/[0.05] overflow-y-auto max-h-[620px]">
            {visibleIndices.map((item) => {
              const active = selectedIndex === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedIndex(item.id)}
                  className={`w-full px-4 py-3 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    active
                      ? 'bg-white font-bold text-neutral-900 border-l-4 border-l-[#009973]'
                      : 'text-neutral-500 hover:bg-white/80 hover:text-neutral-900 font-medium'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  {active && <ChevronRight className="w-4 h-4 text-[#009973] shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="p-3.5 border-t border-black/[0.06] text-[11px] text-neutral-400 leading-relaxed">
            <strong className="text-neutral-600">Note:</strong> Click any index above or row on the right to open full company financials.
          </div>
        </aside>

        {/* Right Table Panel */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Tabs & Search Toolbar */}
          <div className="px-4 py-3 border-b border-black/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {[
                { id: 'OVERVIEW', label: 'Overview' },
                { id: 'GAINERS', label: 'Gainers' },
                { id: 'LOSERS', label: 'Losers' },
                { id: 'ACTIVE', label: 'Volume' },
              ].map((tab) => {
                const active = viewTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setViewTab(tab.id);
                      setPage(1);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[#009973] text-neutral-900 font-bold'
                        : 'border-transparent text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
              <span className="ml-2 px-2 py-0.5 rounded-md bg-emerald-50 text-[#009973] font-mono text-[11px] font-bold shrink-0">
                {selectedIndex} ({processed.length})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-52">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setPage(1);
                  }}
                  placeholder={`Search in ${selectedIndex}...`}
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-black/[0.08] bg-neutral-50 focus:bg-white focus:outline-none focus:border-[#009973]"
                />
              </div>
              <button
                type="button"
                onClick={() => fetchConstituents(selectedIndex)}
                disabled={loading}
                className="p-1.5 rounded-lg border border-black/[0.08] bg-white hover:bg-neutral-50 text-neutral-600 cursor-pointer"
                title="Refresh quotes"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#009973]' : ''}`} />
              </button>
            </div>
          </div>

          {/* Constituents Table */}
          <div className="overflow-x-hidden sm:overflow-x-auto flex-1">
            <table className="w-full table-fixed sm:table-auto text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/[0.08] bg-[#fafafa] text-neutral-500 font-semibold">
                  <th className="py-2.5 pl-3 pr-1.5 sm:pl-4 sm:pr-3 w-[48%] sm:w-auto">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-neutral-900 cursor-pointer"
                    >
                      <span>Name</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-1.5 sm:px-3 text-right w-[29%] sm:w-auto">
                    <button
                      type="button"
                      onClick={() => toggleSort('price')}
                      className="inline-flex items-center gap-1 hover:text-neutral-900 cursor-pointer"
                    >
                      <span>LTP</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pl-1.5 pr-3 sm:px-3 text-right w-[23%] sm:w-auto">
                    <button
                      type="button"
                      onClick={() => toggleSort('changePercent')}
                      className="inline-flex items-center gap-1 hover:text-neutral-900 cursor-pointer"
                    >
                      <span>%Chg</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">
                    <button
                      type="button"
                      onClick={() => toggleSort('change')}
                      className="inline-flex items-center gap-1 hover:text-neutral-900 cursor-pointer"
                    >
                      <span>Chg</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => toggleSort('volume')}
                      className="inline-flex items-center gap-1 hover:text-neutral-900 cursor-pointer"
                    >
                      <span>Volume</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right hidden lg:table-cell">Day High</th>
                  <th className="py-2.5 px-3 text-right hidden lg:table-cell">Day Low</th>
                  <th className="py-2.5 pl-3 pr-4 text-right hidden sm:table-cell">Analysis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {loading ? (
                  Array.from({ length: 8 }).map((_, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pl-3 pr-1.5 sm:pl-4 sm:pr-3">
                        <div className="space-y-1">
                          <Skeleton className="h-3.5 w-28 sm:w-32 rounded" />
                          <Skeleton className="h-2.5 w-16 rounded" subtle />
                        </div>
                      </td>
                      <td className="py-2.5 px-1.5 sm:px-3"><Skeleton className="h-3.5 w-16 rounded ml-auto" /></td>
                      <td className="py-2.5 pl-1.5 pr-3 sm:px-3"><Skeleton className="h-4 w-12 rounded ml-auto" /></td>
                      <td className="py-2.5 px-3 hidden sm:table-cell"><Skeleton className="h-3.5 w-14 rounded ml-auto" subtle /></td>
                      <td className="py-2.5 px-3 hidden md:table-cell"><Skeleton className="h-3.5 w-20 rounded ml-auto" subtle /></td>
                      <td className="py-2.5 px-3 hidden lg:table-cell"><Skeleton className="h-3.5 w-14 rounded ml-auto" subtle /></td>
                      <td className="py-2.5 px-3 hidden lg:table-cell"><Skeleton className="h-3.5 w-12 rounded ml-auto" subtle /></td>
                      <td className="py-2.5 pl-3 pr-4 hidden sm:table-cell"><Skeleton className="h-6 w-14 rounded-lg ml-auto" /></td>
                    </tr>
                  ))
                ) : pagedRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-neutral-400">
                      No matching companies found in {selectedIndex}.
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((c) => {
                    const isUp = Number(c.changePercent || 0) >= 0;
                    const colorCls = isUp ? 'text-[#009973]' : 'text-[#dc2626]';
                    return (
                      <tr
                        key={c.symbol}
                        onClick={() => onSelectCompany(c.symbol)}
                        className="hover:bg-emerald-50/40 transition-colors cursor-pointer group"
                      >
                        <td className="py-2.5 sm:py-3 pl-3 pr-1.5 sm:pl-4 sm:pr-3">
                          <div className="font-bold text-[11px] sm:text-xs text-neutral-900 group-hover:text-[#009973] transition-colors truncate">
                            {c.name}
                          </div>
                          <div className="text-[10px] font-mono text-neutral-400 truncate">
                            {c.symbol} · NSE
                          </div>
                        </td>
                        <td className={`py-2.5 sm:py-3 px-1.5 sm:px-3 text-right font-mono text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap ${colorCls}`}>
                          {c.price > 0
                            ? `₹${Number(c.price).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : '—'}
                        </td>
                        <td className={`py-2.5 sm:py-3 pl-1.5 pr-3 sm:px-3 text-right font-mono text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap ${colorCls}`}>
                          {isUp ? '+' : ''}
                          {Number(c.changePercent || 0).toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-neutral-700 tabular-nums hidden sm:table-cell">
                          {Number(c.change || 0) >= 0 ? '+' : ''}
                          {Number(c.change || 0).toFixed(2)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-neutral-700 tabular-nums hidden md:table-cell">
                          {Number(c.volume || 0) > 0 ? Number(c.volume).toLocaleString('en-IN') : '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-neutral-600 tabular-nums hidden lg:table-cell">
                          {c.high > 0 ? `₹${Number(c.high).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-neutral-600 tabular-nums hidden lg:table-cell">
                          {c.low > 0 ? `₹${Number(c.low).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                        </td>
                        <td className="py-3 pl-3 pr-4 text-right hidden sm:table-cell">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-black/[0.1] bg-white group-hover:border-[#009973] group-hover:text-[#009973] text-[11px] font-semibold text-neutral-700 transition-colors">
                            <TrendingUp className="w-3 h-3" />
                            <span>Analysis</span>
                            <ChevronRight className="w-3 h-3" />
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {processed.length > PAGE_SIZE && (
            <div className="px-4 py-2.5 border-t border-black/[0.06] bg-[#fafafa]/60 flex items-center justify-between text-xs text-neutral-500">
              <span className="font-mono">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, processed.length)} of {processed.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="w-7 h-7 rounded-full border border-black/[0.1] bg-white hover:bg-neutral-50 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono font-semibold text-neutral-800 px-1.5">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="w-7 h-7 rounded-full border border-black/[0.1] bg-white hover:bg-neutral-50 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

