import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user } = useAuth();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="hidden md:block shrink-0 w-full bg-white border-t border-black/[0.08] mt-auto font-sans text-neutral-800">
      <div className="w-full max-w-[1720px] mx-auto px-6 lg:px-8 xl:px-10 py-3 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Link to="/" className="font-semibold text-neutral-900 hover:text-[#009973] transition-colors truncate">
            © {currentYear} ProfitSheets
          </Link>
          <span className="hidden sm:inline text-neutral-400">•</span>
          <span className="hidden sm:inline text-neutral-700">NSE &amp; BSE</span>
        </div>

        <nav className="flex items-center gap-4 sm:gap-5 font-medium text-neutral-800 shrink-0">
          {user && (
            <>
              <Link to="/holdings" className="hidden sm:inline hover:text-[#009973] transition-colors">
                Holdings
              </Link>
              <Link to="/watchlist" className="hidden sm:inline hover:text-[#009973] transition-colors">
                Watchlist
              </Link>
              <Link to="/orders" className="hidden sm:inline hover:text-[#009973] transition-colors">
                Orders
              </Link>
            </>
          )}
          <Link to="/about" className="hover:text-[#009973] transition-colors">
            About
          </Link>
          <Link to="/support" className="hover:text-[#009973] transition-colors">
            Support
          </Link>
        </nav>
      </div>
    </footer>
  );
}
