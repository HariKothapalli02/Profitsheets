import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getLastScreenSymbol } from '../utils/recentSearches';
import MeniscusTabBar from './ui/meniscus-liquid-tab-bar';

export default function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [lastScreen, setLastScreen] = useState(() => getLastScreenSymbol(user?.id));

  useEffect(() => {
    const syncLastScreen = () => {
      setLastScreen(getLastScreenSymbol(user?.id));
    };
    syncLastScreen();
    window.addEventListener('last_screen_updated', syncLastScreen);
    return () => window.removeEventListener('last_screen_updated', syncLastScreen);
  }, [user?.id]);

  const items = useMemo(
    () =>
      user
        ? [
            {
              label: 'Home',
              to: '/',
              accent: '#009973',
              icon: (
                <>
                  <path d="M3.5 10.6 12 3.9l8.5 6.7" />
                  <path d="M5.7 9.2v9.1a1.6 1.6 0 0 0 1.6 1.6h9.4a1.6 1.6 0 0 0 1.6-1.6V9.2" />
                  <path d="M9.9 19.9v-4.8a1.2 1.2 0 0 1 1.2-1.2h1.8a1.2 1.2 0 0 1 1.2 1.2v4.8" />
                </>
              )
            },
            {
              label: 'Dashboard',
              to: '/dashboard',
              matchPrefixes: ['/dashboard', '/holdings', '/orders', '/watchlist'],
              accent: '#009973',
              icon: (
                <>
                  <rect x="3" y="3" width="7" height="9" rx="1.5" />
                  <rect x="14" y="3" width="7" height="5" rx="1.5" />
                  <rect x="14" y="12" width="7" height="9" rx="1.5" />
                  <rect x="3" y="16" width="7" height="5" rx="1.5" />
                </>
              )
            },
            {
              label: 'Screen',
              to: `/company/${lastScreen}`,
              matchPrefixes: ['/company'],
              accent: '#009973',
              icon: (
                <>
                  <rect x="3" y="4" width="18" height="12" rx="2" />
                  <path d="M8 20h8" />
                  <path d="M12 16v4" />
                  <path d="m7 11 3-3 2.5 2.5L17 7" />
                </>
              )
            },
            {
              label: 'Paper',
              to: '/paper-trading',
              matchPrefixes: ['/paper-trading'],
              accent: '#009973',
              icon: (
                <>
                  <path d="M13 2 4 14h7l-1 8 10-12h-7l0-8z" />
                </>
              )
            },
            {
              label: 'News',
              to: '/news',
              matchPrefixes: ['/news'],
              accent: '#009973',
              icon: (
                <>
                  <path d="M4 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5z" />
                  <path d="M18 8h2a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3h-1" />
                  <path d="M8 8h6" />
                  <path d="M8 12h6" />
                  <path d="M8 16h4" />
                </>
              )
            }
          ]
        : [
            {
              label: 'Home',
              to: '/',
              accent: '#009973',
              icon: (
                <>
                  <path d="M3.5 10.6 12 3.9l8.5 6.7" />
                  <path d="M5.7 9.2v9.1a1.6 1.6 0 0 0 1.6 1.6h9.4a1.6 1.6 0 0 0 1.6-1.6V9.2" />
                  <path d="M9.9 19.9v-4.8a1.2 1.2 0 0 1 1.2-1.2h1.8a1.2 1.2 0 0 1 1.2 1.2v4.8" />
                </>
              )
            },
            {
              label: 'Screen',
              to: `/company/${lastScreen}`,
              matchPrefixes: ['/company'],
              accent: '#009973',
              icon: (
                <>
                  <rect x="3" y="4" width="18" height="12" rx="2" />
                  <path d="M8 20h8" />
                  <path d="M12 16v4" />
                  <path d="m7 11 3-3 2.5 2.5L17 7" />
                </>
              )
            },
            {
              label: 'Paper',
              to: '/paper-trading',
              matchPrefixes: ['/paper-trading'],
              accent: '#009973',
              icon: (
                <>
                  <path d="M13 2 4 14h7l-1 8 10-12h-7l0-8z" />
                </>
              )
            },
            {
              label: 'News',
              to: '/news',
              matchPrefixes: ['/news'],
              accent: '#009973',
              icon: (
                <>
                  <path d="M4 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5z" />
                  <path d="M18 8h2a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3h-1" />
                  <path d="M8 8h6" />
                  <path d="M8 12h6" />
                  <path d="M8 16h4" />
                </>
              )
            },
            {
              label: 'Sign In',
              to: '/login',
              accent: '#009973',
              icon: (
                <>
                  <circle cx="12" cy="8.5" r="3.7" />
                  <path d="M4.9 20.1a7.35 7.35 0 0 1 14.2 0" />
                </>
              )
            }
          ],
    [Boolean(user), lastScreen]
  );

  const getIndexForPath = useCallback(() => {
    if (location.pathname === '/' || location.pathname === '/markets') return 0;
    const matchIdx = items.findIndex((item) => {
      if (item.matchPrefixes?.some((p) => location.pathname.startsWith(p))) return true;
      if (item.matchPrefix && location.pathname.startsWith(item.matchPrefix)) return true;
      return item.to !== '/' && location.pathname.startsWith(item.to);
    });
    return matchIdx >= 0 ? matchIdx : 0;
  }, [items, location.pathname]);

  const [activeIdx, setActiveIdx] = useState(getIndexForPath);

  useEffect(() => {
    setActiveIdx(getIndexForPath());
  }, [getIndexForPath]);

  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-[#f6f4f9] pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_rgba(15,23,42,0.08)]">
      <div className="w-full">
        <MeniscusTabBar
          items={items}
          value={activeIdx}
          onChange={(idx) => {
            setActiveIdx(idx);
            const target = items[idx]?.to;
            if (target && target !== location.pathname) {
              navigate(target);
            }
          }}
          theme="light"
          height={64}
          radius={0}
          ariaLabel="Mobile Navigation Bar"
        />
      </div>
    </div>
  );
}
