import React, { useState, useEffect, useMemo } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Newspaper,
  Clock,
  RefreshCw,
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Search,
  X,
  Share2,
  Check,
  LayoutGrid,
  List,
  Sparkles,
} from 'lucide-react';
import axios from 'axios';
import { NewsGridSkeleton, NewsDetailSkeleton } from '../components/LoadingAnimations';
import GoogleAdSlot from '../components/GoogleAdSlot';

const DEFAULT_CATEGORIES = ['Markets', 'Stocks', 'Earnings', 'Economy', 'IPO', 'Global'];

function estimateReadTime(text = '') {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 180));
  return `${mins} min read`;
}

function formatDate(rawDatetime) {
  const rawTs = Number(rawDatetime || Date.now());
  const tsMs = rawTs > 1e12 ? rawTs : rawTs * 1000;
  const d = new Date(tsMs);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} · ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function formatRelativeTime(rawDatetime) {
  const rawTs = Number(rawDatetime || Date.now());
  const tsMs = rawTs > 1e12 ? rawTs : rawTs * 1000;
  const diffMin = Math.floor((Date.now() - tsMs) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(tsMs).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export default function NewsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('GRID'); // 'GRID' | 'LIST'
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    fetchMarketNews();
  }, []);

  const fetchMarketNews = async (force = false) => {
    setLoading(true);
    try {
      const res = await axios.get('/api/news/market', force ? { skipCache: true } : undefined);
      setNews(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.warn('Failed to load news:', err);
      setNews([]);
    } finally {
      setLoading(false);
    }
  };

  // Build ordered category list with live counts (dynamic admin categories + default market tabs)
  const categoryStats = useMemo(() => {
    const counts = new Map();
    for (const item of news) {
      const cat = String(item.category || 'Markets').trim();
      if (!cat) continue;
      const key = cat.toLowerCase();
      const prev = counts.get(key);
      counts.set(key, { label: prev?.label || cat, count: (prev?.count || 0) + 1 });
    }

    const list = [{ key: 'ALL', label: 'All News', count: news.length }];
    const added = new Set(['all']);

    // Add categories that actually have articles first
    for (const [key, val] of counts.entries()) {
      added.add(key);
      list.push({ key: val.label, label: val.label, count: val.count });
    }
    // Append standard financial desk categories so the bar always feels complete
    for (const def of DEFAULT_CATEGORIES) {
      if (!added.has(def.toLowerCase())) {
        added.add(def.toLowerCase());
        list.push({ key: def, label: def, count: 0 });
      }
    }
    return list;
  }, [news]);

  const filteredNews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return news.filter((item) => {
      const catMatch =
        filter === 'ALL' ||
        String(item.category || 'Markets').trim().toLowerCase() === filter.toLowerCase();
      if (!catMatch) return false;
      if (!q) return true;
      return (
        String(item.headline || '').toLowerCase().includes(q) ||
        String(item.summary || '').toLowerCase().includes(q) ||
        String(item.category || '').toLowerCase().includes(q) ||
        String(item.source || '').toLowerCase().includes(q)
      );
    });
  }, [news, filter, searchQuery]);

  const handleCopyShare = async (articleId) => {
    try {
      const url = `${window.location.origin}/news/${articleId}`;
      await navigator.clipboard.writeText(url);
      setCopiedId(articleId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (_) {}
  };

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  // ---------------------------------------------------------------------------
  // SINGLE ARTICLE READER VIEW
  // ---------------------------------------------------------------------------
  if (id) {
    const article = news.find((item) => String(item.id) === String(id));
    const otherNews = news.filter((item) => String(item.id) !== String(id)).slice(0, 3);

    return (
      <div className="w-full py-4 sm:py-6 space-y-8 font-sans">
        {/* Top Breadcrumb & Share Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#b6ccc1]">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => navigate('/news')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#b6ccc1] bg-[#eaf2ee] hover:bg-[#dfebe5] font-bold text-[#142d36] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All News</span>
            </button>
            {article?.category && (
              <>
                <span className="text-[#7c949c]">/</span>
                <span className="font-mono font-bold uppercase tracking-wider text-[11px] text-[#008261]">
                  {article.category}
                </span>
              </>
            )}
          </div>

          {article && (
            <button
              type="button"
              onClick={() => handleCopyShare(article.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#b6ccc1] bg-transparent hover:bg-[#eaf2ee] text-xs font-semibold text-[#142d36] transition-colors cursor-pointer"
            >
              {copiedId === article.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#009973]" />
                  <span className="text-[#008261]">Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[#567079]" />
                  <span>Share</span>
                </>
              )}
            </button>
          )}
        </div>

        {loading ? (
          <NewsDetailSkeleton />
        ) : !article ? (
          <div className="py-16 text-center space-y-3 max-w-md mx-auto">
            <Newspaper className="w-10 h-10 text-[#7c949c] mx-auto" />
            <h2 className="font-display text-2xl font-bold text-[#142d36]">Article Not Found</h2>
            <p className="text-xs sm:text-sm text-[#567079]">
              This briefing may have been removed or moved to another category.
            </p>
            <Link
              to="/news"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#009973] hover:bg-[#008261] text-white text-xs font-bold transition-colors"
            >
              Return to Newsroom
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-[200px_minmax(0,1fr)_200px] 2xl:grid-cols-[240px_minmax(0,1fr)_240px] gap-6 items-start">
            {/* PC Left Sticky Vertical Ad Rail */}
            <aside className="hidden xl:block sticky top-20">
              <GoogleAdSlot
                key={`article-left-${id}`}
                variant="skyscraper"
                adSlot="6303077718"
                slotLabel="Article Left Sponsor"
              />
            </aside>

            <article className="max-w-4xl mx-auto w-full space-y-6">
            {/* Editorial Meta & Headline */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-[#e4f4ec] border border-[#b6ccc1] text-[#008261] font-mono text-[11px] font-bold uppercase tracking-wider">
                  {article.category || 'Markets'}
                </span>
                <span className="font-semibold text-[#142d36]">
                  {article.source || 'ProfitSheets Desk'}
                </span>
                <span className="text-[#9cb2a7]">•</span>
                <span className="inline-flex items-center gap-1 font-mono text-[#567079]">
                  <Clock className="w-3.5 h-3.5 text-[#009973]" />
                  {formatDate(article.datetime)}
                </span>
                <span className="text-[#9cb2a7]">•</span>
                <span className="font-mono text-[#567079]">
                  {estimateReadTime(article.summary || article.headline)}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-bold text-[#142d36] leading-[1.15] tracking-tight">
                {article.headline}
              </h1>
            </div>

            {/* Cover Image */}
            {article.image && (
              <div className="w-full aspect-[16/9] max-h-[440px] rounded-2xl overflow-hidden border border-[#b6ccc1] bg-[#eaf2ee]">
                <img
                  src={article.image}
                  alt={article.headline}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Article Body */}
            <div className="pt-2 border-t border-[#c2d6cc] text-sm sm:text-base lg:text-[17px] text-[#223d46] leading-[1.85] whitespace-pre-line">
              {article.summary || article.headline}
            </div>
            </article>

            {/* PC Right Sticky Vertical Ad Rail */}
            <aside className="hidden xl:block sticky top-20">
              <GoogleAdSlot
                key={`article-right-${id}`}
                variant="skyscraper"
                adSlot="7506474019"
                slotLabel="Article Right Sponsor"
              />
            </aside>
          </div>
        )}

        <GoogleAdSlot key={`article-ad-${id}`} variant="billboard" adSlot="2451942518" slotLabel="Article Sponsor" />

        {/* More Stories */}
        {otherNews.length > 0 && (
          <section className="space-y-4 pt-4 border-t border-[#b6ccc1]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#142d36]">
                More From ProfitSheets Newsroom
              </h2>
              <Link
                to="/news"
                className="text-xs font-bold text-[#008261] hover:underline inline-flex items-center gap-1"
              >
                <span>View all</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 border-y border-[#b6ccc1] divide-y md:divide-y-0 md:divide-x divide-[#b6ccc1]">
              {otherNews.map((item) => (
                <Link
                  key={item.id}
                  to={`/news/${item.id}`}
                  className="group p-4 sm:p-5 hover:bg-[#eaf2ee]/70 transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    {item.image ? (
                      <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#e7f0ec] border border-[#c2d6cc]">
                        <img
                          src={item.image}
                          alt={item.headline}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[16/9] rounded-xl bg-[#eaf2ee] border border-[#c2d6cc] flex items-center justify-center">
                        <Newspaper className="w-7 h-7 text-[#7c949c]" />
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="font-bold uppercase tracking-wider text-[#008261]">
                        {item.category || 'Markets'}
                      </span>
                      <span className="text-[#567079]">{formatRelativeTime(item.datetime)}</span>
                    </div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#142d36] group-hover:text-[#008261] transition-colors line-clamp-2 leading-snug">
                      {item.headline}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-[#008261] inline-flex items-center gap-1">
                    <span>Read briefing</span>
                    <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // MAIN NEWSROOM FEED VIEW
  // ---------------------------------------------------------------------------
  const showFeaturedLead = filter === 'ALL' && !searchQuery.trim() && filteredNews.length > 0;
  const leadArticle = showFeaturedLead ? filteredNews[0] : null;
  const gridArticles = showFeaturedLead ? filteredNews.slice(1) : filteredNews;

  return (
    <div className="w-full py-3 sm:py-5 space-y-6 font-sans">
      {/* Editorial Masthead (Clean, Open, No Heavy Box) */}
      <header className="pb-5 border-b border-[#b6ccc1] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#008261]">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10b981] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#009973]" />
            </span>
            <span>ProfitSheets Market Desk</span>
            <span className="text-[#9cb2a7]">•</span>
            <span className="text-[#567079] font-semibold">{todayLabel}</span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#142d36] tracking-tight leading-tight">
            Market News &amp; Editorial Briefings
          </h1>
          <p className="text-xs sm:text-sm text-[#567079] max-w-2xl">
            Curated equity updates, earnings takeaways, and macro briefings across NSE, BSE, and global markets.
          </p>
        </div>

        {/* Search + View Toggle + Refresh Controls */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#567079] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search news, stocks, topics..."
              className="w-full pl-8 pr-8 py-2 rounded-full border border-[#b6ccc1] bg-[#fbfdfc] focus:border-[#009973] focus:outline-none text-xs text-[#142d36] placeholder:text-[#78929b]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear news search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#567079] hover:text-[#142d36] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Grid / List View Switcher */}
          <div className="inline-flex items-center p-0.5 rounded-full border border-[#b6ccc1] bg-[#eaf2ee]">
            <button
              type="button"
              onClick={() => setViewMode('GRID')}
              title="Editorial Grid View"
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                viewMode === 'GRID'
                  ? 'bg-[#009973] text-white'
                  : 'text-[#567079] hover:text-[#142d36]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              title="Compact Briefing List"
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                viewMode === 'LIST'
                  ? 'bg-[#009973] text-white'
                  : 'text-[#567079] hover:text-[#142d36]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => fetchMarketNews(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#b6ccc1] bg-[#eaf2ee] hover:bg-[#dfebe5] text-xs font-bold text-[#142d36] transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#008261] ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </header>

      {/* Smooth Category Filter Bar with Live Counts */}
      <nav aria-label="News categories" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {categoryStats.map((cat) => {
          const isActive = filter.toLowerCase() === cat.key.toLowerCase();
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setFilter(cat.key)}
              className={`relative px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 border ${
                isActive
                  ? 'text-white border-[#009973]'
                  : 'text-[#4c6872] hover:text-[#142d36] border-[#c2d6cc] bg-transparent hover:bg-[#eaf2ee]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="newsCategoryActivePill"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="absolute inset-0 rounded-full bg-[#009973]"
                />
              )}
              <span className="relative z-10">{cat.label}</span>
              <span
                className={`relative z-10 font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-[#e5efea] text-[#567079]'
                }`}
              >
                {cat.count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Loading / Empty / Feed States */}
      {loading ? (
        <NewsGridSkeleton count={6} />
      ) : filteredNews.length === 0 ? (
        <div className="py-16 text-center space-y-3 border-y border-[#b6ccc1]">
          <Newspaper className="w-10 h-10 text-[#7c949c] mx-auto" />
          <div className="space-y-1">
            <p className="font-display text-lg font-bold text-[#142d36]">
              {searchQuery
                ? `No briefings matching "${searchQuery}"`
                : filter !== 'ALL'
                ? `No briefings in "${filter}" yet`
                : 'No news published yet'}
            </p>
            <p className="text-xs text-[#567079]">
              {searchQuery || filter !== 'ALL'
                ? 'Try switching to All News or clearing your search filter.'
                : 'Articles published from the ProfitSheets Admin desk will appear here.'}
            </p>
          </div>
          {(searchQuery || filter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setFilter('ALL');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#009973] hover:bg-[#008261] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Show All News
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {/* FEATURED LEAD STORY HERO */}
          {leadArticle && (
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="pb-8 border-b border-[#b6ccc1]"
            >
              <Link
                to={`/news/${leadArticle.id}`}
                className="group grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center"
              >
                {/* Lead Cover Image */}
                <div className="lg:col-span-7 aspect-[16/9] rounded-2xl overflow-hidden border border-[#b6ccc1] bg-[#eaf2ee] relative">
                  {leadArticle.image ? (
                    <img
                      src={leadArticle.image}
                      alt={leadArticle.headline}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#e4f4ec] to-[#eaf2ee]">
                      <Newspaper className="w-12 h-12 text-[#009973]/40" />
                      <span className="text-xs font-mono uppercase tracking-widest text-[#567079]">
                        ProfitSheets Featured Briefing
                      </span>
                    </div>
                  )}
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#142d36]/85 backdrop-blur-sm text-white text-[10px] font-mono font-bold uppercase tracking-wider">
                    <Sparkles className="w-3 h-3 text-emerald-300" />
                    Lead Story
                  </span>
                </div>

                {/* Lead Copy */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#e4f4ec] border border-[#b6ccc1] text-[#008261] font-bold uppercase tracking-wider">
                      {leadArticle.category || 'Markets'}
                    </span>
                    <span className="text-[#567079]">{formatRelativeTime(leadArticle.datetime)}</span>
                    <span className="text-[#9cb2a7]">•</span>
                    <span className="text-[#567079]">{estimateReadTime(leadArticle.summary)}</span>
                  </div>

                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142d36] group-hover:text-[#008261] transition-colors leading-[1.18]">
                    {leadArticle.headline}
                  </h2>

                  <p className="text-sm text-[#4f6972] leading-relaxed line-clamp-4">
                    {leadArticle.summary}
                  </p>

                  <div className="pt-2 flex items-center justify-between border-t border-[#c2d6cc]">
                    <span className="text-xs font-semibold text-[#567079]">
                      {leadArticle.source || 'ProfitSheets Desk'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#008261]">
                      <span>Read Full Briefing</span>
                      <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              </Link>
            </motion.section>
          )}

          {/* Mid-page News Sponsor */}
          <GoogleAdSlot key={`news-mid-${filter}`} variant="billboard" adSlot="6303077718" slotLabel="News Desk Sponsor" />

          {/* REMAINING BRIEFINGS: HAIRLINE GRID OR COMPACT LIST */}
          {gridArticles.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#142d36]">
                  {filter === 'ALL' ? 'Latest Market Briefings' : `${filter} Briefings`}
                </h2>
                <span className="text-xs font-mono text-[#567079]">
                  {gridArticles.length} {gridArticles.length === 1 ? 'story' : 'stories'}
                </span>
              </div>

              {viewMode === 'LIST' ? (
                <div className="border-y border-[#b6ccc1] divide-y divide-[#b6ccc1]">
                  {gridArticles.map((item, idx) => (
                    <Link
                      key={item.id || idx}
                      to={`/news/${item.id}`}
                      className="group py-4 px-2 sm:px-3 hover:bg-[#eaf2ee]/70 transition-colors flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                          <span className="font-bold uppercase tracking-wider text-[#008261]">
                            {item.category || 'Markets'}
                          </span>
                          <span className="text-[#9cb2a7]">•</span>
                          <span className="text-[#567079]">{item.source || 'ProfitSheets Desk'}</span>
                          <span className="text-[#9cb2a7]">•</span>
                          <span className="text-[#567079]">{formatRelativeTime(item.datetime)}</span>
                          <span className="text-[#9cb2a7]">•</span>
                          <span className="text-[#567079]">{estimateReadTime(item.summary)}</span>
                        </div>
                        <h3 className="font-display text-base sm:text-lg font-bold text-[#142d36] group-hover:text-[#008261] transition-colors line-clamp-2 leading-snug">
                          {item.headline}
                        </h3>
                        <p className="text-xs text-[#567079] line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>

                      {item.image && (
                        <div className="w-24 h-16 sm:w-32 sm:h-20 rounded-xl overflow-hidden border border-[#c2d6cc] bg-[#eaf2ee] shrink-0">
                          <img
                            src={item.image}
                            alt={item.headline}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-[#b6ccc1]">
                  {gridArticles.map((item, idx) => (
                    <Link
                      key={item.id || idx}
                      to={`/news/${item.id}`}
                      className="group border-b border-[#b6ccc1] md:border-r md:[&:nth-child(2n)]:border-r-0 lg:[&:nth-child(2n)]:border-r lg:[&:nth-child(3n)]:border-r-0 p-4 sm:p-5 hover:bg-[#eaf2ee]/70 transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="aspect-[16/9] w-full rounded-xl overflow-hidden border border-[#c2d6cc] bg-[#eaf2ee] relative">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.headline}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-[#e4f4ec] to-[#eaf2ee]">
                              <Newspaper className="w-8 h-8 text-[#009973]/35" />
                            </div>
                          )}
                          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#f4f8f6]/92 backdrop-blur-sm border border-[#c2d6cc] text-[#008261] text-[10px] font-mono font-bold uppercase tracking-wider">
                            {item.category || 'Markets'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono text-[#567079]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#009973]" />
                            {formatRelativeTime(item.datetime)}
                          </span>
                          <span>{estimateReadTime(item.summary)}</span>
                        </div>

                        <h3 className="font-display text-base font-bold text-[#142d36] group-hover:text-[#008261] transition-colors line-clamp-2 leading-snug">
                          {item.headline}
                        </h3>

                        <p className="text-xs text-[#567079] line-clamp-3 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#c9dbd2] flex items-center justify-between text-xs">
                        <span className="text-[11px] font-medium text-[#567079] truncate max-w-[160px]">
                          {item.source || 'ProfitSheets Desk'}
                        </span>
                        <span className="font-bold text-[#008261] inline-flex items-center gap-0.5 shrink-0">
                          <span>Read</span>
                          <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <GoogleAdSlot key={`news-bot-${filter}`} variant="billboard" adSlot="2451942518" slotLabel="News Feed Sponsor" />
    </div>
  );
}
