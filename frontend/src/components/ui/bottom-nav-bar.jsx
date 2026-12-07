import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Home,
  LineChart,
  Bookmark,
  CreditCard,
  User,
  LogOut
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const MOBILE_LABEL_WIDTH = 72;

export function BottomNavBar({
  className = '',
  defaultIndex = 0,
  stickyBottom = false
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const navItems = user
    ? [
        { label: 'Home', to: '/', icon: Home },
        { label: 'Holdings', to: '/holdings', icon: LineChart },
        { label: 'Watchlist', to: '/watchlist', icon: Bookmark },
        { label: 'Orders', to: '/orders', icon: CreditCard },
        { label: 'Profile', to: '/profile', icon: User },
        { label: 'Logout', action: 'logout', icon: LogOut }
      ]
    : [
        { label: 'Home', to: '/', icon: Home },
        { label: 'Sign In', to: '/login', icon: User }
      ];

  const getIndexForPath = (pathname) => {
    if (pathname === '/' || pathname === '/markets') return 0;
    const matchIdx = navItems.findIndex(
      (item) => item.to && item.to !== '/' && pathname.startsWith(item.to)
    );
    return matchIdx >= 0 ? matchIdx : defaultIndex;
  };

  const [activeIndex, setActiveIndex] = useState(() =>
    getIndexForPath(location.pathname)
  );

  useEffect(() => {
    setActiveIndex(getIndexForPath(location.pathname));
  }, [location.pathname, Boolean(user)]);

  const handleItemClick = (item, idx) => {
    setActiveIndex(idx);
    if (item.action === 'logout') {
      logout();
      navigate('/login');
      return;
    }
    if (item.to) {
      navigate(item.to);
    }
  };

  return (
    <motion.nav
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 26 }}
      role="navigation"
      aria-label="Bottom Navigation"
      className={`bg-white/95 backdrop-blur-md border border-black/[0.08] rounded-full flex items-center justify-center p-1.5 shadow-xl space-x-0.5 min-w-[300px] max-w-[95vw] h-[52px] ${
        stickyBottom ? 'fixed inset-x-0 bottom-3 mx-auto z-40 w-fit' : ''
      } ${className}`}
    >
      {navItems.map((item, idx) => {
        const Icon = item.icon;
        const isActive = activeIndex === idx;
        const isLogout = item.action === 'logout';

        return (
          <motion.button
            key={item.label}
            whileTap={{ scale: 0.97 }}
            className={`flex items-center gap-0 px-2.5 py-2 rounded-full transition-colors duration-200 relative h-10 min-w-[40px] min-h-[40px] max-h-[44px] cursor-pointer focus:outline-none focus-visible:ring-0 ${
              isLogout
                ? 'bg-transparent text-rose-600 hover:bg-rose-50'
                : isActive
                ? 'bg-[#009973]/12 text-[#009973] gap-1.5'
                : 'bg-transparent text-neutral-600 hover:bg-neutral-100'
            }`}
            onClick={() => handleItemClick(item, idx)}
            aria-label={item.label}
            type="button"
          >
            <Icon
              size={20}
              strokeWidth={2}
              aria-hidden
              className="transition-colors duration-200 shrink-0"
            />

            <motion.div
              initial={false}
              animate={{
                width: isActive ? `${MOBILE_LABEL_WIDTH}px` : '0px',
                opacity: isActive ? 1 : 0,
                marginLeft: isActive ? '6px' : '0px'
              }}
              transition={{
                width: { type: 'spring', stiffness: 350, damping: 32 },
                opacity: { duration: 0.19 },
                marginLeft: { duration: 0.19 }
              }}
              className="overflow-hidden flex items-center max-w-[72px]"
            >
              <span
                className={`font-semibold text-xs whitespace-nowrap select-none transition-opacity duration-200 overflow-hidden text-ellipsis leading-[1.9] ${
                  isLogout
                    ? 'text-rose-600'
                    : isActive
                    ? 'text-[#009973]'
                    : 'opacity-0'
                }`}
                title={item.label}
              >
                {item.label}
              </span>
            </motion.div>
          </motion.button>
        );
      })}
    </motion.nav>
  );
}

export default BottomNavBar;

