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


import React, { useState, useEffect, useRef } from 'react';
import {
  Pill,
  FileText,
  Users,
  Search,
  BarChart3,
  TrendingUp,
  LogOut,
  Settings,
  Clock,
  Database,
  ArrowRight,
  User,
  Calendar,
  Sparkles,
  CheckCircle2,
  Building2,
  Receipt,
  Sun,
  Moon,
  Shield,
  Store,
  Package,
  AlertTriangle,
  Lock,
  Landmark,
  RotateCcw,
  Barcode,
  ShoppingBag,
  Bell,
  ChevronDown,
  Printer,
} from 'lucide-react';
import { getActiveBusinessConfig, getActiveBusinessType } from '../utils/businessConfig';
import apiClient from '../services/apiClient';
import IncomingOrdersModal from './IncomingOrdersModal';

export default function WelcomeMenu({ onSelectModule, currentUser, onLogout, onOpenBusinessSelector }) {
  const [timeStr, setTimeStr] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const searchInputRef = useRef(null);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return safeStorage.getItem('pos_theme') === 'dark';
  });
  const [showSettingsDropdown, setShowSettingsDropdown] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(() => {
    return safeStorage.getItem('pos_invoice_template') || 'modern';
  });

  // Invoice Custom Design & Visibility Configuration
  const [invoiceConfig, setInvoiceConfig] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_invoice_custom_config');
      return saved
        ? JSON.parse(saved)
        : {
            headerColor: '#0a5c43',
            logoAlign: 'left',
            showBatchExpiry: true,
            showGenericName: true,
            showBarcodeFooter: true,
            showReturnPolicy: true,
          };
    } catch {
      return {
        headerColor: '#0a5c43',
        logoAlign: 'left',
        showBatchExpiry: true,
        showGenericName: true,
        showBarcodeFooter: true,
        showReturnPolicy: true,
      };
    }
  });

  // Active Business Industry Config State
  const [bizConfig, setBizConfig] = useState(getActiveBusinessConfig());
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);

  const fetchPendingOrdersCount = async () => {
    try {
      const res = await apiClient.get('/orders/pending-count');
      if (res && typeof res.count === 'number') {
        setPendingOrdersCount(res.count);
      }
    } catch (e) {
      // quiet fail
    }
  };

  useEffect(() => {
    fetchPendingOrdersCount();
    const interval = setInterval(fetchPendingOrdersCount, 3500);
    const handleRefresh = () => fetchPendingOrdersCount();
    window.addEventListener('refresh_pending_orders', handleRefresh);
    window.addEventListener('new_booking_order', handleRefresh);

    return () => {
      clearInterval(interval);
      window.removeEventListener('refresh_pending_orders', handleRefresh);
      window.removeEventListener('new_booking_order', handleRefresh);
    };
  }, []);

  useEffect(() => {
    const handleBizChange = () => {
      setBizConfig(getActiveBusinessConfig());
    };
    window.addEventListener('business_type_changed', handleBizChange);
    window.addEventListener('storage', handleBizChange);
    return () => {
      window.removeEventListener('business_type_changed', handleBizChange);
      window.removeEventListener('storage', handleBizChange);
    };
  }, []);

  // Dynamic Company Profile Info from Company Master
  const [companyInfo, setCompanyInfo] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_company_info');
      return saved
        ? JSON.parse(saved)
        : {
            name: 'Enterprise POS & Multi-Business ERP',
            tagline: 'Multi-Industry Commercial Software',
            logoUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200&auto=format&fit=crop&q=80',
          };
    } catch {
      return {
        name: 'Enterprise POS & Multi-Business ERP',
        tagline: 'Multi-Industry Commercial Software',
        logoUrl: '',
      };
    }
  });

  // Fetch Company Profile from Backend Server
  const fetchCompanyInfo = async () => {
    try {
      const data = await apiClient.get('/company');
      if (data && data.name) {
        const info = {
          name: data.name || 'Enterprise POS & Multi-Business ERP',
          tagline: data.tagline || 'Multi-Industry Commercial Software',
          logoUrl: data.logoUrl || '',
        };
        setCompanyInfo(info);
        safeStorage.setItem('pos_company_info', JSON.stringify(info));
      }
    } catch (err) {
      console.warn('Could not load server company profile in WelcomeMenu:', err);
    }
  };

  useEffect(() => {
    fetchCompanyInfo();

    const handleCompanyUpdate = () => {
      fetchCompanyInfo();
    };

    window.addEventListener('company_profile_updated', handleCompanyUpdate);
    window.addEventListener('storage', handleCompanyUpdate);

    return () => {
      window.removeEventListener('company_profile_updated', handleCompanyUpdate);
      window.removeEventListener('storage', handleCompanyUpdate);
    };
  }, []);

  const toggleTheme = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      safeStorage.setItem('pos_theme', next ? 'dark' : 'light');
      return next;
    });
  };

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
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        })
      );
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Quick Search Shortcut (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape' && searchQuery) {
        setSearchQuery('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchQuery]);

  // Check if current user has view permission for a specific module (dynamic & robust)
  const hasModuleAccess = (reqModule) => {
    if (!currentUser) return true;
    const r = (currentUser.role || '').toLowerCase();
    
    // Admin always has full access to all system features
    if (r === 'admin' || r === 'superadmin') return true;

    if (!reqModule) return true;

    const perms = currentUser.permissions;
    if (!perms || !Array.isArray(perms) || perms.length === 0) return true;

    const modulesToCheck = Array.isArray(reqModule) ? reqModule : [reqModule];

    return modulesToCheck.some((modName) => {
      const targetMod = modName.toLowerCase();
      const p = perms.find((item) => {
        const itemMod = (item.module || '').toLowerCase();
        if (targetMod.startsWith('account') && itemMod.startsWith('account')) return true;
        return itemMod === targetMod;
      });
      return p ? Boolean(p.canView) : true;
    });
  };

  const cardsData = [
    {
      id: 'company-master',
      num: '1',
      category: 'settings',
      reqModule: 'Settings',
      tag: 'STORE SETUP',
      title: 'Store Info & Settings',
      subtitle: 'Store profile, phone, address, logo, and receipt print header',
      badgeText: 'Store Profile',
      icon: Building2,
      iconColor: 'text-cyan-400',
      iconBg: 'bg-cyan-950/90 border-cyan-700/60',
    },
    {
      id: 'users-roles',
      num: '2',
      category: 'settings',
      reqModule: 'Settings',
      tag: 'USERS',
      title: 'Users & Passwords',
      subtitle: 'Add cashiers and staff members, and set login passwords',
      badgeText: 'User Security',
      icon: Shield,
      iconColor: 'text-emerald-400',
      iconBg: 'bg-emerald-950/90 border-emerald-700/60',
    },
    {
      id: 'product-master',
      num: '3',
      category: 'stock',
      reqModule: ['Inventory', 'Purchases'],
      tag: 'ITEMS LIST',
      title: 'All Items & Prices',
      subtitle: 'View your item list, update selling prices, and import from Excel',
      badgeText: 'Item Catalog',
      icon: Package,
      iconColor: 'text-rose-400',
      iconBg: 'bg-rose-950/90 border-rose-700/60',
    },
    {
      id: 'inventory-master',
      num: '4',
      category: 'stock',
      reqModule: 'Inventory',
      tag: 'STOCK',
      title: 'Current Stock & Alerts',
      subtitle: 'Check available stock quantities, low stock warnings, and expiry',
      badgeText: 'Live Stock',
      icon: AlertTriangle,
      iconColor: 'text-amber-400',
      iconBg: 'bg-amber-950/90 border-amber-700/60',
    },
    {
      id: 'sale-invoice',
      num: '5',
      category: 'sales',
      reqModule: 'Sales',
      tag: 'NEW SALE',
      title: 'New Sale / Counter Bill',
      subtitle: 'Create customer sale bills, scan barcodes, and print receipts',
      badgeText: 'POS Counter',
      icon: Receipt,
      iconColor: 'text-slate-200',
      iconBg: 'bg-slate-800/90 border-slate-700/60',
    },
    {
      id: 'customers-vendors',
      num: '6',
      category: 'accounts',
      reqModule: ['Customers', 'Suppliers'],
      tag: 'CONTACTS',
      title: 'Customers & Suppliers',
      subtitle: 'Save customer phone numbers and supplier distributor contacts',
      badgeText: 'Contacts',
      icon: Store,
      iconColor: 'text-amber-400',
      iconBg: 'bg-slate-800/90 border-slate-700/60',
    },
    {
      id: 'add-product',
      num: '7',
      category: 'stock',
      reqModule: 'Purchases',
      tag: 'BUY STOCK',
      title: 'Add New Stock / Stock In',
      subtitle: 'Enter supplier purchase bills and add new stock into inventory',
      badgeText: 'Stock In',
      icon: Package,
      iconColor: 'text-rose-500',
      iconBg: 'bg-slate-800/90 border-slate-700/60',
    },
    {
      id: 'view-invoice',
      num: '8',
      category: 'sales',
      reqModule: ['Sales', 'Reports'],
      tag: 'SALES HISTORY',
      title: 'Sale History & Bills',
      subtitle: 'Search past customer bills by bill number or date, and reprint',
      badgeText: 'Past Bills',
      icon: Search,
      iconColor: 'text-sky-400',
      iconBg: 'bg-slate-800/90 border-slate-700/60',
    },
    {
      id: 'stock-card',
      num: '9',
      category: 'stock',
      reqModule: ['Purchases', 'Inventory'],
      tag: 'PURCHASES',
      title: 'Purchase History Record',
      subtitle: 'View all past supplier purchase bills and total purchase cost',
      badgeText: 'Purchases',
      icon: BarChart3,
      iconColor: 'text-emerald-400',
      iconBg: 'bg-slate-800/90 border-slate-700/60',
    },
    {
      id: 'daily-sale',
      num: '10',
      category: 'sales',
      reqModule: 'Reports',
      tag: 'DAILY REPORT',
      title: 'Daily Sales & Profit',
      subtitle: `Today's total sales, cash collected, expenses, and net profit`,
      badgeText: 'Daily Summary',
      icon: Calendar,
      iconColor: 'text-rose-400',
      iconBg: 'bg-slate-800/90 border-slate-700/60',
    },
    {
      id: 'accounts-aging',
      num: '11',
      category: 'accounts',
      reqModule: 'Accounts',
      tag: 'KHATA / LEDGER',
      title: 'Customer & Supplier Khata',
      subtitle: 'Track customer credit balances (Udhar) and payments owed to suppliers',
      badgeText: 'Khata Book',
      icon: Landmark,
      iconColor: 'text-blue-400',
      iconBg: 'bg-blue-950/90 border-blue-700/60',
    },
    {
      id: 'supplier-claims',
      num: '12',
      category: 'stock',
      reqModule: ['Purchases', 'Inventory'],
      tag: 'RETURNS',
      title: 'Damaged & Expired Returns',
      subtitle: 'Return expired or damaged stock to suppliers for refunds or credit',
      badgeText: 'Returns',
      icon: RotateCcw,
      iconColor: 'text-amber-400',
      iconBg: 'bg-amber-950/90 border-amber-700/60',
    },
    {
      id: 'hr-payroll',
      num: '13',
      category: 'settings',
      reqModule: ['Settings', 'Reports', 'Accounting'],
      tag: 'STAFF',
      title: 'Staff Salaries & Attendance',
      subtitle: 'Track staff attendance, monthly salaries, advances, and pay slips',
      badgeText: 'Staff',
      icon: Users,
      iconColor: 'text-indigo-400',
      iconBg: 'bg-indigo-950/90 border-indigo-700/60',
    },
    {
      id: 'barcode-generator',
      num: '14',
      category: 'stock',
      reqModule: ['Inventory', 'Purchases'],
      tag: 'BARCODES',
      title: 'Barcode Sticker Printer',
      subtitle: 'Print price stickers and barcode tags to stick on products',
      badgeText: 'Barcodes',
      icon: Barcode,
      iconColor: 'text-teal-400',
      iconBg: 'bg-teal-950/90 border-teal-700/60',
    },
    {
      id: 'item-search',
      num: '15',
      category: 'sales',
      reqModule: ['Sales', 'Reports', 'Inventory'],
      tag: 'ITEM SEARCH',
      title: 'Item Sales History',
      subtitle: 'Search which customers bought a specific item and on what dates',
      badgeText: 'Item Search',
      icon: Search,
      iconColor: 'text-purple-400',
      iconBg: 'bg-purple-950/90 border-purple-700/60',
    },
    {
      id: 'fixed-assets',
      num: '16',
      category: 'accounts',
      reqModule: ['Accounts', 'Reports', 'Settings'],
      tag: 'ASSETS',
      title: 'Store Assets & Equipment',
      subtitle: 'Track store equipment (ACs, computers, furniture) and total shop value',
      badgeText: 'Assets',
      icon: Building2,
      iconColor: 'text-cyan-400',
      iconBg: 'bg-cyan-950/90 border-cyan-700/60',
    },
    {
      id: 'exit',
      num: '17',
      category: 'settings',
      reqModule: null,
      tag: 'EXIT',
      title: 'Log Out',
      subtitle: 'Safely sign out from this counter and exit session',
      badgeText: 'Logout',
      icon: LogOut,
      iconColor: 'text-rose-500',
      iconBg: 'bg-slate-800/90 border-slate-700/60',
    },
  ];

  const filteredCards = cardsData.filter((card) => {
    // 1. Completely hide / remove cards that the user is restricted from viewing
    if (!hasModuleAccess(card.reqModule, card.id)) return false;

    // 2. Category filter (when not actively searching)
    if (!searchQuery && selectedCategory !== 'all' && card.category !== selectedCategory) {
      return false;
    }

    // 3. Search query filter
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      card.title.toLowerCase().includes(q) ||
      card.subtitle.toLowerCase().includes(q) ||
      card.tag.toLowerCase().includes(q) ||
      card.num.includes(q)
    );
  });

  return (
    <div className={`min-h-screen font-sans transition-colors duration-300 select-none relative ${isDarkMode
        ? "bg-[url('https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?q=80&w=2000&auto=format&fit=crop')] bg-cover bg-center text-slate-100"
        : "bg-slate-100 text-slate-900"
      }`}>
      {/* Background Overlay */}
      <div className={`absolute inset-0 z-0 ${isDarkMode
          ? 'bg-gradient-to-br from-slate-950/95 via-[#060c18]/90 to-slate-950/95 backdrop-blur-sm'
          : 'bg-gradient-to-br from-slate-50 via-slate-100 to-sky-50'
        }`} />

      <div className="relative z-10 flex flex-col flex-1 min-h-screen">
        {/* Top Application Header */}
        <header className={`px-6 py-3 border-b flex flex-wrap items-center justify-between sticky top-0 z-40 backdrop-blur-md transition-colors ${isDarkMode
            ? 'border-cyan-900/40 bg-[#070c18]/85 text-white shadow-xl shadow-cyan-950/20'
            : 'border-slate-200 bg-white/95 text-slate-900 shadow-md'
          }`}>
          {/* Left Store Brand Branding */}
          <div className="flex items-center gap-3">
            {companyInfo.logoUrl ? (
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-cyan-500/40 shadow-md shadow-cyan-500/20 bg-slate-900 flex items-center justify-center shrink-0">
                <img
                  src={companyInfo.logoUrl}
                  alt={companyInfo.name || 'Company Logo'}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-teal-400 flex items-center justify-center shadow-lg shadow-cyan-500/30 shrink-0">
                <Building2 className="w-5 h-5 text-white" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className={`font-black text-base tracking-wide font-sans ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  {companyInfo.name || 'Pharmacare Wholesale & ERP'}
                </h1>
                <span className={`font-mono text-[10px] font-extrabold px-2 py-0.5 rounded-md border uppercase tracking-wider ${isDarkMode
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                    : 'bg-cyan-100 text-cyan-800 border-cyan-300'
                  }`}>
                  v1.0
                </span>
              </div>
              <p className={`text-[11px] font-mono ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {companyInfo.tagline || 'Point of Sale & Business System'}
              </p>
            </div>
          </div>

          {/* Center Live Search Bar */}
          <div className="hidden lg:flex items-center max-w-sm w-full relative">
            <Search className={`w-4 h-4 absolute left-3.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-400'}`} />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search menu (e.g. Sale, Stock, Khata)..."
              className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs font-mono transition-all focus:outline-none focus:ring-2 ${isDarkMode
                  ? 'border-slate-700/80 bg-[#0a1224] text-white placeholder-slate-500 focus:ring-cyan-500/40 focus:border-cyan-500/60'
                  : 'border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-400 focus:ring-cyan-600 focus:bg-white'
                }`}
            />
            {searchQuery ? (
              <button onClick={() => setSearchQuery('')} className={`absolute right-3 font-bold text-xs ${isDarkMode ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}>
                ✕
              </button>
            ) : (
              <span className={`absolute right-3 text-[10px] font-mono px-1.5 py-0.5 rounded border pointer-events-none ${
                isDarkMode ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-200 text-slate-600 border-slate-300'
              }`}>
                Ctrl+K
              </span>
            )}
          </div>

          {/* Right Corner: Settings Button & Dropdown Menu */}
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSettingsDropdown((prev) => !prev)}
                className={`px-3.5 py-2 rounded-xl border flex items-center gap-2 text-xs font-mono font-bold transition-all cursor-pointer shadow-md ${
                  isDarkMode
                    ? 'bg-slate-800/90 hover:bg-slate-700 text-cyan-300 border-cyan-800/60 shadow-cyan-950/40'
                    : 'bg-white hover:bg-slate-100 text-slate-900 border-slate-300 shadow-xs'
                }`}
                title="System Settings & Preferences"
              >
                <Settings className="w-4 h-4 text-cyan-500" />
                <span className="font-black text-xs uppercase tracking-wider">Settings</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showSettingsDropdown ? 'rotate-180' : ''}`} />
              </button>

              {/* Settings Dropdown Popover Menu */}
              {showSettingsDropdown && (
                <div className={`absolute right-0 mt-2 w-80 rounded-2xl border shadow-2xl p-3 z-50 font-mono text-xs animate-in fade-in zoom-in-95 duration-150 ${
                  isDarkMode ? 'bg-[#0c1427] border-cyan-900/80 text-white shadow-cyan-950/90' : 'bg-white border-slate-200 text-slate-900 shadow-2xl'
                }`}>
                  <div className="px-2 py-1.5 border-b border-slate-800/50 flex items-center justify-between mb-2">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                      <Settings className="w-3.5 h-3.5 text-cyan-400" />
                      <span>SYSTEM PREFERENCES</span>
                    </span>
                    <button
                      onClick={() => setShowSettingsDropdown(false)}
                      className="text-slate-400 hover:text-white font-bold text-xs p-1"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="space-y-2">
                    {/* 1. Dark / Light Mode Toggle */}
                    <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                      isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center gap-2">
                        {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-cyan-600" />}
                        <span className="font-bold text-xs">Appearance Theme</span>
                      </div>
                      <button
                        type="button"
                        onClick={toggleTheme}
                        className={`px-3 py-1 rounded-lg font-black text-[11px] transition-all cursor-pointer border ${
                          isDarkMode
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                            : 'bg-cyan-100 text-cyan-900 border-cyan-300 hover:bg-cyan-200'
                        }`}
                      >
                        {isDarkMode ? '☀️ Switch to Light' : '🌙 Switch to Dark'}
                      </button>
                    </div>

                    {/* 2. User Profile & Logout */}
                    {currentUser && (
                      <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                        isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-cyan-600/20 text-cyan-400 font-black flex items-center justify-center border border-cyan-500/40 text-xs shrink-0">
                            {currentUser.fullName ? currentUser.fullName.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div className="flex flex-col text-left leading-none">
                            <span className="font-extrabold text-cyan-400 text-xs">{currentUser.fullName}</span>
                            <span className="text-[10px] text-slate-400 mt-0.5">Role: {currentUser.role}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowSettingsDropdown(false);
                            onLogout();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                          title="Sign Out"
                        >
                          <LogOut className="w-3 h-3" />
                          <span>Logout</span>
                        </button>
                      </div>
                    )}

                    {/* 3. System / Business Switcher */}
                    <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                      isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center gap-2">
                        <span className="text-base">{bizConfig.emoji || '🏬'}</span>
                        <div className="flex flex-col text-left leading-none">
                          <span className="text-[9px] text-slate-400 uppercase tracking-wider">ACTIVE SYSTEM</span>
                          <span className="font-extrabold text-xs text-slate-200">{bizConfig.shortName || 'Pharmacy ERP'}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSettingsDropdown(false);
                          onOpenBusinessSelector();
                        }}
                        className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-[10px] uppercase shadow-xs cursor-pointer"
                      >
                        Switch
                      </button>
                    </div>

                    {/* 4. PDF Sale Invoice Template Option */}
                    <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                      isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-cyan-400" />
                        <div className="flex flex-col text-left leading-none">
                          <span className="font-bold text-xs text-slate-200">PDF Invoice Template</span>
                          <span className="text-[9.5px] text-slate-400 uppercase mt-0.5 font-mono">{selectedTemplate} Format</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSettingsDropdown(false);
                          setShowTemplateModal(true);
                        }}
                        className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-[10px] uppercase shadow-xs cursor-pointer"
                      >
                        Select
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Menu Modules Grid */}
        <main className="flex-1 p-6 max-w-7xl mx-auto w-full space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className={`text-xl font-extrabold tracking-tight flex items-center gap-2.5 ${
                isDarkMode ? 'text-white' : 'text-slate-900'
              }`}>
                <Sparkles className={`w-5 h-5 ${isDarkMode ? 'text-cyan-400' : 'text-cyan-600'}`} />
                <span>Main Menu</span>
              </h2>
              <p className={`text-xs mt-0.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Choose an action below to manage sales, stock, contacts, or reports
              </p>
            </div>

            <div className="flex items-center gap-3">
              {/* Blinking Orders Notification Button */}
              <button
                type="button"
                onClick={() => setShowOrdersModal(true)}
                className={`px-3.5 py-1.5 rounded-xl font-black text-xs flex items-center gap-2 border cursor-pointer transition-all ${
                  pendingOrdersCount > 0
                    ? 'bg-gradient-to-r from-rose-600 via-amber-600 to-emerald-600 hover:from-rose-500 hover:to-emerald-500 text-white border-rose-400 shadow-lg shadow-rose-600/30 animate-bounce'
                    : (isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 shadow-xs')
                }`}
                title="View customer and booker digital orders"
              >
                <span>📥</span>
                <span>ORDERS</span>
                <span className={`px-2 py-0.5 rounded-full font-black text-[10px] ${
                  pendingOrdersCount > 0 ? 'bg-white text-rose-700 animate-pulse' : 'bg-slate-700 text-slate-300'
                }`}>
                  {pendingOrdersCount > 0 ? `${pendingOrdersCount} PENDING` : '0'}
                </span>
              </button>

              <div className={`flex items-center gap-2 text-xs px-3 py-1.5 rounded-xl border ${
                isDarkMode
                  ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/80 font-medium'
                  : 'text-emerald-800 bg-emerald-50 border-emerald-300 font-bold shadow-xs'
              }`}>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>System Online</span>
              </div>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'all', label: 'All Modules' },
              { id: 'sales', label: 'Billing & Sales' },
              { id: 'stock', label: 'Stock & Items' },
              { id: 'accounts', label: 'Khata & Contacts' },
              { id: 'settings', label: 'Settings & Staff' },
            ].map((tab) => {
              const isSelected = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedCategory(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border ${
                    isSelected
                      ? (isDarkMode
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-md shadow-cyan-500/20'
                          : 'bg-cyan-700 text-white border-cyan-700 shadow-xs')
                      : (isDarkMode
                          ? 'bg-slate-900/80 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900')
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Grid or Empty Search State */}
          {filteredCards.length === 0 ? (
            <div className={`p-12 text-center rounded-2xl border ${
              isDarkMode ? 'bg-slate-900/50 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
            }`}>
              <Search className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="font-semibold text-sm">No modules found matching &ldquo;{searchQuery}&rdquo;</p>
              <button
                onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
                className="mt-3 px-3 py-1.5 text-xs font-bold rounded-lg bg-cyan-600 text-white hover:bg-cyan-500 cursor-pointer"
              >
                Clear Search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredCards.map((card) => {
                const IconComp = card.icon;

                return (
                  <div
                    key={card.id}
                    onClick={() => {
                      if (card.id === 'exit') {
                        onLogout();
                      } else {
                        onSelectModule(card.id);
                      }
                    }}
                    className={`group relative rounded-2xl border p-5 transition-all duration-200 flex flex-col justify-between overflow-hidden cursor-pointer ${
                      isDarkMode
                        ? 'border-slate-800/80 hover:border-cyan-500/60 bg-gradient-to-br from-[#0c1427]/90 via-[#0a101f]/85 to-[#070c18]/90 shadow-md hover:shadow-lg hover:shadow-cyan-950/30 hover:-translate-y-0.5'
                        : 'border-slate-200/90 hover:border-cyan-500/70 bg-white shadow-xs hover:shadow-md hover:-translate-y-0.5'
                    }`}
                  >
                    <div>
                      <div className="flex items-start gap-3.5">
                        <div className={`w-11 h-11 rounded-xl ${card.iconBg} border flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform`}>
                          <IconComp className={`w-5 h-5 ${card.iconColor}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className={`text-[10px] font-bold uppercase tracking-wider block ${
                            isDarkMode ? 'text-cyan-400' : 'text-cyan-700'
                          }`}>
                            {card.tag}
                          </span>
                          <h3 className={`text-sm font-bold mt-0.5 leading-snug transition-colors ${
                            isDarkMode ? 'text-white group-hover:text-cyan-300' : 'text-slate-900 group-hover:text-cyan-700'
                          }`}>
                            {card.title}
                          </h3>
                        </div>
                      </div>

                      <p className={`text-xs mt-3 line-clamp-2 leading-relaxed ${
                        isDarkMode ? 'text-slate-400' : 'text-slate-500'
                      }`}>
                        {card.subtitle}
                      </p>
                    </div>

                    <div className={`mt-4 pt-3 border-t flex items-center justify-between text-xs ${
                      isDarkMode ? 'border-slate-800/80' : 'border-slate-100'
                    }`}>
                      <span className={`text-[10px] font-semibold ${
                        isDarkMode ? 'text-slate-500' : 'text-slate-400'
                      }`}>
                        #{card.num}
                      </span>
                      <div className={`flex items-center gap-1 group-hover:translate-x-1 transition-transform font-bold text-xs ${
                        isDarkMode ? 'text-cyan-400' : 'text-cyan-700'
                      }`}>
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* Professional Footer Bar */}
        <footer className={`px-6 py-3.5 border-t flex flex-col sm:flex-row items-center justify-between text-xs font-mono backdrop-blur-md transition-colors ${
          isDarkMode
            ? 'border-cyan-950 bg-[#070c18]/90 text-slate-400'
            : 'border-slate-300 bg-white/95 text-slate-600 shadow-inner'
        }`}>
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-300 dark:text-slate-200">
              {companyInfo.name || 'Pharmacare Software'}
            </span>
            <span>•</span>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-cyan-600 text-white uppercase">v1.0</span>
            <span className="hidden md:inline">• All Rights Reserved</span>
          </div>

          <div className="flex items-center gap-4 mt-2 sm:mt-0">
            {timeStr && dateStr && (
              <span className="text-[11px] font-bold text-cyan-400 bg-cyan-950/60 dark:bg-cyan-950/80 px-2.5 py-0.5 rounded border border-cyan-800/50">
                🕒 {dateStr} {timeStr}
              </span>
            )}
            <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>System Online</span>
            </div>
            <span>|</span>
            <div>User: <strong className="text-cyan-300">{currentUser ? currentUser.fullName : 'Guest'}</strong></div>
          </div>
        </footer>

        {/* Incoming Customer Orders Modal */}
        <IncomingOrdersModal
          isOpen={showOrdersModal}
          onClose={() => setShowOrdersModal(false)}
          isLight={!isDarkMode}
          onConvertToInvoice={(order) => {
            try {
              sessionStorage.setItem('pending_load_order', JSON.stringify(order));
            } catch (e) {}
            onSelectModule('sale-invoice');
            setTimeout(() => {
              window.dispatchEvent(new CustomEvent('load_order_into_invoice', { detail: order }));
            }, 150);
          }}
        />

        {/* Invoice Print Template Selector Modal */}
        {showTemplateModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 font-sans text-xs">
            <div className={`rounded-3xl border-2 max-w-4xl w-full p-6 space-y-5 shadow-2xl my-auto max-h-[90vh] flex flex-col justify-between ${
              isDarkMode ? 'bg-[#0a101d] text-white border-cyan-900/60' : 'bg-white text-slate-900 border-slate-300'
            }`}>
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-cyan-600/20 text-cyan-400 border border-cyan-500/30">
                    <Printer className="w-6 h-6 text-cyan-400" />
                  </div>
                  <div>
                    <h3 className="font-black text-lg uppercase tracking-wide">
                      SELECT PDF SALE INVOICE PRINT TEMPLATE
                    </h3>
                    <p className="text-xs text-slate-400 font-mono">
                      Choose your preferred print style for sale invoices. Invoices will automatically print in this selected format.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowTemplateModal(false)}
                  className="text-slate-400 hover:text-white font-bold text-lg p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* 3 Template Options Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 overflow-y-auto max-h-[60vh] p-1 font-mono">
                {/* Template 1: Modern Enterprise */}
                <div
                  onClick={() => setSelectedTemplate('modern')}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between space-y-3 relative ${
                    selectedTemplate === 'modern'
                      ? 'border-emerald-500 bg-emerald-950/40 ring-2 ring-emerald-500/40 shadow-lg'
                      : isDarkMode
                      ? 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {selectedTemplate === 'modern' && (
                    <span className="absolute top-3 right-3 text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-500 text-white uppercase tracking-wider">
                      ACTIVE
                    </span>
                  )}
                  <div>
                    <div className="text-2xl mb-1">🎨</div>
                    <h4 className="font-black text-sm text-emerald-400">1. Modern Enterprise</h4>
                    <p className="text-[11px] text-slate-400 mt-1 font-sans">
                      Standard green & gold banner header with complete 2-column invoice details card, item breakdown table, and barcode footer.
                    </p>
                  </div>
                  <div className="p-3 bg-white text-black rounded-lg text-[9px] font-sans border border-slate-300 shadow-inner">
                    <div className="bg-[#0a5c43] text-white p-2 rounded flex justify-between font-bold">
                      <span>HUZAIFA BROTHERS</span>
                      <span className="bg-[#c69214] text-slate-900 px-1 rounded text-[8px]">SALE BILL</span>
                    </div>
                    <div className="my-1.5 p-1 bg-emerald-50 text-[8px] rounded border border-emerald-200 text-slate-800">
                      Invoice #: POS-8821 • Customer: Walk-In
                    </div>
                    <div className="border-t border-b py-1 my-1 text-[8px] flex justify-between font-bold text-slate-800">
                      <span>Panadol Extra x 2</span>
                      <span>Rs. 500</span>
                    </div>
                    <div className="text-right font-black text-[10px] text-emerald-700">Total: Rs. 500</div>
                  </div>
                </div>

                {/* Template 2: Compact Thermal Receipt */}
                <div
                  onClick={() => setSelectedTemplate('thermal')}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between space-y-3 relative ${
                    selectedTemplate === 'thermal'
                      ? 'border-cyan-500 bg-cyan-950/40 ring-2 ring-cyan-500/40 shadow-lg'
                      : isDarkMode
                      ? 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {selectedTemplate === 'thermal' && (
                    <span className="absolute top-3 right-3 text-[10px] font-black px-2 py-0.5 rounded-md bg-cyan-500 text-white uppercase tracking-wider">
                      ACTIVE
                    </span>
                  )}
                  <div>
                    <div className="text-2xl mb-1">🧾</div>
                    <h4 className="font-black text-sm text-cyan-400">2. Compact Thermal Receipt</h4>
                    <p className="text-[11px] text-slate-400 mt-1 font-sans">
                      Monospace counter slip layout formatted for 80mm thermal receipt printers with dashed dividers & quick cashier checkout info.
                    </p>
                  </div>
                  <div className="p-3 bg-slate-100 text-slate-900 rounded-lg text-[9px] font-mono border border-slate-300 shadow-inner">
                    <div className="text-center font-bold uppercase text-[9px]">*** HUZAIFA BROTHERS ***</div>
                    <div className="text-center text-[8px] text-slate-500">POS RECEIPT #POS-8821</div>
                    <div className="my-1 border-t border-dashed border-slate-400"></div>
                    <div className="flex justify-between text-[8px]">
                      <span>2x Panadol Extra</span>
                      <span>500.00</span>
                    </div>
                    <div className="my-1 border-t border-dashed border-slate-400"></div>
                    <div className="flex justify-between font-bold text-[9px]">
                      <span>TOTAL DUE:</span>
                      <span>Rs. 500.00</span>
                    </div>
                    <div className="text-center text-[7px] text-slate-500 mt-1">Thank you for visiting!</div>
                  </div>
                </div>

                {/* Template 3: Executive Corporate Tax Invoice */}
                <div
                  onClick={() => setSelectedTemplate('executive')}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between space-y-3 relative ${
                    selectedTemplate === 'executive'
                      ? 'border-indigo-500 bg-indigo-950/40 ring-2 ring-indigo-500/40 shadow-lg'
                      : isDarkMode
                      ? 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {selectedTemplate === 'executive' && (
                    <span className="absolute top-3 right-3 text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-500 text-white uppercase tracking-wider">
                      ACTIVE
                    </span>
                  )}
                  <div>
                    <div className="text-2xl mb-1">💼</div>
                    <h4 className="font-black text-sm text-indigo-400">3. Executive Corporate</h4>
                    <p className="text-[11px] text-slate-400 mt-1 font-sans">
                      Formal corporate tax invoice with two-column Bill To/Ship To grid, tax registration IDs, payment breakdown & signature stamps.
                    </p>
                  </div>
                  <div className="p-3 bg-white text-slate-900 rounded-lg text-[9px] font-sans border border-slate-300 shadow-inner">
                    <div className="border-b-2 border-indigo-900 pb-1 flex justify-between items-center font-bold">
                      <span className="text-indigo-900 text-[10px]">HUZAIFA BROTHERS ERP</span>
                      <span className="text-[8px] bg-indigo-900 text-white px-1 py-0.5 rounded">TAX INVOICE</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 my-1.5 text-[7.5px] bg-slate-50 p-1 border rounded">
                      <div><strong>Billed To:</strong> Walk-In Customer</div>
                      <div><strong>Date:</strong> 03/09/2026</div>
                    </div>
                    <div className="border-t py-1 text-[8px] flex justify-between font-semibold">
                      <span>Panadol Extra 500mg</span>
                      <span>Rs. 500</span>
                    </div>
                    <div className="border-t pt-1 flex justify-between text-[9px] font-black text-indigo-900">
                      <span>NET PAYABLE:</span>
                      <span>Rs. 500.00</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Customizer Tabs & Options Section */}
              <div className="space-y-4 border-t border-slate-800/80 pt-4 font-sans text-xs">
                <h4 className="font-extrabold uppercase tracking-wider text-cyan-400 font-mono flex items-center gap-2">
                  <span>🎨 INVOICE COLORS, LOGO ALIGNMENT & DETAILS TOGGLES</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Left Customization Controls */}
                  <div className="md:col-span-7 space-y-4 font-mono">
                    {/* Primary Header Color Palette */}
                    <div>
                      <label className="block font-bold text-[11px] mb-1.5 text-slate-300">
                        Primary Header Color Accent
                      </label>
                      <div className="flex items-center gap-2 flex-wrap">
                        {[
                          { name: 'Emerald Green', color: '#0a5c43' },
                          { name: 'Royal Blue', color: '#1e3a8a' },
                          { name: 'Slate Dark', color: '#0f172a' },
                          { name: 'Crimson Red', color: '#991b1b' },
                          { name: 'Deep Purple', color: '#581c87' },
                          { name: 'Amber Gold', color: '#b45309' },
                        ].map((c) => (
                          <button
                            key={c.color}
                            type="button"
                            onClick={() => setInvoiceConfig((prev) => ({ ...prev, headerColor: c.color }))}
                            className={`w-7 h-7 rounded-full border-2 transition-all cursor-pointer flex items-center justify-center ${
                              invoiceConfig.headerColor === c.color ? 'border-white scale-110 shadow-lg ring-2 ring-cyan-400' : 'border-transparent opacity-80 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: c.color }}
                            title={c.name}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Logo & Header Alignment */}
                    <div>
                      <label className="block font-bold text-[11px] mb-1.5 text-slate-300">
                        Logo & Shop Name Alignment
                      </label>
                      <div className="flex rounded-xl overflow-hidden border border-slate-700 bg-slate-900/60 p-1 gap-1">
                        <button
                          type="button"
                          onClick={() => setInvoiceConfig((prev) => ({ ...prev, logoAlign: 'left' }))}
                          className={`flex-1 py-1.5 rounded-lg font-bold text-center transition-all cursor-pointer ${
                            invoiceConfig.logoAlign === 'left' ? 'bg-cyan-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          ⬅️ Left Logo
                        </button>
                        <button
                          type="button"
                          onClick={() => setInvoiceConfig((prev) => ({ ...prev, logoAlign: 'center' }))}
                          className={`flex-1 py-1.5 rounded-lg font-bold text-center transition-all cursor-pointer ${
                            invoiceConfig.logoAlign === 'center' ? 'bg-cyan-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          ⬆️ Middle Logo
                        </button>
                        <button
                          type="button"
                          onClick={() => setInvoiceConfig((prev) => ({ ...prev, logoAlign: 'right' }))}
                          className={`flex-1 py-1.5 rounded-lg font-bold text-center transition-all cursor-pointer ${
                            invoiceConfig.logoAlign === 'right' ? 'bg-cyan-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          ➡️ Right Logo
                        </button>
                      </div>
                    </div>

                    {/* Detail Visibility Toggles */}
                    <div>
                      <label className="block font-bold text-[11px] mb-1.5 text-slate-300">
                        Show / Hide Invoice Fields for Customer
                      </label>
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-slate-900/40 border border-slate-800 hover:border-slate-700">
                          <input
                            type="checkbox"
                            checked={invoiceConfig.showBatchExpiry}
                            onChange={(e) => setInvoiceConfig((prev) => ({ ...prev, showBatchExpiry: e.target.checked }))}
                            className="rounded"
                          />
                          <span>Batch No & Expiry Date</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-slate-900/40 border border-slate-800 hover:border-slate-700">
                          <input
                            type="checkbox"
                            checked={invoiceConfig.showGenericName}
                            onChange={(e) => setInvoiceConfig((prev) => ({ ...prev, showGenericName: e.target.checked }))}
                            className="rounded"
                          />
                          <span>Generic Salt Formula</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-slate-900/40 border border-slate-800 hover:border-slate-700">
                          <input
                            type="checkbox"
                            checked={invoiceConfig.showBarcodeFooter}
                            onChange={(e) => setInvoiceConfig((prev) => ({ ...prev, showBarcodeFooter: e.target.checked }))}
                            className="rounded"
                          />
                          <span>Barcode & QR Footer</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-slate-900/40 border border-slate-800 hover:border-slate-700">
                          <input
                            type="checkbox"
                            checked={invoiceConfig.showReturnPolicy}
                            onChange={(e) => setInvoiceConfig((prev) => ({ ...prev, showReturnPolicy: e.target.checked }))}
                            className="rounded"
                          />
                          <span>Return Policy Footer</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Right Real-time Preview Sample Card */}
                  <div className="md:col-span-5 bg-slate-950 p-3 rounded-2xl border border-slate-800 flex flex-col justify-between space-y-2">
                    <span className="text-[10px] font-mono text-slate-400 font-bold uppercase text-center block border-b border-slate-800 pb-1">
                      REAL-TIME PRINT PREVIEW SAMPLE
                    </span>
                    <div className="p-2.5 bg-white text-slate-900 rounded-xl text-[9px] font-sans border border-slate-300 shadow-xl space-y-2">
                      {/* Dynamic Color Banner with Logo Alignment */}
                      <div
                        className={`p-2 rounded-lg text-white flex items-center gap-2 ${
                          invoiceConfig.logoAlign === 'center'
                            ? 'flex-col text-center'
                            : invoiceConfig.logoAlign === 'right'
                            ? 'flex-row-reverse justify-between'
                            : 'flex-row justify-between'
                        }`}
                        style={{ backgroundColor: invoiceConfig.headerColor }}
                      >
                        <div className="w-6 h-6 rounded bg-white text-slate-900 font-black flex items-center justify-center shrink-0 text-[8px]">
                          HB
                        </div>
                        <div className="space-y-0.5">
                          <div className="font-extrabold text-[10px] leading-tight">HUZAIFA BROTHERS</div>
                          <div className="text-[7px] text-amber-300">SUB BRANCH OF ADIL MEDICOSE</div>
                        </div>
                      </div>

                      {/* Item Row Sample */}
                      <div className="border-t border-b py-1 space-y-1 font-mono text-[8px]">
                        <div className="flex justify-between font-bold">
                          <span>PANADOL EXTRA 500MG x 2</span>
                          <span>Rs. 500</span>
                        </div>
                        {invoiceConfig.showGenericName && (
                          <div className="text-[7.5px] text-slate-500 italic">Formula: Paracetamol + Caffeine</div>
                        )}
                        {invoiceConfig.showBatchExpiry && (
                          <div className="text-[7.5px] text-slate-600">Batch: B-9982 • Exp: 12/2028</div>
                        )}
                      </div>

                      {invoiceConfig.showBarcodeFooter && (
                        <div className="text-center font-mono text-[7px] font-bold text-slate-500 pt-0.5 border-t">
                          |||||||||||||||||||||||||||||| #POS-8821
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between border-t pt-4">
                <span className="text-xs font-mono text-slate-400">
                  Template: <strong className="text-cyan-400 uppercase font-extrabold">{selectedTemplate} Layout</strong>
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowTemplateModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      safeStorage.setItem('pos_invoice_template', selectedTemplate);
                      safeStorage.setItem('pos_invoice_custom_config', JSON.stringify(invoiceConfig));
                      window.dispatchEvent(new CustomEvent('invoice_template_changed', {
                        detail: { template: selectedTemplate, config: invoiceConfig }
                      }));
                      setShowTemplateModal(false);
                    }}
                    className="px-6 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black cursor-pointer shadow-lg shadow-cyan-600/30 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>SAVE & SET DEFAULT TEMPLATE</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
