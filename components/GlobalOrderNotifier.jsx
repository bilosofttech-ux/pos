'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ShoppingBag, ArrowRight, X, Bell, CheckCircle2, Flame, Truck, PackageCheck } from 'lucide-react';
import apiClient from '../services/apiClient';

// Synthesizer chime for order & market purchase notification (Web Audio API - guaranteed to work offline/online)
export function playOrderChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5 -> E5 -> G5 -> C6 chime
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.11);
      gain.gain.setValueAtTime(0.25, audioCtx.currentTime + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + idx * 0.11 + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + idx * 0.11);
      osc.stop(audioCtx.currentTime + idx * 0.11 + 0.35);
    });
  } catch (err) {
    console.warn('Audio chime play error:', err);
  }
}

export default function GlobalOrderNotifier({ onOpenOrdersInPOS, isLight }) {
  const [pendingOrders, setPendingOrders] = useState([]);
  const [activeAlertOrder, setActiveAlertOrder] = useState(null);
  const [activeAlertRequisition, setActiveAlertRequisition] = useState(null);

  const knownOrderIdsRef = useRef(new Set());
  const knownReqIdsRef = useRef(new Set());
  const initialLoadOrdersRef = useRef(true);
  const initialLoadReqsRef = useRef(true);

  // 1. Fetch Online Customer Orders
  const fetchOrders = async () => {
    try {
      const res = await apiClient.get('/orders?status=PENDING');
      if (Array.isArray(res)) {
        setPendingOrders(res);

        let hasNew = false;
        let newestOrder = null;

        res.forEach((ord) => {
          if (!knownOrderIdsRef.current.has(ord.id)) {
            knownOrderIdsRef.current.add(ord.id);
            if (!initialLoadOrdersRef.current) {
              hasNew = true;
              newestOrder = ord;
            }
          }
        });

        if (initialLoadOrdersRef.current) {
          initialLoadOrdersRef.current = false;
          if (res.length > 0) {
            setActiveAlertOrder(res[0]);
          }
        } else if (hasNew && newestOrder) {
          playOrderChime();
          setActiveAlertOrder(newestOrder);
          window.dispatchEvent(new CustomEvent('new_booking_order', { detail: newestOrder }));
        }
      }
    } catch (e) {
      // Quiet fail
    }
  };

  // 2. Fetch Market Purchase Requisitions (Shortage items purchased by user & sent to owner)
  const fetchRequisitions = async () => {
    try {
      const res = await apiClient.get('/inventory/market-requisitions');
      if (Array.isArray(res)) {
        let hasNew = false;
        let newestReq = null;

        res.forEach((req) => {
          if (req.status === 'IN_TRANSIT') {
            if (!knownReqIdsRef.current.has(req.id)) {
              knownReqIdsRef.current.add(req.id);
              if (!initialLoadReqsRef.current) {
                hasNew = true;
                newestReq = req;
              }
            }
          } else {
            knownReqIdsRef.current.add(req.id);
          }
        });

        if (initialLoadReqsRef.current) {
          initialLoadReqsRef.current = false;
        } else if (hasNew && newestReq) {
          playOrderChime();
          setActiveAlertRequisition(newestReq);
          window.dispatchEvent(new CustomEvent('market_requisition_notification', { detail: newestReq }));
          window.dispatchEvent(new CustomEvent('market_requisition_submitted', { detail: newestReq }));
        }
      }
    } catch (e) {
      // Quiet fail
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchRequisitions();

    const interval = setInterval(() => {
      fetchOrders();
      fetchRequisitions();
    }, 3000);

    const handleRefresh = () => {
      fetchOrders();
      fetchRequisitions();
    };

    const handleDirectReqNotification = (e) => {
      if (e.detail) {
        knownReqIdsRef.current.add(e.detail.id);
        playOrderChime();
        setActiveAlertRequisition(e.detail);
      }
    };

    window.addEventListener('refresh_pending_orders', handleRefresh);
    window.addEventListener('market_requisition_notification', handleDirectReqNotification);

    return () => {
      clearInterval(interval);
      window.removeEventListener('refresh_pending_orders', handleRefresh);
      window.removeEventListener('market_requisition_notification', handleDirectReqNotification);
    };
  }, []);

  const handleOpenOrder = (order) => {
    setActiveAlertOrder(null);
    if (onOpenOrdersInPOS) {
      onOpenOrdersInPOS(order);
    }
  };

  const handleOpenRequisition = (req) => {
    setActiveAlertRequisition(null);
    window.dispatchEvent(new CustomEvent('load_market_requisition_to_purchase', { detail: req }));
  };

  return (
    <>
      {/* 1. Market Purchase Requisition Alert (Owner / System Wide Notification) */}
      {activeAlertRequisition && (
        <div className="fixed top-4 right-4 z-[9999] max-w-md w-full animate-bounce-short shadow-2xl">
          <div className={`p-4 rounded-3xl border-2 shadow-2xl font-mono transition-all relative overflow-hidden backdrop-blur-md ${
            isLight
              ? 'bg-white/95 border-rose-500 text-slate-900 shadow-rose-500/20'
              : 'bg-[#0a0f1d]/95 border-rose-500 text-white shadow-rose-500/30'
          }`}>
            {/* Glowing Pulse Strip */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500 animate-pulse" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white flex items-center justify-center font-black text-lg shadow-lg shrink-0 animate-pulse">
                  🚚
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-xs uppercase tracking-wider text-rose-600 dark:text-rose-400 font-sans">
                      MARKET PURCHASE NOTIFICATION
                    </h4>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white font-black text-[9px]">
                      REMOVED FROM DEMAND
                    </span>
                  </div>
                  <p className="font-bold text-xs font-sans text-slate-800 dark:text-slate-100">
                    <span className="text-amber-500 font-bold">{activeAlertRequisition.purchaserName || 'Market Purchaser'}</span> has purchased item(s)!
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveAlertRequisition(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Dismiss Alert"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Requisition Item Breakdown Brief */}
            <div className={`mt-3 p-3 rounded-2xl border flex flex-col gap-2 text-xs ${
              isLight ? 'bg-rose-50/50 border-rose-200' : 'bg-rose-950/20 border-rose-900/60'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-sans font-bold text-rose-800 dark:text-rose-300">
                  Ref #{activeAlertRequisition.reqNo}
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                  Status: In-Transit to Store
                </span>
              </div>

              {/* Items List */}
              <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto">
                {(activeAlertRequisition.items || []).map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-white/80 dark:bg-slate-900/80 p-2 rounded-xl border border-rose-100 dark:border-rose-900/40">
                    <div>
                      <p className="font-bold text-xs text-slate-800 dark:text-slate-100 font-sans">{it.productName || it.name}</p>
                      <p className="text-[10px] text-slate-500">
                        Qty: <strong className="text-emerald-600 dark:text-emerald-400 font-bold">+{it.quantity}</strong> @ Rs. {Number(it.purchaseRate || it.rate || 0).toFixed(2)}
                      </p>
                    </div>
                    <span className="font-black text-xs text-rose-600 dark:text-rose-400">
                      Rs. {Number(it.netAmount || ((it.quantity || 1) * (it.purchaseRate || 0))).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-rose-200/60 dark:border-rose-900/60 pt-2">
                <span className="text-[10px] text-slate-500 font-sans">
                  Total {activeAlertRequisition.totalItems || activeAlertRequisition.items?.length || 1} Item(s)
                </span>
                <span className="font-black text-sm text-emerald-600 dark:text-emerald-400">
                  Total: Rs. {Number(activeAlertRequisition.totalAmount || 0).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveAlertRequisition(null)}
                className={`px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer ${
                  isLight ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Acknowledge
              </button>

              <button
                type="button"
                onClick={() => handleOpenRequisition(activeAlertRequisition)}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-[11px] shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 cursor-pointer"
              >
                <span>📦 Receive & Create Purchase Bill</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Customer / Salesman Booking Order Alert Banner */}
      {activeAlertOrder && !activeAlertRequisition && (
        <div className="fixed top-4 right-4 z-[9999] max-w-md w-full animate-bounce-short shadow-2xl">
          <div className={`p-4 rounded-3xl border-2 shadow-2xl font-mono transition-all relative overflow-hidden backdrop-blur-md ${
            isLight
              ? 'bg-white/95 border-emerald-500 text-slate-900 shadow-emerald-500/20'
              : 'bg-[#040d1a]/95 border-emerald-500 text-white shadow-emerald-500/30'
          }`}>
            {/* Glowing Pulse Strip */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-cyan-400 to-emerald-500 animate-pulse" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-black text-lg shadow-lg shrink-0 animate-pulse">
                  🛒
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-xs uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-sans">
                      {activeAlertOrder.bookerName ? 'NEW SALESMAN ORDER BOOKED!' : 'NEW CUSTOMER ORDER RECEIVED!'}
                    </h4>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white font-black text-[9px]">
                      {activeAlertOrder.bookerName ? 'SALESMAN' : 'LIVE'}
                    </span>
                  </div>
                  <p className="font-bold text-xs font-sans text-slate-800 dark:text-slate-100">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">Shop:</span> {activeAlertOrder.customerName}
                    {activeAlertOrder.customerPhone && (
                      <span className="text-slate-400 font-normal ml-1 font-mono">
                        ({activeAlertOrder.customerPhone})
                      </span>
                    )}
                  </p>
                  {activeAlertOrder.bookerName && (
                    <p className="text-[11px] font-sans text-slate-500 dark:text-slate-300">
                      <span className="text-amber-500 font-bold">Booked By:</span> {activeAlertOrder.bookerName}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveAlertOrder(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Dismiss Alert"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Order Details Brief */}
            <div className={`mt-3 p-2.5 rounded-2xl border flex items-center justify-between text-xs ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'
            }`}>
              <div>
                <span className="text-[10px] text-slate-400 block font-sans">Order Ref</span>
                <span className="font-bold text-cyan-600 dark:text-cyan-400">#{activeAlertOrder.orderNo}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block font-sans">Total Items</span>
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {activeAlertOrder.totalItems || activeAlertOrder.items?.length || 1} Items ({activeAlertOrder.totalQty || activeAlertOrder.items?.reduce((s, i) => s + (i.quantity || 1), 0) || 1} Units)
                </span>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-slate-400 block font-sans">Bill Total</span>
                <span className="font-black text-emerald-600 dark:text-emerald-400">
                  Rs. {Number(activeAlertOrder.totalAmount || 0).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-400 font-sans">
                {pendingOrders.length} pending order{pendingOrders.length > 1 ? 's' : ''} waiting
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveAlertOrder(null)}
                  className={`px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer ${
                    isLight ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Later
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenOrder(activeAlertOrder)}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-[11px] shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 cursor-pointer"
                >
                  <span>⚡ Open & Place Order in POS</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
