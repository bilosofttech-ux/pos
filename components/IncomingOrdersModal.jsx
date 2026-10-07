'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ShoppingBag,
  Clock,
  Phone,
  MapPin,
  FileText,
  CheckCircle2,
  ArrowRight,
  X,
  RefreshCw,
  Eye,
  EyeOff,
  Trash2,
  Receipt,
  AlertCircle,
  Search,
  User,
  Package,
  Layers,
  Sparkles,
  DollarSign
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function IncomingOrdersModal({ isOpen, onClose, onConvertToInvoice, isLight }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [filterTab, setFilterTab] = useState('PENDING'); // 'PENDING' | 'ALL' | 'BILLED'
  const [searchQuery, setSearchQuery] = useState('');

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const url = filterTab === 'ALL' ? '/orders' : `/orders?status=${filterTab}`;
      const res = await apiClient.get(url);
      if (Array.isArray(res)) {
        setOrders(res);
      }
    } catch (err) {
      console.warn('Error fetching orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchOrders();
    }
  }, [isOpen, filterTab]);

  // Handle Mark as Already Made / Clear
  const handleMarkAlreadyMade = async (orderId) => {
    setActionLoadingId(orderId);
    try {
      if (typeof apiClient.patch === 'function') {
        await apiClient.patch(`/orders/${orderId}/status`, { status: 'BILLED' });
      } else {
        await apiClient.post(`/orders/${orderId}/status`, { status: 'BILLED' });
      }
      window.dispatchEvent(new Event('refresh_pending_orders'));
      await fetchOrders();
    } catch (err) {
      console.error('Error clearing order with patch, trying post fallback:', err);
      try {
        await apiClient.post(`/orders/${orderId}/status`, { status: 'BILLED' });
        window.dispatchEvent(new Event('refresh_pending_orders'));
        await fetchOrders();
      } catch (err2) {
        console.error('Error clearing order:', err2);
        alert('Could not update order status.');
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handle Delete / Reject Order
  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm('Are you sure you want to dismiss/delete this order?')) return;
    setActionLoadingId(orderId);
    try {
      await apiClient.delete(`/orders/${orderId}`);
      window.dispatchEvent(new Event('refresh_pending_orders'));
      await fetchOrders();
    } catch (err) {
      console.error('Error deleting order:', err);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handle Convert to Invoice
  const handleConvert = (order) => {
    if (onConvertToInvoice) {
      onConvertToInvoice(order);
    }
    onClose();
  };

  // Filter orders by search query
  const filteredOrders = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return orders;
    return orders.filter((o) => {
      const name = (o.customerName || '').toLowerCase();
      const phone = (o.customerPhone || '').toLowerCase();
      const orderNo = String(o.orderNo || '').toLowerCase();
      const booker = (o.bookerName || '').toLowerCase();
      return name.includes(q) || phone.includes(q) || orderNo.includes(q) || booker.includes(q);
    });
  }, [orders, searchQuery]);

  // Metrics KPI calculations
  const pendingOrdersList = useMemo(() => orders.filter((o) => o.status === 'PENDING'), [orders]);
  const pendingCount = pendingOrdersList.length;
  const pendingTotalValue = useMemo(() => pendingOrdersList.reduce((acc, o) => acc + Number(o.totalAmount || 0), 0), [pendingOrdersList]);
  const pendingTotalUnits = useMemo(() => pendingOrdersList.reduce((acc, o) => acc + Number(o.totalQty || 0), 0), [pendingOrdersList]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div className={`border-2 rounded-3xl max-w-5xl w-full p-5 sm:p-6 space-y-4 shadow-2xl text-xs font-sans max-h-[94vh] flex flex-col transition-all backdrop-blur-xl ${
        isLight
          ? 'bg-white/95 border-emerald-400 text-slate-900 shadow-slate-300'
          : 'bg-[#070e1c]/95 border-emerald-500/80 text-white shadow-emerald-950/60'
      }`}>
        {/* Modal Header */}
        <div className={`flex items-center justify-between border-b pb-4 shrink-0 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-500 text-slate-950 flex items-center justify-center font-black text-2xl shadow-lg shadow-emerald-500/30 shrink-0">
              📥
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="font-black text-base sm:text-lg uppercase text-slate-900 dark:text-white tracking-tight">
                  DIGITAL PORTAL & BOOKER ORDERS
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-black bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  LIVE SYNC
                </span>
                {pendingCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse shadow-md">
                    {pendingCount} PENDING
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Orders placed by customers and market bookers. Convert to sale invoice or mark as cleared.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchOrders}
              className={`p-2.5 rounded-xl border flex items-center gap-1.5 font-bold cursor-pointer transition-all active:scale-95 ${
                isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
              title="Refresh Orders"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
              <span className="text-[11px]">Refresh</span>
            </button>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 font-bold flex items-center justify-center cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Quick KPI Metric Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0 font-mono">
          <div className={`p-3 rounded-2xl border flex items-center justify-between ${
            isLight ? 'bg-rose-50 border-rose-200 text-rose-950' : 'bg-rose-950/40 border-rose-900/60 text-rose-200'
          }`}>
            <div>
              <span className="text-[10px] font-sans uppercase font-extrabold opacity-75 block">Pending Orders</span>
              <span className="text-lg font-black">{pendingCount}</span>
            </div>
            <div className="text-2xl">⏳</div>
          </div>

          <div className={`p-3 rounded-2xl border flex items-center justify-between ${
            isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-emerald-950/40 border-emerald-900/60 text-emerald-200'
          }`}>
            <div>
              <span className="text-[10px] font-sans uppercase font-extrabold opacity-75 block">Pending Value</span>
              <span className="text-lg font-black">Rs. {pendingTotalValue.toLocaleString()}</span>
            </div>
            <div className="text-2xl">💰</div>
          </div>

          <div className={`hidden sm:flex p-3 rounded-2xl border items-center justify-between ${
            isLight ? 'bg-blue-50 border-blue-200 text-blue-950' : 'bg-blue-950/40 border-blue-900/60 text-blue-200'
          }`}>
            <div>
              <span className="text-[10px] font-sans uppercase font-extrabold opacity-75 block">Pending Units</span>
              <span className="text-lg font-black">{pendingTotalUnits.toLocaleString()} Pcs</span>
            </div>
            <div className="text-2xl">📦</div>
          </div>
        </div>

        {/* Filter Tabs & Search Bar Strip */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 font-bold w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setFilterTab('PENDING')}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 text-xs ${
                filterTab === 'PENDING'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                  : (isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-slate-900 text-slate-400 hover:bg-slate-800')
              }`}
            >
              <span>⏳ Pending</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-rose-950 text-rose-200">
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setFilterTab('BILLED')}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-xs ${
                filterTab === 'BILLED'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : (isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-slate-900 text-slate-400 hover:bg-slate-800')
              }`}
            >
              <span>✅ Invoiced / Cleared</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterTab('ALL')}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-xs ${
                filterTab === 'ALL'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : (isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-slate-900 text-slate-400 hover:bg-slate-800')
              }`}
            >
              <span>All Orders</span>
            </button>
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer, phone, #..."
              className={`w-full pl-8 pr-7 py-2 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Orders List Container */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {loading && orders.length === 0 ? (
            <div className="p-16 text-center text-slate-400 font-sans space-y-3">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-emerald-500" />
              <p className="font-bold text-sm">Loading incoming orders...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className={`p-16 text-center rounded-3xl border space-y-3 font-sans ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-900/40 border-slate-800 text-slate-400'
            }`}>
              <div className="text-4xl">📭</div>
              <h4 className="font-bold text-base text-slate-800 dark:text-white">No {filterTab.toLowerCase()} orders found</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {searchQuery ? `No orders matched your search query "${searchQuery}".` : 'When customers or salesmen place an order via the portal, it will appear here in real-time.'}
              </p>
            </div>
          ) : (
            filteredOrders.map((ord) => {
              const isExpanded = expandedOrderId === ord.id;
              const isPending = ord.status === 'PENDING';
              const isLoading = actionLoadingId === ord.id;

              return (
                <div
                  key={ord.id}
                  className={`rounded-3xl border transition-all overflow-hidden shadow-md ${
                    isPending
                      ? (isLight
                          ? 'bg-white border-rose-300 ring-1 ring-rose-200 shadow-rose-100'
                          : 'bg-[#091324] border-rose-500/60 shadow-lg ring-1 ring-rose-900/40')
                      : (isLight
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-[#08101e] border-slate-800/80')
                  }`}
                >
                  {/* Order Summary Header Card */}
                  <div className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b pb-3.5 border-slate-200 dark:border-slate-800/80">
                      <div className="flex items-center gap-3.5">
                        {/* Customer Avatar */}
                        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm uppercase shadow-md shrink-0 ${
                          isPending
                            ? 'bg-gradient-to-tr from-rose-500 to-amber-500 text-white'
                            : 'bg-gradient-to-tr from-emerald-500 to-teal-500 text-slate-950'
                        }`}>
                          {(ord.customerName || 'C').slice(0, 2).toUpperCase()}
                        </div>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                              {ord.customerName || 'Customer'}
                            </h4>
                            <span className="text-xs font-mono font-black text-cyan-500 dark:text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-lg border border-cyan-500/20">
                              #{ord.orderNo}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full font-black text-[10px] uppercase font-mono ${
                              isPending
                                ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                                : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                            }`}>
                              {isPending ? '⏳ PENDING' : '✅ INVOICED'}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-slate-400 flex-wrap mt-1">
                            {ord.customerPhone && (
                              <a
                                href={`https://wa.me/${(ord.customerPhone || '').replace(/[^0-9]/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1 font-mono hover:text-emerald-400 transition-colors"
                                title="Chat on WhatsApp"
                              >
                                <Phone className="w-3 h-3 text-emerald-500" />
                                <span>{ord.customerPhone}</span>
                              </a>
                            )}
                            {ord.customerAddress && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                {ord.customerAddress}
                              </span>
                            )}
                            {ord.bookerName && (
                              <span className="px-2 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                                💼 {ord.bookerName}
                              </span>
                            )}
                            <span className="flex items-center gap-1 font-mono text-slate-500">
                              <Clock className="w-3 h-3" />
                              {new Date(ord.createdAt).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bill Metrics */}
                      <div className="text-left sm:text-right shrink-0">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Order Value</span>
                        <div className="font-mono font-black text-base sm:text-lg text-emerald-600 dark:text-emerald-400">
                          Rs. {Number(ord.totalAmount || 0).toLocaleString()}
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {ord.totalItems} Items • {ord.totalQty} Units
                        </span>
                      </div>
                    </div>

                    {/* Order Item Chips Preview */}
                    {Array.isArray(ord.items) && ord.items.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {ord.items.slice(0, 4).map((it, idx) => (
                          <span
                            key={idx}
                            className={`px-2 py-1 rounded-xl text-[10px] font-medium border flex items-center gap-1 ${
                              isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-900/90 border-slate-800 text-slate-300'
                            }`}
                          >
                            <span className="font-bold">{it.productName}</span>
                            <span className="font-mono font-black text-emerald-500">({it.quantity}x)</span>
                          </span>
                        ))}
                        {ord.items.length > 4 && (
                          <span className="text-[10px] text-slate-400 font-bold font-mono">
                            +{ord.items.length - 4} more...
                          </span>
                        )}
                      </div>
                    )}

                    {/* Order Action Buttons Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                      {/* Left: Details Toggle */}
                      <button
                        type="button"
                        onClick={() => setExpandedOrderId(isExpanded ? null : ord.id)}
                        className={`px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-all cursor-pointer ${
                          isExpanded
                            ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                            : (isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700')
                        }`}
                      >
                        {isExpanded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isExpanded ? 'Hide Items' : '📋 View Items'}</span>
                      </button>

                      {/* Right Actions: Convert to Invoice, Mark Cleared, Delete */}
                      <div className="flex items-center gap-2">
                        {/* 1. Mark as Already Made Button */}
                        {isPending && (
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => handleMarkAlreadyMade(ord.id)}
                            className={`px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-all cursor-pointer ${
                              isLight
                                ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
                                : 'bg-amber-950/80 hover:bg-amber-900 text-amber-300 border-amber-700'
                            }`}
                            title="Mark as already billed / clear notification"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-amber-500" />
                            <span>Already Made</span>
                          </button>
                        )}

                        {/* 2. Convert to POS Invoice Button */}
                        <button
                          type="button"
                          onClick={() => handleConvert(ord)}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/25 flex items-center gap-2 cursor-pointer transition-all active:scale-95"
                          title="Load order items into POS Billing invoice directly"
                        >
                          <Receipt className="w-4 h-4 text-slate-950" />
                          <span>CONVERT TO INVOICE</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-950" />
                        </button>

                        {/* 3. Delete / Dismiss Order */}
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => handleDeleteOrder(ord.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950/80 transition-colors cursor-pointer"
                          title="Delete / Dismiss Order"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Itemized Breakdown Table */}
                  {isExpanded && (
                    <div className={`border-t p-4 space-y-2.5 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#060c18] border-slate-800'}`}>
                      <h5 className="font-extrabold text-[11px] uppercase text-slate-400 flex items-center gap-1.5">
                        <span>Ordered Items Breakdown ({ord.items?.length || 0} Products):</span>
                      </h5>

                      <div className={`border rounded-2xl overflow-hidden ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                        <table className="w-full text-left text-xs border-collapse font-mono">
                          <thead>
                            <tr className={`border-b text-[11px] font-bold uppercase ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-[#091428] text-slate-300'}`}>
                              <th className="py-2.5 px-3 w-10 text-center">#</th>
                              <th className="py-2.5 px-3">Medicine Product</th>
                              <th className="py-2.5 px-3">Pack / Unit</th>
                              <th className="py-2.5 px-3 text-center">Order Qty</th>
                              <th className="py-2.5 px-3 text-right">Rate (PKR)</th>
                              <th className="py-2.5 px-3 text-right">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody className={`divide-y text-[11px] ${isLight ? 'divide-slate-200' : 'divide-slate-800/80'}`}>
                            {ord.items?.map((it, idx) => (
                              <tr key={idx} className={isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-900/50'}>
                                <td className="py-2.5 px-3 text-center text-slate-400">{idx + 1}</td>
                                <td className="py-2.5 px-3 font-bold">
                                  <div className="text-slate-900 dark:text-white font-sans">{it.productName}</div>
                                  {it.genericName && (
                                    <div className="text-[10px] text-slate-400 font-sans">{it.genericName}</div>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-slate-400">{it.packSize || it.unit || 'Box'}</td>
                                <td className="py-2.5 px-3 text-center font-black text-blue-600 dark:text-cyan-400">
                                  <span className="px-2 py-0.5 rounded bg-blue-500/10 dark:bg-cyan-950/60">
                                    {it.quantity}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right text-slate-400">
                                  {Number(it.stp) > 0 ? `Rs. ${Number(it.stp).toFixed(2)}` : '—'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                                  {Number(it.netAmount) > 0 ? `Rs. ${Number(it.netAmount).toLocaleString()}` : (Number(it.stp) > 0 ? `Rs. ${(it.quantity * it.stp).toLocaleString()}` : '—')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {ord.notes && (
                        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-sans">
                          <strong>📝 Customer Notes:</strong> {ord.notes}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className={`pt-3.5 flex items-center justify-between border-t shrink-0 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
          <span className="text-[11px] text-slate-400 font-sans">
            💡 Clicking <strong>Convert to Invoice</strong> automatically populates the POS sale cart for rapid billing.
          </span>

          <button
            type="button"
            onClick={onClose}
            className={`px-5 py-2.5 rounded-xl font-bold cursor-pointer transition-colors ${
              isLight ? 'bg-slate-200 text-slate-800 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
}
