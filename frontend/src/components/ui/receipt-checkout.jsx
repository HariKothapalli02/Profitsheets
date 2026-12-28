import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// Preload the real Star LC-10 dot-matrix printer recording once for zero-latency playback
let cachedDotMatrixAudio = null;
function getDotMatrixAudio() {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!cachedDotMatrixAudio) {
    cachedDotMatrixAudio = new Audio('/sounds/dot-matrix-print.ogg');
    cachedDotMatrixAudio.preload = 'auto';
  }
  return cachedDotMatrixAudio;
}

/**
 * Plays the real recorded Star LC-10 dot-matrix printer audio synced to the 1400ms receipt feed animation,
 * with a smooth fade-out at the end so it stops cleanly when the receipt settles.
 */
function playDotMatrixPrinterSound(durationMs = 1420) {
  const baseAudio = getDotMatrixAudio();
  if (!baseAudio) return () => {};

  let stopped = false;
  let fadeInterval = null;
  let stopTimer = null;

  // Clone node so rapid replays never clash
  const audio = baseAudio.cloneNode(true);
  audio.volume = 0.72;

  const startPlayback = () => {
    if (stopped) return;
    try {
      // Jump straight into the active dot-matrix printhead pass
      audio.currentTime = 1.2;
    } catch (_) {}
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  };

  if (audio.readyState >= 1) {
    startPlayback();
  } else {
    audio.addEventListener('loadedmetadata', startPlayback, { once: true });
    audio.load();
  }

  // Smoothly fade out during the final 160ms so it finishes right as the receipt stops moving
  const fadeStartMs = Math.max(200, durationMs - 160);
  const fadeTimer = setTimeout(() => {
    if (stopped) return;
    const stepMs = 20;
    const steps = 8;
    let i = 0;
    fadeInterval = setInterval(() => {
      i += 1;
      const nextVol = Math.max(0, 0.72 * (1 - i / steps));
      try {
        audio.volume = nextVol;
      } catch (_) {}
      if (i >= steps) {
        clearInterval(fadeInterval);
        fadeInterval = null;
        try {
          audio.pause();
        } catch (_) {}
      }
    }, stepMs);
  }, fadeStartMs);

  stopTimer = setTimeout(() => {
    if (fadeInterval) clearInterval(fadeInterval);
    try {
      audio.pause();
    } catch (_) {}
  }, durationMs + 60);

  return () => {
    stopped = true;
    clearTimeout(fadeTimer);
    clearTimeout(stopTimer);
    if (fadeInterval) clearInterval(fadeInterval);
    audio.removeEventListener('loadedmetadata', startPlayback);
    try {
      audio.pause();
    } catch (_) {}
  };
}

export function calculateReceipt(items, brokerage = 0, tax = 0) {
  const valid = (value) => Number.isSafeInteger(value) && value >= 0;
  if (
    !items.length ||
    !valid(brokerage) ||
    !valid(tax) ||
    items.some((item) => !valid(item.price) || !Number.isSafeInteger(item.quantity) || item.quantity < 1)
  ) {
    throw new Error('Provide at least one item, positive integer quantities, and non-negative integer amounts.');
  }
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const total = subtotal + brokerage + tax;
  if (!Number.isSafeInteger(total)) throw new Error('Receipt total exceeds the supported range.');
  return { subtotal, total };
}

export function ReceiptCheckout({
  items,
  storeName = 'PROFITSHEETS',
  orderNumber = '000128',
  currency = 'INR',
  locale = 'en-IN',
  brokerage = 0,
  tax = 0,
  initialPaid = true,
  stampLabel = 'PAID',
  onPay,
  onClose,
  successMessage = 'Order executed · Saved to journal',
  className = '',
  style
}) {
  const orderKey = JSON.stringify([items, currency, brokerage, tax, orderNumber, initialPaid]);
  return (
    <ReceiptBody
      key={orderKey}
      items={items}
      storeName={storeName}
      orderNumber={orderNumber}
      currency={currency}
      locale={locale}
      brokerage={brokerage}
      tax={tax}
      initialPaid={initialPaid}
      stampLabel={stampLabel}
      onPay={onPay}
      onClose={onClose}
      successMessage={successMessage}
      className={className}
      style={style}
    />
  );
}

