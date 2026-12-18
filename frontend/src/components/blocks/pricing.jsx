import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import NumberFlow from '@number-flow/react';
import { Check, Star } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const cn = (...inputs) => twMerge(clsx(inputs));

export function Pricing({
  plans = [],
  title = 'Simple, Transparent Pricing',
  description = 'Choose the plan that works for you\nAll plans include access to our platform, live charts, and dedicated support.',
  currencySymbol = '₹',
  onSelectPlan,
}) {
  const [isMonthly, setIsMonthly] = useState(true);
  const switchRef = useRef(null);

  const handleToggle = (nextIsMonthly) => {
    if (nextIsMonthly === isMonthly) return;
    setIsMonthly(nextIsMonthly);
    if (!nextIsMonthly && switchRef.current) {
      try {
        const rect = switchRef.current.getBoundingClientRect();
        const x = (rect.left + rect.width / 2) / window.innerWidth;
        const y = (rect.top + rect.height / 2) / window.innerHeight;
        confetti({
          particleCount: 55,
          spread: 65,
          origin: { x, y },
          colors: ['#009973', '#10b981', '#0c324e', '#f59e0b'],
          ticks: 180,
          gravity: 1.15,
          decay: 0.94,
          startVelocity: 28,
          shapes: ['circle', 'square'],
        });
      } catch (_) {}
    }
  };

  if (!Array.isArray(plans) || plans.length === 0) return null;

  return (
    <section className="bg-white sm:rounded-2xl border border-black/[0.08] px-4 py-8 sm:p-8 lg:p-10">
      <div className="max-w-3xl mx-auto text-center space-y-3 mb-8">
        <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 whitespace-pre-line leading-relaxed">
          {description}
        </p>

        {/* Interactive Monthly / Annual Toggle */}
        <div className="pt-3 flex items-center justify-center gap-3">
          <div
            ref={switchRef}
            className="inline-flex items-center p-1 rounded-full bg-slate-100 border border-slate-200/80"
          >
            <button
              type="button"
              onClick={() => handleToggle(true)}
              className={cn(
                'px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer',
                isMonthly
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => handleToggle(false)}
              className={cn(
                'px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5',
                !isMonthly
                  ? 'bg-[#009973] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <span>Annual</span>
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold',
                  !isMonthly ? 'bg-white/20 text-white' : 'bg-emerald-100 text-[#009973]'
                )}
              >
                Save 20%
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Pricing Cards Grid */}
      <div
        className={cn(
          'grid grid-cols-1 gap-5 max-w-6xl mx-auto items-stretch',
          plans.length === 1
            ? 'md:grid-cols-1 max-w-md'
            : plans.length === 2
            ? 'md:grid-cols-2 max-w-4xl'
            : 'md:grid-cols-3'
        )}
      >
        {plans.map((plan, index) => {
          const numericPrice = Number(isMonthly ? plan.price : plan.yearlyPrice ?? plan.price);
          const isValidNumber = !Number.isNaN(numericPrice);
          const isExternal = /^https?:\/\//i.test(plan.href || '');

          return (
            <motion.div
              key={`${plan.name}-${index}`}
              initial={{ y: 24, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.5,
                delay: index * 0.08,
                ease: [0.22, 1, 0.36, 1],
              }}
              className={cn(
                'relative rounded-2xl p-6 flex flex-col justify-between transition-shadow bg-white',
                plan.isPopular
                  ? 'border-2 border-[#009973] shadow-xl shadow-emerald-950/5 md:-translate-y-2'
                  : 'border border-slate-200/90 hover:border-slate-300 shadow-xs'
              )}
            >
              {plan.isPopular && (
                <div className="absolute -top-3 right-5 bg-[#009973] text-white px-3 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shadow-sm">
                  <Star className="w-3 h-3 fill-current" />
                  <span>Popular</span>
                </div>
              )}

              <div>
                <p className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500">
                  {plan.name}
                </p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-slate-900 tabular-nums">
                    {currencySymbol}
                    {isValidNumber ? (
                      <NumberFlow
                        value={numericPrice}
                        format={{ maximumFractionDigits: 0 }}
                        transformTiming={{ duration: 450, easing: 'ease-out' }}
                        willChange
                      />
                    ) : (
                      plan.price
                    )}
                  </span>
                  {plan.period && (
                    <span className="text-xs font-semibold text-slate-500">
                      / {plan.period}
                    </span>
                  )}
                </div>

                <p className="text-[11px] font-medium text-slate-400 mt-1">
                  {isMonthly ? 'billed monthly' : 'billed annually'}
                </p>

                <p className="mt-3 text-xs text-slate-600 leading-relaxed min-h-[34px]">
                  {plan.description}
                </p>

                <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
                  {(plan.features || []).map((feature, fIdx) => (
                    <li key={fIdx} className="flex items-start gap-2 text-xs text-slate-700">
                      <Check className="w-4 h-4 text-[#009973] shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100">
                {onSelectPlan ? (
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan, isMonthly ? 'monthly' : 'yearly')}
                    className={cn(
                      'w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer text-center block',
                      plan.isPopular
                        ? 'bg-[#009973] hover:bg-[#007f5f] text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    )}
                  >
                    {plan.buttonText || 'Get Started'}
                  </button>
                ) : isExternal ? (
                  <a
                    href={plan.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      'w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors text-center block',
                      plan.isPopular
                        ? 'bg-[#009973] hover:bg-[#007f5f] text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    )}
                  >
                    {plan.buttonText || 'Get Started'}
                  </a>
                ) : (
                  <Link
                    to={plan.href || '/support'}
                    className={cn(
                      'w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors text-center block',
                      plan.isPopular
                        ? 'bg-[#009973] hover:bg-[#007f5f] text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    )}
                  >
                    {plan.buttonText || 'Get Started'}
                  </Link>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

export default Pricing;
