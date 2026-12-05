import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getLastScreenSymbol } from '../utils/recentSearches';

export default function Footer() {
  const [lastScreenSymbol, setLastScreenSymbol] = useState(getLastScreenSymbol);

  useEffect(() => {
    const updateLastScreen = () => setLastScreenSymbol(getLastScreenSymbol());
    window.addEventListener('last_screen_updated', updateLastScreen);
    return () => window.removeEventListener('last_screen_updated', updateLastScreen);
  }, []);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#0c324e] border-t border-[#14466b] mt-auto font-sans text-slate-200">
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-6 pb-36 md:py-6">
        
        {/* Main Single Row: Brand & Inline Navigation */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 pb-4 border-b border-white/10">
          
          {/* Left: Logo & Tagline */}
          <div className="flex flex-col sm:flex-row items-center gap-2.5 sm:gap-3 text-center sm:text-left">
            <Link to="/" className="inline-flex items-center shrink-0 bg-white px-2.5 py-1 rounded-xl shadow-xs">
              <img 
                src="/logo.png" 
                alt="ProfitSheets" 
                className="h-6 sm:h-7 w-auto object-contain hover:opacity-95 transition-opacity"
              />
            </Link>
            <span className="hidden sm:inline text-white/25">•</span>
            <p className="text-xs text-slate-300 font-medium">
              Stock analysis and screening tool for investors in India.
            </p>
          </div>

          {/* Right: Clean Minimalist Nav Links */}
          <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-200">
            <Link to="/holdings" className="hover:text-[#00d084] transition-colors">
              Holdings
            </Link>
            <Link to="/watchlist" className="hover:text-[#00d084] transition-colors">
              Watchlist
            </Link>
            <Link to="/orders" className="hover:text-[#00d084] transition-colors">
              Paper Trading
            </Link>
            <Link to="/about" className="hover:text-[#00d084] transition-colors">
              About us
            </Link>
            <Link to="/support" className="hover:text-[#00d084] transition-colors">
              Support
            </Link>
          </nav>

        </div>

        {/* Bottom Row: Compact Copyright & Live Telemetry Tags */}
        <div className="pt-3.5 md:pr-20 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-300/80 gap-2 text-center sm:text-left">
          <p>© {currentYear} ProfitSheets Technologies India. All rights reserved.</p>
          <div className="flex items-center gap-2 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 text-[#00d084] font-semibold bg-[#00d084]/10 px-2.5 py-0.5 rounded-full border border-[#00d084]/30">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00d084] animate-pulse"></span>
              NSE &amp; BSE REAL-TIME
            </span>
            <span className="text-slate-200 bg-white/10 px-2.5 py-0.5 rounded-full border border-white/15 font-medium">
              ZERODHA KITE READY
            </span>
          </div>
        </div>

      </div>
    </footer>
  );
}
