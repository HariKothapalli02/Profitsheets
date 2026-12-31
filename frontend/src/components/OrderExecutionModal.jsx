import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { 
  X, 
  ExternalLink, 
  Zap, 
  Info, 
  Plus, 
  Minus, 
  Wallet, 
  CheckCircle2, 
  Lock, 
  Clock, 
  Copy, 
  Check, 
  AlertCircle, 
  RefreshCw,
  Moon,
  Sun,
  ArrowLeft,
  Briefcase
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useKite } from '../context/KiteContext';
import { computeHoldingsFromOrders } from '../utils/holdings';
import { resolveKiteInstrument } from '../utils/kiteInstrument';

// Helper: Detect live Indian market session (09:15 AM - 03:30 PM IST, Monday - Friday)
export const getIndianMarketSession = () => {
  const now = new Date();
  const istString = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  const istDate = new Date(istString);
  const day = istDate.getDay(); // 0 = Sunday, 6 = Saturday
  const hours = istDate.getHours();
  const minutes = istDate.getMinutes();
  const totalMinutes = hours * 60 + minutes;

  const isWeekday = day >= 1 && day <= 5;
  // 09:15 AM is 555 mins, 03:30 PM is 930 mins
  const isRegularHours = totalMinutes >= 555 && totalMinutes <= 930;
  const isMarketOpen = isWeekday && isRegularHours;

  return {
    isOpen: isMarketOpen,
    variety: isMarketOpen ? 'regular' : 'amo',
    sessionLabel: isMarketOpen ? 'Regular Market' : 'AMO (After Market Order)',
    notice: isMarketOpen
      ? 'NSE / BSE live trading session active'
      : 'Markets closed. Order will be dispatched as an After Market Order (AMO).'
  };
};