function ReceiptBody({
  items,
  storeName,
  orderNumber,
  currency,
  locale,
  brokerage,
  tax,
  initialPaid,
  stampLabel,
  onPay,
  onClose,
  successMessage,
  className,
  style
}) {
  const [status, setStatus] = useState(initialPaid ? 'paid' : 'idle');
  const [print, setPrint] = useState(0);
  const [instant, setInstant] = useState(false);
  const [isPrinting, setIsPrinting] = useState(true);
  const busy = useRef(false);

  // Play synchronized 1450ms dot-matrix printer sound right as the paper begins feeding out
  useEffect(() => {
    if (instant) {
      setIsPrinting(false);
      return;
    }

    setIsPrinting(true);
    let stopSound = null;
    const startDelay = print === 0 ? 220 : 80;
    const startTimer = setTimeout(() => {
      stopSound = playDotMatrixPrinterSound(1450);
    }, startDelay);
    const doneTimer = setTimeout(() => {
      setIsPrinting(false);
    }, startDelay + 1480);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(doneTimer);
      if (stopSound) stopSound();
    };
  }, [print, instant]);

  const { subtotal, total } = calculateReceipt(items, brokerage, tax);
  const safeCurrency = currency === '₹' ? 'INR' : currency === '$' ? 'USD' : (currency || 'INR');
  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: safeCurrency });
  const factor = 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2);
  const money = (amount) => formatter.format(amount / factor);

  async function pay() {
    if (busy.current || !onPay) return;
    busy.current = true;
    setStatus('paying');
    try {
      await onPay({
        orderNumber,
        items: items.map((item) => ({ ...item })),
        subtotal,
        brokerage,
        tax,
        total,
        currency
      });
      setStatus('paid');
    } catch {
      busy.current = false;
      setStatus('error');
    }
  }

  const feedDelay = print === 0 ? 0.22 : 0.08;

  return (
    <section className={`rt-checkout ${className}`} style={style} aria-label={`${storeName} order receipt`}>
      <style>{styles}</style>
      <motion.div
        className="rt-printer"
        aria-hidden="true"
        initial={{ opacity: 0, y: -18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="rt-slot" />
        <span className={`rt-light${isPrinting ? ' rt-light-busy' : ''}`} />
      </motion.div>
      <div key={print} className="rt-feed">
        <motion.article
          className="rt-paper"
          initial={instant ? { y: '0%' } : { y: '-100%' }}
          animate={{ y: '0%' }}
          transition={
            instant
              ? { duration: 0 }
              : { duration: 1.45, delay: feedDelay, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <header className="rt-heading">
            <h2>{storeName}</h2>
            <p className="rt-script">order receipt</p>
          </header>
          <div className="rt-meta">
            <span>ORDER NO. {orderNumber}</span>
            <span>PAPER TRADE</span>
          </div>
          <div className="rt-columns" aria-hidden="true">
            <span>INSTRUMENT / QTY</span>
            <span>AMOUNT</span>
          </div>
          <ul className="rt-items">
            {items.map((item, index) => (
              <li key={`${item.id}-${index}`}>
                <span className="rt-index">{String(index + 1).padStart(2, '0')}</span>
                <div className="rt-product">
                  <span>{item.name}</span>
                  <small>
                    {item.description ? `${item.description} · ` : ''}QTY {item.quantity}
                  </small>
                </div>
                <span className="rt-price">{money(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="rt-summary">
            <div>
              <dt>Subtotal</dt>
              <dd>{money(subtotal)}</dd>
            </div>
            <div>
              <dt>Brokerage</dt>
              <dd>{brokerage ? money(brokerage) : 'On us'}</dd>
            </div>
            {tax > 0 && (
              <div>
                <dt>Tax</dt>
                <dd>{money(tax)}</dd>
              </div>
            )}
            <div className="rt-total">
              <dt>Total</dt>
              <dd>{money(total)}</dd>
            </div>
          </dl>

          {status !== 'paid' && (
            <button
              type="button"
              className="rt-pay"
              onClick={pay}
              disabled={status === 'paying'}
              aria-busy={status === 'paying'}
            >
              {status === 'paying'
                ? 'Processing…'
                : `${status === 'error' ? 'Try again' : 'Confirm'} ${money(total)}`}
            </button>
          )}

          <div className="rt-status" role="status" aria-atomic="true">
            {status === 'paid' && (
              <>
                <motion.strong
                  key={`stamp-${print}`}
                  className="rt-stamp"
                  initial={instant ? { opacity: 1, scale: 1, rotate: 0 } : { opacity: 0, scale: 1.55, rotate: -6 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={
                    instant
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 22, delay: feedDelay + 1.32 }
                  }
                >
                  {stampLabel}
                </motion.strong>
                <span>{successMessage}</span>
              </>
            )}
            {status === 'error' && 'Order failed. Please try again.'}
          </div>

          {status === 'paid' && onClose && (
            <button type="button" className="rt-pay" onClick={onClose}>
              Done
            </button>
          )}
        </motion.article>
      </div>

      <div className="rt-reprint-wrap">
        <button
          type="button"
          className="rt-reprint"
          disabled={status === 'paying'}
          onClick={() => {
            setInstant(false);
            setPrint((value) => value + 1);
          }}
        >
          <span aria-hidden="true">↻</span> Replay print
        </button>
      </div>
    </section>
  );
}

const styles = `
.rt-checkout{--rt-pay-ink:#0c324e;width:min(100%,460px);position:relative;isolation:isolate;color:#242225;font-family:'Courier New',monospace;font-weight:600;-webkit-font-smoothing:antialiased}
.rt-checkout *{box-sizing:border-box}
.rt-printer{height:80px;position:relative;z-index:3;border-radius:15px;border:1px solid #c5c3c6;background:linear-gradient(180deg,#efedf0 0%,#a09fa1 5%,#f2f1f1 12%,#c9c8ca 26%,#99999d 56%,#b4b3b6 90%,#8d8b8e 100%);box-shadow:0 3px 3px #0005,0 16px 27px #09020d40,inset 0 0 0 5px #ffffff38,inset 0 1px 2px 2px #fff9}
.rt-slot{position:absolute;left:8%;right:8%;top:38px;height:7px;border-radius:8px;background:#17151a;box-shadow:0 -2px 2px #0005,0 2px 1px #fff9,inset 0 2px 2px #000}
.rt-light{position:absolute;width:6px;height:6px;right:5%;top:39px;border-radius:50%;background:#00d084;box-shadow:0 0 6px #00d084;transition:opacity 120ms ease}
.rt-light-busy{animation:rt-led-blink 180ms steps(2,end) infinite}
.rt-feed{position:relative;z-index:4;margin:-37px auto 0;width:82%;overflow:hidden;padding-bottom:18px;pointer-events:none;transform:translateZ(0)}
.rt-paper{pointer-events:auto;will-change:transform;background:linear-gradient(180deg,#a8a7a5 0,#e4e3df 9px,#fdfcf8 35px,#faf9f5 70%,#f0efeb 100%);padding:20px 22px 22px;clip-path:polygon(0 0,100% 0,100% calc(100% - 9px),98% 100%,95% calc(100% - 9px),92% 100%,89% calc(100% - 9px),86% 100%,83% calc(100% - 9px),80% 100%,77% calc(100% - 9px),74% 100%,71% calc(100% - 9px),68% 100%,65% calc(100% - 9px),62% 100%,59% calc(100% - 9px),56% 100%,53% calc(100% - 9px),50% 100%,47% calc(100% - 9px),44% 100%,41% calc(100% - 9px),38% 100%,35% calc(100% - 9px),32% 100%,29% calc(100% - 9px),26% 100%,23% calc(100% - 9px),20% 100%,17% calc(100% - 9px),14% 100%,11% calc(100% - 9px),8% 100%,5% calc(100% - 9px),2% 100%,0 calc(100% - 9px))}
@keyframes rt-led-blink{0%,100%{opacity:1;box-shadow:0 0 8px #00d084}50%{opacity:.25;box-shadow:none}}
.rt-heading{margin-inline:-3.5%;text-align:center;container-type:inline-size}
.rt-heading h2{margin:0 0 .08em;font:900 13cqi/.98 "Plus Jakarta Sans","Inter",Arial,sans-serif;letter-spacing:-.04em;color:#0c324e;overflow-wrap:anywhere}
.rt-script{font:italic 26px/1.2 'Snell Roundhand','Brush Script MT',cursive;margin:0 0 10px;color:#009973}
.rt-meta{display:flex;justify-content:space-between;gap:8px;border-block:2px dotted #777;padding:7px 0;font-size:11px;letter-spacing:0.5px}
.rt-columns{display:flex;justify-content:space-between;font-size:11px;letter-spacing:0.5px;color:#77716f;margin-top:12px}
.rt-items{list-style:none;padding:0;margin:4px 0 9px}
.rt-items li{display:flex;align-items:start;gap:10px;padding:7px 0}
.rt-index{font-size:10px;color:#77716f;padding-top:3px}
.rt-product{flex:1;min-width:0;font-size:13px;line-height:1.3}
.rt-product>span{display:block;overflow-wrap:anywhere}
.rt-product small{display:block;font-size:11px;letter-spacing:.5px;color:#77716f;margin-top:5px}
.rt-price{font-size:12px;padding-top:1px;white-space:nowrap}
.rt-summary{border-top:2px dotted #777;margin:0;padding:8px 0 10px;font-size:11px}
.rt-summary>div{display:flex;justify-content:space-between;gap:12px;margin:7px 0}
.rt-summary dd{margin:0}
.rt-summary .rt-total{font-weight:bold;font-size:20px;border-top:1px solid #b7b2ac;margin-top:12px;padding-top:13px}
.rt-pay{font-family:inherit;font-size:12px;display:block;text-align:center;width:100%;border:0;border-radius:6px;padding:13px 16px;color:#fffaf6;background:var(--rt-pay-ink);cursor:pointer;transition:transform 140ms cubic-bezier(.23,1,.32,1),background 140ms ease}
.rt-pay:disabled{cursor:default}
.rt-pay[aria-busy=true]{opacity:.7}
.rt-pay:active:not(:disabled){transform:scale(.98)}
.rt-pay:focus-visible,.rt-reprint:focus-visible{outline:3px solid #00d084;outline-offset:4px}
.rt-status:empty{margin:0;min-height:0}
.rt-stamp{display:table;margin:0 auto 6px;padding:4px 10px 3px 13px;border:2px solid currentColor;border-radius:3px;color:#009973;font:900 24px/1 Arial,sans-serif;letter-spacing:3px}
.rt-status{font-size:11px;line-height:1.5;text-align:center;min-height:24px;margin:9px 0 12px;letter-spacing:.5px}
.rt-reprint{display:inline-flex;align-items:center;justify-content:center;gap:6px;margin:4px auto 0;border:1px solid rgba(255,255,255,0.22);border-radius:9999px;background:rgba(255,255,255,0.12);color:#ffffff;font:600 11px 'Courier New',monospace;letter-spacing:1px;cursor:pointer;padding:7px 14px;transition:background 140ms ease,border-color 140ms ease}
.rt-reprint-wrap{display:flex;justify-content:center}
.rt-reprint span{font-size:15px;line-height:1}
.rt-reprint:disabled{opacity:.5;cursor:default}
@media(hover:hover) and (pointer:fine){.rt-pay:hover:not(:disabled){background:#14466b}.rt-reprint:hover{background:rgba(255,255,255,0.22);border-color:rgba(255,255,255,0.38)}}
@media(max-width:480px){.rt-checkout{max-width:calc(100vw - 24px)}.rt-printer{height:68px}.rt-slot{top:31px}.rt-light{top:32px}.rt-feed{width:88%;margin-top:-31px}.rt-paper{padding:16px 16px 18px}.rt-script{font-size:22px}.rt-product{font-size:12px}.rt-price{font-size:11px}.rt-summary .rt-total{font-size:18px}}
`;

