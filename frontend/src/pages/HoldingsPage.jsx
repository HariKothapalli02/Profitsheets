import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import HoldingsSection from '../components/HoldingsSection';

export default function HoldingsPage() {
  const { user, token, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const fetchOrders = async () => {
      if (!token && !user) {
        if (mounted) setOrdersLoading(false);
        return;
      }
      setOrdersLoading(true);
      try {
        const res = await axios.get('/api/user/orders', token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
        if (mounted) setOrders(res.data?.orders || []);
      } catch (e) {
        console.warn('Failed to fetch holdings orders:', e.message);
      } finally {
        if (mounted) setOrdersLoading(false);
      }
    };
    if (token || !authLoading) fetchOrders();
    return () => {
      mounted = false;
    };
  }, [user, token, authLoading]);

  if (authLoading) {
    return (
      <div className="w-full max-w-[1720px] mx-auto py-20 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#00b386] animate-spin" />
        <span className="text-xs font-mono text-slate-400">Loading holdings...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-white rounded-3xl border border-slate-100 p-10 sm:p-12 text-center max-w-lg mx-auto shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-4 my-8">
        <div className="w-14 h-14 rounded-2xl bg-[#00b386]/10 text-[#00b386] flex items-center justify-center mx-auto">
          <Briefcase className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-bold text-slate-900">Sign In to View Holdings</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Track your Paper Trading &amp; Kite portfolio with live LTP, Buy Value, Current Value, and P&amp;L.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/login?redirect=%2Fholdings"
            className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-full transition-all"
          >
            Sign In
          </Link>
          <Link
            to="/signup?redirect=%2Fholdings"
            className="px-6 py-2.5 bg-[#00b386] hover:bg-[#009973] text-white text-xs font-bold rounded-full transition-all"
          >
            Get Started
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1720px] mx-auto space-y-5 pb-6 sm:pb-8 font-sans">
      <HoldingsSection orders={orders} ordersLoading={ordersLoading} />
    </div>
  );
}

