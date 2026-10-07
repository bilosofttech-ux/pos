'use client';

const safeStorage = {
  getItem: (key) => {
    if (typeof window === 'undefined') return null;
    try { return localStorage.getItem(key); } catch (e) { return null; }
  },
  setItem: (key, val) => {
    if (typeof window === 'undefined') return;
    try { localStorage.setItem(key, val); } catch (e) {}
  },
  removeItem: (key) => {
    if (typeof window === 'undefined') return;
    try { localStorage.removeItem(key); } catch (e) {}
  }
};


import React, { useState, useEffect } from 'react';
import {
  Pill,
  ShoppingCart,
  Smartphone,
  Shirt,
  Hammer,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Building2,
  Zap,
  Store,
  Layers,
} from 'lucide-react';
import { BUSINESS_TYPES, getActiveBusinessType, setActiveBusinessType } from '../utils/businessConfig';
import apiClient from '../services/apiClient';

const ICON_MAP = {
  Pill: Pill,
  ShoppingCart: ShoppingCart,
  Smartphone: Smartphone,
  Shirt: Shirt,
  Hammer: Hammer,
};

export default function BusinessSelectorHub({ isOpen, onClose, onSelectSystem }) {
  const [activeTypeKey, setActiveTypeKey] = useState(getActiveBusinessType());
  const [themeMode] = useState(() => safeStorage.getItem('pos_theme') || 'light');
  const isLight = themeMode === 'light';
  const [notification, setNotification] = useState(null);
  const [isSeeding, setIsSeeding] = useState(false);

  useEffect(() => {
    setActiveTypeKey(getActiveBusinessType());
  }, [isOpen]);

  if (!isOpen) return null;

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleSelectBusiness = async (typeKey, autoSeed = false) => {
    const success = setActiveBusinessType(typeKey);
    if (success) {
      setActiveTypeKey(typeKey);
      const config = BUSINESS_TYPES[typeKey];

      if (autoSeed) {
        setIsSeeding(true);
        try {
          // Pre-load sample products into backend for instant full working demo!
          const samples = config.sampleProducts || [];
          for (const prod of samples) {
            await apiClient.post('/products', prod).catch(() => null);
          }
          showToast(`🚀 Loaded sample ${config.name} demo items!`);
        } catch (e) {
          console.warn('Auto seed notice:', e);
        } finally {
          setIsSeeding(false);
        }
      }

      showToast(`✨ Switched system mode to "${config.name}"!`);
      setTimeout(() => {
        if (onSelectSystem) onSelectSystem(typeKey);
        if (onClose) onClose();
      }, 500);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4 md:p-6 overflow-y-auto select-none font-sans">
      <div className={`max-w-5xl w-full rounded-3xl border p-6 md:p-8 space-y-6 shadow-2xl transition-all ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#070c1a] border-cyan-900/80 text-white'
      }`}>
        {/* Toast Notification */}
        {notification && (
          <div className="fixed top-8 right-8 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-bold font-mono animate-bounce border border-emerald-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-200" />
            <span>{notification}</span>
          </div>
        )}

        {/* Modal Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 font-mono text-[10px] font-extrabold uppercase border border-cyan-500/30">
                MULTI-BUSINESS ERP SELECTOR
              </span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">• Select your business industry</span>
            </div>
            <h2 className="text-2xl font-black tracking-tight mt-1">
              Choose Business Industry & ERP System
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select your business type below. The software will instantly adapt menus, catalog fields, unit of measure, & POS invoicing features!
            </p>
          </div>

          <div className="flex items-center gap-3">
            {onClose && (
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-mono font-bold text-xs cursor-pointer border border-slate-300 dark:border-slate-700"
              >
                Close ✕
              </button>
            )}
          </div>
        </div>

        {/* Grid of Business Types */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Object.values(BUSINESS_TYPES).map((b) => {
            const IconComp = ICON_MAP[b.icon] || Store;
            const isActive = activeTypeKey === b.id;

            return (
              <div
                key={b.id}
                onClick={() => handleSelectBusiness(b.id, false)}
                className={`group relative rounded-2xl border p-5 transition-all duration-300 flex flex-col justify-between cursor-pointer overflow-hidden ${
                  isActive
                    ? isLight
                      ? 'border-cyan-600 bg-cyan-50/70 shadow-lg ring-2 ring-cyan-500'
                      : 'border-cyan-400 bg-cyan-950/40 shadow-[0_0_25px_rgba(6,182,212,0.25)] ring-2 ring-cyan-400'
                    : isLight
                    ? 'border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300 hover:shadow-md'
                    : 'border-slate-800 bg-[#091122]/70 hover:bg-[#0c162b] hover:border-cyan-800'
                }`}
              >
                {isActive && (
                  <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-cyan-600 text-white text-[10px] font-mono font-extrabold flex items-center gap-1 shadow-md">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>ACTIVE MODE</span>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-bold border shadow-inner ${
                      isActive
                        ? 'bg-cyan-600 text-white border-cyan-400'
                        : isLight ? 'bg-white text-slate-800 border-slate-200' : 'bg-slate-900 text-cyan-300 border-slate-700'
                    }`}>
                      <IconComp className="w-6 h-6" />
                    </div>

                    <div>
                      <div className="text-xs font-mono font-bold text-slate-400 flex items-center gap-1">
                        <span>{b.emoji}</span>
                        <span>{b.shortName}</span>
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                        {b.name}
                      </h3>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {b.description}
                  </p>

                  {/* Sample Categories Badges */}
                  <div className="flex flex-wrap gap-1 pt-1">
                    {b.defaultCategories.filter(c => c !== 'All').slice(0, 4).map((cat) => (
                      <span
                        key={cat}
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                          isLight
                            ? 'bg-white text-slate-700 border-slate-200'
                            : 'bg-slate-900 text-slate-300 border-slate-800'
                        }`}
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between font-mono text-xs">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectBusiness(b.id, true);
                    }}
                    disabled={isSeeding}
                    className="text-[10px] text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1 font-bold"
                  >
                    <Zap className="w-3 h-3 text-amber-400" />
                    <span>Load Demo Items</span>
                  </button>

                  <div className={`flex items-center gap-1 font-bold transition-transform group-hover:translate-x-1 ${
                    isActive ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-500'
                  }`}>
                    <span>{isActive ? 'Current System' : 'Select System'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Note */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Multi-Tenant Business Engine • Existing data & custom features preserved!</span>
          </div>
          <div>
            System Mode: <strong className="text-cyan-600 dark:text-cyan-300 font-extrabold uppercase">{activeTypeKey.replace('_', ' ')}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
