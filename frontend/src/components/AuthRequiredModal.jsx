import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, X, ArrowRight, ShieldCheck, UserPlus, LogIn, Sparkles } from 'lucide-react';

export default function AuthRequiredModal({ isOpen, onClose, symbol = '', action = 'BUY' }) {
  const navigate = useNavigate();

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const returnUrl = symbol ? `/company/${encodeURIComponent(symbol)}` : '/';
  const isWatchlistAction = String(action || '').toUpperCase() === 'WATCHLIST';
  const isSellAction = String(action || '').toUpperCase() === 'SELL';

  const handleSignIn = () => {
    onClose();
    navigate(`/login?redirect=${encodeURIComponent(returnUrl)}`);
  };

  const handleSignUp = () => {
    onClose();
    navigate(`/signup?redirect=${encodeURIComponent(returnUrl)}`);
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-[#0d1f26]/55 backdrop-blur-[4px] p-4 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-[440px] bg-[#f4f8f6] rounded-2xl border border-[#b6ccc1] overflow-hidden font-sans my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Hairline */}
        <div className={`h-1 w-full ${isSellAction ? 'bg-[#dc2626]' : 'bg-[#009973]'}`} />

        <div className="p-6 sm:p-7 space-y-5">
          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute right-4 top-5 w-8 h-8 rounded-full flex items-center justify-center text-[#567079] hover:text-[#142d36] hover:bg-[#e5efea] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header */}
          <div className="flex items-start gap-3.5 pr-8">
            <div className="w-11 h-11 rounded-xl bg-[#e4f4ec] border border-[#b6ccc1] text-[#009973] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h3 id="auth-modal-title" className="font-display text-lg font-bold text-[#142d36] tracking-tight leading-snug">
                {isWatchlistAction ? 'Sign In to Save Watchlist' : 'Sign In Required to Trade'}
              </h3>
              <p className="text-xs sm:text-[13px] text-[#567079] leading-relaxed">
                {isWatchlistAction ? (
                  <>
                    Sign in to follow{' '}
                    <span className="font-mono font-bold text-[#142d36]">{symbol || 'stocks'}</span> and sync your watchlist across devices.
                  </>
                ) : (
                  <>
                    Order execution and portfolio tracking require an active session. Sign in to place a{' '}
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[11px] font-bold ${
                        isSellAction ? 'bg-rose-100 text-rose-700' : 'bg-[#dff3ea] text-[#008261]'
                      }`}
                    >
                      {action}
                    </span>{' '}
                    order for{' '}
                    <span className="font-mono font-bold text-[#142d36]">{symbol || 'stocks'}</span>.
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Feature Highlights */}
          <div className="rounded-xl bg-[#eaf2ee] border border-[#c2d6cc] divide-y divide-[#c2d6cc] text-xs">
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 text-[#142d36] font-medium">
              <Sparkles className="w-4 h-4 text-[#009973] shrink-0" />
              <span>₹10,000 free virtual trading capital to start instantly</span>
            </div>
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 text-[#142d36] font-medium">
              <ShieldCheck className="w-4 h-4 text-[#009973] shrink-0" />
              <span>Real-time NSE / BSE execution, MIS 5x &amp; trade journal</span>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#009973] hover:bg-[#008261] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In to Your Account</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleSignUp}
              className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold text-[#142d36] bg-[#eaf2ee] hover:bg-[#dfebe5] border border-[#b6ccc1] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-[#009973]" />
              <span>Create Free Account</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
}
