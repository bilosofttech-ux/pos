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


import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard,
  Receipt,
  Package,
  AlertTriangle,
  Search,
  Users,
  BarChart3,
  Calendar,
  Landmark,
  RotateCcw,
  Barcode,
  Building2,
  Shield,
  ShoppingBag,
  LogOut,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Pin,
  PinOff,
  Sun,
  Moon,
  TrendingUp,
  FolderTree,
  Coins,
  Store,
  Layers,
  FileText,
  Lock,
  Boxes,
  Briefcase,
  HelpCircle,
  Clock
} from 'lucide-react';
import { getActiveBusinessConfig } from '../utils/businessConfig';
import apiClient from '../services/apiClient';

export default function AppSidebar({
  activeWindow,
  onSelectWindow,
  currentUser,
  onLogout,
  onOpenBusinessSelector,
  onOpenOrders,
  isLight,
  themeMode,
  onToggleTheme,
  isOpen = false,
  onClose,
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(() => {
    return safeStorage.getItem('pos_sidebar_pinned') === 'true';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [openGroups, setOpenGroups] = useState({
    quick: true,
    sales: true,
    inventory: true,
    purchases: true,
    accounts: true,
    reports: true,
    admin: true,
  });

  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [companyInfo, setCompanyInfo] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_company_info');
      return saved ? JSON.parse(saved) : { name: 'Pharmacare ERP', tagline: 'Enterprise POS', logoUrl: '' };
    } catch {
      return { name: 'Pharmacare ERP', tagline: 'Enterprise POS', logoUrl: '' };
    }
  });

  const bizConfig = useMemo(() => getActiveBusinessConfig(), [activeWindow]);
  const leaveTimeoutRef = useRef(null);

  // Fetch pending orders count
  const fetchOrdersCount = async () => {
    try {
      const res = await apiClient.get('/orders/pending-count');
      if (res && typeof res.count === 'number') {
        setPendingOrdersCount(res.count);
      }
    } catch (e) {
      // quiet fail
    }
  };

  // Fetch active user's company profile from API whenever currentUser changes
  useEffect(() => {
    let isCancelled = false;
    const fetchCompanyProfile = async () => {
      try {
        const comp = await apiClient.get('/company');
        if (!isCancelled && comp && comp.name) {
          setCompanyInfo(comp);
          safeStorage.setItem('pos_company_info', JSON.stringify(comp));
        }
      } catch (err) {
        // quiet fail
      }
    };
    fetchCompanyProfile();
    return () => { isCancelled = true; };
  }, [currentUser?.id]);

  useEffect(() => {
    fetchOrdersCount();
    const interval = setInterval(fetchOrdersCount, 4000);
    const handleRefresh = () => fetchOrdersCount();
    window.addEventListener('refresh_pending_orders', handleRefresh);
    window.addEventListener('new_booking_order', handleRefresh);

    const handleCompanyUpdate = () => {
      try {
        const saved = safeStorage.getItem('pos_company_info');
        if (saved) setCompanyInfo(JSON.parse(saved));
      } catch (e) {}
    };

    const handleUserLogout = () => {
      setCompanyInfo({ name: 'Pharmacare ERP', tagline: 'Enterprise POS', logoUrl: '' });
    };

    window.addEventListener('company_profile_updated', handleCompanyUpdate);
    window.addEventListener('pos_user_logged_in', handleCompanyUpdate);
    window.addEventListener('pos_user_logged_out', handleUserLogout);
    window.addEventListener('storage', handleCompanyUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener('refresh_pending_orders', handleRefresh);
      window.removeEventListener('new_booking_order', handleRefresh);
      window.removeEventListener('company_profile_updated', handleCompanyUpdate);
      window.removeEventListener('pos_user_logged_in', handleCompanyUpdate);
      window.removeEventListener('pos_user_logged_out', handleUserLogout);
      window.removeEventListener('storage', handleCompanyUpdate);
    };
  }, []);

  const togglePin = () => {
    setIsPinned((prev) => {
      const next = !prev;
      safeStorage.setItem('pos_sidebar_pinned', String(next));
      return next;
    });
  };

  const handleMouseEnter = () => {
    if (leaveTimeoutRef.current) {
      clearTimeout(leaveTimeoutRef.current);
      leaveTimeoutRef.current = null;
    }
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    leaveTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 120);
  };

  const isExpanded = true;

  // Toggle group accordion
  const toggleGroup = (groupId) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  // Check if current user has view permission for a specific module & package tier
  const hasModuleAccess = (reqModule, itemId = null) => {
    if (!currentUser) return true;
    const pkgAllowed = currentUser.packagePolicy?.allowedWindows;
    if (currentUser.isLicensed && Array.isArray(pkgAllowed) && itemId && !pkgAllowed.includes(itemId)) {
      return false;
    }
    const r = (currentUser.role || '').toLowerCase();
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

  // Sidebar navigation structure grouped logically
  const navigationGroups = [
    {
      id: 'quick',
      label: 'Main Hub',
      icon: LayoutDashboard,
      items: [
        {
          id: 'menu',
          title: 'Dashboard Menu',
          icon: LayoutDashboard,
          shortcut: 'Esc',
          badge: 'Hub',
          reqModule: null,
        },
        {
          id: 'sale-invoice',
          title: 'New Sale / POS Bill',
          icon: Receipt,
          shortcut: '1',
          badge: 'F1',
          badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          reqModule: 'Sales',
        },
      ],
    },
    {
      id: 'sales',
      label: 'Sales & Orders',
      icon: ShoppingBag,
      items: [
        {
          id: 'sale-invoice',
          title: 'Sale Invoice & POS',
          icon: Receipt,
          shortcut: '1',
          reqModule: 'Sales',
        },
        {
          id: 'view-invoice',
          title: 'Sale History & Past Bills',
          icon: Search,
          shortcut: '4',
          reqModule: ['Sales', 'Reports'],
        },
        {
          id: 'item-search',
          title: 'Item Sales Search',
          icon: FileText,
          badge: 'Search',
          reqModule: ['Sales', 'Reports', 'Inventory'],
        },
        {
          id: 'orders-modal-trigger',
          title: 'Online Orders',
          icon: ShoppingBag,
          badge: pendingOrdersCount > 0 ? `${pendingOrdersCount} New` : null,
          badgeColor: pendingOrdersCount > 0 ? 'bg-rose-500 text-white animate-pulse' : null,
          isAction: true,
          action: () => onOpenOrders && onOpenOrders(),
          reqModule: null,
        },
      ],
    },
    {
      id: 'inventory',
      label: 'Inventory & Items',
      icon: Boxes,
      items: [
        {
          id: 'product-master',
          title: `${bizConfig.fieldLabels?.itemName || 'Medicine'} Catalog`,
          icon: Package,
          shortcut: '3',
          reqModule: ['Inventory', 'Purchases'],
        },
        {
          id: 'inventory-master',
          title: 'Stock Balance & Alerts',
          icon: AlertTriangle,
          shortcut: '4',
          reqModule: 'Inventory',
        },
        {
          id: 'barcode-generator',
          title: 'Barcode & Sticker Print',
          icon: Barcode,
          badge: 'Label',
          reqModule: ['Inventory', 'Purchases'],
        },
      ],
    },
    {
      id: 'purchases',
      label: 'Purchases & Stock In',
      icon: Package,
      items: [
        {
          id: 'add-product',
          title: 'Purchase Bill / Stock In',
          icon: Package,
          shortcut: '3',
          reqModule: 'Purchases',
        },
        {
          id: 'stock-card',
          title: 'Purchase Bills Record',
          icon: BarChart3,
          shortcut: '5',
          reqModule: ['Purchases', 'Inventory'],
        },
        {
          id: 'supplier-claims',
          title: 'Expired Returns & Claims',
          icon: RotateCcw,
          reqModule: ['Purchases', 'Inventory', 'Suppliers'],
        },
      ],
    },
    {
      id: 'accounts',
      label: 'Khata & Ledgers',
      icon: Landmark,
      items: [
        {
          id: 'customers-vendors',
          title: 'Customers & Suppliers',
          icon: Store,
          shortcut: '2',
          reqModule: ['Customers', 'Suppliers'],
        },
        {
          id: 'accounts-aging',
          title: 'Khata & Aging Ledgers',
          icon: Landmark,
          badge: 'Ledger',
          reqModule: 'Accounts',
        },
        {
          id: 'fixed-assets',
          title: 'Fixed Assets & Valuation',
          icon: Building2,
          badge: 'Assets',
          reqModule: ['Accounts', 'Reports', 'Settings'],
        },
      ],
    },
    {
      id: 'reports',
      label: 'Analytics & Staff',
      icon: TrendingUp,
      items: [
        {
          id: 'daily-sale',
          title: 'Daily Sales & Profit Report',
          icon: Calendar,
          shortcut: '6',
          reqModule: 'Reports',
        },
        {
          id: 'hr-payroll',
          title: 'Staff Salaries & Attendance',
          icon: Users,
          badge: 'HR',
          reqModule: ['Settings', 'Reports', 'Accounting'],
        },
      ],
    },
    {
      id: 'admin',
      label: 'Settings & Admin',
      icon: Shield,
      items: [
        {
          id: 'company-master',
          title: 'Store Profile & Settings',
          icon: Building2,
          reqModule: 'Settings',
        },
        {
          id: 'users-roles',
          title: 'User Accounts & Roles',
          icon: Shield,
          badge: 'Security',
          reqModule: 'Settings',
        },
      ],
    },
  ];

  // Filter items based on query & permissions
  const filteredGroups = useMemo(() => {
    return navigationGroups
      .map((grp) => {
        const permittedItems = grp.items.filter((item) => hasModuleAccess(item.reqModule, item.id));
        if (!searchQuery.trim()) {
          return {
            ...grp,
            items: permittedItems,
          };
        }
        const q = searchQuery.toLowerCase();
        const matchedItems = permittedItems.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            (item.badge && item.badge.toLowerCase().includes(q)) ||
            (item.shortcut && item.shortcut.toLowerCase().includes(q))
        );
        return {
          ...grp,
          items: matchedItems,
        };
      })
      .filter((grp) => grp.items.length > 0);
  }, [navigationGroups, searchQuery, currentUser]);

  const handleItemClick = (item) => {
    if (item.isAction && item.action) {
      item.action();
      if (onClose) onClose();
      return;
    }
    if (item.id === 'exit') {
      onLogout();
      if (onClose) onClose();
      return;
    }
    onSelectWindow(item.id);
    if (onClose) onClose();
  };

  return (
    <>
      {/* Sidebar only appears when opened via the top three-dots button */}
      {isOpen && (
        <div
          onClick={() => onClose && onClose()}
          className="fixed inset-0 bg-black/45 backdrop-blur-[2px] z-[90] transition-opacity duration-300"
        />
      )}

      {/* Main Glassmorphic Sidebar Rail */}
      <aside
        className={`fixed top-0 left-0 bottom-0 z-[100] flex flex-col w-72 shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] select-none border-r ${
          isOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        } ${
          isLight
            ? 'bg-white/95 border-slate-200/90 text-slate-800 shadow-slate-300/40 backdrop-blur-xl'
            : 'bg-[#080d1a]/95 border-cyan-950/60 text-slate-200 shadow-[0_0_35px_rgba(0,0,0,0.8)] backdrop-blur-2xl'
        }`}
      >
        {/* 1. Header: Brand Logo & Title & Pin Toggle */}
        <div
          className={`h-16 shrink-0 flex items-center px-3 border-b transition-colors ${
            isLight ? 'border-slate-200 bg-slate-50/70' : 'border-cyan-950/70 bg-[#060a14]/60'
          } ${isExpanded ? 'justify-between' : 'justify-center'}`}
        >
          {/* Brand Icon & Name */}
          <div
            onClick={() => onSelectWindow('menu')}
            className="flex items-center gap-3 cursor-pointer overflow-hidden min-w-0"
            title="Go to Dashboard Menu"
          >
            {companyInfo.logoUrl ? (
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-cyan-500/40 shadow-md shadow-cyan-500/20 bg-slate-900 flex items-center justify-center shrink-0">
                <img
                  src={companyInfo.logoUrl}
                  alt={companyInfo.name || 'Logo'}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 via-teal-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-cyan-500/25 shrink-0 text-white font-black">
                <Building2 className="w-5 h-5" />
              </div>
            )}

            {isExpanded && (
              <div className="flex flex-col min-w-0 leading-tight">
                <span className={`font-black text-xs tracking-wide truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {companyInfo.name || 'Pharmacare ERP'}
                </span>
                <span className="text-[10px] font-mono text-cyan-500 font-bold flex items-center gap-1">
                  <span>{bizConfig.shortName || 'POS System'}</span>
                  <span className="text-[9px] px-1 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">v1.0</span>
                </span>
              </div>
            )}
          </div>

          {/* Close Drawer Button */}
          {isExpanded && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onClose && onClose()}
                className={`px-2 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                  isLight
                    ? 'hover:bg-slate-200 text-slate-600 border-slate-300'
                    : 'hover:bg-slate-800 text-slate-300 border-slate-700'
                }`}
                title="Close Sidebar"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        {/* 2. Quick Search Filter (Expanded only) */}
        {isExpanded && (
          <div className="p-3 pb-1 shrink-0">
            <div className="relative flex items-center">
              <Search className={`w-3.5 h-3.5 absolute left-3 ${isLight ? 'text-slate-400' : 'text-slate-400'}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tabs / modules..."
                className={`w-full pl-8 pr-7 py-1.5 rounded-xl border text-[11px] font-mono transition-all focus:outline-none focus:ring-2 ${
                  isLight
                    ? 'bg-slate-100/90 border-slate-200 text-slate-800 placeholder-slate-400 focus:ring-cyan-500/30 focus:border-cyan-500'
                    : 'bg-[#0d1424] border-cyan-950/80 text-slate-200 placeholder-slate-500 focus:ring-cyan-500/30 focus:border-cyan-500'
                }`}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 text-xs text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        )}

        {/* 3. Navigation Links List (Custom scrollable area) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-2 space-y-3 custom-scrollbar">
          {filteredGroups.map((group) => {
            const isGroupOpen = openGroups[group.id] ?? true;
            const GroupIcon = group.icon;

            return (
              <div key={group.id} className="space-y-1">
                {/* Group Header (Dropdown Accordion) */}
                {isExpanded ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg transition-colors cursor-pointer ${
                      isLight
                        ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                        : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-900/50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <GroupIcon className="w-3 h-3 text-cyan-500" />
                      <span>{group.label}</span>
                    </span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform duration-200 ${
                        isGroupOpen ? 'rotate-0' : '-rotate-90 opacity-60'
                      }`}
                    />
                  </button>
                ) : (
                  <div className="h-px bg-slate-800/40 my-1 mx-2" />
                )}

                {/* Group Items */}
                {(isExpanded ? isGroupOpen : true) && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const ItemIcon = item.icon;
                      const isActive = activeWindow === item.id;

                      return (
                        <div key={item.id} className="relative group/tooltip">
                          <button
                            type="button"
                            onClick={() => handleItemClick(item)}
                            className={`w-full flex items-center rounded-xl font-medium transition-all duration-150 cursor-pointer ${
                              isExpanded ? 'px-2.5 py-2 text-xs gap-3' : 'p-2.5 justify-center'
                            } ${
                              isActive
                                ? isLight
                                  ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/25 font-bold'
                                  : 'bg-gradient-to-r from-cyan-600 to-teal-500 text-white shadow-lg shadow-cyan-500/25 font-bold'
                                : isLight
                                ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                : 'text-slate-400 hover:bg-[#101b33] hover:text-cyan-300'
                            }`}
                          >
                            {/* Icon with active pulse indicator */}
                            <div className="relative shrink-0 flex items-center justify-center">
                              <ItemIcon
                                className={`transition-transform group-hover/tooltip:scale-110 ${
                                  isExpanded ? 'w-4 h-4' : 'w-5 h-5'
                                } ${
                                  isActive
                                    ? 'text-white'
                                    : isLight
                                    ? 'text-slate-600 group-hover/tooltip:text-cyan-700'
                                    : 'text-slate-400 group-hover/tooltip:text-cyan-300'
                                }`}
                              />

                              {/* Tiny active luminous dot when collapsed */}
                              {!isExpanded && isActive && (
                                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee] ring-2 ring-[#080d1a]" />
                              )}

                              {/* Unread Orders notification bubble */}
                              {!isExpanded && item.id === 'orders-modal-trigger' && pendingOrdersCount > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 px-1 min-w-[14px] h-[14px] text-[8px] font-black rounded-full bg-rose-500 text-white flex items-center justify-center animate-bounce shadow-md">
                                  {pendingOrdersCount}
                                </span>
                              )}
                            </div>

                            {/* Label & Details (Expanded Only) */}
                            {isExpanded && (
                              <div className="flex-1 flex items-center justify-between min-w-0">
                                <span className="truncate text-left font-sans">{item.title}</span>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  {item.badge && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold tracking-tight uppercase ${
                                        item.badgeColor ||
                                        (isActive
                                          ? 'bg-white/20 text-white'
                                          : isLight
                                          ? 'bg-slate-200 text-slate-700'
                                          : 'bg-slate-800 text-cyan-300 border border-cyan-900/60')
                                      }`}
                                    >
                                      {item.badge}
                                    </span>
                                  )}

                                  {item.shortcut && (
                                    <span
                                      className={`text-[9px] font-mono px-1 py-0.5 rounded opacity-60 ${
                                        isActive ? 'text-white' : isLight ? 'text-slate-500' : 'text-slate-400'
                                      }`}
                                    >
                                      {item.shortcut}
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </button>

                          {/* Hover Tooltip when sidebar is collapsed */}
                          {!isExpanded && (
                            <div className="fixed left-[76px] ml-1 px-3 py-1.5 rounded-xl text-xs font-medium font-sans whitespace-nowrap pointer-events-none opacity-0 group-hover/tooltip:opacity-100 transition-all duration-150 z-[100] shadow-xl border translate-x-1 group-hover/tooltip:translate-x-0 bg-slate-900 text-white border-cyan-500/40">
                              <div className="flex items-center gap-2">
                                <span className="font-bold">{item.title}</span>
                                {item.shortcut && (
                                  <span className="text-[10px] font-mono px-1 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                                    {item.shortcut}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 4. Footer: User Profile, Business Switcher, Theme & Logout */}
        <div
          className={`p-2 border-t shrink-0 space-y-1.5 transition-colors ${
            isLight ? 'border-slate-200 bg-slate-50/80' : 'border-cyan-950/70 bg-[#060a14]/90'
          }`}
        >
          {/* Business Switcher Pill */}
          {isExpanded ? (
            <button
              type="button"
              onClick={onOpenBusinessSelector}
              className={`w-full px-2.5 py-1.5 rounded-xl border flex items-center justify-between text-xs font-mono transition-all cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
                  : 'bg-[#0d1424] hover:bg-[#121c33] text-cyan-300 border-cyan-950'
              }`}
              title="Switch Business Industry"
            >
              <div className="flex items-center gap-2 truncate">
                <span className="text-sm">{bizConfig.emoji || '🏬'}</span>
                <span className="truncate font-bold text-[11px]">{bizConfig.name}</span>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 font-bold border border-cyan-500/20">
                Switch
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenBusinessSelector}
              className={`w-full p-2 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                isLight ? 'hover:bg-slate-200 text-slate-700' : 'hover:bg-slate-800 text-cyan-400'
              }`}
              title={`Switch Industry (Active: ${bizConfig.name})`}
            >
              <span className="text-base">{bizConfig.emoji || '🏬'}</span>
            </button>
          )}

          {/* User Account & Actions Bar */}
          {currentUser && (
            <div
              className={`rounded-xl flex items-center transition-all ${
                isExpanded
                  ? `p-2 justify-between border ${
                      isLight ? 'bg-white border-slate-200' : 'bg-[#0b1220] border-cyan-950/60'
                    }`
                  : 'justify-center p-1'
              }`}
            >
              {/* User Avatar */}
              <div
                onClick={() => onSelectWindow('users-roles')}
                className="flex items-center gap-2 cursor-pointer min-w-0"
                title="Manage User Roles & Passwords"
              >
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-600 to-teal-500 text-white font-black flex items-center justify-center text-xs shadow-md shrink-0">
                  {currentUser.fullName ? currentUser.fullName.charAt(0).toUpperCase() : 'U'}
                </div>

                {isExpanded && (
                  <div className="flex flex-col min-w-0 leading-tight">
                    <span className="font-extrabold text-[11px] text-cyan-400 truncate">
                      {currentUser.fullName}
                    </span>
                    <span className="text-[9px] font-mono text-slate-400 truncate">
                      {currentUser.role}{currentUser.isLicensed && currentUser.packagePolicy?.name ? ` • ${currentUser.packagePolicy.code}` : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* Action Buttons: Theme Toggle & Logout */}
              {isExpanded && (
                <div className="flex items-center gap-1">
                  {onToggleTheme && (
                    <button
                      type="button"
                      onClick={onToggleTheme}
                      className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                        isLight
                          ? 'hover:bg-slate-100 text-slate-600 border-slate-200'
                          : 'hover:bg-slate-800 text-amber-400 border-slate-800'
                      }`}
                      title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                    >
                      {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onLogout}
                    className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-all cursor-pointer"
                    title="Sign Out Current User"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
