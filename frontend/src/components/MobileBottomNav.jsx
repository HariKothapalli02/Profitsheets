import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  Home, 
  Compass, 
  Bookmark, 
  History, 
  User
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getStoredWatchlist } from '../utils/watchlist';
import { getLastScreenSymbol } from '../utils/recentSearches';

export default function MobileBottomNav() {
  const location = useLocation();
  const { user } = useAuth();
  const [watchlistCount, setWatchlistCount] = useState(0);
  const [lastScreenSymbol, setLastScreenSymbol] = useState(getLastScreenSymbol);

  // Keep watchlist count & last viewed screen synchronized
  useEffect(() => {
    const updateCount = () => {
      const list = getStoredWatchlist();
      setWatchlistCount(list.length);
    };
    const updateLastScreen = () => setLastScreenSymbol(getLastScreenSymbol());

    updateCount();
    window.addEventListener('watchlist_updated', updateCount);
    window.addEventListener('last_screen_updated', updateLastScreen);
    return () => {
      window.removeEventListener('watchlist_updated', updateCount);
      window.removeEventListener('last_screen_updated', updateLastScreen);
    };
  }, []);

  const navItems = user
    ? [
        {
          label: 'Home',
          to: '/',
          icon: Home,
          isActive: location.pathname === '/' || location.pathname === '/markets'
        },
        {
          label: 'Holdings',
          to: '/holdings',
          icon: Compass,
          isActive: location.pathname === '/holdings'
        },
        {
          label: 'Watchlist',
          to: '/watchlist',
          icon: Bookmark,
          badge: watchlistCount > 0 ? watchlistCount : null,
          isActive: location.pathname === '/watchlist'
        },
        {
          label: 'Orders',
          to: '/orders',
          icon: History,
          isActive: location.pathname === '/orders' || location.pathname === '/history'
        },
        {
          label: 'Profile',
          to: '/profile',
          icon: User,
          isActive: location.pathname === '/profile'
        }
      ]
    : [
        {
          label: 'Home',
          to: '/',
          icon: Home,
          isActive: location.pathname === '/' || location.pathname === '/markets'
        },
        {
          label: 'Sign In',
          to: '/login',
          icon: User,
          isActive: location.pathname === '/login' || location.pathname === '/signup'
        }
      ];

  return (
    <nav 
      aria-label="Mobile Navigation Bar"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-black/[0.08] shadow-[0_-4px_20px_rgba(0,0,0,0.04)] px-2 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] select-none"
    >
      <div className={`grid ${user ? 'grid-cols-5' : 'grid-cols-2'} items-center justify-around max-w-md mx-auto`}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.isActive;

          return (
            <Link
              key={item.label}
              to={item.to}
              className={`relative flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-colors group ${
                active 
                  ? 'text-[#009973]' 
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon 
                  className={`w-[22px] h-[22px] ${
                    active ? 'stroke-[2.2]' : 'stroke-[1.75]'
                  }`} 
                />
                {item.badge && (
                  <span className="absolute -top-1.5 -right-2.5 px-1.5 min-w-[17px] h-[17px] rounded-md bg-[#009973] text-white text-[10px] font-mono font-semibold flex items-center justify-center leading-none">
                    {item.badge}
                  </span>
                )}
              </div>

              <span 
                className={`text-xs mt-1 transition-colors ${
                  active ? 'text-[#009973] font-semibold' : 'text-neutral-500 font-medium'
                }`}
              >
                {item.label}
              </span>

              {/* Subtle active indicator bar */}
              {active && (
                <span className="w-4 h-0.5 rounded-full bg-[#009973] mt-0.5" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

