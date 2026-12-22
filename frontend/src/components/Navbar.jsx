import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Search,
  User,
  ChevronDown,
  LogOut,
  Building2,
  ChevronRight,
  Loader2,
  Wallet,
  Zap,
  Clock,
  Bookmark,
  Menu,
  X,
  SlidersHorizontal,
  History
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useKite } from '../context/KiteContext';
import { getRecentSearches, addRecentSearch, getLastScreenSymbol } from '../utils/recentSearches';
import { getStoredWatchlist } from '../utils/watchlist';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { isConfigured, setIsModalOpen } = useKite();
  const location = useLocation();
  const navigate = useNavigate();

  const isHomePage = location.pathname === '/' || location.pathname === '/markets';

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const navTrackRef = useRef(null);
  const navItemRefs = useRef({});
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 0, accent: '#00d084', visible: false });
  const [isSearching, setIsSearching] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [watchlistCount, setWatchlistCount] = useState(0);
  const [lastScreenSymbol, setLastScreenSymbol] = useState(() => getLastScreenSymbol(user?.id));

  const navSearchRef = useRef(null);

  // Update watchlist count & last viewed screen per user
  useEffect(() => {
    const updateCount = () => {
      const list = user ? getStoredWatchlist(user.id) : [];
      setWatchlistCount(list.length);
    };
    const updateLastScreen = () => setLastScreenSymbol(getLastScreenSymbol(user?.id));
    updateCount();
    updateLastScreen();
    window.addEventListener('watchlist_updated', updateCount);
    window.addEventListener('last_screen_updated', updateLastScreen);
    return () => {
      window.removeEventListener('watchlist_updated', updateCount);
      window.removeEventListener('last_screen_updated', updateLastScreen);
    };
  }, [user?.id]);

  useEffect(() => {
    setRecentSearches(getRecentSearches());
    setMobileMenuOpen(false); // Close mobile menu on page transition
  }, [location.pathname]);

  // Click outside to close nav search dropdown
  useEffect(() => {
    function handleClickOutside(e) {
      if (navSearchRef.current && !navSearchRef.current.contains(e.target)) {
        setIsFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search on company/report pages
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await axios.get(`/api/stocks/search?q=${encodeURIComponent(searchQuery)}`);
        setSearchResults(res.data || []);
        setSelectedIndex(-1);
      } catch (e) {
        console.warn('Navbar search error:', e);
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectStock = (item) => {
    addRecentSearch(item.symbol);
    navigate(`/company/${item.symbol}`);
    setSearchQuery('');
    setSearchResults([]);
    setSelectedIndex(-1);
    setIsFocused(false);
    setMobileMenuOpen(false);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (searchResults.length === 0) return;
      e.preventDefault();
      setSelectedIndex(prev => (prev < searchResults.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      if (searchResults.length === 0) return;
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : searchResults.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && searchResults[selectedIndex]) {
        handleSelectStock(searchResults[selectedIndex]);
      } else if (searchResults.length > 0) {
        handleSelectStock(searchResults[0]);
      } else if (searchQuery.trim()) {
        handleSelectStock({ symbol: searchQuery.trim().toUpperCase() });
      }
    } else if (e.key === 'Escape') {
      setIsFocused(false);
    }
  };

  const navItems = useMemo(() => {
    const list = [
      {
        id: 'explore',
        label: 'Explore',
        to: '/',
        accent: '#00d084',
        isActive: location.pathname === '/' || location.pathname === '/markets',
      },
      {
        id: 'screens',
        label: 'Screens',
        to: `/company/${lastScreenSymbol}`,
        accent: '#10b981',
        isActive: location.pathname.startsWith('/company'),
      },
    ];
    if (user) {
      list.push({
        id: 'dashboard',
        label: 'Dashboard',
        to: '/dashboard',
        accent: '#2dd4bf',
        isActive:
          location.pathname === '/dashboard' ||
          location.pathname === '/holdings' ||
          location.pathname === '/orders' ||
          location.pathname === '/watchlist',
      });
    }
    list.push(
      {
        id: 'paper',
        label: 'Paper Trading',
        to: '/paper-trading',
        accent: '#f59e0b',
        isActive: location.pathname === '/paper-trading',
      },
      {
        id: 'news',
        label: 'News',
        to: '/news',
        accent: '#38bdf8',
        isActive: location.pathname.startsWith('/news'),
      }
    );
    return list;
  }, [location.pathname, lastScreenSymbol, user]);

  const activeNavItem = useMemo(
    () => navItems.find((item) => item.isActive) || null,
    [navItems]
  );

  // Measure active desktop nav pill once per route change for 120fps GPU translate3d glide
  useLayoutEffect(() => {
    const updatePill = () => {
      if (!activeNavItem) {
        setPillStyle((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const el = navItemRefs.current[activeNavItem.id];
      if (!el) return;
      const nextLeft = el.offsetLeft;
      const nextWidth = el.offsetWidth;
      setPillStyle((prev) =>
        prev.left === nextLeft &&
        prev.width === nextWidth &&
        prev.accent === activeNavItem.accent &&
        prev.visible
          ? prev
          : { left: nextLeft, width: nextWidth, accent: activeNavItem.accent, visible: true }
      );
    };
    updatePill();
    window.addEventListener('resize', updatePill, { passive: true });
    return () => window.removeEventListener('resize', updatePill);
  }, [activeNavItem]);

  return (
    <header className="shrink-0 fixed md:sticky top-0 inset-x-0 z-40 bg-white border-b border-black/[0.08] shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
      <div className="w-full max-w-[1720px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10">
        <div className="flex items-center justify-between h-[50px] md:h-[72px] gap-3 md:gap-4">

          {/* Left: Logo & Desktop Navigation */}
          <div className="flex items-center space-x-6 lg:space-x-8 shrink-0">
            {/* ProfitSheets Logo */}
            <Link to="/" className="flex items-center group shrink-0 py-0.5 md:py-1">
              <img
                src="/logo.png"
                alt="ProfitSheets - investments made simple"
                className="h-7 md:h-10 w-auto object-contain hover:opacity-95 transition-opacity"
              />
            </Link>

            {/* Desktop Nav Menu Items — Clean Borderless GPU Spring Pill */}
            <nav
              ref={navTrackRef}
              aria-label="Primary Navigation"
              className="relative hidden md:flex items-center gap-1 text-sm font-medium"
            >
              {/* Single GPU-composited sliding liquid pill */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 left-0 rounded-xl will-change-transform"
                style={{
                  width: `${pillStyle.width}px`,
                  opacity: pillStyle.visible ? 1 : 0,
                  transform: `translate3d(${pillStyle.left}px, 0, 0)`,
                  transition:
                    'transform 320ms cubic-bezier(0.34, 1.32, 0.64, 1), width 320ms cubic-bezier(0.34, 1.32, 0.64, 1), opacity 180ms ease',
                  backgroundColor: `${pillStyle.accent}18`,
                  boxShadow: `inset 0 0 0 1px ${pillStyle.accent}33`,
                }}
              />
              {navItems.map((item) => (
                <Link
                  key={item.id}
                  ref={(node) => {
                    if (node) navItemRefs.current[item.id] = node;
                  }}
                  to={item.to}
                  className={`relative z-10 px-3.5 py-2 rounded-xl transition-colors duration-150 flex items-center gap-1.5 select-none ${
                    item.isActive
                      ? 'text-neutral-950 font-semibold'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0 transition-transform duration-200"
                    style={{
                      backgroundColor: item.accent,
                      transform: item.isActive ? 'scale(1)' : 'scale(0)',
                      opacity: item.isActive ? 1 : 0,
                    }}
                  />
                  <span className="whitespace-nowrap">{item.label}</span>
                </Link>
              ))}
            </nav>
          </div>

          {/* Center: Expanded Search Bar (shown on subpages) */}
          {!isHomePage && (
            <div className="relative hidden sm:block flex-1 max-w-2xl mx-2 lg:mx-6" ref={navSearchRef}>
              <div className="relative flex items-center bg-[#f4f4f5] hover:bg-neutral-200/60 rounded-xl border border-black/[0.06] focus-within:bg-white focus-within:border-[#009973] focus-within:ring-4 focus-within:ring-[#009973]/10 transition-colors">
                <div className="pl-3.5 pr-2 text-neutral-400">
                  {isSearching ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#009973]" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setIsFocused(true)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search 4,000+ stocks (e.g. RELIANCE, TCS, NVDA)..."
                  className="w-full py-2.5 pr-4 text-sm text-neutral-900 placeholder-neutral-400 bg-transparent focus:outline-none font-sans"
                />
              </div>

              {/* Autocomplete dropdown */}
              {searchResults.length > 0 && (
                <div className="absolute top-full right-0 left-0 mt-1.5 bg-white rounded-xl border border-black/[0.08] shadow-lg overflow-hidden z-50 divide-y divide-neutral-100 max-h-80 overflow-y-auto">
                  {searchResults.map((item, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleSelectStock(item)}
                      className={`px-4 py-3 cursor-pointer flex items-center justify-between text-left ${idx === selectedIndex ? 'bg-emerald-50' : 'hover:bg-neutral-50'
                        }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-neutral-900 leading-tight">
                          {item.name || item.symbol}
                        </div>
                        <div className="text-xs text-neutral-500 font-mono mt-0.5">
                          {item.symbol} • {item.sector || 'Equities'}
                        </div>
                      </div>
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-neutral-100 text-neutral-600 font-mono">
                        {item.exchange || 'NSE'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Recent Searches */}
              {isFocused && !searchQuery.trim() && recentSearches.length > 0 && (
                <div className="absolute top-full right-0 left-0 mt-1.5 bg-white rounded-xl border border-black/[0.08] shadow-lg overflow-hidden z-50 divide-y divide-neutral-100 text-left">
                  <div className="px-4 py-2.5 bg-neutral-50 text-xs font-medium text-neutral-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#009973]" />
                    <span>Recent searches</span>
                  </div>
                  {recentSearches.slice(0, 5).map((sym, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        addRecentSearch(sym);
                        navigate(`/company/${sym}`);
                        setIsFocused(false);
                      }}
                      className="px-4 py-2.5 cursor-pointer hover:bg-neutral-50 flex items-center justify-between transition-colors"
                    >
                      <span className="text-sm font-semibold font-mono text-neutral-800">{sym}</span>
                      <span className="text-xs text-neutral-400">View →</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Right: Auth Actions & Mobile Hamburger */}
          <div className="flex items-center space-x-2.5 sm:space-x-3 shrink-0">

            {/* Desktop Auth Controls */}
            {user ? (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/profile"
                  className="flex items-center space-x-2 px-3.5 py-2 rounded-xl border border-black/[0.08] hover:bg-neutral-50 text-sm font-medium text-neutral-900 transition-colors"
                >
                  <User className="w-4 h-4 text-neutral-600" />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                </Link>

                <button
                  type="button"
                  onClick={() => { logout(); navigate('/login'); }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-sm font-medium text-rose-600 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <div className="hidden md:flex items-center space-x-2.5">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-medium text-neutral-700 hover:text-neutral-900 bg-[#f4f4f5] hover:bg-neutral-200/70 flex items-center space-x-1.5 transition-colors"
                >
                  <User className="w-4 h-4" />
                  <span>Login</span>
                </Link>

                <Link
                  to="/signup"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#009973] hover:bg-[#007f5f] transition-colors"
                >
                  Get Started
                </Link>
              </div>
            )}

            {/* Mobile Top Right Auth Action (No Hamburger Menu) */}
            {user ? (
              <div className="relative md:hidden">
                <button
                  type="button"
                  onClick={() => setProfileOpen(!profileOpen)}
                  aria-label="Profile menu"
                  className="p-2 rounded-xl border border-black/[0.08] text-neutral-800 hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  <User className="w-5 h-5" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-full mt-2 w-44 bg-white rounded-xl border border-black/[0.08] shadow-lg py-1.5 z-50 text-left">
                    <Link
                      to="/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-neutral-900 hover:bg-neutral-50 border-b border-neutral-100"
                    >
                      <User className="w-4 h-4 text-neutral-600" />
                      <span>Profile</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => { logout(); setProfileOpen(false); navigate('/login'); }}
                      className="w-full text-left px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="md:hidden px-3 py-1 rounded-lg text-[11px] font-semibold text-white bg-[#009973] hover:bg-[#007f5f] transition-colors"
              >
                Login
              </Link>
            )}
          </div>

        </div>
      </div>

      {/* Mobile Slide-Down Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-black/[0.08] bg-white px-4 py-4 space-y-4 shadow-lg">

          {/* Mobile Search Bar */}
          <div className="relative">
            <div className="relative flex items-center bg-[#f4f4f5] rounded-xl border border-black/[0.08] focus-within:border-[#009973] focus-within:bg-white">
              <Search className="w-4 h-4 text-neutral-400 ml-3 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search stocks (e.g. RELIANCE, TCS)..."
                className="w-full py-2.5 pl-2.5 pr-3 text-sm text-neutral-900 placeholder-neutral-400 bg-transparent focus:outline-none"
              />
            </div>

            {/* Search results on mobile */}
            {searchResults.length > 0 && (
              <div className="mt-1.5 bg-white rounded-xl border border-black/[0.08] shadow-lg divide-y divide-neutral-100 max-h-56 overflow-y-auto">
                {searchResults.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSelectStock(item)}
                    className="p-3 flex items-center justify-between text-sm hover:bg-neutral-50"
                  >
                    <div>
                      <span className="font-semibold text-neutral-900 block">{item.symbol}</span>
                      <span className="text-xs text-neutral-500">{item.name}</span>
                    </div>
                    <span className="text-xs font-mono text-neutral-400">{item.exchange || 'NSE'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1 text-sm font-medium text-neutral-700">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between p-3 rounded-xl hover:bg-neutral-50"
            >
              <span>Home</span>
              <ChevronRight className="w-4 h-4 text-neutral-400" />
            </Link>

            {user && (
              <>
                <Link
                  to="/holdings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-xl hover:bg-neutral-50"
                >
                  <span>Holdings</span>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </Link>

                <Link
                  to="/watchlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-xl hover:bg-neutral-50"
                >
                  <div className="flex items-center gap-2">
                    <span>Watchlist</span>
                    {watchlistCount > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-mono font-semibold">
                        {watchlistCount}
                      </span>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </Link>

                <Link
                  to="/orders"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-xl hover:bg-neutral-50"
                >
                  <span>Trade Journal & History</span>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </Link>
              </>
            )}

            <Link
              to="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between p-3 rounded-xl hover:bg-neutral-50 text-neutral-600"
            >
              <span>About ProfitSheets</span>
              <ChevronRight className="w-4 h-4 text-neutral-400" />
            </Link>

            <Link
              to="/support"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between p-3 rounded-xl hover:bg-neutral-50 text-neutral-600"
            >
              <span>Help & Support</span>
              <ChevronRight className="w-4 h-4 text-neutral-400" />
            </Link>
          </nav>

          {/* User profile / Auth buttons in mobile menu */}
          <div className="pt-3 border-t border-neutral-100">
            {user ? (
              <div className="space-y-2.5">
                <div className="p-3 bg-neutral-50 rounded-xl flex items-center justify-between text-sm">
                  <div>
                    <span className="font-semibold text-neutral-900 block">{user.name}</span>
                    <span className="text-xs text-neutral-500 block">{user.email}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-neutral-500 block">Virtual fund</span>
                    <span className="font-mono font-semibold text-emerald-600 block">
                      ₹{Number(user.walletBalance ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 px-3 rounded-xl border border-black/[0.1] text-center text-sm font-medium text-neutral-700"
                  >
                    My Profile
                  </Link>
                  <button
                    onClick={() => { logout(); setMobileMenuOpen(false); navigate('/login'); }}
                    className="py-2.5 px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-center text-sm font-medium"
                  >
                    Sign out
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-3 rounded-xl border border-black/[0.1] text-center text-sm font-medium text-neutral-700 flex items-center justify-center gap-1.5"
                >
                  <User className="w-4 h-4" />
                  <span>Login</span>
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-3 rounded-xl bg-[#009973] text-center text-sm font-semibold text-white"
                >
                  Get free account
                </Link>
              </div>
            )}
          </div>

        </div>
      )}
    </header>
  );
}
