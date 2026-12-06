import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getLastScreenSymbol } from '../utils/recentSearches';

export default function Footer() {
  const { user } = useAuth();
  const [lastScreenSymbol, setLastScreenSymbol] = useState(getLastScreenSymbol);

  useEffect(() => {
    const updateLastScreen = () => setLastScreenSymbol(getLastScreenSymbol());
    window.addEventListener('last_screen_updated', updateLastScreen);
    return () => window.removeEventListener('last_screen_updated', updateLastScreen);
  }, []);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#0c324e] border-t border-[#14466b] mt-auto font-sans text-slate-200">
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-8 pb-36 md:py-8">
        
        {/* Main Single Row: Brand & Inline Navigation */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-5 pb-5 border-b border-white/10">
          
          {/* Left: Logo & Tagline */}
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 text-center sm:text-left">
            <Link to="/" className="inline-flex items-center shrink-0 bg-white px-3 py-1.5 rounded-xl">
              <img 
                src="/logo.png" 
                alt="ProfitSheets" 
                className="h-7 sm:h-8 w-auto object-contain hover:opacity-95 transition-opacity"
              />
            </Link>
            <span className="hidden sm:inline text-white/25">•</span>
            <p className="text-sm text-slate-300 font-medium">
              Stock analysis and screening tool for investors in India.
            </p>
          </div>

          {/* Right: Clean Minimalist Nav Links */}
          <nav className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2.5 text-sm font-medium text-slate-200">
            {user && (
              <>
                <Link to="/holdings" className="hover:text-[#00d084] transition-colors">
                  Holdings
                </Link>
                <Link to="/watchlist" className="hover:text-[#00d084] transition-colors">
                  Watchlist
                </Link>
                <Link to="/orders" className="hover:text-[#00d084] transition-colors">
                  Paper Trading
                </Link>
              </>
            )}
            <Link to="/about" className="hover:text-[#00d084] transition-colors">
              About us
            </Link>
            <Link to="/support" className="hover:text-[#00d084] transition-colors">
              Support
            </Link>
          </nav>

        </div>

        {/* Bottom Row: Compact Copyright & Telemetry Tags */}
        <div className="pt-4 md:pr-20 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-300/90 gap-3 text-center sm:text-left">
          <p>© {currentYear} ProfitSheets Technologies India. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 font-mono text-xs">
            <span className="inline-flex items-center gap-2 text-[#00d084] font-medium bg-[#00d084]/10 px-3 py-1 rounded-lg border border-[#00d084]/25">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00d084]"></span>
              NSE &amp; BSE Real-Time
            </span>
            <span className="text-slate-200 bg-white/10 px-3 py-1 rounded-lg border border-white/15 font-medium">
              Zerodha Kite Ready
            </span>
          </div>
        </div>

      </div>
    </footer>
  );
}
