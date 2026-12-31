import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { DonutChart, AreaTrendChart } from '../components/ui/AnalyticsCharts';
import { 
  Layers, 
  ArrowUpRight, 
  ArrowDownRight, 
  Clock, 
  ShieldCheck, 
  Zap, 
  RefreshCw, 
  Database,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ExternalLink,
  Copy,
  Check,
  Filter
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

export default function OrdersPage({ onGoToMarkets, modeLock = null }) {
  const { user, fetchCurrentUser } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState('ALL'); // 'ALL' | 'COMPLETE' | 'PENDING' | 'CANCELLED'
  const [modeFilter, setModeFilter] = useState(modeLock || 'ALL'); // 'ALL' | 'REAL' | 'VIRTUAL'

  useEffect(() => {
    if (modeLock) setModeFilter(modeLock);
  }, [modeLock]);

  // Modal / prompt for confirming execution of a pending order
  const [selectedOrderToConfirm, setSelectedOrderToConfirm] = useState(null);
  const [confirmPrice, setConfirmPrice] = useState('');
  const [confirmKiteOrderId, setConfirmKiteOrderId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [kiteStatusNotice, setKiteStatusNotice] = useState(null);
  const kiteCallbackRef = useRef(null);

  // Check URL query params for Kite Publisher callback (?status=cancelled or ?status=success)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const statusParam = (params.get('status') || '').toLowerCase();

    if (statusParam === 'cancelled') {
      setKiteStatusNotice({
        type: 'cancelled',
        title: 'Zerodha Kite Order Cancelled',
        message: 'The basket order was cancelled on Zerodha Kite. No trades were executed and no funds were debited.'
      });
      kiteCallbackRef.current = 'cancelled';
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (statusParam === 'success' || statusParam === 'complete' || statusParam === 'completed') {
      setKiteStatusNotice({
        type: 'success',
        title: 'Zerodha Kite Order Completed',
        message: 'Your order was placed on Zerodha Kite and automatically marked as COMPLETE.'
      });
      kiteCallbackRef.current = 'success';
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const broadcastOrderUpdate = (updatedOrder) => {
    if (!updatedOrder) return;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('ps_order_updates');
        ch.postMessage({ order: updatedOrder });
        ch.close();
      }
      localStorage.setItem('ps_order_update', JSON.stringify({ order: updatedOrder, ts: Date.now() }));
    } catch (_) {}
  };

  const autoCancelPendingOrder = async () => {
    try {
      const res = await axios.get('/api/user/orders', { skipCache: true });
      const orderList = res.data.orders || [];
      const pendingOrder = orderList.find(
        (o) => !isOrderVirtual(o) && (o.status === 'PENDING' || o.status === 'OPEN')
      );
      if (pendingOrder) {
        const patchRes = await axios.patch(`/api/user/orders/${pendingOrder.id}/status`, {
          status: 'CANCELLED',
          statusMessage: 'Order cancelled on Zerodha Kite basket screen by user'
        });
        broadcastOrderUpdate(patchRes.data.order);
        await fetchOrders();
      }
    } catch (e) {
      console.warn('Auto cancel error:', e);
    }
  };

  const autoCompletePendingOrder = async () => {
    try {
      const res = await axios.get('/api/user/orders', { skipCache: true });
      const orderList = res.data.orders || [];
      const pendingOrder = orderList.find(
        (o) => !isOrderVirtual(o) && (o.status === 'PENDING' || o.status === 'OPEN')
      );
      if (pendingOrder) {
        const patchRes = await axios.patch(`/api/user/orders/${pendingOrder.id}/status`, {
          status: 'COMPLETE',
          executedPrice: Number(pendingOrder.price || 0) || undefined,
          statusMessage: 'Order placed and completed via Zerodha Kite'
        });
        broadcastOrderUpdate(patchRes.data.order);
        await fetchCurrentUser();
        await fetchOrders();
      }
    } catch (e) {
      console.warn('Auto complete error:', e);
    }
  };

  useEffect(() => {
    if (user) {
      const cb = kiteCallbackRef.current;
      kiteCallbackRef.current = null;
      if (cb === 'cancelled') {
        autoCancelPendingOrder();
      } else if (cb === 'success') {
        autoCompletePendingOrder();
      } else {
        fetchOrders();
      }
    } else {
      setLoading(false);
    }
  }, [user]);

  const fetchOrders = async (forceRefresh = false) => {
    setLoading(true);
    try {
      const res = await axios.get('/api/user/orders', forceRefresh ? { skipCache: true } : undefined);
      setOrders(res.data.orders || []);
    } catch (err) {
      console.warn('Orders fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenConfirmModal = (order) => {
    setSelectedOrderToConfirm(order);
    setConfirmPrice(order.executedPrice || order.price);
    setConfirmKiteOrderId(order.kiteOrderId || '');
  };

  const handleConfirmExecution = async () => {
    if (!selectedOrderToConfirm) return;
    setConfirming(true);
    try {
      const patchRes = await axios.patch(`/api/user/orders/${selectedOrderToConfirm.id}/status`, {
        status: 'COMPLETE',
        executedPrice: Number(confirmPrice) || selectedOrderToConfirm.price,
        kiteOrderId: confirmKiteOrderId.trim() || undefined,
        statusMessage: 'Execution confirmed in Kite by user'
      });
      broadcastOrderUpdate(patchRes.data.order);
      await fetchCurrentUser();
      await fetchOrders();
      setSelectedOrderToConfirm(null);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update order status');
    } finally {
      setConfirming(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Mark this Kite order as CANCELLED in database?')) return;
    try {
      const patchRes = await axios.patch(`/api/user/orders/${orderId}/status`, {
        status: 'CANCELLED',
        statusMessage: 'Order cancelled by client'
      });
      broadcastOrderUpdate(patchRes.data.order);
      await fetchOrders();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to cancel order');
    }
  };

  const [orderChartTab, setOrderChartTab] = useState('side'); // 'side' | 'status'

  const isOrderVirtual = (o) => Boolean(
    o.isDemo || 
    (o.broker && (o.broker.toLowerCase().includes('demo') || o.broker.toLowerCase().includes('virtual')))
  );

  const isOrderReal = (o) => !isOrderVirtual(o);

  const realOrdersCount = orders.filter(isOrderReal).length;
  const virtualOrdersCount = orders.filter(isOrderVirtual).length;

  // Filter orders by mode (Real vs Virtual) first
  const ordersInSelectedMode = useMemo(
    () =>
      orders.filter((order) => {
        if (modeFilter === 'REAL') return isOrderReal(order);
        if (modeFilter === 'VIRTUAL') return isOrderVirtual(order);
        return true;
      }),
    [orders, modeFilter]
  );

  const completedOrders = useMemo(
    () => ordersInSelectedMode.filter((o) => o.status === 'COMPLETE' || o.status === 'EXECUTED'),
    [ordersInSelectedMode]
  );
  const pendingOrders = useMemo(
    () => ordersInSelectedMode.filter((o) => o.status === 'PENDING' || o.status === 'OPEN'),
    [ordersInSelectedMode]
  );
  const cancelledOrders = useMemo(
    () => ordersInSelectedMode.filter((o) => o.status === 'CANCELLED' || o.status === 'REJECTED'),
    [ordersInSelectedMode]
  );

  const filteredOrders = ordersInSelectedMode.filter(order => {
    if (filterTab === 'COMPLETE') return order.status === 'COMPLETE' || order.status === 'EXECUTED';
    if (filterTab === 'PENDING') return order.status === 'PENDING' || order.status === 'OPEN';
    if (filterTab === 'CANCELLED') return order.status === 'CANCELLED' || order.status === 'REJECTED';
    return true;
  });

  const totalBuyVolume = completedOrders
    .filter(o => o.action === 'BUY')
    .reduce((acc, curr) => acc + (curr.total || 0), 0);

  const totalSellVolume = completedOrders
    .filter(o => o.action === 'SELL')
    .reduce((acc, curr) => acc + (curr.total || 0), 0);

  const orderDailyTrend = useMemo(() => {
    const byDay = new Map();
    ordersInSelectedMode.forEach((o) => {
      const dt = o.timestamp ? new Date(o.timestamp) : null;
      if (!dt || Number.isNaN(dt.getTime())) return;
      const key = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const prev = byDay.get(key) || { key, label, value: 0, count: 0 };
      prev.value += Number(o.total || 0);
      prev.count += 1;
      byDay.set(key, prev);
    });
    return Array.from(byDay.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-10);
  }, [ordersInSelectedMode]);

  const orderSideBreakdown = useMemo(
    () => [
      { label: 'Buy Value', value: Math.round(totalBuyVolume), color: '#009973' },
      { label: 'Sell Value', value: Math.round(totalSellVolume), color: '#e11d48' },
    ],
    [totalBuyVolume, totalSellVolume]
  );

  const orderStatusBreakdown = useMemo(
    () => [
      { label: 'Completed', value: completedOrders.length, color: '#009973' },
      { label: 'Pending', value: pendingOrders.length, color: '#f59e0b' },
      { label: 'Cancelled/Rejected', value: cancelledOrders.length, color: '#64748b' },
    ],
    [completedOrders.length, pendingOrders.length, cancelledOrders.length]
  );

  if (!user) {
    return (
      <div className="px-4 sm:px-0 py-8">
        <div className="bg-white rounded-2xl border border-slate-100 p-8 sm:p-12 text-center max-w-lg mx-auto shadow-sm space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-violet-50 text-violet-600 flex items-center justify-center mx-auto border border-violet-100">
          <Layers className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-black text-slate-900">Sign In to View Trade Journal</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Track all your Zerodha Kite executions, buy/sell orders, and portfolio performance in real time with MongoDB persistence.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/login"
            className="px-6 py-2.5 bg-[#0c324e] hover:bg-[#14466b] text-white text-xs font-bold rounded-xl shadow-md transition-all"
          >
            Sign In
          </Link>
            <Link
              to="/signup"
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md transition-all"
            >
              Create Free Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-4 sm:px-0 pb-4">
      {/* Zerodha Kite Callback Status Notification Banner */}
      {kiteStatusNotice && (
        <div className={`p-4 rounded-2xl border flex items-start justify-between shadow-xs animate-in fade-in duration-200 ${
          kiteStatusNotice.type === 'cancelled'
            ? 'bg-amber-50/90 border-amber-200 text-amber-900'
            : 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
        }`}>
          <div className="flex items-start space-x-3">
            {kiteStatusNotice.type === 'cancelled' ? (
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider">{kiteStatusNotice.title}</h4>
              <p className="text-xs mt-0.5 opacity-90">{kiteStatusNotice.message}</p>
            </div>
          </div>
          <button
            onClick={() => setKiteStatusNotice(null)}
            className="text-xs font-bold px-2 py-1 rounded-lg hover:bg-black/5 opacity-60 hover:opacity-100 transition-opacity"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="reveal-init bg-white sm:rounded-2xl -mx-4 sm:mx-0 px-3 py-3 sm:p-4 border-b sm:border border-black/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-lg bg-[#fafafa] border border-black/[0.06] text-neutral-700 text-xs font-medium mb-2.5">
            <Database className="w-4 h-4 text-[#009973]" />
            <span>MongoDB exact order tracking</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold text-neutral-900 tracking-tight">
            Order Execution &amp; Trade Journal
          </h1>
          <p className="text-sm sm:text-base text-neutral-500 mt-1.5">
            {modeLock === 'REAL'
              ? 'Real-time tracking of Zerodha Kite order lifecycles (Pending → Executed).'
              : modeLock === 'VIRTUAL'
              ? 'Real-time tracking of Demo paper-trading order lifecycles.'
              : 'Real-time tracking of order lifecycles (Pending → Executed) for Zerodha Kite and Demo paper trading.'}
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={fetchOrders}
            className="px-4 py-2.5 bg-white hover:bg-neutral-50 border border-black/[0.12] rounded-xl text-sm font-medium text-neutral-700 transition-colors flex items-center space-x-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Journal</span>
          </button>
          <button
            onClick={onGoToMarkets}
            className="px-5 py-2.5 bg-[#009973] hover:bg-[#007f5f] text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer"
          >
            New Trade +
          </button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-black/[0.08]">
          <span className="text-xs sm:text-[13px] text-neutral-500 font-medium block">Total orders</span>
          <p className="text-2xl sm:text-3xl font-semibold font-mono text-neutral-900 mt-1.5">{ordersInSelectedMode.length}</p>
          <span className="text-xs text-[#009973] font-medium block truncate mt-1">{completedOrders.length} completed</span>
        </div>

        <div className="bg-amber-50/40 rounded-2xl p-3 sm:p-3.5 border border-amber-200/70">
          <span className="text-xs sm:text-[13px] text-amber-800 font-medium block">Pending Kite</span>
          <p className="text-2xl sm:text-3xl font-semibold text-amber-700 font-mono mt-1.5">{pendingOrders.length}</p>
          <span className="text-xs text-amber-700 font-medium block truncate mt-1">Awaiting fill</span>
        </div>

        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-black/[0.08]">
          <span className="text-xs sm:text-[13px] text-neutral-500 font-medium block">Buy volume</span>
          <p className="text-xl sm:text-3xl font-semibold text-[#009973] font-mono mt-1.5 truncate">
            ₹{Number(totalBuyVolume).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </p>
          <span className="text-xs text-neutral-500 font-medium block truncate mt-1">Allocated capital</span>
        </div>

        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-black/[0.08]">
          <span className="text-xs sm:text-[13px] text-neutral-500 font-medium block">Sell volume</span>
          <p className="text-xl sm:text-3xl font-semibold text-[#dc2626] font-mono mt-1.5 truncate">
            ₹{Number(totalSellVolume).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </p>
          <span className="text-xs text-neutral-500 font-medium block truncate mt-1">Realized capital</span>
        </div>
      </div>

      {/* Execution Mode (Real vs Virtual) & Status Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-black/[0.08] pb-3.5">
        {/* Real vs Virtual Segmented Control (hidden when locked to Paper or Real mode) */}
        {!modeLock && (
          <div className="w-full sm:w-auto grid grid-cols-3 sm:flex items-center gap-1 bg-neutral-100 p-1 rounded-xl shrink-0 sm:self-start">
          <button
            onClick={() => setModeFilter('ALL')}
            className={`px-2 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer text-center whitespace-nowrap ${
              modeFilter === 'ALL'
                ? 'bg-white text-neutral-900 font-semibold'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            All ({orders.length})
          </button>
          <button
            onClick={() => setModeFilter('REAL')}
            className={`px-2 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap ${
              modeFilter === 'REAL'
                ? 'bg-neutral-900 text-white font-semibold'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
            <span>Real ({realOrdersCount})</span>
          </button>
          <button
            onClick={() => setModeFilter('VIRTUAL')}
            className={`px-2 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap ${
              modeFilter === 'VIRTUAL'
                ? 'bg-[#009973] text-white font-semibold'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>Virtual ({virtualOrdersCount})</span>
          </button>
        </div>
        )}

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => setFilterTab('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterTab === 'ALL' 
                ? 'bg-slate-800 text-white shadow-xs' 
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/70'
            }`}
          >
            All Statuses
          </button>
          <button
            onClick={() => setFilterTab('PENDING')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              filterTab === 'PENDING' 
                ? 'bg-amber-600 text-white shadow-xs' 
                : 'text-amber-700 bg-amber-50 hover:bg-amber-100/80 border border-amber-200/60'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Pending ({pendingOrders.length})</span>
          </button>
          <button
            onClick={() => setFilterTab('COMPLETE')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterTab === 'COMPLETE' 
                ? 'bg-emerald-600 text-white shadow-xs' 
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/70'
            }`}
          >
            Completed ({completedOrders.length})
          </button>
          <button
            onClick={() => setFilterTab('CANCELLED')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterTab === 'CANCELLED' 
                ? 'bg-slate-600 text-white shadow-xs' 
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/70'
            }`}
          >
            Cancelled ({cancelledOrders.length})
          </button>
        </div>
      </div>

      {/* Order Analytics Charts */}
      {ordersInSelectedMode.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 shadow-sm p-3 sm:p-3.5 space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Order Value Activity</h3>
                <p className="text-[11px] text-slate-500">Daily traded value across your recent sessions</p>
              </div>
              <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                {orderDailyTrend.length} Day{orderDailyTrend.length === 1 ? '' : 's'}
              </span>
            </div>
            <AreaTrendChart
              data={orderDailyTrend}
              color="#009973"
              height={175}
              secondaryLabel="orders"
              valueFormatter={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
            />
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 shadow-sm p-3 sm:p-3.5 space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Order Breakdown</h3>
                <p className="text-[11px] text-slate-500">Buy/Sell volume &amp; execution status</p>
              </div>
              <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setOrderChartTab('side')}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    orderChartTab === 'side' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Buy/Sell
                </button>
                <button
                  type="button"
                  onClick={() => setOrderChartTab('status')}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    orderChartTab === 'status' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Status
                </button>
              </div>
            </div>
            <DonutChart
              data={orderChartTab === 'side' ? orderSideBreakdown : orderStatusBreakdown}
              centerLabel={orderChartTab === 'side' ? 'Volume' : 'Orders'}
              centerValue={
                orderChartTab === 'side'
                  ? `₹${Math.round(totalBuyVolume + totalSellVolume).toLocaleString('en-IN')}`
                  : String(ordersInSelectedMode.length)
              }
              valueFormatter={(v) =>
                orderChartTab === 'side' ? `₹${Math.round(v).toLocaleString('en-IN')}` : String(v)
              }
              size={158}
              thickness={20}
            />
          </div>
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            Loading order journal...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <p className="text-base font-bold text-slate-900">No {filterTab !== 'ALL' ? filterTab.toLowerCase() : ''} orders found</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Execute a trade through Zerodha Kite or Virtual Demo to record and track its exact status.
            </p>
            <button
              onClick={onGoToMarkets}
              className="px-5 py-2.5 bg-violet-600 text-white rounded-2xl text-xs font-bold hover:bg-violet-700 transition-colors"
            >
              Explore Equities
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card List View (Phones & Small Tablets) */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredOrders.map((order, idx) => {
                const isBuy = order.action === 'BUY';
                const isPending = order.status === 'PENDING' || order.status === 'OPEN';
                const isComplete = order.status === 'COMPLETE' || order.status === 'EXECUTED';
                const isRejected = order.status === 'REJECTED';
                const isCancelled = order.status === 'CANCELLED';
                const isUSOrder = order.currency === 'USD' || ['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(order.symbol?.toUpperCase());
                const ordCurrencySymbol = isUSOrder ? '$' : '₹';

                return (
                  <div key={order.id || idx} className="p-4 space-y-3 hover:bg-slate-50/50 transition-colors">
                    {/* Top Row: Symbol, Exchange & Status Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Link 
                            to={`/company/${order.symbol}`}
                            className="font-black text-sm text-slate-900 hover:text-emerald-700 font-mono"
                          >
                            {order.symbol}
                          </Link>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                            isBuy ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                          }`}>
                            {order.action} {order.product || 'CNC'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-mono mt-0.5 flex-wrap">
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                            isOrderVirtual(order)
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}>
                            {isOrderVirtual(order) ? 'Virtual Demo' : 'Real Kite'}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-400">{order.exchange || 'NSE'}</span>
                        </div>
                      </div>

                      {/* Status Pill */}
                      <div>
                        {isComplete && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                            <span>EXECUTED</span>
                          </span>
                        )}
                        {isPending && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 animate-pulse">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                            <span>PENDING</span>
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                            <span>REJECTED</span>
                          </span>
                        )}
                        {isCancelled && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                            <span>CANCELLED</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Middle Row: Qty, Executed Price & Total Amount */}
                    <div className="grid grid-cols-3 gap-2 bg-slate-50/80 p-2.5 rounded-xl text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-sans font-semibold block">Qty</span>
                        <strong className="text-slate-800">{order.quantity} shares</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-sans font-semibold block">Price</span>
                        <strong className="text-slate-800">
                          {ordCurrencySymbol}{Number(order.executedPrice || order.price).toLocaleString(isUSOrder ? 'en-US' : 'en-IN', { minimumFractionDigits: 2 })}
                        </strong>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-sans font-semibold block">Total</span>
                        <strong className="text-slate-900 font-black">
                          {ordCurrencySymbol}{Number(order.total).toLocaleString(isUSOrder ? 'en-US' : 'en-IN', { minimumFractionDigits: 2 })}
                        </strong>
                      </div>
                    </div>

                    {/* Bottom Row: Timestamp, Tag & Actions */}
                    <div className="flex items-center justify-between pt-1 text-[11px]">
                      <div className="text-slate-400 font-mono text-[10px]">
                        {order.timestamp ? new Date(order.timestamp).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : 'Recent'}
                      </div>

                      <div className="flex items-center gap-2">
                        {isPending && (
                          <button
                            onClick={() => handleOpenConfirmModal(order)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold shadow-xs transition-colors"
                          >
                            Confirm Fill
                          </button>
                        )}
                        <Link
                          to={`/company/${order.symbol}`}
                          className="text-emerald-700 hover:underline font-semibold"
                        >
                          Screener →
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-4 px-6">Symbol & Broker</th>
                  <th className="py-4 px-6">Action & Type</th>
                  <th className="py-4 px-6">Quantity</th>
                  <th className="py-4 px-6">Price</th>
                  <th className="py-4 px-6">Total Amount</th>
                  <th className="py-4 px-6">Tracking / Tag</th>
                  <th className="py-4 px-6">Exact Status</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredOrders.map((order, idx) => {
                  const isBuy = order.action === 'BUY';
                  const isPending = order.status === 'PENDING' || order.status === 'OPEN';
                  const isComplete = order.status === 'COMPLETE' || order.status === 'EXECUTED';
                  const isRejected = order.status === 'REJECTED';
                  const isCancelled = order.status === 'CANCELLED';
                  const isUSOrder = order.currency === 'USD' || ['AAPL', 'NVDA', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META'].includes(order.symbol?.toUpperCase());
                  const ordCurrencySymbol = isUSOrder ? '$' : '₹';

                  return (
                    <tr key={order.id || idx} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 px-6">
                        <Link 
                          to={`/company/${order.symbol}`}
                          className="font-black text-slate-900 hover:text-emerald-700 font-mono transition-colors text-sm"
                        >
                          {order.symbol}
                        </Link>
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold mt-0.5">
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase font-mono ${
                            isOrderVirtual(order)
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}>
                            {isOrderVirtual(order) ? 'Virtual Demo' : 'Real Kite'}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-400 font-mono">{order.exchange || 'NSE'}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                            isBuy ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                          }`}>
                            {order.action}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500 font-mono">
                            {order.product || 'CNC'}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-6 font-mono font-bold text-slate-800">
                        {order.filledQuantity > 0 && order.filledQuantity !== order.quantity ? (
                          <span>{order.filledQuantity}/{order.quantity}</span>
                        ) : (
                          <span>{order.quantity}</span>
                        )}
                      </td>
                      <td className="py-4 px-6 font-mono font-bold text-slate-800">
                        {ordCurrencySymbol}{Number(order.executedPrice || order.price).toLocaleString(isUSOrder ? 'en-US' : 'en-IN', { minimumFractionDigits: 2 })}
                        {order.executedPrice && order.executedPrice !== order.price && (
                          <div className="text-[10px] text-slate-400 line-through">
                            {ordCurrencySymbol}{Number(order.price).toFixed(2)}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-6 font-mono font-black text-slate-900">
                        {ordCurrencySymbol}{Number(order.total).toLocaleString(isUSOrder ? 'en-US' : 'en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-4 px-6">
                        {order.tag ? (
                          <div className="flex items-center gap-1 font-mono text-[11px] text-slate-700">
                            <span>{order.tag}</span>
                            <button
                              onClick={() => copyToClipboard(order.tag, order.id)}
                              className="p-1 text-slate-400 hover:text-slate-800 transition-colors"
                              title="Copy tag"
                            >
                              {copiedId === order.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">—</span>
                        )}
                        {order.kiteOrderId && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            Kite: {order.kiteOrderId}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        {isComplete && (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                            <span>EXECUTED</span>
                          </span>
                        )}
                        {isPending && (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 animate-pulse">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-ping"></span>
                            <span>PENDING IN KITE</span>
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                            <span>REJECTED</span>
                          </span>
                        )}
                        {isCancelled && (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                            <span>CANCELLED</span>
                          </span>
                        )}
                        <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[140px]">
                          {order.timestamp ? new Date(order.timestamp).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : ''}
                        </div>
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        {isPending ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenConfirmModal(order)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold shadow-xs transition-colors"
                            >
                              Confirm Fill
                            </button>
                            <button
                              onClick={() => handleCancelOrder(order.id)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-[11px] font-bold transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">
                            {order.balanceApplied ? 'Synced' : 'No Balance'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      </div>

      {/* Confirmation Modal */}
      {selectedOrderToConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                Confirm Execution in Kite
              </h3>
              <button
                onClick={() => setSelectedOrderToConfirm(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-1">
              <div>
                <span className="text-slate-400">Order:</span>{' '}
                <span className="font-bold font-mono text-slate-900">
                  {selectedOrderToConfirm.action} {selectedOrderToConfirm.quantity} {selectedOrderToConfirm.symbol}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Tag:</span>{' '}
                <span className="font-mono font-bold text-slate-700">{selectedOrderToConfirm.tag}</span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Actual Executed Price (₹)
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={confirmPrice}
                  onChange={(e) => setConfirmPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Kite Order ID (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 241115000000123"
                  value={confirmKiteOrderId}
                  onChange={(e) => setConfirmKiteOrderId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedOrderToConfirm(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors"
              >
                Back
              </button>
              <button
                type="button"
                disabled={confirming}
                onClick={handleConfirmExecution}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
              >
                {confirming ? 'Confirming...' : 'Mark Executed & Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
