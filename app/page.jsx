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
import LoginScreen from '../components/LoginScreen';
import WelcomeMenu from '../components/WelcomeMenu';
import POSInvoicingSystem from '../components/POSInvoicingSystem';
import ViewInventoryVendors from '../components/ViewInventoryVendors';
import AddProductForm from '../components/AddProductForm';
import InvoiceViewPOSDetails from '../components/InvoiceViewPOSDetails';
import ViewPurchaseBills from '../components/ViewPurchaseBills';
import SalesReportDashboard from '../components/SalesReportDashboard';
import CompanyProfileMaster from '../components/CompanyProfileMaster';
import UserRoleManagement from '../components/UserRoleManagement';
import ProductMasterCatalog from '../components/ProductMasterCatalog';
import InventoryManagementMaster from '../components/InventoryManagementMaster';
import AccountsAgingLedgerMaster from '../components/AccountsAgingLedgerMaster';
import SupplierClaimsManager from '../components/SupplierClaimsManager';
import HRPayrollManager from '../components/HRPayrollManager';
import BarcodeLabelGenerator from '../components/BarcodeLabelGenerator';
import CustomerOrderPortal from '../components/CustomerOrderPortal';
import GlobalOrderNotifier from '../components/GlobalOrderNotifier';
import ErrorBoundary from '../components/ErrorBoundary';
import BusinessSelectorHub from '../components/BusinessSelectorHub';
import ItemSalesSearchWindow from '../components/ItemSalesSearchWindow';
import FixedAssetsValuationMaster from '../components/FixedAssetsValuationMaster';
import AppSidebar from '../components/AppSidebar';
import IncomingOrdersModal from '../components/IncomingOrdersModal';
import WebsiteLanding from '../components/WebsiteLanding';
import { LogOut, Globe, Sparkles, Activity, ChevronLeft, LayoutGrid, Zap } from 'lucide-react';
import apiClient from '../services/apiClient';
import { getActiveBusinessConfig, getActiveBusinessType } from '../utils/businessConfig';

