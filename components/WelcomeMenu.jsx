'use client';

const safeStorage = {
  getItem: (key) => {
    if (typeof window === 'undefined') return null;
    try {
      if (key === 'pos_current_user') return sessionStorage.getItem(key);
      return localStorage.getItem(key);
    } catch (e) { return null; }
  },
  setItem: (key, val) => {
    if (typeof window === 'undefined') return;
    try {
      if (key === 'pos_current_user') {
        sessionStorage.setItem(key, val);
        try { localStorage.removeItem(key); } catch (err) {}
        return;
      }
      localStorage.setItem(key, val);
    } catch (e) {}
  },
  removeItem: (key) => {
    if (typeof window === 'undefined') return;
    try {
      if (key === 'pos_current_user') {
        sessionStorage.removeItem(key);
        try { localStorage.removeItem(key); } catch (err) {}
        return;
      }
      localStorage.removeItem(key);
    } catch (e) {}
  }
};

import React, { useState, useEffect, useRef } from 'react';
import {
  Receipt,
  Package,
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  Clock,
  Search,
  Building2,
  Users,
  Shield,
  RotateCcw,
  Barcode,
  Calendar,
  Landmark,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  ChevronRight,
  Store,
  Layers,
  BarChart3,
  DollarSign,
  PlusCircle,
  FileText,
  Boxes,
  Activity,
  Zap,
} from 'lucide-react';
import apiClient from '../services/apiClient';
import { getActiveBusinessConfig } from '../utils/businessConfig';