export default function OrderExecutionModal({ 
  isOpen, 
  onClose, 
  stock, 
  initialAction = 'BUY',
  paperOnly = false,
  kiteOnly = false,
  onTradeComplete 
}) {
  const { user, fetchCurrentUser } = useAuth();
  const { kiteApiKey } = useKite();
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);
  const marketSession = getIndianMarketSession();

  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      if (isOpen && onClose) onClose();
    }
  }, [location.pathname, isOpen, onClose]);

  // 'BUY' | 'SELL'
  const [action, setAction] = useState(initialAction);
  // 'CNC' | 'MIS'
  const [product, setProduct] = useState('CNC');
  // 'NSE' | 'BSE'
  const [exchange, setExchange] = useState('NSE');
  // 'MARKET' | 'LIMIT' | 'SL' | 'SL-M'
  const [orderType, setOrderType] = useState('MARKET');
  // Quantity
  const [quantity, setQuantity] = useState(1);
  // Limit Price (editable if not MARKET)
  const currentPrice = Number(stock?.currentPrice || stock?.price || 100);
  const [customPrice, setCustomPrice] = useState(currentPrice);

  // 'ZERODHA' | 'DEMO'
  const [executionMode, setExecutionMode] = useState(paperOnly ? 'DEMO' : 'ZERODHA');
  const [confirmingDemo, setConfirmingDemo] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Order tracking stage state (for Kite orders)
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [copiedTag, setCopiedTag] = useState(false);
  const [manualKiteOrderId, setManualKiteOrderId] = useState('');
  const [manualFillPrice, setManualFillPrice] = useState(currentPrice);
  const [manualFillQty, setManualFillQty] = useState(1);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [availableShares, setAvailableShares] = useState(null);
  const [matchedHolding, setMatchedHolding] = useState(null);
  const demoCloseTimerRef = useRef(null);

  const isIndian = Boolean(
    stock?.currency === 'INR' ||
    stock?.exchange === 'NSE' ||
    stock?.exchange === 'BSE' ||
    (!['USD'].includes(stock?.currency) && !['NMS', 'NYQ', 'NGM', 'NASDAQ', 'NYSE'].includes(stock?.exchange?.toUpperCase()) && !['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(stock?.symbol?.toUpperCase()))
  );
  const currencySymbol = stock?.currencySymbol || (isIndian ? '₹' : '$');
  const isUSD = currencySymbol === '$';

  // Reset all modal state cleanly whenever opened or stock changes
  useEffect(() => {
    if (isOpen && stock) {
      const freshPrice = Number(stock.currentPrice || stock.price || 100);
      const stockIsIndian = Boolean(
        stock.currency === 'INR' ||
        stock.exchange === 'NSE' ||
        stock.exchange === 'BSE' ||
        (!['USD'].includes(stock.currency) && !['NMS', 'NYQ', 'NGM', 'NASDAQ', 'NYSE'].includes(stock.exchange?.toUpperCase()) && !['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(stock.symbol?.toUpperCase()))
      );
      const symUpper = String(stock.symbol || '').toUpperCase();
      const isEtf =
        stock.quoteType === 'ETF' ||
        /(BEES|GOLD|SILVER|ETF|LIQUID)$/i.test(symUpper);
      const nextMode = paperOnly ? 'DEMO' : kiteOnly ? 'ZERODHA' : (!stockIsIndian ? 'DEMO' : 'ZERODHA');
      const kiteInst = resolveKiteInstrument(stock);
      setAction(initialAction || 'BUY');
      setExecutionMode(nextMode);
      setConfirmingDemo(false);
      setProduct('CNC');
      setExchange(kiteInst.exchange);
      setOrderType(nextMode === 'ZERODHA' && isEtf ? 'LIMIT' : 'MARKET');
      setQuantity(1);
      setCustomPrice(Number(freshPrice.toFixed(2)));
      setFeedback(null);
      setTrackedOrder(null);
      setManualKiteOrderId('');
      setManualFillPrice(freshPrice);
      setManualFillQty(1);
    }
    return () => {
      if (demoCloseTimerRef.current) {
        clearTimeout(demoCloseTimerRef.current);
        demoCloseTimerRef.current = null;
      }
    };
  }, [initialAction, isOpen, stock?.symbol, paperOnly, kiteOnly]);

  // Fetch user's available Paper Trading shares & open product (MIS/CNC) for this stock
  useEffect(() => {
    let active = true;
    if (!isOpen || !user || !stock?.symbol) {
      setAvailableShares(null);
      setMatchedHolding(null);
      return;
    }
    axios
      .get(`/api/user/orders?_t=${Date.now()}`, { skipCache: true })
      .then((res) => {
        if (!active) return;
        const paperHoldings = computeHoldingsFromOrders(res.data?.orders || [], { paperOnly: true });
        const match = paperHoldings.find(
          (h) => h.symbol.toUpperCase() === String(stock.symbol).toUpperCase()
        );
        setAvailableShares(match ? Number(match.shares || 0) : 0);
        setMatchedHolding(match || null);
        // Auto-select MIS when selling an open MIS position during live market hours
        if (match && String(match.product || '').toUpperCase() === 'MIS' && marketSession.isOpen) {
          setProduct('MIS');
        }
      })
      .catch(() => {
        if (active) {
          setAvailableShares(null);
          setMatchedHolding(null);
        }
      });
    return () => {
      active = false;
    };
  }, [isOpen, user?.id, stock?.symbol]);

  // Lock body & document scroll when modal is active so dark overlay covers full viewport edge-to-edge
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [isOpen]);

  // Live cross-tab & backend sync while a Kite order is PENDING
  useEffect(() => {
    if (!isOpen || !trackedOrder?.id || trackedOrder.status !== 'PENDING') return;

    let cancelled = false;
    const applyUpdatedOrder = (updated) => {
      if (cancelled || !updated || updated.id !== trackedOrder.id || updated.status === 'PENDING') return;
      setTrackedOrder(updated);
      fetchCurrentUser();
      if (onTradeComplete) onTradeComplete();

      if (updated.status === 'CANCELLED' || updated.status === 'REJECTED') {
        setFeedback({
          type: 'error',
          msg: updated.statusMessage || `Order ${updated.status.toLowerCase()} on Zerodha Kite. No funds were debited.`
        });
      } else if (updated.status === 'COMPLETE') {
        setFeedback({
          type: 'success',
          msg: '✓ Order execution confirmed on Zerodha Kite!'
        });
        window.dispatchEvent(
          new CustomEvent('ps_order_receipt', {
            detail: {
              stampLabel: 'KITE FILLED',
              successMessage: `${action} ${stock.symbol} confirmed on Zerodha Kite`,
              items: [
                {
                  id: stock.symbol,
                  name: `${action} ${stock.symbol}`,
                  description: `Zerodha Kite · ${exchange} · ${product} · ${orderType}`,
                  quantity: Number(updated.filledQuantity || quantity)
                }
              ]
            }
          })
        );
      }
    };

    const pollStatus = async () => {
      try {
        const res = await axios.get(`/api/user/orders/${trackedOrder.id}/track`);
        if (res.data?.order) applyUpdatedOrder(res.data.order);
      } catch (_) {}
    };

    const intervalId = setInterval(pollStatus, 2500);

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('ps_order_updates');
      channel.onmessage = (event) => {
        if (event.data?.order) applyUpdatedOrder(event.data.order);
      };
    }

    const handleStorage = (e) => {
      if (e.key === 'ps_order_update' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.order) applyUpdatedOrder(parsed.order);
        } catch (_) {}
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorage);
    };
  }, [isOpen, trackedOrder?.id, trackedOrder?.status]);

  if (!isOpen || !stock) return null;

  const priceToUse = orderType === 'MARKET' ? currentPrice : Number(customPrice || currentPrice);
  const estimatedOrderValue = (quantity * priceToUse).toFixed(2);
  const isMisSelected = product === 'MIS';
  const holdingIsMis = String(matchedHolding?.product || '').toUpperCase() === 'MIS';
  const requiredCashAmount = isMisSelected
    ? Number((Number(estimatedOrderValue) / 5).toFixed(2))
    : Number(estimatedOrderValue);
  const estimatedSellCredit =
    action === 'SELL' && holdingIsMis && matchedHolding?.avgPrice > 0
      ? Math.max(
          0,
          Number(
            (
              (Number(matchedHolding.avgPrice) * Number(quantity)) / 5 +
              (priceToUse - Number(matchedHolding.avgPrice)) * Number(quantity)
            ).toFixed(2)
          )
        )
      : Number(estimatedOrderValue);
  const displayCashImpact = action === 'BUY' ? requiredCashAmount : estimatedSellCredit;
  const walletBalance = Number(user?.walletBalance ?? 0);

  const isBuy = action === 'BUY';
  const themeBgColor = isBuy ? 'bg-[#00965e]' : 'bg-[#df1d44]'; // Authentic Kite Green & Kite Red
  const themeTextColor = isBuy ? 'text-[#00965e]' : 'text-[#df1d44]';
  const themeBorderColor = isBuy ? 'border-[#00965e]' : 'border-[#df1d44]';

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedTag(true);
    setTimeout(() => setCopiedTag(false), 2000);
  };

  const dispatchKiteBasket = (orderTag, targetWindowName = '_self') => {
    const activeKey = (kiteApiKey || '').trim();
    if (!activeKey) {
      setFeedback({ type: 'error', msg: 'Zerodha Kite API key is not configured. Please set it in Kite Settings or backend .env.' });
      return false;
    }
    const kiteInst = resolveKiteInstrument(stock, exchange);
    if (!kiteInst.isIndian) {
      setFeedback({ type: 'error', msg: 'Zerodha Kite only supports NSE/BSE Indian stocks. Use Paper Trading for global stocks.' });
      return false;
    }

    try {
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = 'https://kite.zerodha.com/connect/basket';
      form.target = targetWindowName;

      const apiKeyInput = document.createElement('input');
      apiKeyInput.type = 'hidden';
      apiKeyInput.name = 'api_key';
      apiKeyInput.value = activeKey;
      form.appendChild(apiKeyInput);

      // Explicitly provide the return redirect_url so Kite redirects back on Cancel or Success
      const redirectInput = document.createElement('input');
      redirectInput.type = 'hidden';
      redirectInput.name = 'redirect_url';
      redirectInput.value = `${window.location.origin}/orders`;
      form.appendChild(redirectInput);

      const dataInput = document.createElement('input');
      dataInput.type = 'hidden';
      dataInput.name = 'data';

      // Automatically assign 'amo' when Indian markets are closed, and 'regular' during market hours
      const basketItem = {
        variety: marketSession.variety,
        tradingsymbol: kiteInst.tradingsymbol,
        exchange: kiteInst.exchange,
        transaction_type: action.toUpperCase(),
        order_type: orderType.toUpperCase(),
        quantity: Number(quantity),
        product: product.toUpperCase(),
        tag: orderTag
      };

      if (orderType === 'MARKET' || orderType === 'SL-M') {
        basketItem.market_protection = -1;
      }
      if (orderType === 'LIMIT' || orderType === 'SL') {
        basketItem.price = Number(priceToUse);
      }
      if (orderType === 'SL' || orderType === 'SL-M') {
        basketItem.trigger_price = Number(priceToUse);
      }

      dataInput.value = JSON.stringify([basketItem]);
      form.appendChild(dataInput);

      document.body.appendChild(form);
      form.submit();
      document.body.removeChild(form);
    } catch (err) {
      console.warn('Zerodha dispatch error:', err);
    }
  };

  const handleExecute = async () => {
    if (!user) {
      setFeedback({
        type: 'error',
        msg: 'Please sign in to your ProfitSheets account to execute trade orders.'
      });
      return;
    }

    setFeedback(null);

    if (executionMode === 'DEMO') {
      // 1. Virtual Cash Demo Trade (Confirm before instant execution; MIS uses 5x margin)
      if (isBuy && requiredCashAmount > walletBalance) {
        setFeedback({
          type: 'error',
          msg: `Insufficient virtual cash balance (₹${walletBalance.toLocaleString('en-IN')}). Required ${isMisSelected ? 'MIS (5x) margin' : 'amount'}: ₹${requiredCashAmount.toLocaleString('en-IN')}.`
        });
        return;
      }

      if (!confirmingDemo) {
        setConfirmingDemo(true);
        return;
      }

      setSubmitting(true);
      setConfirmingDemo(false);

      try {
        await axios.post('/api/user/orders', {
          symbol: stock.symbol,
          action: action,
          quantity: Number(quantity),
          price: priceToUse,
          exchange: exchange,
          orderType: orderType,
          product: product,
          broker: 'Virtual Demo',
          isDemo: true
        });
        await fetchCurrentUser();

        if (onTradeComplete) onTradeComplete();

        const isMisCashFlow = (action === 'BUY' && isMisSelected) || (action === 'SELL' && holdingIsMis);
        const receiptPerUnitMinor = Math.max(
          0,
          Math.round((Number(displayCashImpact || 0) / Math.max(1, Number(quantity))) * 100)
        );
        const orderNo = String(Math.floor(100000 + Math.random() * 900000));
        window.dispatchEvent(
          new CustomEvent('ps_order_receipt', {
            detail: {
              orderNumber: orderNo,
              currency: isUSD ? 'USD' : 'INR',
              locale: isUSD ? 'en-US' : 'en-IN',
              stampLabel: action === 'BUY' ? 'BOUGHT' : 'SOLD',
              successMessage: isMisCashFlow
                ? `Demo ${action} MIS (5x) · ${quantity} shares @ ${currencySymbol}${priceToUse.toFixed(2)}`
                : `Demo ${action} · ${quantity} shares executed`,
              items: [
                {
                  id: stock.symbol,
                  name: `${action} ${stock.symbol}`,
                  description: `${exchange} · ${product}${isMisCashFlow ? ' (5x Margin)' : ''} · ${orderType}`,
                  quantity: Number(quantity),
                  price: receiptPerUnitMinor
                }
              ]
            }
          })
        );

        onClose();
      } catch (err) {
        console.error('Demo trade error:', err);
        setFeedback({
          type: 'error',
          msg: err.response?.data?.error || 'Error logging virtual demo trade.'
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // 2. Zerodha Kite Demat Broker Flow with Exact Lifecycle Tracking (tag must be max 8 chars for Zerodha)
    // Validate Kite config & Indian instrument BEFORE creating a DB order (prevents orphaned PENDING orders & frozen UI)
    const precheckInst = resolveKiteInstrument(stock, exchange);
    if (!kiteApiKey) {
      setFeedback({ type: 'error', msg: 'Kite Publisher API Key is not configured.' });
      return;
    }
    if (!precheckInst?.isIndian) {
      setFeedback({ type: 'error', msg: 'Zerodha Kite only supports Indian NSE/BSE equities.' });
      return;
    }

    setSubmitting(true);
    const orderTag = ('P' + Date.now().toString(36).slice(-4) + Math.random().toString(36).substring(2, 5)).toUpperCase().slice(0, 8);

    try {
      // Step A: Save Order in MongoDB with status: 'PENDING'
      const res = await axios.post('/api/user/orders', {
        symbol: stock.symbol,
        action: action,
        quantity: Number(quantity),
        price: priceToUse,
        exchange: exchange,
        orderType: orderType,
        product: product,
        variety: marketSession.variety,
        broker: 'Zerodha Kite',
        isDemo: false,
        tag: orderTag
      });

      const savedOrder = res.data.order;
      setTrackedOrder(savedOrder);
      setManualFillPrice(priceToUse);
      setManualFillQty(Number(quantity));

      if (onTradeComplete) onTradeComplete();

      window.dispatchEvent(
        new CustomEvent('ps_order_receipt', {
          detail: {
            stampLabel: 'KITE ORDER',
            successMessage: `Opening Zerodha Kite for ${action} ${quantity} ${stock.symbol}`,
            items: [
              {
                id: stock.symbol,
                name: `${action} ${stock.symbol}`,
                description: `Zerodha Kite · ${exchange} · ${product} · ${orderType}`,
                quantity: Number(quantity)
              }
            ]
          }
        })
      );

      // Step B: Submit order form in the same tab so Kite redirects back cleanly to /orders
      const dispatched = dispatchKiteBasket(orderTag, '_self');
      if (dispatched === false) {
        setSubmitting(false);
      }
    } catch (err) {
      console.error('Kite order save error:', err);
      setFeedback({
        type: 'error',
        msg: err.response?.data?.error || 'Failed to record order in database.'
      });
      setSubmitting(false);
    }
  };

  // Confirm or cancel order execution status in database
  const handleUpdateStatus = async (newStatus) => {
    if (!trackedOrder) return;
    setIsUpdatingStatus(true);
    setFeedback(null);

    try {
      const res = await axios.patch(`/api/user/orders/${trackedOrder.id}/status`, {
        status: newStatus,
        kiteOrderId: manualKiteOrderId || undefined,
        executedPrice: Number(manualFillPrice) || priceToUse,
        filledQuantity: Number(manualFillQty) || Number(quantity),
        statusMessage: newStatus === 'COMPLETE' 
          ? `Executed in Kite Demat Account (ID: ${manualKiteOrderId || 'Confirmed'})` 
          : `Order marked as ${newStatus} on Kite`
      });

      setTrackedOrder(res.data.order);
      await fetchCurrentUser();
      if (onTradeComplete) onTradeComplete();

      if (newStatus === 'COMPLETE') {
        setFeedback({
          type: 'success',
          msg: `✓ Order execution confirmed & logged to MongoDB database! Wallet adjusted.`
        });
        setTimeout(() => {
          onClose();
        }, 2000);
      } else {
        setFeedback({
          type: 'info',
          msg: `Order status updated to ${newStatus} in database.`
        });
      }
    } catch (err) {
      console.error('Status update error:', err);
      setFeedback({
        type: 'error',
        msg: err.response?.data?.error || 'Failed to update order status in database.'
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const modalContent = (
    <div 
      className="fixed inset-0 z-[45] sm:z-[99999] flex flex-col sm:items-center sm:justify-center bg-white sm:bg-black/60 sm:backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
      onClick={onClose}
    >
      <div 
        className="w-full h-full sm:h-auto sm:max-w-[440px] bg-white sm:rounded-2xl sm:shadow-2xl overflow-hidden sm:border border-slate-200/90 flex flex-col sm:max-h-[85dvh] my-0 sm:my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className={`${
          trackedOrder
            ? trackedOrder.status === 'COMPLETE'
              ? 'bg-[#00965e]'
              : trackedOrder.status === 'CANCELLED' || trackedOrder.status === 'REJECTED'
              ? 'bg-rose-600'
              : 'bg-amber-600'
            : themeBgColor
        } shrink-0 text-white px-3.5 sm:px-5 py-3.5 flex items-center justify-between sm:rounded-t-2xl transition-colors duration-200 select-none`}>
          <div className="flex items-center space-x-2.5 overflow-hidden">
            {/* Mobile Back Button */}
            <button
              type="button"
              onClick={onClose}
              className="sm:hidden inline-flex items-center gap-1 pr-2 py-1 rounded-lg text-white hover:bg-black/15 transition-colors cursor-pointer shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-xs font-semibold">Back</span>
            </button>

            <span className="px-2 py-0.5 rounded text-xs font-black tracking-wider bg-black/25 uppercase font-mono">
              {action} ORDER
            </span>
            <span className="font-bold text-sm truncate font-mono tracking-wide">
              {stock.symbol}
            </span>
            <span className="text-xs text-white/85 truncate font-normal hidden sm:inline">
              ({stock.name || stock.companyName || stock.symbol})
            </span>
          </div>

          <button 
            type="button"
            onClick={onClose}
            className="hidden sm:inline-flex p-1 rounded-full text-white/80 hover:text-white hover:bg-black/20 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col p-3.5 sm:p-5 pb-28 sm:pb-5">
          <div className="w-full max-w-[440px] mx-auto my-auto space-y-3 sm:space-y-4">

          {/* ============================================================== */}
          {/* VIEW A: ACTIVE ORDER TRACKING & CONFIRMATION STAGE */}
          {/* ============================================================== */}
          {trackedOrder ? (
            <div className="space-y-4">
              {/* Status Header Banner */}
              <div className={`p-4 rounded-xl border flex items-start gap-3 ${
                trackedOrder.status === 'COMPLETE' 
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
                  : trackedOrder.status === 'CANCELLED' || trackedOrder.status === 'REJECTED'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}>
                {trackedOrder.status === 'COMPLETE' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : trackedOrder.status === 'CANCELLED' || trackedOrder.status === 'REJECTED' ? (
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
                )}
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider">
                      Status: {trackedOrder.status}
                    </h4>
                    {trackedOrder.status === 'PENDING' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/80 text-amber-900 animate-pulse">
                        Awaiting Fill
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-1 leading-relaxed">
                    {trackedOrder.status === 'COMPLETE'
                      ? 'Order fully executed and confirmed in database.'
                      : trackedOrder.status === 'CANCELLED'
                      ? 'Order marked cancelled. No wallet deduction applied.'
                      : 'Kite basket has been dispatched in your browser. Complete order in Zerodha tab, then confirm fill below.'}
                  </p>
                </div>
              </div>

              {/* Order Metadata Card */}
              <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Tracking Tag:</span>
                  <div className="flex items-center gap-1.5 font-mono font-bold text-slate-800">
                    <span>{trackedOrder.tag}</span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(trackedOrder.tag)}
                      className="p-1 text-slate-400 hover:text-slate-700 transition-colors"
                      title="Copy tag"
                    >
                      {copiedTag ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Order Detail:</span>
                  <span className="font-bold text-slate-800 font-mono">
                    {trackedOrder.action} {trackedOrder.quantity} {trackedOrder.symbol} ({trackedOrder.product})
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Estimated Value:</span>
                  <span className="font-black text-slate-900 font-mono">
                    ₹{Number(trackedOrder.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Confirmation Inputs (when status is still PENDING) */}
              {trackedOrder.status === 'PENDING' && (
                <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                  <h5 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00965e]" />
                    Confirm Fill from Zerodha Kite
                  </h5>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Kite Order ID (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 241115000..."
                        value={manualKiteOrderId}
                        onChange={(e) => setManualKiteOrderId(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Executed Price ({currencySymbol})
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        value={manualFillPrice}
                        onChange={(e) => setManualFillPrice(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-1 flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => handleUpdateStatus('COMPLETE')}
                      className="w-full py-2.5 bg-[#00965e] hover:bg-[#007f50] text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isUpdatingStatus ? 'Updating...' : 'Confirm Order Executed (COMPLETE)'}</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isUpdatingStatus}
                        onClick={() => handleUpdateStatus('CANCELLED')}
                        className="py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all"
                      >
                        ✕ Mark Cancelled
                      </button>

                      <button
                        type="button"
                        onClick={() => dispatchKiteBasket(trackedOrder.tag)}
                        className="py-2 px-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Open in Zerodha Kite</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Feedback Alert */}
              {feedback && (
                <div className={`p-2.5 rounded-lg text-xs font-semibold text-center ${
                  feedback.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                    : feedback.type === 'error'
                    ? 'bg-rose-50 text-rose-800 border border-rose-200'
                    : 'bg-sky-50 text-sky-800 border border-sky-200'
                }`}>
                  {feedback.msg}
                </div>
              )}

              {/* Close / Track link */}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800 text-center transition-colors"
              >
                Close & Track in Orders Journal →
              </button>
            </div>
          ) : (
            /* ============================================================== */
            /* VIEW B: CLEAN FOCUSED ORDER CONFIGURATION */
            /* ============================================================== */
            <>
              {/* Action Toggle (BUY / SELL) & Exchange / Product */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    SIDE
                  </label>
                  <div className="grid grid-cols-2 p-0.5 bg-slate-100 rounded-lg text-[11px] font-bold">
                    {['BUY', 'SELL'].map((side) => (
                      <button
                        key={side}
                        type="button"
                        onClick={() => { setAction(side); setFeedback(null); }}
                        className={`py-1.5 rounded-md transition-all cursor-pointer ${
                          action === side
                            ? side === 'BUY'
                              ? 'bg-[#00965e] text-white shadow-xs'
                              : 'bg-[#df1d44] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {side}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    EXCHANGE
                  </label>
                  {isIndian ? (
                    <div className="grid grid-cols-2 p-0.5 bg-slate-100 rounded-lg text-[11px] font-bold">
                      {['NSE', 'BSE'].map((ex) => (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => setExchange(ex)}
                          className={`py-1.5 rounded-md transition-all cursor-pointer ${
                            exchange === ex ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="py-1.5 px-2 bg-slate-100 rounded-lg text-[11px] font-bold text-slate-700 text-center font-mono">
                      {exchange || 'NASDAQ'}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    PRODUCT
                  </label>
                  <div className="grid grid-cols-2 p-0.5 bg-slate-100 rounded-lg text-[11px] font-bold">
                    {['CNC', 'MIS'].map((prod) => {
                      const misBlocked = prod === 'MIS' && !marketSession.isOpen;
                      return (
                        <button
                          key={prod}
                          type="button"
                          disabled={misBlocked}
                          onClick={() => {
                            if (misBlocked) return;
                            setProduct(prod);
                          }}
                          title={
                            misBlocked
                              ? 'Intraday (MIS) is closed outside NSE/BSE market hours (9:15 AM – 3:30 PM IST, Mon–Fri)'
                              : prod === 'CNC'
                              ? 'Delivery (Long-Term / AMO)'
                              : 'Intraday (Same Day)'
                          }
                          className={`py-1.5 rounded-md transition-all ${
                            misBlocked
                              ? 'text-slate-400 cursor-not-allowed opacity-60'
                              : product === prod
                              ? 'bg-slate-900 text-white shadow-xs cursor-pointer'
                              : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                          }`}
                        >
                          {prod}{misBlocked ? ' 🔒' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Order Type: MARKET vs LIMIT */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  ORDER TYPE
                </label>
                <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg text-xs font-bold text-slate-700">
                  {['MARKET', 'LIMIT'].map(ot => (
                    <button
                      key={ot}
                      type="button"
                      onClick={() => setOrderType(ot)}
                      className={`py-1.5 rounded-md transition-all cursor-pointer ${
                        orderType === ot ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ot}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quantity (Shares) & Price */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    QUANTITY
                  </label>
                  <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50/60 overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500">
                    <button
                      type="button"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="px-2.5 py-2 text-slate-600 hover:bg-slate-200 transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full text-center py-2 bg-transparent text-sm font-bold font-mono text-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity(quantity + 1)}
                      className="px-2.5 py-2 text-slate-600 hover:bg-slate-200 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Quick Quantity Pills */}
                  <div className="flex items-center space-x-1 mt-1.5">
                    {[10, 25, 50, 100].map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setQuantity((prev) => Math.max(1, (Number(prev) || 0) + amt))}
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                      >
                        +{amt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    PRICE ({currencySymbol}) {orderType === 'MARKET' ? '(MARKET)' : ''}
                  </label>
                  <input
                    type="number"
                    min="0.05"
                    step="0.05"
                    disabled={orderType === 'MARKET'}
                    value={orderType === 'MARKET' ? currentPrice : customPrice}
                    onChange={(e) => setCustomPrice(parseFloat(e.target.value) || 0)}
                    className={`w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-bold font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      orderType === 'MARKET' ? 'bg-slate-100/70 text-slate-500 cursor-not-allowed' : 'bg-white'
                    }`}
                  />
                  <div className="text-[10px] text-slate-400 font-mono mt-1.5">
                    LTP: {currencySymbol}{currentPrice.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Execution Channel: Demo Trading vs Zerodha Kite */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  EXECUTION MODE
                </label>
                {paperOnly ? (
                  <div className="p-1 bg-slate-100 rounded-xl text-xs font-bold">
                    <div className="py-2 px-3 rounded-lg bg-[#00965e] text-white shadow-xs flex items-center justify-center gap-1.5">
                      <Zap className="w-3.5 h-3.5" />
                      <span>Paper Trading Only (Virtual Cash)</span>
                    </div>
                  </div>
                ) : kiteOnly ? (
                  <div className="space-y-1.5">
                    <div className="p-1 bg-slate-100 rounded-xl text-xs font-bold">
                      <div className="py-2 px-3 rounded-lg bg-slate-900 text-white shadow-xs flex items-center justify-center gap-1.5">
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Zerodha Kite (Actual Trading)</span>
                      </div>
                    </div>
                    {!isIndian && (
                      <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium">
                        Zerodha Kite only supports Indian NSE/BSE stocks. Use the Paper Trading section to simulate US equities ({stock.symbol}).
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl gap-1 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setExecutionMode('DEMO')}
                        className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          executionMode === 'DEMO'
                            ? 'bg-[#00965e] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900 bg-transparent'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>Demo (Virtual Cash)</span>
                      </button>
                      <button
                        type="button"
                        disabled={!isIndian}
                        onClick={() => isIndian && setExecutionMode('ZERODHA')}
                        title={!isIndian ? 'Zerodha Kite only supports Indian NSE/BSE stocks' : 'Execute via Zerodha Kite'}
                        className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                          !isIndian
                            ? 'text-slate-400 bg-transparent cursor-not-allowed opacity-60'
                            : executionMode === 'ZERODHA'
                            ? 'bg-slate-900 text-white shadow-xs cursor-pointer'
                            : 'text-slate-600 hover:text-slate-900 bg-transparent cursor-pointer'
                        }`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Zerodha Kite</span>
                      </button>
                    </div>
                    {!isIndian && (
                      <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1.5 font-medium">
                        US equities ({stock.symbol}) are not traded on NSE/BSE. Use Demo (Virtual Cash) mode to paper-trade this stock.
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* Market Status & Execution Session Banner */}
              {executionMode === 'DEMO' ? (
                <div className="p-2.5 rounded-xl border bg-emerald-50/80 border-emerald-200 text-emerald-900 flex items-center justify-between text-xs transition-colors">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span className="font-semibold text-[11px] sm:text-xs">
                      Demo Mode • Instant 24/7 Paper Execution
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border bg-emerald-100/70 border-emerald-300 text-emerald-800">
                    INSTANT
                  </span>
                </div>
              ) : isIndian && (
                <div className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                  marketSession.isOpen 
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900' 
                    : 'bg-amber-50/90 border-amber-200 text-amber-900'
                }`}>
                  <div className="flex items-center gap-2">
                    {marketSession.isOpen ? (
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                    <span className="font-semibold text-[11px] sm:text-xs">
                      {marketSession.isOpen ? 'NSE / BSE Regular Live Session' : 'Market Closed • AMO Auto-Enabled'}
                    </span>
                  </div>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                    marketSession.isOpen
                      ? 'bg-emerald-100/70 border-emerald-300 text-emerald-800'
                      : 'bg-amber-100 border-amber-300 text-amber-800'
                  }`}>
                    {marketSession.variety.toUpperCase()}
                  </span>
                </div>
              )}

              {/* Order Value & Available Balance Card */}
              {(() => {
                const isInsufficientBudget =
                  executionMode === 'DEMO' &&
                  action === 'BUY' &&
                  requiredCashAmount > Number(user?.walletBalance ?? 0);
                return (
                  <div className={`p-3 rounded-xl border space-y-1.5 ${
                    isInsufficientBudget ? 'bg-rose-50/70 border-rose-200' : 'bg-slate-50 border-slate-200/80'
                  }`}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">Estimated Order Value</span>
                      <span className="text-xs font-bold font-mono text-slate-700">
                        {currencySymbol}{Number(estimatedOrderValue).toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    {executionMode === 'DEMO' && ((action === 'BUY' && isMisSelected) || (action === 'SELL' && holdingIsMis)) && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 font-semibold">
                          {action === 'BUY' ? 'Margin Required (MIS 5x)' : 'Cash Credited (Margin + P&L)'}
                        </span>
                        <span className={`text-sm font-black font-mono ${isInsufficientBudget ? 'text-rose-600' : 'text-slate-900'}`}>
                          {currencySymbol}{displayCashImpact.toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}
                    {executionMode === 'DEMO' && (
                      <>
                        {action === 'SELL' && (
                          <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-200/60">
                            <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                              <Briefcase className="w-3.5 h-3.5 text-slate-700" />
                              <span>Available {stock.symbol}</span>
                            </span>
                            <div className="flex items-center gap-2">
                              <span className={`font-bold font-mono ${availableShares > 0 ? 'text-slate-900' : 'text-rose-600'}`}>
                                {availableShares === null ? 'Loading...' : `${availableShares} ${availableShares === 1 ? 'share' : 'shares'}`}
                              </span>
                              {availableShares > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setQuantity(availableShares)}
                                  className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10px] font-bold uppercase cursor-pointer transition-colors"
                                >
                                  Sell All
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-200/60">
                          <span className="text-slate-500 flex items-center gap-1">
                            <Wallet className={`w-3 h-3 ${isInsufficientBudget ? 'text-rose-600' : 'text-emerald-600'}`} />
                            <span>Available Virtual Cash</span>
                          </span>
                          <span className={`font-bold font-mono ${isInsufficientBudget ? 'text-rose-600' : 'text-emerald-700'}`}>
                            ₹{walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        {isInsufficientBudget && (
                          <div className="mt-1.5 p-2 rounded-lg bg-rose-100/90 border border-rose-300 text-rose-800 text-xs font-bold flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                            <span>Not enough budget — reduce quantity or add virtual cash.</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}

              {/* Feedback message if any */}
              {feedback && (
                <div className={`p-2.5 rounded-lg text-xs font-semibold text-center space-y-1.5 ${
                  feedback.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                    : feedback.type === 'error'
                    ? 'bg-rose-50 text-rose-800 border border-rose-200'
                    : 'bg-sky-50 text-sky-800 border border-sky-200'
                }`}>
                  <div>{feedback.msg}</div>
                  {feedback.type === 'success' && (
                    <Link
                      to="/orders"
                      onClick={onClose}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 underline"
                    >
                      <span>View Order in Journal →</span>
                    </Link>
                  )}
                </div>
              )}

              {/* Submit Action Button */}
              {!user ? (
                <div className="space-y-2">
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                    <Lock className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>You must be signed in to execute orders and log trades into your portfolio.</span>
                  </div>
                  <a
                    href={`/login?redirect=${encodeURIComponent('/company/' + stock.symbol)}`}
                    className="w-full py-3 rounded-xl text-white font-bold text-xs tracking-wide shadow-xs bg-emerald-600 hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 text-center"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sign In to Place {action} Order</span>
                  </a>
                </div>
              ) : confirmingDemo && executionMode === 'DEMO' ? (
                <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/90 space-y-3">
                  <div className="text-xs text-slate-900 space-y-1">
                    <p className="font-bold uppercase tracking-wider text-amber-900">
                      Confirm Demo {action} Order
                    </p>
                    <p className="text-slate-700 leading-snug">
                      {action === 'BUY' ? 'Buy' : 'Sell'}{' '}
                      <strong className="font-mono text-slate-900">{quantity}</strong>{' '}
                      {Number(quantity) === 1 ? 'share' : 'shares'} of{' '}
                      <strong className="font-mono text-slate-900">{stock.symbol}</strong> ({orderType} • {product}) for{' '}
                      <strong className="font-mono text-slate-900">
                        {currencySymbol}{displayCashImpact.toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </strong>?
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmingDemo(false)}
                      className="py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleExecute}
                      className={`py-2.5 rounded-xl text-white font-bold text-xs shadow-sm cursor-pointer transition-all ${
                        isBuy
                          ? 'bg-[#00965e] hover:bg-[#007f50]'
                          : 'bg-[#df1d44] hover:bg-[#c21437]'
                      }`}
                    >
                      {submitting ? 'Executing...' : `Confirm ${action}`}
                    </button>
                  </div>
                </div>
              ) : (
                (() => {
                  const isInsufficientBudget =
                    executionMode === 'DEMO' &&
                    action === 'BUY' &&
                    requiredCashAmount > Number(user?.walletBalance ?? 0);
                  return (
                    <button
                      type="button"
                      disabled={submitting || isInsufficientBudget}
                      onClick={handleExecute}
                      className={`w-full py-3.5 rounded-xl font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2 ${
                        isInsufficientBudget
                          ? 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
                          : isBuy
                          ? 'bg-[#00965e] hover:bg-[#007f50] active:scale-[0.99] text-white shadow-md cursor-pointer'
                          : 'bg-[#df1d44] hover:bg-[#c21437] active:scale-[0.99] text-white shadow-md cursor-pointer'
                      }`}
                    >
                      {executionMode === 'DEMO' ? (
                        <>
                          <Zap className={`w-4 h-4 ${isInsufficientBudget ? 'text-slate-400' : 'fill-white'}`} />
                          <span>
                            {isInsufficientBudget
                              ? 'Not Enough Budget'
                              : submitting
                              ? 'Executing Demo Trade...'
                              : `Execute Demo ${action} (${currencySymbol}${displayCashImpact.toLocaleString(isUSD ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>
                            {submitting
                              ? 'Opening Zerodha Kite...'
                              : !marketSession.isOpen && isIndian
                              ? 'Send AMO to Zerodha Kite & Track'
                              : 'Send to Zerodha Kite & Track'}
                          </span>
                          <ExternalLink className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  );
                })()
              )}
            </>
          )}

          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
}
