import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user } = useAuth();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="shrink-0 w-full bg-[#f9fcfa] border-t border-[#b6ccc1] mt-auto font-sans text-[#142d36] pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
      {/* Subtle Script Brand Signature Watermark */}
      <div className="w-full max-w-[1800px] mx-auto px-[clamp(12px,4.5vw,96px)] pt-5 pb-2 flex items-center justify-center md:justify-between gap-4">
        <Link
          to="/"
          aria-label="ProfitSheets"
          className="select-none text-3xl sm:text-4xl tracking-wide text-[#009973]/30 hover:text-[#009973]/45 transition-colors leading-none"
          style={{ fontFamily: "'Pacifico', cursive" }}
        >
          ProfitSheets
        </Link>

        <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-neutral-700 shrink-0">
          {user && (
            <>
              <Link to="/holdings" className="hover:text-[#009973] transition-colors">
                Holdings
              </Link>
              <Link to="/watchlist" className="hover:text-[#009973] transition-colors">
                Watchlist
              </Link>
              <Link to="/orders" className="hover:text-[#009973] transition-colors">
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

      {/* Bottom Legal Line */}
      <div className="w-full max-w-[1800px] mx-auto px-[clamp(12px,4.5vw,96px)] pb-3 pt-1 flex items-center justify-center md:justify-between gap-3 text-[11px] text-neutral-500">
        <div className="flex items-center gap-2 min-w-0">
          <Link to="/" className="font-semibold text-neutral-700 hover:text-[#009973] transition-colors truncate">
            © {currentYear} ProfitSheets
          </Link>
          <span className="text-neutral-300">•</span>
          <span>NSE &amp; BSE</span>
        </div>
        <span className="hidden md:inline text-[11px] text-neutral-400">
          Investments made simple
        </span>
      </div>
    </footer>
  );
}
