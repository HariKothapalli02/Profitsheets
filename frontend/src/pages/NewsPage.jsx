import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Newspaper, Clock, RefreshCw, ArrowLeft, ChevronRight } from 'lucide-react';
import axios from 'axios';

export default function NewsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    fetchMarketNews();
  }, []);

  const fetchMarketNews = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/news/market');
      setNews(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.warn('Failed to load news:', err);
      setNews([]);
    } finally {
      setLoading(false);
    }
  };

  const categories = ['ALL', ...Array.from(new Set(news.map((n) => n.category).filter(Boolean)))];

  const filteredNews = news.filter((item) => {
    if (filter === 'ALL') return true;
    return item.category?.toLowerCase() === filter.toLowerCase();
  });

  const formatDate = (rawDatetime) => {
    const rawTs = Number(rawDatetime || Date.now());
    const tsMs = rawTs > 1e12 ? rawTs : rawTs * 1000;
    const d = new Date(tsMs);
    return `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} · ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  // Single Article Reader View (inside our website, zero external redirects)
  if (id) {
    const article = news.find((item) => String(item.id) === String(id));
    const otherNews = news.filter((item) => String(item.id) !== String(id)).slice(0, 3);

    return (
      <div className="space-y-3 px-3 sm:px-0 pb-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/news')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-2xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All News</span>
          </button>
        </div>

        {loading ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 space-y-4">
            <div className="h-64 bg-slate-100 rounded-2xl animate-pulse" />
            <div className="h-8 bg-slate-200 rounded w-3/4 animate-pulse" />
            <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
            <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse" />
          </div>
        ) : !article ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center space-y-2">
            <Newspaper className="w-10 h-10 text-slate-300 mx-auto" />
            <h2 className="font-display text-xl font-bold text-slate-900">Article Not Found</h2>
            <p className="text-xs text-slate-500">This news post may have been removed by the administrator.</p>
            <Link
              to="/news"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#009973] text-white text-xs font-bold"
            >
              Return to News Feed
            </Link>
          </div>
        ) : (
          <article className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-sm">
            {article.image && (
              <div className="w-full h-56 sm:h-80 md:h-96 bg-slate-100 relative overflow-hidden">
                <img
                  src={article.image}
                  alt={article.headline}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-[#009973] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                    {article.category || 'Featured'}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-slate-900 text-[11px] font-bold shadow-sm">
                    {article.source || 'ProfitSheets Desk'}
                  </span>
                </div>
              </div>
            )}

            <div className="p-6 sm:p-8 lg:p-10 space-y-5">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                <Clock className="w-3.5 h-3.5 text-[#009973]" />
                <span>{formatDate(article.datetime)}</span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 leading-tight">
                {article.headline}
              </h1>

              <div className="border-t border-slate-100 pt-5 text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {article.summary || article.headline}
              </div>
            </div>
          </article>
        )}

        {otherNews.length > 0 && (
          <div className="space-y-3 pt-2">
            <h2 className="font-display text-lg font-bold text-slate-900 px-1">More From ProfitSheets News</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {otherNews.map((item) => (
                <Link
                  key={item.id}
                  to={`/news/${item.id}`}
                  className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:border-emerald-300 transition-all flex flex-col justify-between group"
                >
                  <div>
                    <div className="h-32 bg-slate-100 overflow-hidden">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.headline}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-100">
                          <Newspaper className="w-8 h-8 text-slate-300" />
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <span className="text-[10px] font-mono font-bold uppercase text-[#009973]">
                        {item.category || 'Featured'}
                      </span>
                      <h3 className="text-xs font-bold text-slate-900 mt-1 line-clamp-2 group-hover:text-[#009973]">
                        {item.headline}
                      </h3>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 px-3 sm:px-0 pb-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-emerald-50/90 via-teal-50/40 to-white rounded-2xl p-4 sm:p-5 border border-emerald-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-100/80 text-[#009973] text-xs font-bold mb-2">
            <Newspaper className="w-3.5 h-3.5" />
            <span className="uppercase tracking-wider">PROFITSHEETS EDITORIAL &amp; UPDATES</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Market News &amp; Featured Briefings
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Curated market briefings and announcements published directly on ProfitSheets.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchMarketNews}
          className="self-start md:self-auto px-5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-2xl text-xs font-bold text-slate-700 shadow-sm transition-all flex items-center space-x-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh News</span>
        </button>
      </div>

      {/* Category Filter Pills */}
      {categories.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filter === cat
                  ? 'bg-[#009973] text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* News Feed Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs">
              <div className="h-44 bg-slate-100 rounded-xl animate-pulse" />
              <div className="h-5 bg-slate-200 rounded-md w-5/6 animate-pulse" />
              <div className="h-3.5 bg-slate-100 rounded w-full animate-pulse" />
            </div>
          ))}
        </div>
      ) : filteredNews.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 text-center text-slate-500 shadow-sm">
          <Newspaper className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-base font-bold text-slate-900">No news published yet.</p>
          <p className="text-xs text-slate-400 mt-1">Articles published by the Admin will appear here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {filteredNews.map((item, idx) => (
            <Link
              key={item.id || idx}
              to={`/news/${item.id}`}
              className="group bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] hover:shadow-[0_16px_32px_-8px_rgba(0,153,115,0.14)] hover:border-emerald-300 transition-all duration-300 flex flex-col justify-between"
            >
              <div>
                <div className="h-40 w-full bg-slate-100 overflow-hidden relative">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.headline}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-tr from-emerald-100 to-teal-50 flex items-center justify-center">
                      <Newspaper className="w-10 h-10 text-emerald-300" />
                    </div>
                  )}
                  <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-md text-slate-800 text-[10px] font-bold px-2.5 py-1 rounded-full border border-white/40 shadow-sm">
                    {item.source || 'ProfitSheets Desk'}
                  </span>
                  <span className="absolute top-3 right-3 bg-[#009973] text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm uppercase tracking-wider">
                    {item.category || 'Featured'}
                  </span>
                </div>

                <div className="p-3.5 sm:p-4">
                  <div className="flex items-center space-x-2 text-[10px] text-slate-400 mb-2 font-mono">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>{formatDate(item.datetime)}</span>
                  </div>

                  <h3 className="font-bold text-base text-slate-900 group-hover:text-[#009973] transition-colors line-clamp-2 leading-snug">
                    {item.headline}
                  </h3>

                  <p className="text-xs text-slate-500 mt-2 line-clamp-3 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#009973]">
                <span>Read Article</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
