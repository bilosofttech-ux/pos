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
  Sparkles,
  Receipt,
  Package,
  ShoppingBag,
  FileText,
  Boxes,
  BarChart3,
  Landmark,
  RotateCcw,
  Users,
  Briefcase,
  Coins,
  Barcode,
  Search,
  Building2,
  Shield,
  Clock,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Zap,
  Layers,
  Store,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Sun,
  Moon,
  Smartphone,
  ShieldCheck,
  Check,
  Globe,
  Database,
  Cpu,
  Lock,
  PieChart,
  DollarSign,
  Printer,
  SlidersHorizontal,
} from 'lucide-react';
import { BUSINESS_TYPES, getActiveBusinessConfig, setActiveBusinessType } from '../utils/businessConfig';
import apiClient from '../services/apiClient';

export default function WebsiteLanding({
  onLaunchApp,
  onOpenLogin,
  onOpenBusinessSelector,
  currentUser,
  onLogout,
  onOpenDownload,
  isLicensed = false,
  trialInfo = null,
  onOpenTrialModal,
}) {
  const [themeMode, setThemeMode] = useState('light');
  const [activeTab, setActiveTab] = useState('pharmacy');
  const [stats, setStats] = useState({
    products: 0,
    alerts: 0,
    pendingOrders: 0,
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = safeStorage.getItem('pos_theme') || 'light';
      setThemeMode(savedTheme);
    }

    const loadLiveStats = async () => {
      try {
        const [prodsRes, alertsRes, ordersRes] = await Promise.allSettled([
          apiClient.get('/products'),
          apiClient.get('/inventory/alerts'),
          apiClient.get('/orders/pending-count'),
        ]);

        let pCount = 0;
        if (prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value)) {
          pCount = prodsRes.value.length;
        }

        let aCount = 0;
        if (alertsRes.status === 'fulfilled' && alertsRes.value?.counts) {
          aCount = (alertsRes.value.counts.expiredCount || 0) + (alertsRes.value.counts.lowStockCount || 0);
        }

        let oCount = 0;
        if (ordersRes.status === 'fulfilled' && ordersRes.value?.count !== undefined) {
          oCount = ordersRes.value.count;
        }

        setStats({ products: pCount, alerts: aCount, pendingOrders: oCount });
      } catch (e) {}
    };

    loadLiveStats();
  }, []);

  const toggleTheme = () => {
    const next = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    safeStorage.setItem('pos_theme', next);
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    window.dispatchEvent(new Event('storage'));
  };

  const isLight = themeMode === 'light';
  const selectedIndustry = BUSINESS_TYPES[activeTab] || BUSINESS_TYPES.pharmacy;

  const features = [
    {
      icon: Receipt,
      title: 'Ultra-Fast POS Terminal',
      description: 'Continuous barcode scanning, multi-batch expiry lookup, split cash/bank checkout & instant 80mm thermal receipts.',
      color: 'from-indigo-500 to-cyan-500',
      tag: 'Window 1 / F1',
    },
    {
      icon: Layers,
      title: '5-in-1 Adaptive Engine',
      description: 'Dynamic schema adaptation for Pharmacy, FMCG Grocery, Electronics, Fashion Apparel, and Hardware stores.',
      color: 'from-purple-500 to-indigo-500',
      tag: 'Multi-Industry',
    },
    {
      icon: AlertTriangle,
      title: 'Expiry & Valuation Control',
      description: 'Automated 30/60-day expiry countdown engine, stock valuation matrices, and smart demand requisition generator.',
      color: 'from-rose-500 to-amber-500',
      tag: 'Inventory Hub',
    },
    {
      icon: Landmark,
      title: 'Double-Entry Ledgers & Aging',
      description: '0–90+ days Customer & Supplier Aging buckets, multi-currency vouchers (CRV, CPV, JV) and running balance statements.',
      color: 'from-emerald-500 to-teal-500',
      tag: 'Financial Suite',
    },
    {
      icon: Briefcase,
      title: 'HR, Payroll & Owner Profit',
      description: 'Automated monthly payroll with real-time salesman commission formulas, staff attendance & store owner drawings.',
      color: 'from-violet-500 to-purple-500',
      tag: 'Workforce Suite',
    },
    {
      icon: Smartphone,
      title: 'Digital Booker Order Portal',
      description: 'Standalone mobile ordering portal for field sales reps and customers with custom price modes & WhatsApp integration.',
      color: 'from-cyan-500 to-blue-500',
      tag: 'Web Portal',
    },
  ];

  return (
    <div className="min-h-screen font-poppins text-slate-900 dark:text-slate-100 selection:bg-indigo-500 selection:text-white transition-colors duration-300">
      
      {/* 1. TOP LUXURY WEBSITE NAVBAR */}
      <header className="sticky top-0 z-50 glass-panel border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          
          {/* Brand Logo */}
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 p-0.5 shadow-xl shadow-indigo-500/20 flex items-center justify-center">
              <div className="w-full h-full bg-[#0a0f22] rounded-[14px] flex items-center justify-center text-cyan-400 font-extrabold text-lg">
                ⚡
              </div>
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                <span>CloudPOS</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 font-bold uppercase">
                  Enterprise
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Wholesale & Retail ERP Suite
              </div>
            </div>
          </div>

          {/* Center Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors">
              Platform Features
            </a>
            <a href="#industries" className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors">
              5-in-1 Industries
            </a>
            <a href="#portal" className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors flex items-center gap-1">
              <span>Customer Portal</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </a>
            <a href="#pricing" className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors">
              Subscription
            </a>
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-3">
            {/* Download Desktop App Button - ONLY shown to Paid / Licensed users */}
            {isLicensed && (
              <button
                onClick={onOpenDownload}
                className="px-3 py-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                title="Download Desktop Edition (100% Offline)"
              >
                <Smartphone className="w-3.5 h-3.5 text-cyan-500" />
                <span className="hidden sm:inline">Offline App</span>
              </button>
            )}

            {/* Upgrade / Buy License button for Free Trial users */}
            {currentUser && !isLicensed && onOpenTrialModal && (
              <button
                onClick={onOpenTrialModal}
                className="px-3 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                title="Buy Commercial License to Unlock Offline Download"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">Buy License</span>
              </button>
            )}

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shadow-xs"
              title="Toggle Light / Dark Mode"
            >
              {isLight ? <Moon className="w-4 h-4 text-indigo-600" /> : <Sun className="w-4 h-4 text-amber-400" />}
            </button>

            {/* Launch App / Login Button */}
            {currentUser ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {currentUser.fullName}
                </span>
                <button
                  onClick={onLaunchApp}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white text-xs font-bold shadow-xl shadow-indigo-600/25 transition-all hover:scale-105 flex items-center gap-2 cursor-pointer"
                >
                  <span>Launch Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={onLogout}
                  className="px-3 py-2 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 text-xs font-bold transition-all cursor-pointer"
                  title="Sign Out"
                >
                  Logout
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenLogin}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white text-xs font-bold shadow-xl shadow-indigo-600/25 transition-all hover:scale-105 flex items-center gap-2 cursor-pointer"
              >
                <span>Sign In / Register</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>

        </div>
      </header>

      {/* 2. HERO SECTION WITH VIBRANT MESH & 3D TERMINAL PREVIEW */}
      <section className="relative pt-12 pb-20 overflow-hidden">
        {/* Background Mesh Glows */}
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-tr from-indigo-500/15 via-purple-500/10 to-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center space-y-8">
          
          {/* Floating Live Badge */}
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200 dark:border-slate-800 shadow-xl shadow-indigo-950/5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <span>Real-Time Cloud POS & Wholesale ERP System</span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className="text-indigo-600 dark:text-cyan-400 font-bold">100% Dynamic Engine</span>
          </div>

          {/* Hero Headlines */}
          <div className="max-w-4xl mx-auto space-y-4">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
              Powering Modern Retail, <br />
              <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-500 dark:from-cyan-400 dark:via-indigo-300 dark:to-purple-400 bg-clip-text text-transparent">
                Wholesale & Multi-Branch Commerce.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed font-normal">
              High-velocity POS billing, multi-batch expiry control, double-entry financial ledgers, automated HR payroll with sales commissions, and digital field booking portals.
            </p>
          </div>

          {/* Hero Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              onClick={currentUser ? onLaunchApp : onOpenLogin}
              className="px-8 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-bold text-sm shadow-2xl shadow-indigo-600/30 hover:shadow-indigo-600/50 transition-all hover:scale-105 flex items-center gap-3 cursor-pointer"
            >
              <Zap className="w-5 h-5 text-cyan-300" />
              <span>Launch Live POS Terminal</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href="/order-portal"
              className="px-8 py-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-bold text-sm shadow-lg shadow-slate-900/5 transition-all hover:scale-105 flex items-center gap-3"
            >
              <Smartphone className="w-5 h-5 text-emerald-500" />
              <span>Customer / Booker Portal</span>
              <ExternalLink className="w-4 h-4 text-slate-400" />
            </a>

            {isLicensed ? (
              <button
                onClick={onOpenDownload}
                className="px-6 py-4 rounded-2xl bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 text-cyan-300 font-bold text-sm shadow-xl shadow-cyan-950/30 transition-all hover:scale-105 flex items-center gap-2.5 cursor-pointer"
              >
                <span>💻 Download Offline App</span>
              </button>
            ) : (
              <button
                onClick={currentUser && onOpenTrialModal ? onOpenTrialModal : onOpenLogin}
                className="px-6 py-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-sm shadow-xl shadow-amber-500/25 transition-all hover:scale-105 flex items-center gap-2.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{currentUser ? 'Buy License & Unlock Offline App' : 'Start 30-Day Free Trial'}</span>
              </button>
            )}

            <button
              onClick={onOpenBusinessSelector}
              className="px-6 py-4 rounded-2xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/30 text-amber-800 dark:text-amber-300 font-bold text-sm transition-all hover:scale-105 flex items-center gap-2 cursor-pointer"
            >
              <span>🏬 Switch Industry Mode</span>
            </button>
          </div>

          {/* Live Trust Metrics Ribbon */}
          <div className="pt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto">
            <div className="glass-card p-4 rounded-2xl text-center space-y-1">
              <div className="text-2xl font-extrabold text-indigo-600 dark:text-cyan-400 font-mono">
                {stats.products > 0 ? stats.products.toLocaleString() : '5,000+'}
              </div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Products Tracked</div>
            </div>

            <div className="glass-card p-4 rounded-2xl text-center space-y-1">
              <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                &lt; 50ms
              </div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">POS Scan Velocity</div>
            </div>

            <div className="glass-card p-4 rounded-2xl text-center space-y-1">
              <div className="text-2xl font-extrabold text-purple-600 dark:text-purple-400 font-mono">
                5-in-1
              </div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Industry Modes</div>
            </div>

            <div className="glass-card p-4 rounded-2xl text-center space-y-1">
              <div className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 font-mono">
                100%
              </div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Audit & Ledger Parity</div>
            </div>
          </div>

        </div>
      </section>

      {/* 3. INTERACTIVE 5-IN-1 INDUSTRY SHOWCASE */}
      <section id="industries" className="py-16 bg-slate-100/60 dark:bg-[#070b18]/60 border-y border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 text-xs font-bold border border-purple-200 dark:border-purple-800">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Multi-Business Adaptive Engine</span>
            </div>
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              One Unified ERP. Tailored for Every Industry.
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
              Switch schema, barcode formats, pricing matrices, and field attributes in real time with a single click.
            </p>
          </div>

          {/* Industry Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {Object.keys(BUSINESS_TYPES).map((key) => {
              const biz = BUSINESS_TYPES[key];
              const isSelected = activeTab === key;
              return (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-xl shadow-indigo-600/25 scale-105'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="text-base">{biz.emoji}</span>
                  <span>{biz.name}</span>
                </button>
              );
            })}
          </div>

          {/* Selected Industry Card Showcase */}
          <div className="glass-card rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white flex items-center justify-center text-2xl shadow-xl shadow-indigo-500/20">
                {selectedIndustry.emoji}
              </div>

              <div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{selectedIndustry.name}</h3>
                <p className="text-xs text-indigo-600 dark:text-cyan-400 font-semibold mt-1">{selectedIndustry.tagline}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                  {selectedIndustry.description}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Barcode / SKU Format:</span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-cyan-400">{selectedIndustry.codePrefix}-XXXX</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Packaging Units:</span>
                  <span className="text-slate-800 dark:text-slate-200">{selectedIndustry.defaultUnits?.slice(0, 5).join(', ')}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Default Catalog:</span>
                  <span className="text-slate-800 dark:text-slate-200">{selectedIndustry.defaultCategories?.slice(1, 6).join(', ')}</span>
                </div>
              </div>

              <button
                onClick={() => {
                  setActiveBusinessType(activeTab);
                  if (currentUser) onLaunchApp();
                  else onOpenLogin();
                }}
                className="w-full py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Launch {selectedIndustry.shortName} Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Live Sample Product Table Preview */}
            <div className="lg:col-span-7 bg-slate-900 text-white p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                  <Boxes className="w-4 h-4" />
                  <span>Live Schema Preview ({selectedIndustry.shortName})</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-800">
                  Dynamic Attributes
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-poppins">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                      <th className="py-2 pr-2">Code</th>
                      <th className="py-2 px-2">{selectedIndustry.fieldLabels?.itemName || 'Item Name'}</th>
                      <th className="py-2 px-2">{selectedIndustry.fieldLabels?.subAttribute || 'Attribute'}</th>
                      <th className="py-2 px-2 text-right">TP Rate</th>
                      <th className="py-2 pl-2 text-right">Retail Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {(selectedIndustry.sampleProducts || []).slice(0, 4).map((p) => (
                      <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 pr-2 font-mono text-cyan-300 font-bold">{p.productCode}</td>
                        <td className="py-2.5 px-2 font-semibold text-white truncate max-w-[150px]">{p.name}</td>
                        <td className="py-2.5 px-2 text-slate-400 text-[11px] truncate max-w-[130px]">{p.genericName}</td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-amber-400">Rs. {p.tradePrice?.toLocaleString()}</td>
                        <td className="py-2.5 pl-2 text-right font-mono font-bold text-emerald-400">Rs. {p.retailPrice?.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* 4. PLATFORM CORE MODULES GRID */}
      <section id="features" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs font-bold border border-indigo-200 dark:border-indigo-800">
              <Zap className="w-3.5 h-3.5" />
              <span>Full-Stack Enterprise Architecture</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Engineered for Speed, Precision & Reliability
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
              Explore the 18 interconnected modules that power everything from cashier counters to CFO financial ledgers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div
                  key={idx}
                  className="glass-card p-7 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 group relative overflow-hidden"
                >
                  <div className="flex items-center justify-between">
                    <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${feat.color} text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                      <Icon className="w-7 h-7" />
                    </div>
                    <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {feat.tag}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-cyan-400 transition-colors">
                      {feat.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      </section>

      {/* 5. CUSTOMER / BOOKER ORDER PORTAL SHOWCASE */}
      <section id="portal" className="py-16 bg-gradient-to-br from-indigo-900 via-indigo-950 to-[#070b18] text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile-First B2B & Wholesale Order Booker</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Field Order Bookers & Customer Self-Service Portal
            </h2>

            <p className="text-sm text-slate-300 leading-relaxed">
              Equip your sales representatives and wholesale buyers with a standalone digital catalog. Orders stream directly into your cashier counter with real-time audio chimes and 1-click conversion to POS invoices.
            </p>

            <div className="space-y-2.5 text-xs text-slate-300 font-medium pt-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Custom Portal Pricing (Standard, Flat Discount %, or Custom rate per SKU)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Instant WhatsApp Order Confirmation & PDF Quotation share</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Real-time POS alert notifier with audio chime & floating counter</span>
              </div>
            </div>

            <div className="pt-3">
              <a
                href="/order-portal"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-xl shadow-emerald-500/25 transition-all hover:scale-105"
              >
                <span>Open Booker Order Portal</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-md p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl space-y-4 text-left">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="text-xs font-bold text-emerald-400 font-mono">LIVE BOOKER PORTAL</span>
                <span className="text-[10px] text-slate-400">/order-portal</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                <div className="font-bold text-white">Panadol 500mg Tablets (Box 200)</div>
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Unit: Box (20x10)</span>
                  <span className="text-emerald-400 font-mono font-bold">Rs. 250.00</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-slate-800/80">
                  <span className="text-[10px] text-slate-500">Order Quantity:</span>
                  <span className="font-mono font-bold text-cyan-400">20 Boxes</span>
                </div>
              </div>
              <div className="text-center text-[11px] text-slate-400">
                1-Click convert into POS Sales Invoice on Cashier Terminal
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* 6. SUBSCRIPTION & OFFLINE LICENSE PLANS */}
      <section id="pricing" className="py-16 bg-slate-50 dark:bg-[#080c1a] border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 text-xs font-bold border border-amber-200 dark:border-amber-800">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Subscription &amp; Offline Licensing</span>
            </div>
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Start with a 30-Day Free Trial. Upgrade for Offline Desktop Access.
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
              Evaluate the full cloud POS &amp; ERP workspace free for 30 days. Purchase a commercial license anytime to unlock lifetime access and download the 100% offline Windows desktop edition.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Package 1: Invoices & Purchases (Single User - Rs. 2,500 / year) */}
            <div className="glass-card p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">Package 1 • Starter POS</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Rs. 2,500 <span className="text-xs font-normal text-slate-500">/ annually</span>
              </div>
              <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Making Sale Invoices &amp; POS Billing</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Purchase Bills &amp; Supplier Entry</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Single User Account Only (1 User)</li>
              </ul>
              <button
                onClick={currentUser && onOpenTrialModal ? onOpenTrialModal : onOpenLogin}
                className="w-full py-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer"
              >
                {currentUser ? 'Select Starter Package' : 'Sign In to Subscribe'}
              </button>
            </div>

            {/* Package 2: Invoices, Purchases, Inventory & Profit Report (Single User - Rs. 4,000 / year) */}
            <div className="p-6 rounded-3xl bg-gradient-to-b from-indigo-950 to-slate-900 text-white border-2 border-indigo-500 shadow-2xl space-y-4 relative">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-indigo-600 text-[10px] font-bold uppercase tracking-wider">
                Most Popular • Single User
              </span>
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-300">Package 2 • Business ERP</div>
              <div className="text-2xl font-extrabold">
                Rs. 4,000 <span className="text-xs font-normal text-slate-300">/ annually</span>
              </div>
              <ul className="text-xs text-slate-200 space-y-2">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400" /> Sale Invoices &amp; Purchase Bills</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400" /> Full Inventory &amp; Expiry Control</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400" /> Live Profit &amp; Sales Reports</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400" /> Single User Account Only (1 User)</li>
              </ul>
              {isLicensed ? (
                <button
                  onClick={onOpenDownload}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white text-xs font-bold transition-all cursor-pointer"
                >
                  Download Offline Desktop App
                </button>
              ) : (
                <button
                  onClick={currentUser && onOpenTrialModal ? onOpenTrialModal : onOpenLogin}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-bold transition-all cursor-pointer"
                >
                  {currentUser ? 'Select Business Package' : 'Sign In to Subscribe'}
                </button>
              )}
            </div>

            {/* Package 3: Full Access Package (Rs. 8,000 / year) */}
            <div className="glass-card p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">Package 3 • Full Access</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Rs. 8,000 <span className="text-xs font-normal text-slate-500">/ annually</span>
              </div>
              <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Complete POS, Purchases &amp; Inventory</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Accounts, Bank Linking, HR &amp; Fixed Assets</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Multi-User Roles &amp; Offline Desktop App</li>
              </ul>
              {isLicensed ? (
                <button
                  onClick={onOpenDownload}
                  className="w-full py-3 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Download Offline Desktop App
                </button>
              ) : (
                <button
                  onClick={currentUser && onOpenTrialModal ? onOpenTrialModal : onOpenLogin}
                  className="w-full py-3 rounded-xl border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  {currentUser ? 'Select Full Access' : 'Sign In to Subscribe'}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 7. ENTERPRISE FOOTER */}
      <footer className="py-12 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-[#060813]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
              ⚡
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white">CloudPOS Enterprise ERP</div>
              <div className="text-[11px]">Next-Generation Multi-Business Commerce Platform</div>
            </div>
          </div>

          <div className="flex items-center gap-6 text-xs font-semibold">
            <a href="#features" className="hover:text-indigo-600 dark:hover:text-white transition-colors">Features</a>
            <a href="#industries" className="hover:text-indigo-600 dark:hover:text-white transition-colors">Industries</a>
            <a href="/order-portal" className="hover:text-indigo-600 dark:hover:text-white transition-colors">Order Portal</a>
            <button onClick={currentUser ? onLaunchApp : onOpenLogin} className="text-indigo-600 dark:text-cyan-400 hover:underline">
              Terminal Login
            </button>
          </div>

          <div className="text-[11px] text-center sm:text-right">
            © {new Date().getFullYear()} CloudPOS ERP. All Rights Reserved.
          </div>
        </div>
      </footer>

    </div>
  );
}
