'use client';

const safeStorage = {
  getItem: (key) => {
    if (typeof window === 'undefined') return null;
    try {
      if (key === 'pos_current_user') {
        return sessionStorage.getItem(key);
      }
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
import ChangePasswordModal from '../components/ChangePasswordModal';
import DownloadDesktopModal from '../components/DownloadDesktopModal';
import TrialModal from '../components/TrialModal';
import {
  LogOut,
  Globe,
  Sparkles,
  Activity,
  ChevronLeft,
  LayoutGrid,
  Zap,
  KeyRound,
  Laptop,
  Download,
  Clock,
  ShieldCheck,
  Lock,
  Bell,
  MoreVertical,
} from 'lucide-react';
import apiClient from '../services/apiClient';
import { getActiveBusinessConfig, getActiveBusinessType } from '../utils/businessConfig';

export default function Home() {
  const [isMounted, setIsMounted] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showTrialModal, setShowTrialModal] = useState(false);
  const [isLicensed, setIsLicensed] = useState(false);
  const [serverTrialStatus, setServerTrialStatus] = useState(null);
  const [, setTrialTick] = useState(0);

  // Check if current URL is the standalone customer order portal
  const [isOrderPortalMode, setIsOrderPortalMode] = useState(false);

  // Main UI Mode: 'website' (Luxury SaaS Landing & Solutions) vs 'app' (Full ERP & POS Terminal)
  const [mainViewMode, setMainViewMode] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('view') === 'website') return 'website';
        if (urlParams.get('view') === 'app') return 'app';

        // Check if user has previously visited the POS / onboarded / created account
        const hasOnboarded = localStorage.getItem('pos_has_onboarded') === 'true';
        const hasUserSession = sessionStorage.getItem('pos_current_user');

        // Returning user: redirect directly to App / Sign-in screen!
        if (hasOnboarded || hasUserSession) {
          return 'app';
        }

        // First-time visitor: redirect to website landing page
        return 'website';
      } catch (e) {
        return 'website';
      }
    }
    return 'website';
  });

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);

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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [notifications, setNotifications] = useState([]);

  // Currently Editing Purchase Bill Object
  const [editingPurchase, setEditingPurchase] = useState(null);

  // Auto Open Product Master Registration Modal State
  const [autoOpenProductModal, setAutoOpenProductModal] = useState(false);
  const [initialProductData, setInitialProductData] = useState({ name: '', code: '' });
  const [returnWindowAfterAdd, setReturnWindowAfterAdd] = useState('sale-invoice');

  // Initialize client-side state after mounting
  useEffect(() => {
    setIsMounted(true);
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
      // Purge any stale localStorage login sessions from older versions
      localStorage.removeItem('pos_current_user');
      const savedUser = safeStorage.getItem('pos_current_user');
      if (savedUser) setCurrentUser(JSON.parse(savedUser));
    } catch (e) {}

    // Real-time trial countdown timer (ticks every 30 seconds to recalculate remaining days live)
    const trialInterval = setInterval(() => {
      setTrialTick((prev) => prev + 1);
    }, 30000);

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

  // Synchronize official tamper-proof trial & license status with MySQL backend
  useEffect(() => {
    if (!currentUser?.id) {
      setIsLicensed(false);
      setServerTrialStatus(null);
      return;
    }

    let cancelled = false;
    const syncTrialStatus = () => {
      apiClient
        .get(`/users/trial-status?userId=${currentUser.id}`)
        .then((res) => {
          if (cancelled || !res) return;
          setServerTrialStatus(res);
          const licensed = Boolean(res.isLicensed);
          setIsLicensed(licensed);
          if (licensed) {
            safeStorage.setItem(`pos_licensed_${currentUser.id}`, 'true');
          } else {
            safeStorage.removeItem(`pos_licensed_${currentUser.id}`);
          }
          if (res.isLicensed !== undefined) {
            setCurrentUser((prev) => {
              if (!prev) return prev;
              const nextUser = {
                ...prev,
                isLicensed: licensed,
                licenseType: res.licenseType || prev.licenseType,
                licenseExpiresAt: res.licenseExpiresAt || prev.licenseExpiresAt,
                packagePolicy: res.packagePolicy || prev.packagePolicy,
              };
              safeStorage.setItem('pos_current_user', JSON.stringify(nextUser));
              return nextUser;
            });
          }
          if (res.isExpired && !licensed) {
            setShowTrialModal(true);
          }
        })
        .catch(() => null);
    };

    syncTrialStatus();
    const pollId = setInterval(syncTrialStatus, 60000);
    window.addEventListener('focus', syncTrialStatus);

    const handleTrialExpiredEvent = () => {
      if (cancelled) return;
      setIsLicensed(false);
      setServerTrialStatus((prev) => ({
        ...(prev || {}),
        isLicensed: false,
        isExpired: true,
        daysRemaining: 0,
        elapsedDays: 30,
      }));
      setShowTrialModal(true);
    };
    window.addEventListener('pos_trial_expired', handleTrialExpiredEvent);

    return () => {
      cancelled = true;
      clearInterval(pollId);
      window.removeEventListener('focus', syncTrialStatus);
      window.removeEventListener('pos_trial_expired', handleTrialExpiredEvent);
    };
  }, [currentUser?.id]);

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
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('pos_has_onboarded', 'true'); } catch (e) {}
    }
    setShowLoginModal(false);
    setMainViewMode('app');
    setActiveWindow('menu');
  };

  // Handle User Logout Callback
  const handleLogout = () => {
    safeStorage.removeItem('pos_current_user');
    safeStorage.removeItem('pos_company_info');
    safeStorage.removeItem('pos_view_mode');
    safeStorage.removeItem('pos_active_window');
    try {
      window.localStorage.removeItem('pos_current_user');
      window.localStorage.removeItem('pos_company_info');
      window.sessionStorage.clear();
    } catch (e) {}

    setCurrentUser(null);
    setIsLicensed(false);
    setServerTrialStatus(null);
    setShowLoginModal(true);
    setMainViewMode('app');
    setActiveWindow('menu');

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pos_user_logged_out'));
    }
  };

  // Ensure active user's company profile is synchronized on mount or session change
  useEffect(() => {
    if (currentUser && currentUser.id) {
      apiClient.get('/company').then((comp) => {
        if (comp && comp.name) {
          safeStorage.setItem('pos_company_info', JSON.stringify(comp));
          window.dispatchEvent(new Event('company_profile_updated'));
        }
      }).catch(() => null);
    }
  }, [currentUser?.id]);

  // 30-Day Free Trial Real-Time Evaluation Helper
  const getTrialInfo = () => {
    if (!currentUser) return { daysRemaining: 30, elapsedDays: 0, totalDays: 30, isExpired: false, isLicensed: false };

    const userLicensed = Boolean(
      serverTrialStatus?.isLicensed ||
        isLicensed ||
        currentUser.isLicensed ||
        currentUser.role === 'SuperAdmin' ||
        (typeof window !== 'undefined' && safeStorage.getItem(`pos_licensed_${currentUser.id}`) === 'true')
    );
    if (userLicensed) {
      return { daysRemaining: 999, elapsedDays: 0, totalDays: 30, isExpired: false, isLicensed: true };
    }

    if (serverTrialStatus && serverTrialStatus.isExpired) {
      return { daysRemaining: 0, elapsedDays: 30, totalDays: 30, isExpired: true, isLicensed: false };
    }

    let startTimestamp = null;
    const rawCreated = serverTrialStatus?.createdAt || currentUser.createdAt;
    if (rawCreated) {
      startTimestamp = new Date(rawCreated).getTime();
    }
    if (!startTimestamp || isNaN(startTimestamp)) {
      const savedStart = safeStorage.getItem(`pos_trial_start_${currentUser.id}`);
      if (savedStart) {
        startTimestamp = parseInt(savedStart, 10);
      } else {
        startTimestamp = Date.now();
        safeStorage.setItem(`pos_trial_start_${currentUser.id}`, String(startTimestamp));
      }
    }

    const MS_PER_DAY = 1000 * 60 * 60 * 24;
    const trialDurationMs = 30 * MS_PER_DAY;
    const expiresAtMs = serverTrialStatus?.expiresAt
      ? new Date(serverTrialStatus.expiresAt).getTime()
      : startTimestamp + trialDurationMs;
    const msRemaining = expiresAtMs - Date.now();

    // Deducts each day gone in real time and ends automatically after 30 days
    const daysRemaining = Math.max(0, Math.ceil(msRemaining / MS_PER_DAY));
    const elapsedDays = Math.min(30, Math.max(0, 30 - daysRemaining));
    const isExpired = msRemaining <= 0;

    return { daysRemaining, elapsedDays, totalDays: 30, isExpired, isLicensed: false };
  };

  const handleLaunchApp = () => {
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('pos_has_onboarded', 'true'); } catch (e) {}
    }
    const trial = getTrialInfo();
    if (trial.isExpired) {
      setShowTrialModal(true);
      return;
    }
    setMainViewMode('app');
  };

  const handleActivateLicense = (key, updatedUser = null) => {
    if (!currentUser) return;
    safeStorage.setItem(`pos_licensed_${currentUser.id}`, 'true');
    safeStorage.setItem(`pos_license_key_${currentUser.id}`, key);
    setIsLicensed(true);
    setServerTrialStatus({ isLicensed: true, isExpired: false, daysRemaining: 999, elapsedDays: 0 });
    if (updatedUser) {
      const merged = { ...currentUser, ...updatedUser, isLicensed: true };
      setCurrentUser(merged);
      safeStorage.setItem('pos_current_user', JSON.stringify(merged));
    }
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
      // Abort if user session ended or logged out
      if (!safeStorage.getItem('pos_current_user')) return;

      try {
        const liveData = await apiClient.get(`/users/${currentUser.id}/permissions`);
        // Check again after awaiting response to prevent reviving logged-out session
        if (!safeStorage.getItem('pos_current_user')) return;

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
            ...(liveData.isLicensed !== undefined ? { isLicensed: liveData.isLicensed } : {}),
            ...(liveData.licenseType ? { licenseType: liveData.licenseType } : {}),
            ...(liveData.packagePolicy ? { packagePolicy: liveData.packagePolicy } : {}),
          };

          if (safeStorage.getItem('pos_current_user')) {
            setCurrentUser(updatedUser);
            safeStorage.setItem('pos_current_user', JSON.stringify(updatedUser));
          }

          if (activeWindow !== 'menu' && !checkPermissionForWindow(activeWindow)) {
            alert('🔒 Real-Time Security Notice: Access to this module was revoked by Admin.');
            setActiveWindow('menu');
          }
        }
      } catch (err) {}
    };

    const interval = setInterval(fetchLivePermissions, 3500);

    const handleLogoutListener = () => {
      clearInterval(interval);
    };
    window.addEventListener('pos_user_logged_out', handleLogoutListener);

    const handleStorageChange = (e) => {
      if (e.key === 'pos_permissions_updated_timestamp') {
        fetchLivePermissions();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('pos_user_logged_out', handleLogoutListener);
    };
  }, [currentUser, activeWindow]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (mainViewMode !== 'app' || !currentUser) return;

      if (e.key === 'Escape') {
        if (sidebarOpen) {
          setSidebarOpen(false);
          return;
        }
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
  }, [activeWindow, currentUser, mainViewMode, sidebarOpen]);

  // Fetch live notifications (Pending online orders & in-transit market requisitions)
  useEffect(() => {
    if (!currentUser?.id) return;
    let cancelled = false;
    const fetchNotifications = async () => {
      try {
        const [ordersRes, reqsRes] = await Promise.all([
          apiClient.get('/orders?status=PENDING').catch(() => []),
          apiClient.get('/inventory/market-requisitions').catch(() => []),
        ]);
        if (cancelled) return;
        const list = [];
        if (Array.isArray(ordersRes)) {
          ordersRes.forEach((o) => {
            list.push({
              id: `ord-${o.id}`,
              type: 'order',
              title: `New Online Order #${o.orderNo || o.id?.slice(0, 6)}`,
              subtitle: `${o.customerName || 'Customer'} • Rs. ${Number(o.totalAmount || 0).toLocaleString()}`,
              raw: o,
            });
          });
        }
        if (Array.isArray(reqsRes)) {
          reqsRes
            .filter((r) => r.status === 'IN_TRANSIT')
            .forEach((r) => {
              list.push({
                id: `req-${r.id}`,
                type: 'requisition',
                title: `Market Purchase #${r.reqNo}`,
                subtitle: `${r.purchaserName || 'Purchaser'} • Rs. ${Number(r.totalAmount || 0).toLocaleString()}`,
                raw: r,
              });
            });
        }
        setNotifications(list);
      } catch (e) {}
    };
    fetchNotifications();
    const nInterval = setInterval(fetchNotifications, 8000);
    window.addEventListener('new_booking_order', fetchNotifications);
    window.addEventListener('refresh_pending_orders', fetchNotifications);
    window.addEventListener('market_requisition_notification', fetchNotifications);
    return () => {
      cancelled = true;
      clearInterval(nInterval);
      window.removeEventListener('new_booking_order', fetchNotifications);
      window.removeEventListener('refresh_pending_orders', fetchNotifications);
      window.removeEventListener('market_requisition_notification', fetchNotifications);
    };
  }, [currentUser?.id]);

  const handleModuleSelect = (moduleId) => {
    if (moduleId === 'exit') {
      handleLogout();
    } else {
      const pkgAllowed = currentUser?.packagePolicy?.allowedWindows;
      if (isLicensed && Array.isArray(pkgAllowed) && !pkgAllowed.includes(moduleId)) {
        alert(`🔒 Package Limit: "${moduleId}" is not included in your current plan (${currentUser?.packagePolicy?.name}). Upgrade to Full Access Package (Rs. 8,000/year) to unlock.`);
        setShowTrialModal(true);
        return;
      }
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

  // Hydration safety gate: Ensure initial server render matches client initial mount
  if (!isMounted) {
    return (
      <div className="min-h-screen bg-[#070913] flex items-center justify-center font-poppins">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-slate-400">Loading CloudPOS Workspace...</span>
        </div>
      </div>
    );
  }

  // 1. Standalone Customer / Booker Digital Order Portal
  if (isOrderPortalMode) {
    return (
      <ErrorBoundary onReset={() => window.location.reload()}>
        <CustomerOrderPortal />
      </ErrorBoundary>
    );
  }

  // 2. Direct Register and Login Portal for Unauthenticated Visitors
  if (!currentUser) {
    return (
      <div className="relative">
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      </div>
    );
  }

  // 3. 30-Day Free Trial Real-Time Check
  const trialInfo = getTrialInfo();

  // Top Real-Time Trial Banner
  const renderTrialTopBanner = () => {
    if (!currentUser || trialInfo.isLicensed) return null;

    return (
      <div
        className={`w-full py-2.5 px-4 text-xs font-semibold flex flex-wrap items-center justify-between gap-3 border-b sticky top-0 z-50 transition-all select-none ${
          trialInfo.isExpired
            ? 'bg-rose-950/95 border-rose-700/80 text-rose-100 shadow-md backdrop-blur-md'
            : 'bg-gradient-to-r from-amber-950/90 via-orange-950/90 to-slate-950 border-amber-600/60 text-amber-100 shadow-sm backdrop-blur-md'
        }`}
      >
        <div className="flex items-center gap-2.5 max-w-3xl">
          <div
            className={`p-1.5 rounded-lg shrink-0 ${
              trialInfo.isExpired ? 'bg-rose-600/30 text-rose-300' : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {trialInfo.isExpired ? (
              <Lock className="w-4 h-4 text-rose-400 animate-pulse" />
            ) : (
              <Clock className="w-4 h-4 text-amber-400" />
            )}
          </div>
          <div>
            <span className="font-extrabold uppercase tracking-wide mr-1.5">
              {trialInfo.isExpired ? '⚠️ 30-Day Free Trial Expired:' : '⏰ 30-Day Free Trial Active:'}
            </span>
            <span className="text-slate-200">
              {trialInfo.isExpired
                ? 'Your 30-day evaluation period has ended. You are viewing the website. Access to POS software is locked.'
                : `${trialInfo.daysRemaining} day${trialInfo.daysRemaining === 1 ? '' : 's'} remaining (${trialInfo.elapsedDays} of 30 days completed) — Private Cloud Workspace.`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTrialModal(true)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm ${
              trialInfo.isExpired
                ? 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white'
                : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950'
            }`}
          >
            {trialInfo.isExpired ? 'Activate License to Unlock POS' : 'Upgrade to Lifetime License'}
          </button>
        </div>
      </div>
    );
  };

  // 4. Website View: Shown when user toggles to website OR after 30-day trial expires
  if ((mainViewMode === 'website' || trialInfo.isExpired) && !showLoginModal) {
    return (
      <ErrorBoundary onReset={() => window.location.reload()}>
        {renderTrialTopBanner()}
        <WebsiteLanding
          onLaunchApp={handleLaunchApp}
          onOpenLogin={() => {
            if (typeof window !== 'undefined') {
              try { localStorage.setItem('pos_has_onboarded', 'true'); } catch (e) {}
            }
            setMainViewMode('app');
            setShowLoginModal(true);
          }}
          onOpenBusinessSelector={() => setShowBusinessSelector(true)}
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenDownload={() => setShowDownloadModal(true)}
          isLicensed={trialInfo.isLicensed}
          trialInfo={trialInfo}
          onOpenTrialModal={() => setShowTrialModal(true)}
        />
        {/* Business Selector Modal */}
        <BusinessSelectorHub isOpen={showBusinessSelector} onClose={() => setShowBusinessSelector(false)} />
        {/* Download Offline App Modal */}
        <DownloadDesktopModal
          isOpen={showDownloadModal}
          onClose={() => setShowDownloadModal(false)}
          isLicensed={trialInfo.isLicensed}
          currentUser={currentUser}
          onOpenTrialModal={() => setShowTrialModal(true)}
        />
        {/* Trial Upgrade Modal */}
        <TrialModal
          isOpen={showTrialModal}
          onClose={() => setShowTrialModal(false)}
          isForcedLock={trialInfo.isExpired}
          currentUser={currentUser}
          trialInfo={trialInfo}
          onActivateLicense={handleActivateLicense}
          onLogout={handleLogout}
        />
      </ErrorBoundary>
    );
  }

  // Notification Bell Icon + Dropdown for Top Header
  const renderNotificationBell = () => (
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowNotifDropdown((prev) => !prev)}
        className={`relative p-2 rounded-xl border transition-colors cursor-pointer ${
          isLight
            ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
            : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
        }`}
        title="Notifications"
      >
        <Bell className="w-4 h-4 text-cyan-500" />
        {notifications.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center shadow">
            {notifications.length > 9 ? '9+' : notifications.length}
          </span>
        )}
      </button>

      {showNotifDropdown && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowNotifDropdown(false)} />
          <div
            className={`absolute right-0 mt-2 w-80 rounded-2xl border shadow-2xl z-50 overflow-hidden ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0b1020] border-slate-700 text-white'
            }`}
          >
            <div className={`px-4 py-2.5 border-b flex items-center justify-between ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-900/80'}`}>
              <span className="font-bold text-xs uppercase tracking-wider">Notifications ({notifications.length})</span>
              <button
                type="button"
                onClick={() => setShowNotifDropdown(false)}
                className="text-slate-400 hover:text-rose-400 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/30">
              {notifications.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-400">
                  No new notifications right now.
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setShowNotifDropdown(false);
                      if (n.type === 'order') {
                        handleOpenOrdersInPOS(n.raw);
                      } else {
                        window.dispatchEvent(new CustomEvent('load_market_requisition_to_purchase', { detail: n.raw }));
                      }
                    }}
                    className={`w-full text-left px-4 py-3 flex items-start gap-2.5 transition-colors cursor-pointer ${
                      isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="text-base shrink-0">{n.type === 'order' ? '🛍️' : '🚚'}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs truncate">{n.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">{n.subtitle}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );

  // 4a. Main Dashboard Header (Shown ONLY on Main Dashboard / 'menu')
  const renderMainDashboardHeader = () => (
    <div
      className={`px-4 sm:px-6 py-2 border-b flex flex-wrap items-center justify-between gap-2 shadow-xs sticky top-0 z-40 text-xs font-poppins select-none transition-colors ${
        isLight
          ? 'bg-white/90 border-slate-200/80 text-slate-900 backdrop-blur-xl'
          : 'bg-[#0b0f20]/90 border-slate-800/80 text-slate-100 backdrop-blur-xl'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          aria-label="Open Navigation Sidebar"
          className={`p-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-center ${
            isLight
              ? 'bg-slate-100 hover:bg-indigo-50 border-slate-300 text-slate-800 hover:text-indigo-700'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-cyan-300'
          }`}
          title="Open Navigation Sidebar"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
        <span className="text-base">{activeBusiness.emoji || '🏬'}</span>
        <span className={`font-bold tracking-tight text-sm ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
          {activeBusiness.name || 'Main Dashboard'}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
            isLight
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
              : 'bg-indigo-950/60 text-indigo-300 border-indigo-800/60'
          }`}
        >
          Main Dashboard
        </span>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        {/* Toggle Back to Website View */}
        <button
          onClick={() => setMainViewMode('website')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
          title="Switch to Website Overview"
        >
          <Globe className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Website Portal</span>
        </button>

        {/* Download Offline Desktop App Button - ONLY shown to Paid / Licensed users */}
        {trialInfo.isLicensed && (
          <button
            type="button"
            onClick={() => setShowDownloadModal(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isLight
                ? 'bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border-cyan-300'
                : 'bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 border-cyan-800/80'
            }`}
            title="Download 100% Offline Desktop App"
          >
            <Laptop className="w-3.5 h-3.5 text-cyan-500" />
            <span className="hidden sm:inline">Offline App</span>
            <Download className="w-3 h-3 opacity-70" />
          </button>
        )}

        {/* 30-Day Free Trial Status Pill */}
        {currentUser && !trialInfo.isLicensed && (
          <button
            type="button"
            onClick={() => setShowTrialModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-bold transition-all cursor-pointer shadow-xs"
            title="30-Day Evaluation Period - Click to Upgrade"
          >
            <Clock className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
            <span>Trial: {trialInfo.daysRemaining}d left</span>
            <span className="text-[10px] bg-amber-500 text-white dark:text-black font-extrabold px-1.5 py-0.5 rounded ml-1">Buy</span>
          </button>
        )}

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

        {renderNotificationBell()}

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
              type="button"
              onClick={() => setShowChangePasswordModal(true)}
              className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 font-semibold text-xs cursor-pointer transition-colors ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-cyan-300'
              }`}
              title="Change Password"
            >
              <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden md:inline">Change Password</span>
            </button>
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

  // 4b. Authenticated POS & ERP Sub-Window Header (Clean header without Website Portal / Offline App / Trial / Industry pills)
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
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          aria-label="Open Navigation Sidebar"
          className={`p-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-center ${
            isLight
              ? 'bg-slate-100 hover:bg-indigo-50 border-slate-300 text-slate-800 hover:text-indigo-700'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-cyan-300'
          }`}
          title="Open Navigation Sidebar"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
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
        {renderNotificationBell()}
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
              type="button"
              onClick={() => setShowChangePasswordModal(true)}
              className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 font-semibold text-xs cursor-pointer transition-colors ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-cyan-300'
              }`}
              title="Change Password"
            >
              <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden md:inline">Change Password</span>
            </button>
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
        {activeWindow === 'menu' && renderTrialTopBanner()}
        {/* Global Live Customer Order Alert Banner & Audio Chime */}
        <GlobalOrderNotifier onOpenOrdersInPOS={handleOpenOrdersInPOS} isLight={isLight} />

        {/* Navigation Sidebar Drawer (Opens on clicking three dots) */}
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
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Main Application Content Area */}
        <div className="flex-1 flex flex-col min-w-0 pl-0 transition-all duration-300">
          {/* 1. WELCOME MENU DASHBOARD HUB */}
          {activeWindow === 'menu' && (
            <>
              {renderMainDashboardHeader()}
              <WelcomeMenu
                onSelectModule={handleModuleSelect}
                currentUser={currentUser}
                onLogout={handleLogout}
                onOpenBusinessSelector={() => setShowBusinessSelector(true)}
                onOpenOrders={() => handleOpenOrdersInPOS()}
                trialInfo={trialInfo}
                onOpenTrialModal={() => setShowTrialModal(true)}
                isLight={isLight}
                themeMode={themeMode}
              />
            </>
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
                trialInfo={trialInfo}
                onOpenTrialModal={() => setShowTrialModal(true)}
                isLight={isLight}
                themeMode={themeMode}
              />
            )}

          {/* MULTI-BUSINESS ERP SELECTION HUB MODAL */}
          <BusinessSelectorHub isOpen={showBusinessSelector} onClose={() => setShowBusinessSelector(false)} />

          {/* CHANGE PASSWORD SECURITY MODAL */}
          <ChangePasswordModal
            isOpen={showChangePasswordModal}
            onClose={() => setShowChangePasswordModal(false)}
            currentUser={currentUser}
          />

          {/* DOWNLOAD DESKTOP OFFLINE APP MODAL */}
          <DownloadDesktopModal
            isOpen={showDownloadModal}
            onClose={() => setShowDownloadModal(false)}
            isLicensed={trialInfo.isLicensed}
            currentUser={currentUser}
            onOpenTrialModal={() => setShowTrialModal(true)}
          />

          {/* 30-DAY FREE TRIAL UPGRADE MODAL */}
          <TrialModal
            isOpen={showTrialModal}
            onClose={() => setShowTrialModal(false)}
            currentUser={currentUser}
            trialInfo={trialInfo}
            onActivateLicense={handleActivateLicense}
            onLogout={handleLogout}
            isForcedLock={false}
          />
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