export default function Home() {
  // Check if current URL is the standalone customer order portal
  const [isOrderPortalMode, setIsOrderPortalMode] = useState(false);

  // Main UI Mode: 'website' (Luxury SaaS Landing & Solutions) vs 'app' (Full ERP & POS Terminal)
  const [mainViewMode, setMainViewMode] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('view') === 'website') return 'website';
        if (urlParams.get('view') === 'app') return 'app';
        const savedMode = safeStorage.getItem('pos_view_mode');
        if (savedMode) return savedMode;
        // Default to website showcase if not logged in, or app if logged in
        const user = safeStorage.getItem('pos_current_user');
        return user ? 'app' : 'website';
      } catch (e) {
        return 'website';
      }
    }
    return 'website';
  });

  const [showLoginModal, setShowLoginModal] = useState(false);

  // Current Authenticated User Session State
  const [currentUser, setCurrentUser] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = safeStorage.getItem('pos_current_user');
        return saved ? JSON.parse(saved) : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  // Active Navigation Window State
  const [activeWindow, setActiveWindow] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = safeStorage.getItem('pos_active_window');
        if (saved === 'pos') return 'sale-invoice';
        return saved || 'menu';
      } catch (e) {
        return 'menu';
      }
    }
    return 'menu';
  });

  // Active Business Industry System State (Pharmacy, General Store, Electronics, Garments, Hardware)
  const [activeBusiness, setActiveBusiness] = useState(getActiveBusinessConfig());
  const [showBusinessSelector, setShowBusinessSelector] = useState(false);

  // Theme State
  const [themeMode, setThemeMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return safeStorage.getItem('pos_theme') || 'light';
    }
    return 'light';
  });
  const [showGlobalOrdersModal, setShowGlobalOrdersModal] = useState(false);

  // Currently Editing Purchase Bill Object
  const [editingPurchase, setEditingPurchase] = useState(null);

  // Auto Open Product Master Registration Modal State
  const [autoOpenProductModal, setAutoOpenProductModal] = useState(false);
  const [initialProductData, setInitialProductData] = useState({ name: '', code: '' });
  const [returnWindowAfterAdd, setReturnWindowAfterAdd] = useState('sale-invoice');

  // Initialize client-side state after mounting
  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hash = window.location.hash || '';
      const isPortal =
        searchParams.get('mode') === 'order' ||
        searchParams.get('portal') === 'order' ||
        hash.includes('order-portal') ||
        window.location.pathname === '/order-portal';
      setIsOrderPortalMode(isPortal);
    } catch (e) {}

    try {
      const savedUser = safeStorage.getItem('pos_current_user');
      if (savedUser) setCurrentUser(JSON.parse(savedUser));
    } catch (e) {}

    try {
      const savedWin = safeStorage.getItem('pos_active_window');
      if (savedWin === 'pos') setActiveWindow('sale-invoice');
      else if (savedWin) setActiveWindow(savedWin);
    } catch (e) {}

    try {
      const savedTheme = safeStorage.getItem('pos_theme') || 'light';
      setThemeMode(savedTheme);
      if (savedTheme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {}

    setActiveBusiness(getActiveBusinessConfig());
  }, []);

  // Sync mainViewMode to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      safeStorage.setItem('pos_view_mode', mainViewMode);
    }
  }, [mainViewMode]);

  // Business Type Change Listener
  useEffect(() => {
    const handleBizChange = () => {
      setActiveBusiness(getActiveBusinessConfig());
    };
    window.addEventListener('business_type_changed', handleBizChange);
    window.addEventListener('storage', handleBizChange);
    return () => {
      window.removeEventListener('business_type_changed', handleBizChange);
      window.removeEventListener('storage', handleBizChange);
    };
  }, []);

  const handleOpenProductCatalogModal = (data = {}) => {
    setReturnWindowAfterAdd(activeWindow);
    setInitialProductData(data);
    setAutoOpenProductModal(true);
    setActiveWindow('product-master');
  };

  // Listen for open_active_window, open_product_catalog_modal & market requisition to purchase bill conversion
  useEffect(() => {
    const handleOpenWindow = (e) => {
      if (e.detail) {
        const target = e.detail === 'pos' ? 'sale-invoice' : e.detail;
        setActiveWindow(target);
        setMainViewMode('app');
      }
    };

    const handleCatalogModalEvent = (e) => {
      if (e.detail) {
        setReturnWindowAfterAdd(activeWindow);
        setInitialProductData(e.detail);
        setAutoOpenProductModal(true);
        setActiveWindow('product-master');
        setMainViewMode('app');
      }
    };

    const handleMarketReqToPurchase = (e) => {
      if (e.detail) {
        const reqObj = e.detail;
        const mappedPurchase = {
          isFromMarketRequisition: true,
          requisitionId: reqObj.id,
          reqNo: reqObj.reqNo,
          purchaserName: reqObj.purchaserName,
          vendorName: reqObj.purchaserName ? `Wholesale Market (${reqObj.purchaserName})` : 'Wholesale Market Purchaser',
          notes: reqObj.notes || `Market Purchase Requisition #${reqObj.reqNo} by ${reqObj.purchaserName}`,
          items: (reqObj.items || []).map((it, idx) => {
            const tpRate = Number(it.purchaseRate || it.rate || 0);
            const qtyVal = Number(it.quantity || 1);
            const subtotal = qtyVal * tpRate;
            return {
              productId: it.productId,
              product: { id: it.productId, productCode: it.productCode, name: it.productName },
              code: it.productCode || String(idx + 1),
              name: it.productName || it.name,
              batch: 'B-' + new Date().getFullYear(),
              quantity: qtyVal,
              qty1: qtyVal,
              price: tpRate,
              stp: tpRate,
              costPrice: tpRate,
              netAmount: subtotal,
              net: subtotal.toFixed(2),
              retailPrice: (tpRate * 1.15).toFixed(2),
            };
          }),
        };
        setEditingPurchase(mappedPurchase);
        setActiveWindow('add-product');
        setMainViewMode('app');
      }
    };

    window.addEventListener('open_active_window', handleOpenWindow);
    window.addEventListener('open_product_catalog_modal', handleCatalogModalEvent);
    window.addEventListener('load_market_requisition_to_purchase', handleMarketReqToPurchase);
    return () => {
      window.removeEventListener('open_active_window', handleOpenWindow);
      window.removeEventListener('open_product_catalog_modal', handleCatalogModalEvent);
      window.removeEventListener('load_market_requisition_to_purchase', handleMarketReqToPurchase);
    };
  }, [activeWindow]);

  // Sync activeWindow state to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      safeStorage.setItem('pos_active_window', activeWindow);
    }
  }, [activeWindow]);

  // Handle Login Success Callback
  const handleLoginSuccess = (userObj) => {
    setCurrentUser(userObj);
    safeStorage.setItem('pos_current_user', JSON.stringify(userObj));
    setShowLoginModal(false);
    setMainViewMode('app');
    setActiveWindow('menu');
  };

  // Handle User Logout Callback
  const handleLogout = () => {
    setCurrentUser(null);
    safeStorage.removeItem('pos_current_user');
    setMainViewMode('website');
  };

  // Check module permission helper
  const checkPermissionForWindow = (windowId) => {
    if (!currentUser) return true;
    const r = (currentUser.role || '').toLowerCase();
    if (r === 'admin' || r === 'manager' || r === 'superadmin' || !r) return true;

    const windowModuleMap = {
      'company-master': 'Settings',
      'users-roles': 'Settings',
      'product-master': ['Inventory', 'Purchases'],
      'inventory-master': 'Inventory',
      'sale-invoice': 'Sales',
      'customers-vendors': ['Customers', 'Suppliers'],
      'add-product': 'Purchases',
      'view-invoice': ['Sales', 'Reports'],
      'stock-card': ['Purchases', 'Inventory'],
      'daily-sale': 'Reports',
      'accounts-aging': ['Accounts', 'Reports', 'Customers', 'Suppliers'],
      'supplier-claims': ['Purchases', 'Inventory', 'Suppliers'],
      'hr-payroll': ['Settings', 'Reports', 'Accounting'],
      'barcode-generator': ['Inventory', 'Purchases'],
      'item-search': ['Sales', 'Reports', 'Inventory'],
    };

    const reqModule = windowModuleMap[windowId];
    if (!reqModule) return true;

    const perms = currentUser.permissions || [];
    if (perms.length === 0) return true;

    const modulesToCheck = Array.isArray(reqModule) ? reqModule : [reqModule];

    return modulesToCheck.some((modName) => {
      const p = perms.find((item) => item.module.toLowerCase() === modName.toLowerCase());
      return p ? Boolean(p.canView) : true;
    });
  };

  // REAL-TIME PERMISSIONS SYNC (3.5s interval)
  useEffect(() => {
    if (!currentUser || !currentUser.id) return;

    const fetchLivePermissions = async () => {
      try {
        const liveData = await apiClient.get(`/users/${currentUser.id}/permissions`);
        if (liveData) {
          if (!liveData.isActive) {
            alert('🚨 Account Notice: Your user account has been disabled by Administrator.');
            handleLogout();
            return;
          }

          const updatedUser = {
            ...currentUser,
            role: liveData.role,
            permissions: liveData.permissions,
          };

          setCurrentUser(updatedUser);
          safeStorage.setItem('pos_current_user', JSON.stringify(updatedUser));

          if (activeWindow !== 'menu' && !checkPermissionForWindow(activeWindow)) {
            alert('🔒 Real-Time Security Notice: Access to this module was revoked by Admin.');
            setActiveWindow('menu');
          }
        }
      } catch (err) {}
    };

    const interval = setInterval(fetchLivePermissions, 3500);

    const handleStorageChange = (e) => {
      if (e.key === 'pos_permissions_updated_timestamp') {
        fetchLivePermissions();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [currentUser, activeWindow]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (mainViewMode !== 'app' || !currentUser) return;

      if (e.key === 'Escape') {
        setActiveWindow('menu');
        return;
      }

      if (activeWindow === 'menu' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        if (e.key === '1' && checkPermissionForWindow('sale-invoice')) setActiveWindow('sale-invoice');
        if (e.key === '2' && checkPermissionForWindow('customers-vendors')) setActiveWindow('customers-vendors');
        if (e.key === '3' && checkPermissionForWindow('add-product')) setActiveWindow('add-product');
        if (e.key === '4' && checkPermissionForWindow('view-invoice')) setActiveWindow('view-invoice');
        if (e.key === '5' && checkPermissionForWindow('stock-card')) setActiveWindow('stock-card');
        if (e.key === '6' && checkPermissionForWindow('daily-sale')) setActiveWindow('daily-sale');
        if (e.key === '7') handleLogout();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeWindow, currentUser, mainViewMode]);

  const handleModuleSelect = (moduleId) => {
    if (moduleId === 'exit') {
      handleLogout();
    } else {
      if (checkPermissionForWindow(moduleId)) {
        setActiveWindow(moduleId);
        setMainViewMode('app');
      } else {
        alert('🔒 Access Denied: You do not have permission to view this module.');
      }
    }
  };

  const handleEditPurchase = (purchaseObj) => {
    setEditingPurchase(purchaseObj);
    setActiveWindow('add-product');
    setMainViewMode('app');
  };

  const handleFinishEdit = () => {
    setEditingPurchase(null);
    setActiveWindow('stock-card');
  };

  const handleOpenOrdersInPOS = (order = null) => {
    setActiveWindow('sale-invoice');
    setMainViewMode('app');
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('open_orders_modal', { detail: order }));
    }, 150);
  };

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

  const handleConvertOrderToInvoice = (orderObj) => {
    setShowGlobalOrdersModal(false);
    setActiveWindow('sale-invoice');
    setMainViewMode('app');
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('load_order_to_sale', { detail: orderObj }));
    }, 100);
  };

  const isLight = themeMode === 'light';

  // 1. Standalone Customer / Booker Digital Order Portal
  if (isOrderPortalMode) {
    return (
      <ErrorBoundary onReset={() => window.location.reload()}>
        <CustomerOrderPortal />
      </ErrorBoundary>
    );
  }

  // 2. High-Converting Modern SaaS Website View
  if (mainViewMode === 'website' && !showLoginModal) {
    return (
      <ErrorBoundary onReset={() => window.location.reload()}>
        <WebsiteLanding
          onLaunchApp={() => setMainViewMode('app')}
          onOpenLogin={() => setShowLoginModal(true)}
          onOpenBusinessSelector={() => setShowBusinessSelector(true)}
          currentUser={currentUser}
          onLogout={handleLogout}
        />
        {/* Business Selector Modal */}
        <BusinessSelectorHub isOpen={showBusinessSelector} onClose={() => setShowBusinessSelector(false)} />
      </ErrorBoundary>
    );
  }

  // 3. Login Screen (if clicked sign in or unauthenticated in app mode)
  if (!currentUser || showLoginModal) {
    return (
      <div className="relative">
        <button
          onClick={() => {
            setShowLoginModal(false);
            setMainViewMode('website');
          }}
          className="fixed top-6 left-6 z-50 px-4 py-2 rounded-xl bg-slate-900/80 backdrop-blur-md border border-slate-700 text-white text-xs font-semibold hover:bg-slate-800 transition-colors flex items-center gap-2 cursor-pointer shadow-xl"
        >
          <Globe className="w-4 h-4 text-cyan-400" />
          <span>‹ Back to Website</span>
        </button>
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      </div>
    );
  }

  // 4. Authenticated POS & ERP Terminal Workspace
  const renderActiveWindowHeader = (title) => (
    <div
      className={`px-4 sm:px-6 py-2 border-b flex items-center justify-between shadow-xs sticky top-0 z-40 text-xs font-poppins select-none transition-colors ${
        isLight
          ? 'bg-white/90 border-slate-200/80 text-slate-900 backdrop-blur-xl'
          : 'bg-[#0b0f20]/90 border-slate-800/80 text-slate-100 backdrop-blur-xl'
      }`}
    >
      <div className="flex items-center gap-3">
        <button
          onClick={() => setActiveWindow('menu')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
            isLight
              ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 shadow-xs'
              : 'bg-indigo-950/60 hover:bg-indigo-900/60 text-indigo-300 border-indigo-800/60 shadow-xs'
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Menu</span> <span className="opacity-60 text-[10px]">(Esc)</span>
        </button>
        <span className={`font-bold tracking-tight text-sm ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
          {title}
        </span>
      </div>

      <div className="flex items-center gap-3">
        {/* Toggle Back to Website View */}
        <button
          onClick={() => setMainViewMode('website')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
          title="Switch to Website Overview"
        >
          <Globe className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Website Portal</span>
        </button>

        {/* Business Industry Selector */}
        <button
          type="button"
          onClick={() => setShowBusinessSelector(true)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
            isLight
              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
              : 'bg-amber-950/60 hover:bg-amber-900/60 text-amber-300 border-amber-800/80'
          }`}
          title="Switch Business Industry / ERP System Mode"
        >
          <span>{activeBusiness.emoji || '🏬'}</span>
          <span>{activeBusiness.shortName || 'Multi-Business ERP'}</span>
          <span className="text-[10px] opacity-75 font-normal">(Switch)</span>
        </button>

        {currentUser && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-indigo-600 dark:text-indigo-400">{currentUser.fullName}</span>
            <span
              className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${
                isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-slate-900 border-slate-700 text-indigo-300'
              }`}
            >
              {currentUser.role}
            </span>
            <button
              onClick={handleLogout}
              className="px-2.5 py-1 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-semibold border border-rose-500/30 cursor-pointer flex items-center gap-1 text-xs"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <ErrorBoundary onReset={() => setActiveWindow('menu')}>
      <div
        className={`min-h-screen font-poppins selection:bg-indigo-500 selection:text-white flex flex-col transition-colors duration-300 relative ${
          isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'
        }`}
      >
        {/* Global Live Customer Order Alert Banner & Audio Chime */}
        <GlobalOrderNotifier onOpenOrdersInPOS={handleOpenOrdersInPOS} isLight={isLight} />

        {/* Premium Floating Island Navigation Sidebar */}
        <AppSidebar
          activeWindow={activeWindow}
          onSelectWindow={handleModuleSelect}
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenBusinessSelector={() => setShowBusinessSelector(true)}
          onOpenOrders={() => setShowGlobalOrdersModal(true)}
          isLight={isLight}
          themeMode={themeMode}
          onToggleTheme={toggleTheme}
        />

        {/* Main Application Content Area with Floating Sidebar Offset */}
        <div className="flex-1 flex flex-col min-w-0 pl-[90px] transition-all duration-300">
          {/* 1. WELCOME MENU DASHBOARD HUB */}
          {activeWindow === 'menu' && (
            <WelcomeMenu
              onSelectModule={handleModuleSelect}
              currentUser={currentUser}
              onLogout={handleLogout}
              onOpenBusinessSelector={() => setShowBusinessSelector(true)}
              onOpenOrders={() => handleOpenOrdersInPOS()}
            />
          )}

          {/* PHASE 1: MASTER SETUP - COMPANY PROFILE */}
          {activeWindow === 'company-master' && checkPermissionForWindow('company-master') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader('Company Profile, Currency & Multi-Branch Master')}
              <div className="flex-1">
                <CompanyProfileMaster />
              </div>
            </div>
          )}

          {/* PHASE 1: MASTER SETUP - USER MANAGEMENT & ROLE PERMISSIONS */}
          {activeWindow === 'users-roles' && checkPermissionForWindow('users-roles') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader('User Accounts, Roles & Granular Permissions')}
              <div className="flex-1">
                <UserRoleManagement />
              </div>
            </div>
          )}

          {/* PHASE 2: PRODUCT MANAGEMENT - MASTER CATALOG */}
          {activeWindow === 'product-master' && checkPermissionForWindow('product-master') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader(activeBusiness.fieldLabels?.itemMasterTitle || 'Product Master Catalog')}
              <div className="flex-1">
                <ProductMasterCatalog
                  autoOpenModal={autoOpenProductModal}
                  initialName={initialProductData?.name}
                  initialCode={initialProductData?.code}
                  onFinishAddProduct={() => {
                    setAutoOpenProductModal(false);
                    setActiveWindow(returnWindowAfterAdd || 'sale-invoice');
                  }}
                />
              </div>
            </div>
          )}

          {/* PHASE 3: INVENTORY CONTROL, STOCK ALERTS & ADJUSTMENTS */}
          {activeWindow === 'inventory-master' && checkPermissionForWindow('inventory-master') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader(`${activeBusiness.name} Inventory, Expiry Engine & Demand Hub`)}
              <div className="flex-1">
                <InventoryManagementMaster themeMode={themeMode} isLight={isLight} onSelectModule={(m) => setActiveWindow(m)} />
              </div>
            </div>
          )}

          {/* WINDOW 1: SALE INVOICE */}
          {(activeWindow === 'sale-invoice' || activeWindow === 'pos') && checkPermissionForWindow('sale-invoice') && (
            <div className={`h-screen flex flex-col overflow-hidden ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader(`${activeBusiness.shortName} Sale Invoice & Fast POS Checkout`)}
              <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <POSInvoicingSystem
                  onNavigateMenu={() => setActiveWindow('menu')}
                  onNavigateWindow={(winId) => setActiveWindow(winId)}
                  onOpenProductCatalogModal={handleOpenProductCatalogModal}
                  currentUser={currentUser}
                />
              </div>
            </div>
          )}

          {/* WINDOW 2: ADD CUSTOMER & VENDOR */}
          {activeWindow === 'customers-vendors' && checkPermissionForWindow('customers-vendors') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader('Customer & Vendor Directories')}
              <div className="flex-1">
                <ViewInventoryVendors />
              </div>
            </div>
          )}

          {/* WINDOW 3: PURCHASE BILL & STOCK RECEIVING ENGINE */}
          {activeWindow === 'add-product' && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader(`${activeBusiness.shortName} Purchase Bill & Inventory Entry Engine`)}
              <div className="flex-1">
                {checkPermissionForWindow('add-product') ? (
                  <AddProductForm
                    editingPurchase={editingPurchase}
                    onFinishEdit={handleFinishEdit}
                    onNavigateWindow={(winId) => setActiveWindow(winId)}
                    onOpenProductCatalogModal={handleOpenProductCatalogModal}
                    activeBusiness={activeBusiness}
                  />
                ) : (
                  <div className="p-12 text-center space-y-4 font-poppins">
                    <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-500 mx-auto text-2xl">
                      🔒
                    </div>
                    <h2 className="text-xl font-bold text-rose-500 uppercase tracking-wide">ACCESS RESTRICTED</h2>
                    <p className="text-sm text-slate-400 max-w-md mx-auto">
                      You do not have permission to view or manage Purchase Bills. Please contact your system Administrator.
                    </p>
                    <button
                      onClick={() => setActiveWindow('menu')}
                      className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition-colors cursor-pointer"
                    >
                      ‹ Back to Dashboard
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WINDOW 4: VIEW INVOICE */}
          {activeWindow === 'view-invoice' && checkPermissionForWindow('view-invoice') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader('Sales Invoices & Returns Register')}
              <div className="flex-1">
                <InvoiceViewPOSDetails themeMode={themeMode} isLight={isLight} activeBusiness={activeBusiness} />
              </div>
            </div>
          )}

          {/* WINDOW 5: VIEW PURCHASE BILLS & LEDGER */}
          {activeWindow === 'stock-card' && checkPermissionForWindow('stock-card') && (
            <div className={`flex-1 flex flex-col overflow-hidden h-full ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader(`Purchase Bills View & Stock Card (${activeBusiness.shortName})`)}
              <div className="flex-1 min-h-0 flex flex-col p-2 overflow-hidden">
                <ViewPurchaseBills onEditPurchase={handleEditPurchase} />
              </div>
            </div>
          )}

          {/* WINDOW 6: DAILY SALE DASHBOARD */}
          {activeWindow === 'daily-sale' && checkPermissionForWindow('daily-sale') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader(`Sales Analytics & Profitability Dashboard (${activeBusiness.shortName})`)}
              <div className="flex-1 p-4">
                <SalesReportDashboard themeMode={themeMode} isLight={isLight} />
              </div>
            </div>
          )}

          {/* PHASE 9: FINANCIAL ACCOUNTS & AGING LEDGER */}
          {activeWindow === 'accounts-aging' && checkPermissionForWindow('accounts-aging') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader('Financial Accounts, Vouchers & Customer/Supplier Aging Ledgers')}
              <div className="flex-1">
                <AccountsAgingLedgerMaster themeMode={themeMode} isLight={isLight} />
              </div>
            </div>
          )}

          {/* PHASE 10: SUPPLIER CLAIMS & RETURNS MANAGER */}
          {activeWindow === 'supplier-claims' && checkPermissionForWindow('supplier-claims') && (
            <div className={`flex-1 flex flex-col overflow-hidden h-full ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader(
                activeBusiness.id === 'pharmacy' ? 'Supplier Claims & Expired Return Manager' : 'Supplier Claims & Vendor Return Manager'
              )}
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-2">
                <SupplierClaimsManager themeMode={themeMode} isLight={isLight} />
              </div>
            </div>
          )}

          {/* PHASE 12: HR & PAYROLL MANAGEMENT MODULE */}
          {activeWindow === 'hr-payroll' && checkPermissionForWindow('hr-payroll') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader('HR & Payroll Management Engine & Store Owner Profit')}
              <div className="flex-1">
                <HRPayrollManager themeMode={themeMode} isLight={isLight} />
              </div>
            </div>
          )}

          {/* PHASE 15: BARCODE & QR CODE PRICING STICKER GENERATOR */}
          {activeWindow === 'barcode-generator' && checkPermissionForWindow('barcode-generator') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader('Barcode & QR Code Pricing Sticker Generator')}
              <div className="flex-1">
                <BarcodeLabelGenerator themeMode={themeMode} isLight={isLight} />
              </div>
            </div>
          )}

          {/* PHASE 16: ITEM SALES SEARCH & PURCHASE HISTORY WINDOW */}
          {activeWindow === 'item-search' && checkPermissionForWindow('item-search') && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader('Item Sales Search & Customer History')}
              <div className="flex-1">
                <ItemSalesSearchWindow themeMode={themeMode} isLight={isLight} />
              </div>
            </div>
          )}

          {/* PHASE 13: STORE FIXED ASSETS & BUSINESS NET WORTH VALUATION */}
          {activeWindow === 'fixed-assets' && (
            <div className={`flex-1 flex flex-col overflow-y-auto ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#060813] text-slate-100'}`}>
              {renderActiveWindowHeader('Store Fixed Assets Register & Net Worth Engine')}
              <div className="flex-1">
                <FixedAssetsValuationMaster themeMode={themeMode} isLight={isLight} />
              </div>
            </div>
          )}

          {/* FALLBACK SAFEGUARD */}
          {activeWindow !== 'menu' &&
            ![
              'sale-invoice',
              'pos',
              'customers-vendors',
              'add-product',
              'view-invoice',
              'stock-card',
              'daily-sale',
              'company-master',
              'users-roles',
              'product-master',
              'inventory-master',
              'accounts-aging',
              'supplier-claims',
              'hr-payroll',
              'barcode-generator',
              'item-search',
              'fixed-assets',
            ].includes(activeWindow) && (
              <WelcomeMenu
                onSelectModule={handleModuleSelect}
                currentUser={currentUser}
                onLogout={handleLogout}
                onOpenBusinessSelector={() => setShowBusinessSelector(true)}
                onOpenOrders={() => handleOpenOrdersInPOS()}
              />
            )}

          {/* MULTI-BUSINESS ERP SELECTION HUB MODAL */}
          <BusinessSelectorHub isOpen={showBusinessSelector} onClose={() => setShowBusinessSelector(false)} />
        </div>

        {/* GLOBAL INCOMING ORDERS MODAL */}
        <IncomingOrdersModal
          isOpen={showGlobalOrdersModal}
          onClose={() => setShowGlobalOrdersModal(false)}
          onConvertToInvoice={handleConvertOrderToInvoice}
          isLight={isLight}
        />
      </div>
    </ErrorBoundary>
  );
}