export default function WelcomeMenu({
  onSelectModule,
  currentUser,
  onLogout,
  onOpenBusinessSelector,
  trialInfo,
  onOpenTrialModal,
  isLight,
  themeMode,
}) {
  const light = isLight !== undefined ? Boolean(isLight) : (typeof window !== 'undefined' ? localStorage.getItem('pos_theme') === 'light' : false);
  const [timeStr, setTimeStr] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'sales' | 'stock' | 'accounts' | 'settings'
  const searchInputRef = useRef(null);

  // Live Store Metrics State
  const [stats, setStats] = useState({
    todaySales: 0,
    todayInvoices: 0,
    totalProducts: 0,
    lowStockCount: 0,
    loading: true,
  });

  // Store Company Profile Info
  const [companyInfo, setCompanyInfo] = useState({
    name: 'My Pharmacy & Store',
    tagline: 'Leading Retail & Wholesale Solutions',
    city: 'Karachi',
  });

  const bizConfig = getActiveBusinessConfig();

  // Live Clock & Date
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        })
      );
      setDateStr(
        now.toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch Company Profile & Live Stats for this user
  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const [compData, prodData, alertsData, salesData] = await Promise.allSettled([
          apiClient.get('/company'),
          apiClient.get('/products'),
          apiClient.get('/inventory/alerts'),
          apiClient.get('/invoices'),
        ]);

        if (compData.status === 'fulfilled' && compData.value && compData.value.name) {
          setCompanyInfo({
            name: compData.value.name,
            tagline: compData.value.tagline || 'Leading Retail & Wholesale Solutions',
            city: compData.value.city || 'Karachi',
          });
        }

        let pCount = 0;
        if (prodData.status === 'fulfilled' && Array.isArray(prodData.value)) {
          pCount = prodData.value.length;
        }

        let lowStock = 0;
        if (alertsData.status === 'fulfilled' && alertsData.value?.counts) {
          lowStock = (alertsData.value.counts.lowStockCount || 0) + (alertsData.value.counts.expiredCount || 0);
        }

        let todaySalesSum = 0;
        let todayInvoicesCount = 0;
        if (salesData.status === 'fulfilled' && Array.isArray(salesData.value)) {
          const todayDateStr = new Date().toISOString().split('T')[0];
          salesData.value.forEach((inv) => {
            const invDateStr = (inv.invoiceDate || inv.createdAt || '').split('T')[0];
            if (invDateStr === todayDateStr) {
              todaySalesSum += parseFloat(inv.totalAmount || 0);
              todayInvoicesCount += 1;
            }
          });
        }

        setStats({
          todaySales: todaySalesSum,
          todayInvoices: todayInvoicesCount,
          totalProducts: pCount,
          lowStockCount: lowStock,
          loading: false,
        });
      } catch (err) {
        setStats((prev) => ({ ...prev, loading: false }));
      }
    };

    loadDashboardData();
  }, []);

  // Keyboard shortcut Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 4 Primary Daily Workhorse Cards (High Contrast & Large)
  const primaryActions = [
    {
      id: 'sale-invoice',
      shortcut: 'F1 / 1',
      title: 'New Sale / Billing Counter',
      subtitle: 'Create customer bill, scan barcodes & print 80mm thermal receipt',
      badge: 'Most Used',
      buttonText: 'Open POS Counter',
      gradient: 'from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500',
      shadow: 'shadow-emerald-950/40',
      icon: Receipt,
      textColor: 'text-emerald-400',
    },
    {
      id: 'product-master',
      shortcut: '3',
      title: 'Products & Medicine Catalog',
      subtitle: 'Search inventory, update retail & trade prices, add new stock items',
      badge: 'Inventory',
      buttonText: 'Manage Items',
      gradient: 'from-indigo-600 via-indigo-500 to-blue-600 hover:from-indigo-500 hover:to-blue-500',
      shadow: 'shadow-indigo-950/40',
      icon: Package,
      textColor: 'text-indigo-400',
    },
    {
      id: 'add-product',
      shortcut: '7',
      title: 'Stock In / Purchase Bills',
      subtitle: 'Record supplier purchase bills, enter batch numbers & update stock',
      badge: 'Purchases',
      buttonText: 'Enter Purchase Bill',
      gradient: 'from-rose-600 via-pink-600 to-purple-600 hover:from-rose-500 hover:to-purple-500',
      shadow: 'shadow-rose-950/40',
      icon: PlusCircle,
      textColor: 'text-rose-400',
    },
    {
      id: 'daily-sale',
      shortcut: '6',
      title: 'Daily Sales & Cash Summary',
      subtitle: `View today's total revenue, cash collection, expenses & net profit`,
      badge: 'Reports',
      buttonText: 'View Daily Report',
      gradient: 'from-amber-600 via-orange-600 to-red-600 hover:from-amber-500 hover:to-red-500',
      shadow: 'shadow-amber-950/40',
      icon: Calendar,
      textColor: 'text-amber-400',
    },
  ];

  // Secondary Grouped Modules (Plain, easy-to-understand categories)
  const moduleCategories = [
    {
      categoryKey: 'sales',
      categoryName: '🛍️ Sales & Invoices',
      modules: [
        {
          id: 'sale-invoice',
          title: 'POS Billing Terminal',
          description: 'High-speed counter sale billing with barcode scanning',
          icon: Receipt,
          color: 'text-emerald-400',
          bg: 'bg-emerald-950/50 border-emerald-800/60',
          keyHint: '1',
        },
        {
          id: 'view-invoice',
          title: 'Past Sales & Bills History',
          description: 'Search past bills, reprint receipts & handle customer returns',
          icon: Search,
          color: 'text-sky-400',
          bg: 'bg-sky-950/50 border-sky-800/60',
          keyHint: '4',
        },
        {
          id: 'item-search',
          title: 'Item Sales Search',
          description: 'Search which customers purchased a specific medicine or product',
          icon: FileText,
          color: 'text-purple-400',
          bg: 'bg-purple-950/50 border-purple-800/60',
          keyHint: '',
        },
      ],
    },
    {
      categoryKey: 'stock',
      categoryName: '📦 Inventory & Supplier Purchases',
      modules: [
        {
          id: 'product-master',
          title: 'All Products & Price List',
          description: 'View full product catalog, selling prices & Excel import',
          icon: Package,
          color: 'text-indigo-400',
          bg: 'bg-indigo-950/50 border-indigo-800/60',
          keyHint: '3',
        },
        {
          id: 'inventory-master',
          title: 'Stock Quantities & Expiry Alerts',
          description: 'Check available units, low stock warnings & expiring batches',
          icon: AlertTriangle,
          color: 'text-amber-400',
          bg: 'bg-amber-950/50 border-amber-800/60',
          keyHint: '',
        },
        {
          id: 'add-product',
          title: 'Add Purchase Bill (Stock In)',
          description: 'Enter new stock received from wholesale distributors',
          icon: PlusCircle,
          color: 'text-rose-400',
          bg: 'bg-rose-950/50 border-rose-800/60',
          keyHint: '7',
        },
        {
          id: 'stock-card',
          title: 'Purchase Bills History',
          description: 'View all past supplier bills and total purchase expenses',
          icon: BarChart3,
          color: 'text-teal-400',
          bg: 'bg-teal-950/50 border-teal-800/60',
          keyHint: '5',
        },
        {
          id: 'supplier-claims',
          title: 'Expired / Damaged Returns',
          description: 'Return damaged or expired stock to distributors for credit',
          icon: RotateCcw,
          color: 'text-orange-400',
          bg: 'bg-orange-950/50 border-orange-800/60',
          keyHint: '',
        },
        {
          id: 'barcode-generator',
          title: 'Barcode Sticker Printer',
          description: 'Print price tags and barcode labels for products',
          icon: Barcode,
          color: 'text-cyan-400',
          bg: 'bg-cyan-950/50 border-cyan-800/60',
          keyHint: '',
        },
      ],
    },
    {
      categoryKey: 'accounts',
      categoryName: '💼 Accounts, Customers & Suppliers',
      modules: [
        {
          id: 'customers-vendors',
          title: 'Customers & Supplier Directory',
          description: 'Save customer phone numbers and distributor contacts',
          icon: Store,
          color: 'text-amber-400',
          bg: 'bg-amber-950/50 border-amber-800/60',
          keyHint: '2',
        },
        {
          id: 'accounts-aging',
          title: 'Customer & Supplier Khata (Udhar)',
          description: 'Track customer balances, payment recovery & supplier payables',
          icon: Landmark,
          color: 'text-blue-400',
          bg: 'bg-blue-950/50 border-blue-800/60',
          keyHint: '',
        },
        {
          id: 'daily-sale',
          title: 'Daily Sales & Cash Report',
          description: `Today's revenue, cash drawer collection, expenses & net profit`,
          icon: Calendar,
          color: 'text-emerald-400',
          bg: 'bg-emerald-950/50 border-emerald-800/60',
          keyHint: '6',
        },
      ],
    },
    {
      categoryKey: 'settings',
      categoryName: '⚙️ Store Setup & Staff Management',
      modules: [
        {
          id: 'company-master',
          title: 'Store / Pharmacy Details',
          description: 'Set store name, phone, address, drug license & receipt header',
          icon: Building2,
          color: 'text-cyan-400',
          bg: 'bg-cyan-950/50 border-cyan-800/60',
          keyHint: '',
        },
        {
          id: 'users-roles',
          title: 'Staff Users & Passwords',
          description: 'Add cashiers or operators and configure module permissions',
          icon: Shield,
          color: 'text-emerald-400',
          bg: 'bg-emerald-950/50 border-emerald-800/60',
          keyHint: '',
        },
        {
          id: 'hr-payroll',
          title: 'Staff Salaries & Attendance',
          description: 'Track employee attendance, salary advances and monthly slips',
          icon: Users,
          color: 'text-indigo-400',
          bg: 'bg-indigo-950/50 border-indigo-800/60',
          keyHint: '',
        },
      ],
    },
  ];

  // Search filter
  const filteredCategories = moduleCategories
    .map((cat) => {
      if (activeTab !== 'all' && activeTab !== cat.categoryKey) {
        return null;
      }
      const matchedModules = cat.modules.filter((m) => {
        if (!searchQuery) return true;
        const q = searchQuery.toLowerCase().trim();
        return (
          m.title.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          (m.keyHint && m.keyHint.includes(q))
        );
      });
      if (matchedModules.length === 0) return null;
      return {
        ...cat,
        modules: matchedModules,
      };
    })
    .filter(Boolean);

  return (
    <div className={`p-4 sm:p-7 max-w-7xl mx-auto space-y-7 animate-fade-in font-poppins select-none ${light ? "text-slate-800" : "text-white"}`}>
      
      {/* 1. Header Banner: Welcome, Pharmacy Name, Real-time Clock */}
      <div className={`rounded-3xl p-6 sm:p-8 relative overflow-hidden transition-all duration-300 ${light ? "bg-gradient-to-r from-white via-indigo-50/40 to-slate-50 border border-slate-200/90 shadow-sm text-slate-900" : "bg-gradient-to-r from-slate-900 via-indigo-950/70 to-slate-900 border border-slate-800 shadow-2xl text-white"}`}>
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none translate-y-1/2" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Live Cloud Workspace (MariaDB & MySQL)</span>
              </span>

              {/* 30-Day Trial or Active Annual Package Status Badge */}
              {trialInfo && !trialInfo.isLicensed ? (
                <button
                  type="button"
                  onClick={onOpenTrialModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold hover:bg-amber-500/25 transition-all cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Trial: {trialInfo.daysRemaining} days remaining</span>
                </button>
              ) : currentUser?.packagePolicy ? (
                <button
                  type="button"
                  onClick={onOpenTrialModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/40 text-indigo-300 text-xs font-bold hover:bg-indigo-500/25 transition-all cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{currentUser.packagePolicy.name} (Rs. {currentUser.packagePolicy.priceAnnual?.toLocaleString()}/yr)</span>
                </button>
              ) : null}
            </div>

            <h1 className={`text-2xl sm:text-3xl font-black tracking-tight ${light ? "text-slate-900" : "text-white"}`}>
              {companyInfo.name || 'My Store & Pharmacy'}
            </h1>
            <p className={`text-xs sm:text-sm max-w-xl ${light ? "text-slate-500" : "text-slate-400"}`}>
              Welcome back, <span className={`font-semibold ${light ? "text-slate-900" : "text-white"}`}>{currentUser?.fullName || 'Manager'}</span>. Choose an action below or press the keyboard shortcut to start.
            </p>
          </div>

          {/* Clock & Quick Search */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className={`px-4 py-2 rounded-2xl text-left border transition-colors ${light ? "bg-white border-slate-200 shadow-sm" : "bg-slate-950/70 border-slate-800"}`}>
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                <span>{dateStr || 'Loading date...'}</span>
              </div>
              <div className={`text-lg font-black tracking-wider ${light ? "text-indigo-600" : "text-cyan-300"}`}>
                {timeStr || '--:--'}
              </div>
            </div>

            {/* Quick Search Bar */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search screen (Ctrl+K)..."
                className={`w-full pl-9 pr-4 py-2.5 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all border ${light ? "bg-white border-slate-200 text-slate-800 placeholder-slate-400 shadow-sm" : "bg-slate-950/80 border-slate-700/80 text-white placeholder-slate-500"}`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Today's Store Performance Metrics Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Metric 1: Today Sales */}
        <div className={`p-4 sm:p-5 rounded-2xl space-y-1 border transition-all duration-200 ${light ? "bg-white border-slate-200/90 shadow-sm hover:shadow-md hover:border-slate-300" : "bg-slate-900/80 border-slate-800 shadow-lg"}`}>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Today's Sales</span>
            <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </span>
          </div>
          <div className={`text-xl sm:text-2xl font-black ${light ? "text-slate-900" : "text-white"}`}>
            Rs. {stats.todaySales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-emerald-400 font-medium">Real-time revenue</div>
        </div>

        {/* Metric 2: Today Invoices */}
        <div className={`p-4 sm:p-5 rounded-2xl space-y-1 border transition-all duration-200 ${light ? "bg-white border-slate-200/90 shadow-sm hover:shadow-md hover:border-slate-300" : "bg-slate-900/80 border-slate-800 shadow-lg"}`}>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Today's Invoices</span>
            <span className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className={`text-xl sm:text-2xl font-black ${light ? "text-slate-900" : "text-white"}`}>
            {stats.todayInvoices} <span className="text-xs font-normal text-slate-400">bills</span>
          </div>
          <div className="text-[10px] text-cyan-400 font-medium">Counter sales today</div>
        </div>

        {/* Metric 3: Total Products in Catalog */}
        <div className={`p-4 sm:p-5 rounded-2xl space-y-1 border transition-all duration-200 ${light ? "bg-white border-slate-200/90 shadow-sm hover:shadow-md hover:border-slate-300" : "bg-slate-900/80 border-slate-800 shadow-lg"}`}>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Products in Store</span>
            <span className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
              <Boxes className="w-4 h-4" />
            </span>
          </div>
          <div className={`text-xl sm:text-2xl font-black ${light ? "text-slate-900" : "text-white"}`}>
            {stats.totalProducts} <span className="text-xs font-normal text-slate-400">items</span>
          </div>
          <div className="text-[10px] text-indigo-400 font-medium">Dedicated user inventory</div>
        </div>

        {/* Metric 4: Low Stock / Expiry Alerts */}
        <div className={`p-4 sm:p-5 rounded-2xl space-y-1 border transition-all duration-200 ${light ? "bg-white border-slate-200/90 shadow-sm hover:shadow-md hover:border-slate-300" : "bg-slate-900/80 border-slate-800 shadow-lg"}`}>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Stock Alerts</span>
            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className={`text-xl sm:text-2xl font-black ${light ? "text-slate-900" : "text-white"}`}>
            {stats.lowStockCount} <span className="text-xs font-normal text-slate-400">alerts</span>
          </div>
          <div className="text-[10px] text-amber-400 font-medium">Low quantity or near expiry</div>
        </div>
      </div>

      {/* 3. The 4 Primary Workhorse Action Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
            <h2 className={`text-sm sm:text-base font-extrabold uppercase tracking-wide ${light ? "text-slate-800" : "text-white"}`}>
              Primary Quick Actions (Main Tasks)
            </h2>
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline">Use keyboard shortcuts 1, 3, 6, 7</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {primaryActions.map((card) => {
            const IconComponent = card.icon;
            const pkgAllowed = currentUser?.packagePolicy?.allowedWindows;
            const isPkgLocked = Boolean(trialInfo?.isLicensed && Array.isArray(pkgAllowed) && !pkgAllowed.includes(card.id));
            return (
              <div
                key={card.id}
                onClick={() => onSelectModule(card.id)}
                className={`group p-5 rounded-3xl transition-all duration-300 flex flex-col justify-between cursor-pointer space-y-4 relative overflow-hidden border ${isPkgLocked ? 'opacity-75' : ''} ${light ? "bg-white border-slate-200/90 hover:border-indigo-300 shadow-sm hover:shadow-xl" : "bg-slate-900/90 border-slate-800 hover:border-slate-700 hover:shadow-2xl"}`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${light ? "bg-slate-100 border-slate-200 text-slate-700" : "bg-slate-800 border-slate-700 text-slate-300"}`}>
                      Key {card.shortcut}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isPkgLocked ? 'bg-amber-500/20 text-amber-300' : 'bg-indigo-500/10 text-cyan-300'}`}>
                      {isPkgLocked ? '🔒 Upgrade' : card.badge}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-2xl border ${light ? "bg-slate-50 border-slate-200" : "bg-slate-950 border-slate-800"} ${card.textColor} group-hover:scale-110 transition-transform`}>
                      <IconComponent className="w-6 h-6" />
                    </div>
                    <h3 className={`font-extrabold text-sm sm:text-base leading-tight ${light ? "text-slate-900 group-hover:text-indigo-600" : "text-white"}`}>
                      {card.title}
                    </h3>
                  </div>

                  <p className={`text-xs leading-relaxed font-normal ${light ? "text-slate-500" : "text-slate-400"}`}>
                    {card.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  className={`w-full py-2.5 px-4 rounded-xl bg-gradient-to-r ${card.gradient} text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg ${card.shadow} transition-all`}
                >
                  <span>{card.buttonText}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Categorized Module Hub (Clean & Organized) */}
      <div className="space-y-4 pt-2">
        {/* Category Tabs Filter */}
        <div className={`flex flex-wrap items-center justify-between gap-3 border-b pb-3 ${light ? "border-slate-200" : "border-slate-800"}`}>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'all', label: 'All Modules' },
              { key: 'sales', label: '🛍️ Sales & Bills' },
              { key: 'stock', label: '📦 Inventory & Purchases' },
              { key: 'accounts', label: '💼 Accounts & Khata' },
              { key: 'settings', label: '⚙️ Settings & Staff' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === tab.key
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : (light ? 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 shadow-sm' : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800')
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] text-slate-500 font-medium">
            Showing {filteredCategories.reduce((acc, c) => acc + c.modules.length, 0)} available screens
          </span>
        </div>

        {/* Categories Sections */}
        <div className="space-y-6">
          {filteredCategories.map((cat) => (
            <div key={cat.categoryKey} className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <span>{cat.categoryName}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {cat.modules.map((mod) => {
                  const ModIcon = mod.icon;
                  const pkgAllowed = currentUser?.packagePolicy?.allowedWindows;
                  const isPkgLocked = Boolean(trialInfo?.isLicensed && Array.isArray(pkgAllowed) && !pkgAllowed.includes(mod.id));
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onSelectModule(mod.id)}
                      className={`group p-4 rounded-2xl text-left transition-all flex items-start gap-3.5 cursor-pointer border shadow-sm ${isPkgLocked ? 'opacity-70' : ''} ${light ? "bg-white hover:bg-slate-50/90 border-slate-200/90 hover:border-indigo-300 hover:shadow-md" : "bg-slate-900/60 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700"}`}
                    >
                      <div className={`p-2.5 rounded-xl ${mod.bg} ${mod.color} shrink-0 mt-0.5 group-hover:scale-105 transition-transform`}>
                        <ModIcon className="w-5 h-5" />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-bold text-xs sm:text-sm truncate transition-colors ${light ? "text-slate-800 group-hover:text-indigo-600" : "text-white group-hover:text-cyan-300"}`}>
                            {mod.title}
                          </span>
                          {isPkgLocked ? (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 bg-amber-500/20 text-amber-400 border border-amber-500/30">
                              🔒 Upgrade
                            </span>
                          ) : mod.keyHint && (
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${light ? "bg-slate-100 text-slate-600 border border-slate-200" : "bg-slate-800 text-slate-400"}`}>
                              {mod.keyHint}
                            </span>
                          )}
                        </div>
                        <p className={`text-[11px] leading-relaxed line-clamp-2 ${light ? "text-slate-500" : "text-slate-400"}`}>
                          {mod.description}
                        </p>
                      </div>

                      <ChevronRight className={`w-4 h-4 shrink-0 self-center group-hover:translate-x-0.5 transition-transform ${light ? "text-slate-400 group-hover:text-indigo-600" : "text-slate-600 group-hover:text-cyan-400"}`} />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Helpful Bottom Keyboard Shortcuts Footer */}
      <div className={`p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs border ${light ? "bg-white border-slate-200 shadow-sm text-slate-600" : "bg-slate-950/60 border-slate-800/80 text-slate-400"}`}>
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" />
          <span className="font-semibold text-slate-300">Quick Keyboard Navigation:</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span><kbd className={`px-1.5 py-0.5 rounded font-mono ${light ? "bg-slate-100 border border-slate-300 text-slate-800" : "bg-slate-800 text-slate-200"}`}>Esc</kbd> Menu</span>
          <span><kbd className={`px-1.5 py-0.5 rounded font-mono ${light ? "bg-slate-100 border border-slate-300 text-slate-800" : "bg-slate-800 text-slate-200"}`}>1</kbd> New Sale</span>
          <span><kbd className={`px-1.5 py-0.5 rounded font-mono ${light ? "bg-slate-100 border border-slate-300 text-slate-800" : "bg-slate-800 text-slate-200"}`}>2</kbd> Customers</span>
          <span><kbd className={`px-1.5 py-0.5 rounded font-mono ${light ? "bg-slate-100 border border-slate-300 text-slate-800" : "bg-slate-800 text-slate-200"}`}>3</kbd> Products</span>
          <span><kbd className={`px-1.5 py-0.5 rounded font-mono ${light ? "bg-slate-100 border border-slate-300 text-slate-800" : "bg-slate-800 text-slate-200"}`}>4</kbd> Past Bills</span>
          <span><kbd className={`px-1.5 py-0.5 rounded font-mono ${light ? "bg-slate-100 border border-slate-300 text-slate-800" : "bg-slate-800 text-slate-200"}`}>6</kbd> Daily Sale</span>
          <span><kbd className={`px-1.5 py-0.5 rounded font-mono ${light ? "bg-slate-100 border border-slate-300 text-slate-800" : "bg-slate-800 text-slate-200"}`}>7</kbd> Stock In</span>
        </div>
      </div>

    </div>
  );
}
