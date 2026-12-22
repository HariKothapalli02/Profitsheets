import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Lock,
  Moon,
  Receipt,
  ShieldCheck,
  Target,
  Zap,
} from 'lucide-react';
import { getIndianMarketSession } from '../OrderExecutionModal';

// Clean Web Audio API 2-tone broker execution chime (zero external files)
function playExecutionChime(isSuccess = true) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = isSuccess ? [587.33, 880] : [320, 220];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.24);
    });
  } catch (_) {}
}

/**
 * Institutional NeoStox-style Order Ticket:
 * - Strict NSE/BSE live market hours check (blocks Intraday MIS after market hours / weekends)
 * - Brokerage, STT, Exchange, SEBI, GST & Breakeven calculation
 * - Risk/Reward (R:R) preview when Stop Loss & Target are entered
 * - 2-Step Confirm + 3-stage exchange routing simulation + broker fill chime & receipt
 */
export default function NeoStoxOrderTicket({
  stock,
  walletBalance = 0,
  availableShares = 0,
  externalLimitPrice = null,
  onOrderSuccess,
  onSetRiskLevels,
}) {
  const [marketSession, setMarketSession] = useState(() => getIndianMarketSession());
  const [side, setSide] = useState('BUY');
  const [product, setProduct] = useState(() => (getIndianMarketSession().isOpen ? 'MIS' : 'CNC'));
  const [orderType, setOrderType] = useState('MARKET'); // 'MARKET' | 'LIMIT' | 'SL' | 'SL-M'
  const [qty, setQty] = useState(1);
  const [limitPrice, setLimitPrice] = useState('');
  const [triggerPrice, setTriggerPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [showCharges, setShowCharges] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [execStage, setExecStage] = useState(''); // '' | 'MARGIN' | 'ROUTING' | 'FILLED'
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const ltp = Number(stock?.currentPrice || stock?.price || 0);
  const curr = stock?.currency === 'USD' ? '$' : '₹';

  // Refresh IST market session every 30s and enforce CNC if market closes
  useEffect(() => {
    const syncSession = () => {
      const next = getIndianMarketSession();
      setMarketSession(next);
      if (!next.isOpen) {
        setProduct('CNC');
      }
    };
    syncSession();
    const id = setInterval(syncSession, 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setQty(1);
    setLimitPrice(ltp > 0 ? ltp.toFixed(2) : '');
    setTriggerPrice(ltp > 0 ? ltp.toFixed(2) : '');
    setStopLoss('');
    setTargetPrice('');
    setConfirmStep(false);
    setExecStage('');
    setFeedback(null);
  }, [stock?.symbol]);

  useEffect(() => {
    if (externalLimitPrice && Number(externalLimitPrice) > 0) {
      setOrderType('LIMIT');
      setLimitPrice(Number(externalLimitPrice).toFixed(2));
      setConfirmStep(false);
    }
  }, [externalLimitPrice]);

  const isIntradayBlocked = !marketSession.isOpen;
  const effectiveProduct = isIntradayBlocked ? 'CNC' : product;

  const effectivePrice =
    orderType === 'MARKET' || orderType === 'SL-M'
      ? ltp
      : Number(limitPrice) > 0
      ? Number(limitPrice)
      : ltp;

  const cleanQty = Math.max(1, Math.floor(Number(qty) || 1));
  const orderValue = effectivePrice * cleanQty;
  // Intraday (MIS) offers 5x simulated leverage during live hours; Overnight (CNC) requires 100% margin
  const requiredMargin = effectiveProduct === 'MIS' ? orderValue / 5 : orderValue;

  // Realistic Indian Equity Brokerage & Statutory Charges Breakdown
  const charges = useMemo(() => {
    if (orderValue <= 0) {
      return { brokerage: 0, stt: 0, exchangeTxn: 0, sebi: 0, gst: 0, stamp: 0, total: 0, breakeven: effectivePrice };
    }
    const isMis = effectiveProduct === 'MIS';
    const brokerage = isMis ? Math.min(20, orderValue * 0.0003) : 0;
    const stt = isMis
      ? side === 'SELL'
        ? orderValue * 0.00025
        : 0
      : orderValue * 0.001;
    const exchangeTxn = orderValue * 0.0000325;
    const sebi = orderValue * 0.000001;
    const gst = (brokerage + exchangeTxn + sebi) * 0.18;
    const stamp = side === 'BUY' ? orderValue * (isMis ? 0.00003 : 0.00015) : 0;
    const total = brokerage + stt + exchangeTxn + sebi + gst + stamp;
    const perShareCharge = cleanQty > 0 ? total / cleanQty : 0;
    const breakeven = side === 'BUY' ? effectivePrice + perShareCharge : Math.max(0, effectivePrice - perShareCharge);

    return { brokerage, stt, exchangeTxn, sebi, gst, stamp, total, breakeven };
  }, [orderValue, effectiveProduct, side, cleanQty, effectivePrice]);

  // Risk / Reward Ratio Preview
  const riskReward = useMemo(() => {
    const slNum = Number(stopLoss);
    const tgtNum = Number(targetPrice);
    if (!effectivePrice || (!slNum && !tgtNum)) return null;
    const riskPerShare = slNum > 0 ? Math.abs(effectivePrice - slNum) : 0;
    const rewardPerShare = tgtNum > 0 ? Math.abs(tgtNum - effectivePrice) : 0;
    const maxRisk = riskPerShare * cleanQty;
    const estReward = rewardPerShare * cleanQty;
    const ratio = riskPerShare > 0 && rewardPerShare > 0 ? rewardPerShare / riskPerShare : null;
    return { maxRisk, estReward, ratio };
  }, [stopLoss, targetPrice, effectivePrice, cleanQty]);

  const isBuy = side === 'BUY';
  const insufficientCash = isBuy && requiredMargin > walletBalance;
  const insufficientShares = !isBuy && cleanQty > availableShares;
  const misSelectedWhileClosed = isIntradayBlocked && product === 'MIS';
  const canSubmit = !submitting && ltp > 0 && !insufficientCash && !insufficientShares && !misSelectedWhileClosed;

  const handlePrimaryClick = (e) => {
    e.preventDefault();
    if (!stock?.symbol || !canSubmit) return;
    if (!confirmStep) {
      setConfirmStep(true);
      setFeedback(null);
      return;
    }
    executeOrder();
  };

  const executeOrder = async () => {
    if (!stock?.symbol || !canSubmit) return;

    // Hard guard: never allow MIS after market hours
    const liveSession = getIndianMarketSession();
    if (!liveSession.isOpen && effectiveProduct === 'MIS') {
      setProduct('CNC');
      setFeedback({
        type: 'error',
        msg: 'Market is closed. Intraday (MIS) orders are only accepted from 9:15 AM to 3:30 PM IST (Mon–Fri).',
      });
      setConfirmStep(false);
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    setExecStage('MARGIN');

    try {
      await new Promise((r) => setTimeout(r, 240));
      setExecStage('ROUTING');
      await new Promise((r) => setTimeout(r, 280));

      const res = await axios.post('/api/user/orders', {
        symbol: stock.symbol,
        name: stock.name || stock.symbol,
        action: side,
        quantity: cleanQty,
        price: Number(effectivePrice.toFixed(2)),
        orderType,
        product: effectiveProduct,
        variety: liveSession.variety,
        exchange: stock.exchange || 'NSE',
        broker: liveSession.isOpen ? 'ProfitSheets Virtual Demo' : 'ProfitSheets Virtual Demo (AMO)',
        isDemo: true,
        triggerPrice:
          ['SL', 'SL-M'].includes(orderType) && Number(triggerPrice) > 0
            ? Number(triggerPrice)
            : undefined,
      });

      if (onSetRiskLevels && (Number(stopLoss) > 0 || Number(targetPrice) > 0)) {
        onSetRiskLevels(stock.symbol, {
          sl: Number(stopLoss) > 0 ? Number(stopLoss) : null,
          target: Number(targetPrice) > 0 ? Number(targetPrice) : null,
        });
      }

      const orderId = res.data?.order?.id || `NSE-${Date.now().toString().slice(-6)}`;
      setExecStage('FILLED');

      setFeedback({
        type: 'success',
        orderId,
        msg: `${side} ${cleanQty} ${stock.symbol} @ ${curr}${effectivePrice.toFixed(2)} (${effectiveProduct}${
          liveSession.isOpen ? '' : ' · AMO'
        })`,
        charges: charges.total,
        time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      });

      // Trigger global broker-style receipt checkout notification (shows exact margin deducted for MIS 5x)
      const isMisExec = effectiveProduct === 'MIS';
      const receiptUnitMinor = Math.round((isMisExec ? effectivePrice / 5 : effectivePrice) * 100);
      window.dispatchEvent(
        new CustomEvent('ps_order_receipt', {
          detail: {
            orderNumber: orderId,
            currency: curr === '$' ? 'USD' : 'INR',
            locale: curr === '$' ? 'en-US' : 'en-IN',
            stampLabel: liveSession.isOpen ? 'FILLED' : 'AMO FILLED',
            successMessage: isMisExec
              ? `${side} MIS (5x) executed · Full Value ${curr}${orderValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : `${side} order executed in Paper Terminal`,
            items: [
              {
                id: stock.symbol,
                name: `${side} ${stock.symbol}`,
                description: `${stock.exchange || 'NSE'} · ${effectiveProduct}${isMisExec ? ' (5x Margin)' : ''} · ${orderType} @ ${curr}${effectivePrice.toFixed(2)}`,
                quantity: cleanQty,
                price: receiptUnitMinor,
              },
            ],
          },
        })
      );

      setConfirmStep(false);
      if (onOrderSuccess) onOrderSuccess(res.data?.order);
    } catch (err) {
      playExecutionChime(false);
      setExecStage('');
      setConfirmStep(false);
      setFeedback({
        type: 'error',
        msg: err.response?.data?.error || 'Could not execute paper order',
      });
    } finally {
      setSubmitting(false);
      setTimeout(() => setExecStage(''), 1200);
    }
  };

  if (!stock) {
    return (
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 text-center text-xs text-slate-400">
        Select any stock from the left panel to place a paper trade.
      </div>
    );
  }

  return (
    <form
      onSubmit={handlePrimaryClick}
      className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-2xs"
    >
      {/* BUY / SELL Header Tabs */}
      <div className="grid grid-cols-2">
        <button
          type="button"
          onClick={() => {
            setSide('BUY');
            setConfirmStep(false);
            setFeedback(null);
          }}
          className={`py-2.5 text-xs font-bold tracking-wide transition-colors cursor-pointer ${
            isBuy
              ? 'bg-[#009973] text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          BUY {stock.symbol}
        </button>
        <button
          type="button"
          onClick={() => {
            setSide('SELL');
            setConfirmStep(false);
            setFeedback(null);
          }}
          className={`py-2.5 text-xs font-bold tracking-wide transition-colors cursor-pointer ${
            !isBuy
              ? 'bg-rose-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          SELL {stock.symbol}
        </button>
      </div>

      {/* Live NSE/BSE Market Hours Session Banner */}
      <div
        className={`px-3 py-1.5 border-b text-[10px] font-mono flex items-center justify-between gap-2 ${
          marketSession.isOpen
            ? 'bg-emerald-50/70 border-emerald-100 text-emerald-800'
            : 'bg-amber-50/80 border-amber-200/70 text-amber-900'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-sans font-bold">
          {marketSession.isOpen ? (
            <>
              <span className="w-2 h-2 rounded-full bg-[#009973] animate-pulse" />
              <span>MARKET OPEN · LIVE NSE/BSE</span>
            </>
          ) : (
            <>
              <Moon className="w-3 h-3 text-amber-700" />
              <span>MARKET CLOSED · AMO MODE</span>
            </>
          )}
        </span>
        <span className="text-[10px] opacity-80">
          {marketSession.isOpen ? '09:15–15:30 IST' : 'Next: 09:15 IST'}
        </span>
      </div>

      <div className="p-3 space-y-2.5">
        {/* Product Type: Intraday (Locked after market hours) vs Overnight */}
        <div className="space-y-1">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              disabled={isIntradayBlocked}
              onClick={() => {
                if (isIntradayBlocked) return;
                setProduct('MIS');
                setConfirmStep(false);
              }}
              title={
                isIntradayBlocked
                  ? 'Intraday (MIS) is closed outside NSE/BSE market hours (9:15 AM – 3:30 PM IST, Mon–Fri)'
                  : 'Intraday Margin (5x leverage)'
              }
              className={`py-1.5 rounded-md text-[11px] font-bold transition-colors flex items-center justify-center gap-1 ${
                isIntradayBlocked
                  ? 'text-slate-400 cursor-not-allowed opacity-65'
                  : effectiveProduct === 'MIS'
                  ? 'bg-white text-slate-900 shadow-2xs cursor-pointer'
                  : 'text-slate-500 hover:text-slate-800 cursor-pointer'
              }`}
            >
              {isIntradayBlocked && <Lock className="w-3 h-3 text-slate-400" />}
              <span>Intraday (5x)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProduct('CNC');
                setConfirmStep(false);
              }}
              className={`py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                effectiveProduct === 'CNC'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isIntradayBlocked ? 'Overnight / AMO (1x)' : 'Overnight (1x)'}
            </button>
          </div>

          {isIntradayBlocked && (
            <p className="text-[10px] text-amber-800 bg-amber-50/80 border border-amber-200/70 rounded-lg px-2 py-1 flex items-center gap-1.5 leading-snug">
              <Clock className="w-3 h-3 shrink-0 text-amber-700" />
              <span>Intraday (MIS) is unavailable after market hours. Switched to Overnight (AMO).</span>
            </p>
          )}
        </div>

        {/* Order Type Pills */}
        <div className="grid grid-cols-4 gap-1">
          {['MARKET', 'LIMIT', 'SL', 'SL-M'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setOrderType(t);
                setConfirmStep(false);
              }}
              className={`py-1 rounded-md border text-[10px] font-bold transition-colors cursor-pointer ${
                orderType === t
                  ? isBuy
                    ? 'border-[#009973] bg-emerald-50 text-[#009973]'
                    : 'border-rose-500 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Quantity + Quick Increment Chips */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label className="font-semibold text-slate-600">Quantity</label>
            {!isBuy && (
              <span className="font-mono text-[10px] text-slate-500">
                Held: <strong className="text-slate-800">{availableShares}</strong>
              </span>
            )}
          </div>
          <input
            type="number"
            min="1"
            step="1"
            value={qty}
            onChange={(e) => {
              setQty(Math.max(1, parseInt(e.target.value || '1', 10) || 1));
              setConfirmStep(false);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#009973] focus:outline-none font-mono text-xs font-bold text-slate-900"
          />
          <div className="flex items-center gap-1 flex-wrap">
            {[1, 5, 10, 25, 50, 100].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() => {
                  setQty((prev) => Math.max(1, (Number(prev) || 0) + inc));
                  setConfirmStep(false);
                }}
                className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-mono font-semibold text-slate-700 cursor-pointer"
              >
                +{inc}
              </button>
            ))}
            {!isBuy && availableShares > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQty(availableShares);
                  setConfirmStep(false);
                }}
                className="px-1.5 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-[10px] font-mono font-bold text-rose-700 cursor-pointer ml-auto"
              >
                MAX
              </button>
            )}
          </div>
        </div>

        {/* Price / Trigger Inputs */}
        {(orderType === 'LIMIT' || orderType === 'SL') && (
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 block">Limit Price ({curr})</label>
            <input
              type="number"
              step="0.05"
              value={limitPrice}
              onChange={(e) => {
                setLimitPrice(e.target.value);
                setConfirmStep(false);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#009973] focus:outline-none font-mono text-xs font-bold text-slate-900"
            />
          </div>
        )}

        {(orderType === 'SL' || orderType === 'SL-M') && (
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 block">Trigger Price ({curr})</label>
            <input
              type="number"
              step="0.05"
              value={triggerPrice}
              onChange={(e) => {
                setTriggerPrice(e.target.value);
                setConfirmStep(false);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#009973] focus:outline-none font-mono text-xs font-bold text-slate-900"
            />
          </div>
        )}

        {/* Bracket SL & Target + Live Risk/Reward Preview */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <div>
            <label className="text-[10px] font-semibold text-slate-500 flex items-center gap-1 mb-0.5">
              <ShieldCheck className="w-3 h-3 text-rose-500" />
              <span>Stop Loss (Opt)</span>
            </label>
            <input
              type="number"
              step="0.05"
              placeholder={ltp > 0 ? (ltp * 0.98).toFixed(1) : 'SL'}
              value={stopLoss}
              onChange={(e) => setStopLoss(e.target.value)}
              className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white focus:border-rose-400 focus:outline-none font-mono text-[11px] text-slate-800"
            />
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-500 flex items-center gap-1 mb-0.5">
              <Target className="w-3 h-3 text-[#009973]" />
              <span>Target (Opt)</span>
            </label>
            <input
              type="number"
              step="0.05"
              placeholder={ltp > 0 ? (ltp * 1.03).toFixed(1) : 'Target'}
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white focus:border-[#009973] focus:outline-none font-mono text-[11px] text-slate-800"
            />
          </div>
        </div>

        {riskReward && (
          <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between text-[10px] font-mono">
            <span className="text-rose-600 font-semibold">
              Risk: -{curr}{riskReward.maxRisk.toFixed(0)}
            </span>
            {riskReward.ratio && (
              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-bold">
                R:R 1:{riskReward.ratio.toFixed(1)}
              </span>
            )}
            <span className="text-[#009973] font-semibold">
              Reward: +{curr}{riskReward.estReward.toFixed(0)}
            </span>
          </div>
        )}

        {/* Margin + Expandable Statutory Charges & Breakeven */}
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2 space-y-1 text-[11px] font-mono">
          <div className="flex items-center justify-between">
            <span className="font-sans text-slate-500">Order Value</span>
            <span className="font-bold text-slate-800">
              {curr}{orderValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-sans text-slate-500">Margin Required</span>
            <span className={`font-bold ${insufficientCash ? 'text-rose-600' : 'text-slate-900'}`}>
              {curr}{requiredMargin.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-sans text-slate-500">Available Margin</span>
            <span className="font-bold text-[#009973]">
              ₹{walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowCharges((v) => !v)}
            className="w-full pt-1 mt-1 border-t border-slate-200/80 flex items-center justify-between text-[10px] text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <span className="font-sans font-semibold inline-flex items-center gap-1">
              <Receipt className="w-3 h-3" />
              <span>Est. Charges &amp; Breakeven</span>
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-slate-700">
              <span>{curr}{charges.total.toFixed(2)}</span>
              {showCharges ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </span>
          </button>

          {showCharges && (
            <div className="pt-1 space-y-0.5 text-[10px] text-slate-500 border-t border-slate-200/60">
              <div className="flex justify-between">
                <span className="font-sans">Brokerage ({effectiveProduct})</span>
                <span>{curr}{charges.brokerage.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans">STT / Exchange / SEBI / Stamp</span>
                <span>{curr}{(charges.stt + charges.exchangeTxn + charges.sebi + charges.stamp).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans">GST (18%)</span>
                <span>{curr}{charges.gst.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-800 pt-0.5">
                <span className="font-sans">Breakeven Price</span>
                <span>{curr}{charges.breakeven.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Immediate Budget / Shares Warning */}
        {insufficientCash && (
          <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Not enough budget for this order.</span>
          </div>
        )}
        {insufficientShares && (
          <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Only {availableShares} share(s) available to sell.</span>
          </div>
        )}

        {/* 3-Stage Live Exchange Routing Indicator */}
        {execStage && (
          <div className="px-2.5 py-2 rounded-lg bg-[#081e30] text-white text-[11px] font-mono flex items-center justify-between">
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>
                {execStage === 'MARGIN'
                  ? '1/3 Validating Margin & Risk...'
                  : execStage === 'ROUTING'
                  ? '2/3 Routing to NSE Engine...'
                  : '3/3 Order Confirmed & Filled'}
              </span>
            </span>
          </div>
        )}

        {/* Rich Order Confirmation Card */}
        {feedback && !execStage && (
          <div
            className={`px-2.5 py-2 rounded-lg border text-[11px] space-y-0.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <div className="font-semibold flex items-center gap-1.5">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#009973] shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="leading-snug">{feedback.msg}</span>
            </div>
            {feedback.orderId && (
              <div className="pl-5 text-[10px] font-mono text-emerald-700 flex items-center justify-between">
                <span>ID: {feedback.orderId}</span>
                <span>{feedback.time}</span>
              </div>
            )}
          </div>
        )}

        {/* 2-Step Institutional Confirm Strip */}
        {confirmStep && !submitting ? (
          <div className="p-2 rounded-xl border border-slate-300 bg-slate-900 text-white space-y-2 animate-in fade-in duration-150">
            <div className="text-[11px] leading-snug">
              Confirm <strong className={isBuy ? 'text-emerald-400' : 'text-rose-400'}>{side}</strong>{' '}
              <strong className="font-mono">{cleanQty}</strong> × <strong>{stock.symbol}</strong> ({effectiveProduct} · {orderType}) at{' '}
              <strong className="font-mono">{curr}{effectivePrice.toFixed(2)}</strong>
              <span className="block text-[10px] text-emerald-300 font-mono mt-0.5">
                {isBuy ? 'Amount to Spend: ' : 'Order Value: '}
                {curr}{(isBuy ? requiredMargin : orderValue).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmStep(false)}
                className="py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`py-1.5 rounded-lg text-white text-[11px] font-bold cursor-pointer ${
                  isBuy ? 'bg-[#009973] hover:bg-[#007f5f]' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                Confirm {side} · {curr}{(isBuy ? requiredMargin : orderValue).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="submit"
            disabled={!canSubmit}
            className={`w-full py-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              isBuy
                ? 'bg-[#009973] hover:bg-[#007f5f]'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>
              {submitting
                ? 'Routing Order...'
                : `Review ${side} ${cleanQty} ${stock.symbol} (${effectiveProduct}${
                    isIntradayBlocked ? ' · AMO' : ''
                  }) · ${curr}${(isBuy ? requiredMargin : orderValue).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}
            </span>
          </button>
        )}
      </div>
    </form>
  );
}
