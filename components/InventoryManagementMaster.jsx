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
  Package,
  AlertTriangle,
  Clock,
  RefreshCw,
  Layers,
  DollarSign,
  Filter,
  ShieldCheck,
  Search,
  PlusCircle,
  CheckCircle2,
  TrendingDown,
  ArrowDownRight,
  FileSpreadsheet,
  Lock,
  Unlock,
  ShieldAlert,
  Calendar,
  FileText,
  AlertCircle,
  ShoppingCart,
  ShoppingBag,
  Printer,
  BarChart3,
  TrendingUp,
  Share2,
  Send,
  Plus,
  Minus,
  Check,
  Building,
  Building2,
  Tag,
  ChevronDown,
  Download,
  X,
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function InventoryManagementMaster({ themeMode = 'light', isLight: propIsLight, onSelectModule }) {
  const [localThemeMode] = useState(() => {
    return safeStorage.getItem('pos_theme') || 'light';
  });
  const isLight = propIsLight !== undefined ? propIsLight : (themeMode === 'light' || localThemeMode === 'light');

  const [currentUser] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_current_user');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  const isPurchaseOfficer = useMemo(() => {
    if (!currentUser) return false;
    const r = (currentUser.role || '').toLowerCase();
    return r.includes('purchase') || r.includes('purchaser') || r.includes('booker');
  }, [currentUser]);

  // Active Tab State: 'control' | 'alerts' | 'quarantine' | 'adjustments' | 'stock_detailed' | 'demand_list'
  const [activeTab, setActiveTab] = useState(() => (isPurchaseOfficer ? 'demand_list' : 'stock_detailed'));
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Digital Order Booking State
  const [orderQuantities, setOrderQuantities] = useState({});
  const [showPlaceOrderModal, setShowPlaceOrderModal] = useState(false);
  const [orderCustomerName, setOrderCustomerName] = useState('');
  const [orderCustomerPhone, setOrderCustomerPhone] = useState('');
  const [orderCustomerAddress, setOrderCustomerAddress] = useState('');
  const [orderBookerName, setOrderBookerName] = useState('Market Booker');
  const [orderNotes, setOrderNotes] = useState('');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [orderSuccessModal, setOrderSuccessModal] = useState(null);

  // Portal Pricing Settings State
  const [portalSettings, setPortalSettings] = useState({
    showPrices: false,
    pricingMode: 'standard', // 'standard' | 'discount' | 'custom'
    flatDiscountPercent: 0,
    customPrices: {},
  });
  const [showPortalSettingsModal, setShowPortalSettingsModal] = useState(false);
  const [savingPortalSettings, setSavingPortalSettings] = useState(false);
  const [customRatesSearch, setCustomRatesSearch] = useState('');
  const [customRatesFilter, setCustomRatesFilter] = useState('ALL'); // 'ALL' | 'ONLY_CONFIGURED' | 'ONLY_UNCONFIGURED'

  // Market Purchaser Requisition State
  const [purchaserName] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_current_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.fullName || parsed.username || 'System Purchaser';
      }
    } catch (e) {}
    return 'System Purchaser';
  });
  const [marketPurchaseInputs, setMarketPurchaseInputs] = useState({});
  const [submittingRequisition, setSubmittingRequisition] = useState(false);
  const [marketReqsList, setMarketReqsList] = useState([]);
  // Demand Sheet Sub-Tab State: 'ACTIVE_SHORTAGE' (Needing Buy) | 'EN_ROUTE' (Bought & In Transit) | 'ALL'
  const [demandSubTab, setDemandSubTab] = useState('ACTIVE_SHORTAGE');

  // Stock Summary Report Tab State
  const [stockSummarySearch, setStockSummarySearch] = useState('');
  const [stockSummaryFilter, setStockSummaryFilter] = useState('all'); // 'all' | 'positive' | 'deficit'

  // Company Profile Info State
  const [companyInfo, setCompanyInfo] = useState(null);

  const fetchCompanyInfo = async () => {
    try {
      const data = await apiClient.get('/company');
      if (data && typeof data === 'object') {
        setCompanyInfo(data);
      }
    } catch (e) {}
  };

  const knownReqIdsRef = useRef(new Set());
  const isFirstReqFetchRef = useRef(true);

  const fetchMarketReqs = async (silent = false) => {
    try {
      const res = await apiClient.get('/inventory/market-requisitions');
      if (Array.isArray(res)) {
        setMarketReqsList(res);

        // Notify Store Owner of new incoming market requisitions in real time
        if (!isFirstReqFetchRef.current) {
          const newReqs = res.filter(r => r.status === 'IN_TRANSIT' && !knownReqIdsRef.current.has(r.id));
          if (newReqs.length > 0) {
            newReqs.forEach((r) => {
              const itemNames = (r.items || []).map(i => i.productName || i.name).slice(0, 3).join(', ');
              const moreText = (r.items || []).length > 3 ? ` +${r.items.length - 3} more` : '';
              showToast(`🔔 NEW MARKET PURCHASE: Purchaser "${r.purchaserName}" purchased ${r.totalQty} units (${itemNames}${moreText}) for Rs. ${Number(r.totalAmount).toLocaleString()}! Items moved to En-Route.`);
            });
          }
        }

        isFirstReqFetchRef.current = false;
        knownReqIdsRef.current = new Set(res.map(r => r.id));
      }
    } catch (e) {}
  };

  const fetchPortalSettings = async () => {
    try {
      const res = await apiClient.get('/orders/settings');
      if (res && typeof res === 'object') {
        setPortalSettings({
          showPrices: Boolean(res.showPrices),
          pricingMode: res.pricingMode || 'standard',
          flatDiscountPercent: Number(res.flatDiscountPercent || 0),
          customPrices: res.customPrices || {},
        });
      }
    } catch (e) {
      console.warn('Could not load portal settings:', e);
    }
  };

  const handleSavePortalSettings = async (newSettings) => {
    setSavingPortalSettings(true);
    try {
      const payload = {
        ...portalSettings,
        ...newSettings,
      };
      const res = await apiClient.post('/orders/settings', payload);
      if (res && res.success) {
        setPortalSettings(res.settings);
        showToast('✅ Customer Portal Pricing & Visibility Settings Saved!');
        setShowPortalSettingsModal(false);
      }
    } catch (err) {
      console.error('Error saving portal settings:', err);
      showToast('❌ Failed to save portal settings.');
    } finally {
      setSavingPortalSettings(false);
    }
  };

  // Data States
  const [alertData, setAlertData] = useState({
    counts: { expiredCount: 0, nearExpiry30Count: 0, outOfStockCount: 0, lowStockCount: 0, totalProducts: 0 },
    expired: [],
    nearExpiry30: [],
    outOfStock: [],
    lowStock: [],
  });

  const [valuationData, setValuationData] = useState({
    totalStockUnits: 0,
    totalCostValuation: 0,
    totalTradeValuation: 0,
    totalRetailValuation: 0,
  });

  const [expiryAnalysis, setExpiryAnalysis] = useState({
    summary: {
      expiredCount: 0, expiredValue: 0,
      critical30Count: 0, critical30Value: 0,
      warning60Count: 0, warning60Value: 0,
      watch90Count: 0, watch90Value: 0,
      quarantinedCount: 0, quarantinedValue: 0,
      totalAtRiskValue: 0,
    },
    expiredList: [],
    critical30List: [],
    warning60List: [],
    watch90List: [],
    months4List: [],
    months6List: [],
    months8List: [],
    months12List: [],
    quarantinedList: [],
    noExpiryList: [],
  });

  const [products, setProducts] = useState([]);
  const [adjustments, setAdjustments] = useState([]);
  const [companiesList, setCompaniesList] = useState([]);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [alertFilter, setAlertFilter] = useState('ALL'); // 'ALL' | 'EXPIRED' | 'CRITICAL_30' | 'WARNING_60' | 'WATCH_90' | 'MONTHS_4' | 'MONTHS_6' | 'MONTHS_8' | 'MONTHS_12' | 'MANUAL' | 'NO_EXPIRY' | 'LOW_STOCK'
  const [expiryCompanyFilter, setExpiryCompanyFilter] = useState('ALL');
  const [expirySearchQuery, setExpirySearchQuery] = useState('');
  const [manualExpiryMonths, setManualExpiryMonths] = useState('');

  // Adjustment Modal State
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [adjustmentType, setAdjustmentType] = useState('Damaged');
  const [adjustQuantity, setAdjustQuantity] = useState('1');
  const [adjustReason, setAdjustReason] = useState('');

  // Quarantine Modal State
  const [showQuarantineModal, setShowQuarantineModal] = useState(false);
  const [quarantineProductId, setQuarantineProductId] = useState('');
  const [isQuarantineTarget, setIsQuarantineTarget] = useState(true);
  const [quarantineReasonInput, setQuarantineReasonInput] = useState('');

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3800);
  };

  const fetchInventoryMasterData = async () => {
    setLoading(true);
    try {
      const [alertsRes, valRes, analysisRes, prodsRes, adjRes, compRes] = await Promise.all([
        apiClient.get('/inventory/alerts'),
        apiClient.get('/inventory/valuation'),
        apiClient.get('/inventory/expiry-analysis'),
        apiClient.get('/products'),
        apiClient.get('/inventory/adjustments'),
        apiClient.get('/products/meta/companies').catch(() => []),
      ]);

      if (alertsRes) setAlertData(alertsRes);
      if (valRes) setValuationData(valRes);
      if (analysisRes) setExpiryAnalysis(analysisRes);
      if (Array.isArray(prodsRes)) {
        setProducts(prodsRes);
        if (prodsRes.length > 0 && !selectedProductId) setSelectedProductId(prodsRes[0].id);
      }
      if (Array.isArray(adjRes)) setAdjustments(adjRes);
      if (Array.isArray(compRes)) setCompaniesList(compRes);
    } catch (err) {
      console.warn('Inventory master fetch exception:', err);
      showToast('Loaded Inventory Data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventoryMasterData();
    fetchPortalSettings();
    fetchMarketReqs();
    fetchCompanyInfo();

    // Poll every 3.5 seconds to detect real-time market purchases submitted by mobile users / purchasers
    const interval = setInterval(() => {
      fetchMarketReqs(true);
    }, 3500);

    return () => clearInterval(interval);
  }, []);

  const handleMarketInput = (productId, field, value) => {
    setMarketPurchaseInputs((prev) => ({
      ...prev,
      [productId]: {
        ...(prev[productId] || {}),
        [field]: value,
      },
    }));
  };

  const handleSubmitMarketRequisition = async () => {
    const itemsToSubmit = [];
    demandListProducts.forEach((p) => {
      const input = marketPurchaseInputs[p.id] || {};
      const qty = Number(input.qty !== undefined ? input.qty : 0);
      const rate = Number(input.rate !== undefined && input.rate !== '' ? input.rate : (p.costPrice || p.tradePrice || 85));
      if (qty > 0) {
        itemsToSubmit.push({
          productId: p.id,
          productCode: p.productCode,
          productName: p.name,
          genericName: p.genericName || '',
          packSize: p.packSize || p.unit || 'Box',
          unit: p.unit || 'Box',
          quantity: qty,
          purchaseRate: rate,
          lastPurchaseDate: p.updatedAt ? new Date(p.updatedAt).toLocaleDateString('en-GB') : '15/08/2026',
          lastPurchaseRate: p.costPrice || p.tradePrice || 85,
        });
      }
    });

    if (itemsToSubmit.length === 0) {
      alert('Please enter Purchased Qty (> 0) for at least one shortage item before submitting to owner.');
      return;
    }

    setSubmittingRequisition(true);
    try {
      const activePurchaserName = currentUser?.fullName || currentUser?.username || purchaserName || 'System Purchaser';
      const res = await apiClient.post('/inventory/market-requisitions', {
        purchaserName: activePurchaserName,
        notes: 'Market Purchase Requisition',
        items: itemsToSubmit,
      });

      if (res && res.success) {
        showToast('🚀 Requisition Submitted! Purchased items moved to "Bought & En-Route" status until stock reaches store.');
        window.dispatchEvent(new CustomEvent('market_requisition_submitted', { detail: res.requisition }));
        setMarketPurchaseInputs({});
        fetchMarketReqs();
        fetchInventoryMasterData();
      }
    } catch (err) {
      console.error('Error submitting market requisition:', err);
      showToast('❌ Failed to submit market requisition.');
    } finally {
      setSubmittingRequisition(false);
    }
  };

  const handleReceiveMarketRequisition = (reqObj) => {
    if (!reqObj || !reqObj.items) return;
    showToast(`📦 Loading Market Requisition #${reqObj.reqNo} into Purchase Bill Entry Window...`);
    window.dispatchEvent(new CustomEvent('load_market_requisition_to_purchase', { detail: reqObj }));
  };

  // Handle Adjustment Submission
  const handleExecuteAdjustment = async (e) => {
    e.preventDefault();
    if (!selectedProductId || !adjustQuantity) {
      showToast('Please select a medicine product and quantity.');
      return;
    }

    try {
      const payload = {
        productId: selectedProductId,
        adjustmentType,
        quantity: parseInt(adjustQuantity, 10),
        reason: adjustReason || `Manual ${adjustmentType} adjustment`,
        adjustedBy: 'Admin',
      };

      const res = await apiClient.post('/inventory/adjust', payload);
      if (res && res.log) {
        showToast(`✅ Stock Adjustment logged (${adjustmentType})!`);
        setShowAdjustModal(false);
        setAdjustReason('');
        setAdjustQuantity('1');
        fetchInventoryMasterData();
      }
    } catch (err) {
      console.error('Stock adjustment error:', err);
      showToast('Failed to log stock adjustment.');
    }
  };

  // Handle Batch Quarantine Lock / Unlock
  const handleToggleQuarantine = async (e) => {
    e.preventDefault();
    if (!quarantineProductId) return;

    try {
      const payload = {
        productId: quarantineProductId,
        isQuarantined: isQuarantineTarget,
        quarantineReason: quarantineReasonInput || 'Safety Recall / Quality Lock',
        updatedBy: 'Admin',
      };

      const res = await apiClient.post('/inventory/quarantine', payload);
      if (res && res.product) {
        showToast(`🔒 ${res.message}`);
        setShowQuarantineModal(false);
        setQuarantineReasonInput('');
        fetchInventoryMasterData();
      }
    } catch (err) {
      console.error('Quarantine toggle error:', err);
      showToast('Failed to update quarantine status.');
    }
  };

  // Quick Open Quarantine Modal
  const openQuarantineModalForProduct = (prod, targetState) => {
    setQuarantineProductId(prod.id);
    setIsQuarantineTarget(targetState);
    setQuarantineReasonInput(prod.quarantineReason || 'Safety Recall / Contamination Lock');
    setShowQuarantineModal(true);
  };

  // Digital Order Management Helpers
  const setOrderQty = (productId, val) => {
    const num = Math.max(0, parseInt(val || 0, 10));
    setOrderQuantities((prev) => ({
      ...prev,
      [productId]: isNaN(num) ? 0 : num,
    }));
  };

  const updateOrderQtyStep = (productId, delta) => {
    setOrderQuantities((prev) => {
      const current = prev[productId] || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [productId]: next };
    });
  };

  const clearAllOrderQuantities = () => {
    setOrderQuantities({});
  };

  const selectedOrderItems = useMemo(() => {
    return Object.entries(orderQuantities)
      .filter(([_, qty]) => qty > 0)
      .map(([productId, qty]) => {
        const prod = products.find((p) => String(p.id) === String(productId));
        return {
          productId,
          productCode: prod?.productCode || '',
          productName: prod?.name || 'Medicine',
          genericName: prod?.genericName || '',
          packSize: prod?.packSize || prod?.unit || 'Box',
          unit: prod?.unit || 'Box',
          quantity: qty,
          stp: Number(prod?.tradePrice || prod?.retailPrice || 0),
          availableStock: Number(prod?.stockQuantity !== undefined ? prod?.stockQuantity : (prod?.availableStock || 0)),
        };
      });
  }, [orderQuantities, products]);

  const totalSelectedOrderQty = useMemo(() => {
    return selectedOrderItems.reduce((sum, it) => sum + it.quantity, 0);
  }, [selectedOrderItems]);

  const handlePlaceOrderSubmit = async (e) => {
    e.preventDefault();
    if (selectedOrderItems.length === 0) {
      showToast('Please enter order quantity for at least one item.');
      return;
    }
    if (!orderCustomerName.trim()) {
      showToast('Please enter Customer / Pharmacy Name.');
      return;
    }

    setIsSubmittingOrder(true);
    try {
      const payload = {
        customerName: orderCustomerName.trim(),
        customerPhone: orderCustomerPhone.trim(),
        customerAddress: orderCustomerAddress.trim(),
        bookerName: orderBookerName.trim(),
        notes: orderNotes.trim(),
        items: selectedOrderItems,
      };

      const res = await apiClient.post('/orders', payload);
      if (res && res.success) {
        setOrderSuccessModal(res.order);
        showToast(`🎉 Order #${res.order.orderNo} sent to POS Cashier!`);
        setShowPlaceOrderModal(false);
        clearAllOrderQuantities();
        setOrderCustomerName('');
        setOrderCustomerPhone('');
        setOrderCustomerAddress('');
        setOrderNotes('');
        window.dispatchEvent(new CustomEvent('new_booking_order', { detail: res.order }));
      }
    } catch (err) {
      console.error('Order submission error:', err);
      showToast('Failed to submit order.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // 1. Stock Detailed List: All codes with stock > 0 and stock < 0 (Strictly NO zero stock)
  const stockDetailedProducts = products.filter((p) => {
    const qty = Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0));
    if (qty === 0) return false;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.productCode && String(p.productCode).toLowerCase().includes(q)) ||
      (p.genericName && p.genericName.toLowerCase().includes(q)) ||
      (p.batchNo && p.batchNo.toLowerCase().includes(q))
    );
  });

  // 2. Demand List: All codes with stock <= 0 (Zero stock and Below Zero negative stock)
  const demandListProducts = products.filter((p) => {
    const qty = Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0));
    if (qty > 0) return false;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.productCode && String(p.productCode).toLowerCase().includes(q)) ||
      (p.genericName && p.genericName.toLowerCase().includes(q)) ||
      (p.batchNo && p.batchNo.toLowerCase().includes(q))
    );
  });

  // Map of En-Route Items from IN_TRANSIT market requisitions
  const enRouteItemsMap = useMemo(() => {
    const map = {};
    (marketReqsList || [])
      .filter((r) => r.status === 'IN_TRANSIT')
      .forEach((reqObj) => {
        (reqObj.items || []).forEach((it) => {
          const keys = [
            (it.productId || '').toString().toLowerCase(),
            (it.productCode || '').toString().toLowerCase(),
            (it.productName || '').toString().toLowerCase(),
          ].filter(Boolean);

          keys.forEach((k) => {
            if (!map[k]) {
              map[k] = {
                qty: 0,
                reqNo: reqObj.reqNo,
                purchaserName: reqObj.purchaserName,
                purchaseRate: it.purchaseRate || it.rate || 0,
                createdAt: reqObj.createdAt,
              };
            }
            map[k].qty += Number(it.quantity || 0);
          });
        });
      });
    return map;
  }, [marketReqsList]);

  // Helper to check if a product is en-route
  const getProductEnRouteData = (p) => {
    if (!p) return null;
    const key1 = (p.id || '').toString().toLowerCase();
    const key2 = (p.productCode || '').toString().toLowerCase();
    const key3 = (p.name || '').toString().toLowerCase();

    return (key1 && enRouteItemsMap[key1]) || (key2 && enRouteItemsMap[key2]) || (key3 && enRouteItemsMap[key3]) || null;
  };

  // Active Shortage (Needing Buy): Items with stock <= 0 that are NOT yet bought & en-route
  const activeShortageProducts = useMemo(() => {
    return demandListProducts.filter((p) => !getProductEnRouteData(p));
  }, [demandListProducts, enRouteItemsMap]);

  // En-Route Products: Items with stock <= 0 that ARE bought in market and en-route
  const enRouteProducts = useMemo(() => {
    return demandListProducts.filter((p) => Boolean(getProductEnRouteData(p)));
  }, [demandListProducts, enRouteItemsMap]);

  // Filtered & Sorted Stock Summary List for Tab 2 (Alphabetical A-Z)
  const sortedStockSummaryProducts = useMemo(() => {
    let list = [...products];
    if (stockSummarySearch.trim()) {
      const q = stockSummarySearch.toLowerCase();
      list = list.filter(p =>
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.productCode && String(p.productCode).toLowerCase().includes(q)) ||
        (p.genericName && p.genericName.toLowerCase().includes(q))
      );
    }
    if (stockSummaryFilter === 'positive') {
      list = list.filter(p => Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0)) !== 0);
    } else if (stockSummaryFilter === 'deficit') {
      list = list.filter(p => Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0)) <= 0);
    }
    return list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [products, stockSummarySearch, stockSummaryFilter]);

  // Split into 3 parallel columns for dense Stock Summary view
  const stockSummaryColumns = useMemo(() => {
    const total = sortedStockSummaryProducts.length;
    if (total === 0) return [[], [], []];
    const perCol = Math.ceil(total / 3);
    const col1 = sortedStockSummaryProducts.slice(0, perCol);
    const col2 = sortedStockSummaryProducts.slice(perCol, perCol * 2);
    const col3 = sortedStockSummaryProducts.slice(perCol * 2);
    return [col1, col2, col3];
  }, [sortedStockSummaryProducts]);

  // CSV Export Handler for Stock Summary Report
  const handleExportStockSummaryCSV = () => {
    if (sortedStockSummaryProducts.length === 0) {
      showToast('⚠️ No product stock data available to export.');
      return;
    }
    const headers = ['Product Code', 'Medicine Product Name', 'Generic / Formula', 'Category', 'Pack Size', 'Available Stock', 'Trade Price (Rs)', 'Retail Price (Rs)', 'Stock Value (TP Rs)'];
    const rows = sortedStockSummaryProducts.map(p => {
      const qty = Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0));
      const tp = Number(p.tradePrice || p.price || 0);
      const rp = Number(p.retailPrice || p.retail || 0);
      const val = qty * tp;
      return [
        `"${p.productCode || ''}"`,
        `"${(p.name || '').replace(/"/g, '""')}"`,
        `"${(p.genericName || '').replace(/"/g, '""')}"`,
        `"${(p.category || '').replace(/"/g, '""')}"`,
        `"${(p.packSize || '').replace(/"/g, '""')}"`,
        qty,
        tp.toFixed(2),
        rp.toFixed(2),
        val.toFixed(2)
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Stock_Summary_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('📊 Stock Summary exported to CSV successfully!');
  };

  // Filtered Products for Master Catalog
  const filteredProducts = products.filter((p) => {
    const q = searchQuery.toLowerCase().trim();
    return (
      !searchQuery ||
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.productCode && String(p.productCode).toLowerCase().includes(q)) ||
      (p.genericName && p.genericName.toLowerCase().includes(q)) ||
      (p.batchNo && p.batchNo.toLowerCase().includes(q))
    );
  });

  // Distinct Companies List for Dropdown and Filters
  const allAvailableCompanies = useMemo(() => {
    const set = new Set();
    // 1. From companiesList if fetched from backend
    (companiesList || []).forEach(c => {
      if (c && c.name) set.add(c.name.trim());
      else if (typeof c === 'string' && c.trim()) set.add(c.trim());
    });
    // 2. From products
    (products || []).forEach(p => {
      if (p.companyName && p.companyName.trim()) set.add(p.companyName.trim());
      else if (p.vendor?.name && p.vendor.name.trim()) set.add(p.vendor.name.trim());
    });
    // 3. From expiryAnalysis lists
    [
      ...(expiryAnalysis.expiredList || []),
      ...(expiryAnalysis.critical30List || []),
      ...(expiryAnalysis.warning60List || []),
      ...(expiryAnalysis.watch90List || []),
      ...(expiryAnalysis.months4List || []),
      ...(expiryAnalysis.months6List || []),
      ...(expiryAnalysis.months8List || []),
      ...(expiryAnalysis.months12List || []),
      ...(expiryAnalysis.noExpiryList || []),
    ].forEach(item => {
      if (item.companyName && item.companyName.trim()) set.add(item.companyName.trim());
      else if (item.vendor?.name && item.vendor.name.trim()) set.add(item.vendor.name.trim());
    });

    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [companiesList, products, expiryAnalysis]);

  // Master Expiry Items with deduplication
  const allExpiryRiskItems = useMemo(() => {
    const map = new Map();
    [
      ...(expiryAnalysis.expiredList || []),
      ...(expiryAnalysis.critical30List || []),
      ...(expiryAnalysis.warning60List || []),
      ...(expiryAnalysis.watch90List || []),
      ...(expiryAnalysis.months4List || []),
      ...(expiryAnalysis.months6List || []),
      ...(expiryAnalysis.months8List || []),
      ...(expiryAnalysis.months12List || []),
      ...(expiryAnalysis.noExpiryList || []),
      ...(alertData.lowStock || []),
    ].forEach((item) => {
      if (!item || !item.id) return;
      const stock = Number(item.stockQuantity !== undefined ? item.stockQuantity : (item.stock || 0));
      // Strictly exclude 0 stock items (only show negative stock < 0 and positive stock > 0)
      if (stock === 0) return;

      if (!map.has(item.id)) {
        map.set(item.id, {
          ...item,
          stockQuantity: stock,
          companyName: item.companyName || (item.vendor ? item.vendor.name : 'General Manufacturer'),
        });
      }
    });
    return Array.from(map.values());
  }, [expiryAnalysis, alertData]);

  // Dynamic counts for each timeline category for the currently selected company
  const timelineCounts = useMemo(() => {
    let items = allExpiryRiskItems;
    if (expiryCompanyFilter && expiryCompanyFilter !== 'ALL') {
      const compLower = expiryCompanyFilter.toLowerCase().trim();
      items = items.filter(item => {
        const cName = (item.companyName || item.vendor?.name || '').toLowerCase().trim();
        return cName.includes(compLower);
      });
    }

    const counts = {
      all: items.length,
      expired: 0,
      critical30: 0, // < 30 Days (1 Month)
      warning60: 0,  // < 60 Days (2 Months)
      watch90: 0,    // < 90 Days (3 Months)
      months4: 0,    // < 120 Days (4 Months)
      months6: 0,    // < 180 Days (6 Months)
      months8: 0,    // < 240 Days (8 Months)
      months12: 0,   // < 365 Days (12 Months)
      noExpiry: 0,
      lowStock: 0,
    };

    items.forEach(item => {
      const isNoExp = item.noExpiryMentioned || !item.expiryDate || item.expiryDate === 'N/A' || isNaN(new Date(item.expiryDate).getTime());
      if (isNoExp) {
        counts.noExpiry++;
      } else {
        const daysLeft = item.daysLeft !== null && item.daysLeft !== undefined
          ? item.daysLeft
          : Math.ceil((new Date(item.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        if (daysLeft <= 0) {
          counts.expired++;
        } else {
          if (daysLeft <= 30) counts.critical30++;
          if (daysLeft <= 60) counts.warning60++;
          if (daysLeft <= 90) counts.watch90++;
          if (daysLeft <= 120) counts.months4++;
          if (daysLeft <= 180) counts.months6++;
          if (daysLeft <= 240) counts.months8++;
          if (daysLeft <= 365) counts.months12++;
        }
      }
      const qty = Number(item.stockQuantity !== undefined ? item.stockQuantity : (item.stock || 0));
      if (qty <= 5) {
        counts.lowStock++;
      }
    });

    return counts;
  }, [allExpiryRiskItems, expiryCompanyFilter]);

  // Filtered Alert Items for Table Display
  const filteredAlertItems = useMemo(() => {
    let list = [];

    if (alertFilter === 'MANUAL' && manualExpiryMonths && !isNaN(parseFloat(manualExpiryMonths))) {
      const numMonths = parseFloat(manualExpiryMonths);
      const targetDays = Math.ceil(numMonths * 30.4375);
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= targetDays;
      });
    } else if (alertFilter === 'EXPIRED') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days <= 0;
      });
    } else if (alertFilter === 'CRITICAL_30' || alertFilter === '1_MONTH') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 30;
      });
    } else if (alertFilter === 'WARNING_60' || alertFilter === '2_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 60;
      });
    } else if (alertFilter === 'WATCH_90' || alertFilter === '3_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 90;
      });
    } else if (alertFilter === 'MONTHS_4' || alertFilter === '4_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 120;
      });
    } else if (alertFilter === 'MONTHS_5' || alertFilter === '5_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 150;
      });
    } else if (alertFilter === 'MONTHS_6' || alertFilter === '6_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 180;
      });
    } else if (alertFilter === 'MONTHS_7' || alertFilter === '7_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 210;
      });
    } else if (alertFilter === 'MONTHS_8' || alertFilter === '8_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 240;
      });
    } else if (alertFilter === 'MONTHS_9' || alertFilter === '9_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 270;
      });
    } else if (alertFilter === 'MONTHS_10' || alertFilter === '10_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 300;
      });
    } else if (alertFilter === 'MONTHS_12' || alertFilter === '12_MONTHS') {
      list = allExpiryRiskItems.filter(i => {
        if (i.noExpiryMentioned || !i.expiryDate) return false;
        const days = i.daysLeft !== null && i.daysLeft !== undefined ? i.daysLeft : Math.ceil((new Date(i.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
        return days > 0 && days <= 365;
      });
    } else if (alertFilter === 'NO_EXPIRY') {
      list = allExpiryRiskItems.filter(i => i.noExpiryMentioned || !i.expiryDate || i.expiryDate === 'N/A' || isNaN(new Date(i.expiryDate).getTime()));
    } else if (alertFilter === 'LOW_STOCK') {
      list = [...(alertData.lowStock || []), ...(alertData.outOfStock || [])];
    } else {
      list = allExpiryRiskItems;
    }

    // Apply Company Filter
    if (expiryCompanyFilter && expiryCompanyFilter !== 'ALL') {
      const compLower = expiryCompanyFilter.toLowerCase().trim();
      list = list.filter(item => {
        const itemComp = (item.companyName || item.vendor?.name || '').toLowerCase().trim();
        return itemComp.includes(compLower);
      });
    }

    // Apply Expiry Search Query Filter
    if (expirySearchQuery && expirySearchQuery.trim()) {
      const q = expirySearchQuery.toLowerCase().trim();
      list = list.filter(item => {
        return (
          (item.name && item.name.toLowerCase().includes(q)) ||
          (item.genericName && item.genericName.toLowerCase().includes(q)) ||
          (item.productCode && String(item.productCode).toLowerCase().includes(q)) ||
          (item.batchNo && item.batchNo.toLowerCase().includes(q)) ||
          (item.companyName && item.companyName.toLowerCase().includes(q)) ||
          (item.vendor?.name && item.vendor.name.toLowerCase().includes(q))
        );
      });
    }

    // Sort by days left ascending (most urgent first)
    return list.sort((a, b) => {
      const aDays = a.daysLeft !== null && a.daysLeft !== undefined ? a.daysLeft : 99999;
      const bDays = b.daysLeft !== null && b.daysLeft !== undefined ? b.daysLeft : 99999;
      return aDays - bDays;
    });
  }, [allExpiryRiskItems, alertFilter, expiryCompanyFilter, expirySearchQuery, alertData]);

  // Filtered Expiry Risk Financial Value
  const filteredExpiryRiskValue = useMemo(() => {
    return filteredAlertItems.reduce((sum, item) => {
      const cost = item.costPrice || item.tradePrice || item.purchasePrice || (item.retailPrice ? item.retailPrice * 0.75 : 120);
      const stock = item.stockQuantity !== undefined ? item.stockQuantity : (item.stock || 0);
      return sum + (cost * stock);
    }, 0);
  }, [filteredAlertItems]);

  // Fallback getAlertItems for backwards compatibility
  const getAlertItems = () => filteredAlertItems;

  if (loading) {
    return (
      <div className={`p-8 text-center font-mono flex items-center justify-center gap-3 ${isLight ? 'text-amber-800 bg-slate-50' : 'text-amber-300 bg-[#04060c]'}`}>
        <Package className="w-6 h-6 animate-spin text-amber-600" />
        <span>Loading Phase 3 Batch Expiry Action Center & Stock Valuation...</span>
      </div>
    );
  }

  return (
    <div className={`max-w-7xl mx-auto p-4 md:p-6 space-y-6 font-sans select-none min-h-screen transition-colors duration-300 ${
      isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#04060c] text-slate-100'
    }`}>
      {/* Toast Notification */}
      {notification && (
        <div className={`fixed top-12 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce border ${
          isLight ? 'bg-amber-600 text-white border-amber-400' : 'bg-amber-800 text-white border-amber-500'
        }`}>
          <ShieldCheck className="w-4 h-4 text-amber-200" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className={`border rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 transition-colors ${
        isLight
          ? 'bg-white border-amber-300 text-slate-900 shadow-slate-200'
          : 'bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 border-amber-500/40 text-white shadow-xl'
      }`}>
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl border shadow-inner ${
            isLight ? 'bg-amber-50 border-amber-300' : 'bg-amber-950/80 border-amber-500/50'
          }`}>
            <AlertTriangle className={`w-8 h-8 ${isLight ? 'text-amber-700' : 'text-amber-400'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border uppercase ${
                isLight ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }`}>
                {isPurchaseOfficer ? 'PURCHASE OFFICER DEMAND & STOCK CENTER' : 'PHASE 3: INVENTORY, EXPIRY, DEMAND & DIGITAL ORDERS MASTER'}
              </span>
              <span className={`text-xs font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isPurchaseOfficer ? '• Market Demand Sheet, Medicine Catalogue & Store Purchase Entry' : '• Stock Control, Expiry Engine, Market Demand & Digital Booking'}
              </span>
            </div>
            <h1 className={`text-xl md:text-2xl font-black tracking-wide font-sans mt-0.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {isPurchaseOfficer ? 'Purchase Officer Market Demand & Purchase Entry Hub' : 'Pharmacy Inventory, Expiry Engine & Demand Master Hub'}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Add Purchase Bill (Window 3) Quick Access for Purchase Officer */}
          <button
            onClick={() => {
              if (onSelectModule) onSelectModule('add-product');
              window.dispatchEvent(new CustomEvent('open_active_window', { detail: 'add-product' }));
            }}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-emerald-600 hover:from-purple-500 hover:to-emerald-500 text-white font-black text-xs shadow-lg shadow-purple-500/20 flex items-center gap-2 transition-all cursor-pointer border border-purple-400"
            title="Open Window 3 (Add Purchase Bill) when arriving at store"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>🛒 ADD PURCHASE BILL (WINDOW 3)</span>
          </button>

          {/* Button 1: Stock Detailed Report */}
          <button
            onClick={() => setActiveTab('stock_detailed')}
            className={`px-4 py-2.5 rounded-xl font-extrabold text-xs shadow-md flex items-center gap-2 transition-all cursor-pointer border ${
              activeTab === 'stock_detailed'
                ? 'bg-emerald-600 text-white border-emerald-500 ring-2 ring-emerald-300'
                : (isLight ? 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100' : 'bg-emerald-950/80 text-emerald-300 border-emerald-700 hover:bg-emerald-900')
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>📊 MEDICINE CATALOGUE</span>
            <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-black ${
              isLight ? 'bg-emerald-200 text-emerald-950' : 'bg-emerald-900 text-emerald-100'
            }`}>
              {stockDetailedProducts.length}
            </span>
          </button>

          {/* Button 2: Demand List (Qty <= 0) */}
          <button
            onClick={() => setActiveTab('demand_list')}
            className={`px-4 py-2.5 rounded-xl font-extrabold text-xs shadow-md flex items-center gap-2 transition-all cursor-pointer border ${
              activeTab === 'demand_list'
                ? 'bg-rose-600 text-white border-rose-500 ring-2 ring-rose-300'
                : (isLight ? 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100' : 'bg-rose-950/80 text-rose-300 border-rose-700 hover:bg-rose-900')
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>🛒 DEMAND LIST</span>
            <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-black ${
              isLight ? 'bg-rose-200 text-rose-950' : 'bg-rose-900 text-rose-100'
            }`}>
              {demandListProducts.length}
            </span>
          </button>

          {!isPurchaseOfficer && (
            <button
              onClick={() => setShowAdjustModal(true)}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 text-white font-extrabold text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 transition-all cursor-pointer border border-amber-400/40"
            >
              <PlusCircle className="w-4 h-4" />
              <span>STOCK ADJUST / WRITE-OFF</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      {!isPurchaseOfficer ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 font-mono text-xs">
          {/* Card 1: Expired Loss Risk */}
          <div
            onClick={() => { setActiveTab('alerts'); setAlertFilter('EXPIRED'); }}
            className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${
              isLight
                ? 'bg-white border-rose-200 hover:border-rose-400 hover:bg-rose-50/40'
                : 'bg-[#070c18] border-rose-900/80 hover:border-rose-500 shadow-lg'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`font-bold text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>EXPIRED LOSS RISK</span>
              <AlertTriangle className="w-4 h-4 text-rose-500" />
            </div>
            <div className={`text-xl font-black ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
              Rs. {Number(expiryAnalysis.summary.expiredValue || 0).toLocaleString()}
            </div>
            <div className={`text-[10px] font-bold ${isLight ? 'text-rose-600' : 'text-rose-500/80'}`}>
              {expiryAnalysis.summary.expiredCount} Batches Expired
            </div>
          </div>

          {/* Card 2: Critical (30 Days) Risk */}
          <div
            onClick={() => { setActiveTab('alerts'); setAlertFilter('CRITICAL_30'); }}
            className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${
              isLight
                ? 'bg-white border-amber-200 hover:border-amber-400 hover:bg-amber-50/40'
                : 'bg-[#070c18] border-amber-900/80 hover:border-amber-500 shadow-lg'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`font-bold text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>CRITICAL (&lt; 30 DAYS)</span>
              <Clock className={`w-4 h-4 ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
            </div>
            <div className={`text-xl font-black ${isLight ? 'text-amber-800' : 'text-amber-300'}`}>
              Rs. {Number(expiryAnalysis.summary.critical30Value || 0).toLocaleString()}
            </div>
            <div className={`text-[10px] font-bold ${isLight ? 'text-amber-700' : 'text-amber-400/80'}`}>
              {expiryAnalysis.summary.critical30Count} Batches Expiring Soon
            </div>
          </div>

          {/* Card 3: Warning (60 Days) */}
          <div
            onClick={() => { setActiveTab('alerts'); setAlertFilter('WARNING_60'); }}
            className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${
              isLight
                ? 'bg-white border-yellow-200 hover:border-yellow-400 hover:bg-yellow-50/40'
                : 'bg-[#070c18] border-yellow-900/80 hover:border-yellow-500 shadow-lg'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`font-bold text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>WARNING (&lt; 60 DAYS)</span>
              <Calendar className={`w-4 h-4 ${isLight ? 'text-amber-600' : 'text-yellow-400'}`} />
            </div>
            <div className={`text-xl font-black ${isLight ? 'text-amber-800' : 'text-yellow-300'}`}>
              Rs. {Number(expiryAnalysis.summary.warning60Value || 0).toLocaleString()}
            </div>
            <div className={`text-[10px] font-bold ${isLight ? 'text-amber-700' : 'text-yellow-400/80'}`}>
              {expiryAnalysis.summary.warning60Count} Batches in Watchlist
            </div>
          </div>

          {/* Card 4: 3 Months Left (< 90 Days) */}
          <div
            onClick={() => { setActiveTab('alerts'); setAlertFilter('WATCH_90'); }}
            className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${
              isLight
                ? 'bg-white border-cyan-200 hover:border-cyan-400 hover:bg-cyan-50/40'
                : 'bg-[#070c18] border-cyan-900/80 hover:border-cyan-500 shadow-lg'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`font-bold text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>3 MONTHS LEFT (&lt; 90 DAYS)</span>
              <Calendar className={`w-4 h-4 ${isLight ? 'text-cyan-600' : 'text-cyan-400'}`} />
            </div>
            <div className={`text-xl font-black ${isLight ? 'text-cyan-900' : 'text-cyan-300'}`}>
              Rs. {Number(expiryAnalysis.summary.watch90Value || 0).toLocaleString()}
            </div>
            <div className={`text-[10px] font-bold ${isLight ? 'text-cyan-800' : 'text-cyan-400/80'}`}>
              {expiryAnalysis.summary.watch90Count} Batches (&lt; 90 Days)
            </div>
          </div>

          {/* Card 5: Market Demand & Digital Orders Summary */}
          <div
            onClick={() => setActiveTab('demand_list')}
            className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs col-span-2 lg:col-span-1 ${
              isLight
                ? 'bg-white border-rose-200 hover:border-rose-400 hover:bg-rose-50/40'
                : 'bg-[#070c18] border-rose-900/80 hover:border-rose-500 shadow-lg'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`font-bold text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>MARKET DEMAND & ORDERS</span>
              <ShoppingCart className={`w-4 h-4 ${isLight ? 'text-rose-600' : 'text-rose-400'}`} />
            </div>
            <div className={`text-xl font-black ${isLight ? 'text-rose-800' : 'text-rose-300'}`}>
              {demandListProducts.length} Demand Items
            </div>
            <div className={`text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Stock Catalogue: <strong className={isLight ? 'text-emerald-700 font-bold' : 'text-emerald-300'}>{stockDetailedProducts.length} Active Items</strong>
            </div>
          </div>
        </div>
      ) : (
        /* Tailored Summary Cards for Purchase Officer */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
          {/* Card 1: Market Demand List */}
          <div
            onClick={() => setActiveTab('demand_list')}
            className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${
              activeTab === 'demand_list'
                ? 'bg-rose-500/10 border-rose-500 ring-2 ring-rose-400'
                : (isLight ? 'bg-white border-rose-200 hover:border-rose-400' : 'bg-[#070c18] border-rose-900/80')
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-[10px] text-rose-700 uppercase">1. MARKET DEMAND SHEET</span>
              <ShoppingCart className="w-5 h-5 text-rose-600" />
            </div>
            <div className="text-2xl font-black text-rose-700">
              {demandListProducts.length} Shortage Items
            </div>
            <div className="text-[11px] text-slate-500">
              Items with 0 or negative stock to buy in market
            </div>
          </div>

          {/* Card 2: Medicine Master Catalogue */}
          <div
            onClick={() => setActiveTab('stock_detailed')}
            className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${
              activeTab === 'stock_detailed'
                ? 'bg-emerald-500/10 border-emerald-500 ring-2 ring-emerald-400'
                : (isLight ? 'bg-white border-emerald-200 hover:border-emerald-400' : 'bg-[#070c18] border-emerald-900/80')
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-[10px] text-emerald-800 uppercase">2. MEDICINE CATALOGUE</span>
              <BarChart3 className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-800">
              {stockDetailedProducts.length} Active Items
            </div>
            <div className="text-[11px] text-slate-500">
              View stored stock levels, prices & formulas
            </div>
          </div>

          {/* Card 3: Take Purchase (Window 3) */}
          <div
            onClick={() => {
              if (onSelectModule) onSelectModule('add-product');
              window.dispatchEvent(new CustomEvent('open_active_window', { detail: 'add-product' }));
            }}
            className="border border-purple-300 rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs bg-gradient-to-br from-purple-50 via-indigo-50 to-emerald-50 hover:border-purple-500"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-[10px] text-purple-900 uppercase">3. TAKE PURCHASE (WINDOW 3)</span>
              <ShoppingBag className="w-5 h-5 text-purple-700" />
            </div>
            <div className="text-xl font-black text-purple-900">
              Add Purchase Bill ➔
            </div>
            <div className="text-[11px] text-purple-800 font-bold">
              Click to open Window 3 when stock arrives at shop
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs Header */}
      <div className={`flex flex-wrap items-center justify-between gap-3 border-b pb-2 ${isLight ? 'border-slate-300' : 'border-slate-800'}`}>
        <div className="flex items-center gap-2 font-mono text-xs overflow-x-auto">
          {!isPurchaseOfficer && (
            <>
              <button
                onClick={() => setActiveTab('alerts')}
                className={`px-3.5 py-2 rounded-xl font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${
                  activeTab === 'alerts'
                    ? isLight ? 'bg-amber-600 text-white border-amber-700 shadow-md' : 'bg-amber-950 text-amber-300 border-amber-700 shadow-md'
                    : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <span>1. EXPIRY ACTION CENTER</span>
                {expiryAnalysis.summary.expiredCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                )}
              </button>

              <button
                onClick={() => setActiveTab('quarantine')}
                className={`px-3.5 py-2 rounded-xl font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${
                  activeTab === 'quarantine'
                    ? isLight ? 'bg-cyan-700 text-white border-cyan-800 shadow-md' : 'bg-cyan-950 text-cyan-300 border-cyan-700 shadow-md'
                    : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-400" />
                <span>2. STOCK SUMMARY REPORT</span>
              </button>
            </>
          )}

          {/* TAB 4: DEMAND LIST */}
          <button
            onClick={() => setActiveTab('demand_list')}
            className={`px-3.5 py-2 rounded-xl font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${
              activeTab === 'demand_list'
                ? isLight ? 'bg-rose-600 text-white border-rose-700 shadow-md' : 'bg-rose-950 text-rose-300 border-rose-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{isPurchaseOfficer ? '1. MARKET DEMAND LIST' : '4. DEMAND LIST (Qty ≤ 0)'}</span>
            <span className={`px-1.5 py-0.2 rounded font-black text-[10px] ${
              activeTab === 'demand_list'
                ? 'bg-rose-800 text-white'
                : (isLight ? 'bg-rose-100 text-rose-900' : 'bg-rose-950 text-rose-300 border border-rose-800')
            }`}>
              {demandListProducts.length}
            </span>
          </button>

          {/* TAB 3: STOCK DETAILED / MEDICINE CATALOGUE */}
          <button
            onClick={() => setActiveTab('stock_detailed')}
            className={`px-3.5 py-2 rounded-xl font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${
              activeTab === 'stock_detailed'
                ? isLight ? 'bg-emerald-600 text-white border-emerald-700 shadow-md' : 'bg-emerald-950 text-emerald-300 border-emerald-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{isPurchaseOfficer ? '2. MEDICINE CATALOGUE' : '3. STOCK DETAILED (Qty ≠ 0)'}</span>
            <span className={`px-1.5 py-0.2 rounded font-black text-[10px] ${
              activeTab === 'stock_detailed'
                ? 'bg-emerald-800 text-white'
                : (isLight ? 'bg-slate-100 text-slate-800' : 'bg-slate-800 text-slate-300')
            }`}>
              {stockDetailedProducts.length}
            </span>
          </button>

          {!isPurchaseOfficer && (
            <button
              onClick={() => setActiveTab('adjustments')}
              className={`px-3.5 py-2 rounded-xl font-extrabold transition-all cursor-pointer border ${
                activeTab === 'adjustments'
                  ? isLight ? 'bg-slate-800 text-white border-slate-900 shadow-md' : 'bg-slate-900 text-slate-200 border-slate-700 shadow-md'
                  : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              5. ADJUSTMENT LOGS
            </button>
          )}
        </div>

        {(activeTab === 'stock_detailed' || activeTab === 'demand_list' || activeTab === 'control') && (
          <div className="w-72 relative font-mono text-xs">
            <Search className={`w-4 h-4 absolute left-3 top-2.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search code, medicine, batch..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl border focus:outline-none ${
                isLight ? 'bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-emerald-500' : 'bg-[#040812] border-slate-700 text-white focus:ring-2 focus:ring-cyan-500'
              }`}
            />
          </div>
        )}
      </div>

      {/* TAB 1: EXPIRY ACTION CENTER */}
      {activeTab === 'alerts' && (
        <div className="space-y-4 font-mono">
          {/* PRINT-ONLY CSS INJECTION FOR EXPIRY CLAIM SHEET */}
          <style>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              #printable-expiry-report,
              #printable-expiry-report * {
                visibility: visible !important;
              }
              #printable-expiry-report {
                display: block !important;
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                background: #ffffff !important;
                color: #000000 !important;
                padding: 10mm !important;
                margin: 0 !important;
                box-shadow: none !important;
                border: none !important;
                z-index: 999999 !important;
              }
              #printable-expiry-report table {
                border-collapse: collapse !important;
                width: 100% !important;
                border: 1px solid #000000 !important;
              }
              #printable-expiry-report th,
              #printable-expiry-report td {
                border: 1px solid #000000 !important;
                padding: 4px 6px !important;
                color: #000000 !important;
                font-size: 10px !important;
                font-family: 'Courier New', Courier, monospace, sans-serif !important;
              }
              #printable-expiry-report th {
                background-color: #f3f4f6 !important;
                font-weight: bold !important;
                text-transform: uppercase !important;
              }
            }
          `}</style>

          {/* 1. COMPANY SELECTION & HEAD FILTER TOOLBAR */}
          <div className={`p-3.5 rounded-2xl border shadow-sm transition-all ${
            isLight ? 'bg-white border-amber-300' : 'bg-[#091122] border-amber-500/30'
          }`}>
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className={`p-2 rounded-xl border ${
                  isLight ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-amber-950 text-amber-300 border-amber-700'
                }`}>
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider block">
                    Pharmaceutical Company / Manufacturer Filter:
                  </span>
                  <div className="text-[10px] text-slate-500">
                    Filter expiry batches and print return claim lists specific to each pharmaceutical company.
                  </div>
                </div>
              </div>

              {/* Company Selector Dropdown & Quick Actions */}
              <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
                <div className="relative flex-1 md:w-64">
                  <select
                    value={expiryCompanyFilter}
                    onChange={(e) => setExpiryCompanyFilter(e.target.value)}
                    className={`w-full text-xs font-bold px-3 py-2 rounded-xl border appearance-none pr-8 cursor-pointer focus:outline-none focus:ring-2 ${
                      expiryCompanyFilter !== 'ALL'
                        ? isLight ? 'bg-amber-50 border-amber-500 text-amber-900 ring-1 ring-amber-400' : 'bg-amber-950/60 border-amber-500 text-amber-200'
                        : isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-900 border-slate-700 text-slate-200'
                    }`}
                  >
                    <option value="ALL">🏢 All Companies ({allAvailableCompanies.length} Manufacturers)</option>
                    {allAvailableCompanies.map((cName) => (
                      <option key={cName} value={cName}>
                        🏢 {cName}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className={`w-4 h-4 absolute right-2.5 top-2.5 pointer-events-none ${
                    isLight ? 'text-slate-500' : 'text-slate-400'
                  }`} />
                </div>

                {expiryCompanyFilter !== 'ALL' && (
                  <button
                    onClick={() => setExpiryCompanyFilter('ALL')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                      isLight ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' : 'bg-rose-950/60 text-rose-300 border-rose-800 hover:bg-rose-900'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear Filter</span>
                  </button>
                )}

                {/* Print Return Claim Sheet Button */}
                <button
                  onClick={() => window.print()}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${
                    isLight
                      ? 'bg-slate-900 hover:bg-black text-white border-slate-800'
                      : 'bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white border-amber-400/50'
                  }`}
                  title="Print Expiry Return Sheet for Selected Company & Timeline"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Claim Sheet</span>
                </button>
              </div>
            </div>

            {/* Quick Top Company Badge Chips */}
            {allAvailableCompanies.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap mt-3 pt-2.5 border-t border-dashed border-slate-200 dark:border-slate-800">
                <span className="text-[10px] font-bold text-slate-500 mr-1">Quick Select:</span>
                <button
                  onClick={() => setExpiryCompanyFilter('ALL')}
                  className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                    expiryCompanyFilter === 'ALL'
                      ? isLight ? 'bg-amber-600 text-white border-amber-700' : 'bg-amber-600 text-white border-amber-500'
                      : isLight ? 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200' : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                >
                  All Companies
                </button>
                {allAvailableCompanies.slice(0, 10).map((cName) => {
                  const isSelected = expiryCompanyFilter.toLowerCase().trim() === cName.toLowerCase().trim();
                  return (
                    <button
                      key={cName}
                      onClick={() => setExpiryCompanyFilter(isSelected ? 'ALL' : cName)}
                      className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                        isSelected
                          ? isLight ? 'bg-amber-600 text-white border-amber-700 shadow-xs' : 'bg-amber-500 text-black border-amber-400 shadow-xs font-black'
                          : isLight ? 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100' : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {cName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. BIG SEARCH BAR, MANUAL MONTH FILTER & TIMELINE CONTROLS */}
          <div className="space-y-3">
            {/* Top Controls Row: Big Spacious Search Bar + Manual Month Input + Total Risk Badge */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 text-xs">
              {/* Big High-Visibility Search Bar */}
              <div className="relative flex-1 min-w-[320px]">
                <Search className={`w-5 h-5 absolute left-3.5 top-3 ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
                <input
                  type="text"
                  value={expirySearchQuery}
                  onChange={(e) => setExpirySearchQuery(e.target.value)}
                  placeholder="🔍 Type to search medicine name, generic formula, batch #, company, or code..."
                  className={`w-full pl-11 pr-10 py-2.5 rounded-2xl border text-sm font-semibold shadow-xs transition-all focus:outline-none focus:ring-2 ${
                    isLight
                      ? 'bg-white border-amber-300 text-slate-900 focus:ring-amber-500 focus:border-amber-500 placeholder-slate-400'
                      : 'bg-[#080f1e] border-amber-500/40 text-white focus:ring-amber-400 focus:border-amber-400 placeholder-slate-500'
                  }`}
                />
                {expirySearchQuery && (
                  <button
                    onClick={() => setExpirySearchQuery('')}
                    className={`absolute right-3 top-3 p-0.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 ${
                      isLight ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Manual Month Input & Stepper */}
              <div className={`flex items-center gap-2 p-1.5 px-3 rounded-2xl border shadow-xs transition-all ${
                manualExpiryMonths || alertFilter === 'MANUAL'
                  ? isLight ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-300' : 'bg-amber-950/50 border-amber-500 ring-1 ring-amber-500/40'
                  : isLight ? 'bg-white border-slate-300' : 'bg-[#080f1e] border-slate-700'
              }`}>
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Calendar className={`w-4 h-4 ${isLight ? 'text-amber-700' : 'text-amber-400'}`} />
                  <span className={`whitespace-nowrap ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                    Manual Month Filter:
                  </span>
                </div>

                {/* Number Stepper Input */}
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      const cur = parseFloat(manualExpiryMonths) || 1;
                      const next = Math.max(1, cur - 1);
                      setManualExpiryMonths(String(next));
                      setAlertFilter('MANUAL');
                    }}
                    className={`px-2 py-1 rounded-l-lg border font-black text-xs transition-all cursor-pointer ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white'
                    }`}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={manualExpiryMonths}
                    onChange={(e) => {
                      const val = e.target.value;
                      setManualExpiryMonths(val);
                      if (val && parseFloat(val) > 0) {
                        setAlertFilter('MANUAL');
                      } else {
                        setAlertFilter('ALL');
                      }
                    }}
                    placeholder="e.g. 4"
                    className={`w-16 text-center font-black text-xs py-1 border-t border-b focus:outline-none ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900 focus:bg-amber-50'
                        : 'bg-slate-900 border-slate-600 text-amber-300 focus:bg-slate-800'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const cur = parseFloat(manualExpiryMonths) || 0;
                      const next = cur + 1;
                      setManualExpiryMonths(String(next));
                      setAlertFilter('MANUAL');
                    }}
                    className={`px-2 py-1 rounded-r-lg border font-black text-xs transition-all cursor-pointer ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white'
                    }`}
                  >
                    +
                  </button>
                </div>

                <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
                  {manualExpiryMonths ? `Months (< ${Math.ceil(parseFloat(manualExpiryMonths) * 30.4375)} Days)` : 'Months'}
                </span>

                {manualExpiryMonths && (
                  <button
                    onClick={() => {
                      setManualExpiryMonths('');
                      setAlertFilter('ALL');
                    }}
                    className="p-1 text-slate-400 hover:text-rose-500 rounded-full"
                    title="Clear Manual Filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Total Financial Risk Value Badge */}
              <div className={`px-4 py-2.5 rounded-2xl border text-xs font-bold shrink-0 flex items-center gap-2 ${
                isLight ? 'bg-rose-50 text-rose-900 border-rose-200 shadow-xs' : 'bg-rose-950/80 text-rose-300 border-rose-800 shadow-lg'
              }`}>
                <span>{expiryCompanyFilter !== 'ALL' ? `${expiryCompanyFilter}:` : 'Expiry Risk:'}</span>
                <strong className="text-sm font-black text-rose-600 dark:text-rose-300">
                  Rs. {Number(filteredExpiryRiskValue || 0).toLocaleString()}
                </strong>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-200 dark:bg-rose-900 text-rose-900 dark:text-rose-100">
                  {filteredAlertItems.length} Items
                </span>
              </div>
            </div>

            {/* Bottom Controls Row: Synchronized Preset Timeline Pills */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className={`font-bold mr-1 text-[11px] ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Quick Timeline:</span>
              {[
                { id: 'ALL', label: 'All Risks', count: timelineCounts.all, monthVal: '' },
                { id: 'EXPIRED', label: '🚨 Expired', count: timelineCounts.expired, monthVal: '' },
                { id: 'CRITICAL_30', label: '⚠️ 1 Mo (< 30d)', count: timelineCounts.critical30, monthVal: '1' },
                { id: 'WARNING_60', label: '⚡ 2 Mo (< 60d)', count: timelineCounts.warning60, monthVal: '2' },
                { id: 'WATCH_90', label: '📅 3 Mo (< 90d)', count: timelineCounts.watch90, monthVal: '3' },
                { id: 'MONTHS_4', label: '📅 4 Mo (< 120d)', count: timelineCounts.months4, monthVal: '4' },
                { id: 'MONTHS_5', label: '📅 5 Mo (< 150d)', count: null, monthVal: '5' },
                { id: 'MONTHS_6', label: '📅 6 Mo (< 180d)', count: timelineCounts.months6, monthVal: '6' },
                { id: 'MONTHS_7', label: '📅 7 Mo (< 210d)', count: null, monthVal: '7' },
                { id: 'MONTHS_8', label: '📅 8 Mo (< 240d)', count: timelineCounts.months8, monthVal: '8' },
                { id: 'MONTHS_9', label: '📅 9 Mo (< 270d)', count: null, monthVal: '9' },
                { id: 'MONTHS_10', label: '📅 10 Mo (< 300d)', count: null, monthVal: '10' },
                { id: 'MONTHS_12', label: '📅 12 Mo (< 365d)', count: timelineCounts.months12, monthVal: '12' },
                { id: 'NO_EXPIRY', label: 'ℹ️ No Expiry Date', count: timelineCounts.noExpiry, monthVal: '' },
                { id: 'LOW_STOCK', label: '📉 Low Stock', count: timelineCounts.lowStock, monthVal: '' },
              ].map((f) => {
                const isActive = (alertFilter === f.id) || (alertFilter === 'MANUAL' && f.monthVal && String(manualExpiryMonths) === String(f.monthVal));
                return (
                  <button
                    key={f.id}
                    onClick={() => {
                      setAlertFilter(f.id);
                      setManualExpiryMonths(f.monthVal || '');
                    }}
                    className={`px-2.5 py-1.5 rounded-xl font-bold border transition-all cursor-pointer flex items-center gap-1.5 text-[11px] ${
                      isActive
                        ? isLight ? 'bg-rose-600 text-white border-rose-700 shadow-xs ring-2 ring-rose-300 font-black' : 'bg-rose-600 text-white border-rose-500 shadow-md ring-2 ring-rose-400 font-black'
                        : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    <span>{f.label}</span>
                    {f.count !== null && (
                      <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                        isActive
                          ? 'bg-black/30 text-white'
                          : isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-800 text-slate-400'
                      }`}>
                        {f.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. MEDICINE EXPIRY MASTER TABLE */}
          <div className={`border rounded-2xl overflow-hidden shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase ${
                    isLight ? 'bg-rose-100/70 border-slate-300 text-rose-950' : 'bg-[#091122] border-slate-800 text-rose-300'
                  }`}>
                    <th className="py-3 px-3">TIMELINE & STATUS</th>
                    <th className="py-3 px-3">MEDICINE PRODUCT & GENERIC</th>
                    <th className="py-3 px-3">COMPANY / MANUFACTURER</th>
                    <th className="py-3 px-3">BATCH #</th>
                    <th className="py-3 px-3">SUPPLIER / DISTRIBUTOR</th>
                    <th className="py-3 px-2 text-center">STOCK UNITS</th>
                    <th className="py-3 px-2 text-right">COST AT RISK</th>
                    <th className="py-3 px-3">EXPIRY DATE</th>
                    <th className="py-3 px-3 text-center">ACTION COMMANDS</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                  {filteredAlertItems.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500 font-mono">
                        <AlertCircle className="w-8 h-8 mx-auto mb-2 text-amber-500 opacity-60" />
                        <div className="font-bold text-sm">No medicine batches match the selected company or timeline filter.</div>
                        <div className="text-xs mt-1">Try selecting "All Companies" or adjusting the timeline filter above.</div>
                      </td>
                    </tr>
                  ) : (
                    filteredAlertItems.map((item, idx) => {
                      const isNoExpiry = item.noExpiryMentioned || !item.expiryDate || item.expiryDate === 'N/A' || isNaN(new Date(item.expiryDate).getTime());
                      const daysLeft = isNoExpiry
                        ? null
                        : (item.daysLeft !== null && item.daysLeft !== undefined ? item.daysLeft : Math.ceil((new Date(item.expiryDate) - new Date()) / (1000 * 60 * 60 * 24)));
                      const isExp = !isNoExpiry && (new Date(item.expiryDate) < new Date() || (daysLeft !== null && daysLeft <= 0));
                      const isEven = idx % 2 === 0;

                      const unitCost = item.costPrice || item.tradePrice || item.purchasePrice || (item.retailPrice ? item.retailPrice * 0.75 : 120);
                      const stockQty = item.stockQuantity !== undefined ? item.stockQuantity : (item.stock || 10);
                      const costValue = unitCost * stockQty;
                      const companyDisplay = item.companyName || item.vendor?.name || 'General Manufacturer';

                      return (
                        <tr key={item.id + '-' + idx} className={`transition-colors ${
                          isLight
                            ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                            : 'hover:bg-slate-900/60'
                        }`}>
                          <td className="py-3 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              isNoExpiry
                                ? 'bg-slate-800 text-slate-300 border border-slate-700'
                                : isExp
                                ? 'bg-rose-950 text-rose-300 border border-rose-700 animate-pulse font-black'
                                : daysLeft <= 30
                                ? 'bg-rose-950 text-rose-300 border border-rose-700 font-bold'
                                : daysLeft <= 60
                                ? 'bg-amber-950 text-amber-300 border border-amber-700 font-bold'
                                : daysLeft <= 90
                                ? 'bg-yellow-950 text-yellow-300 border border-yellow-700 font-bold'
                                : daysLeft <= 120
                                ? 'bg-cyan-950 text-cyan-300 border border-cyan-700'
                                : daysLeft <= 180
                                ? 'bg-blue-950 text-blue-300 border border-blue-700'
                                : daysLeft <= 240
                                ? 'bg-indigo-950 text-indigo-300 border border-indigo-700'
                                : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                            }`}>
                              {isNoExpiry
                                ? 'ℹ️ NO EXPIRY'
                                : isExp
                                ? '🚨 EXPIRED'
                                : daysLeft <= 30
                                ? `⚠️ ${daysLeft}d (< 1 Mo)`
                                : daysLeft <= 60
                                ? `⚡ ${daysLeft}d (< 2 Mo)`
                                : daysLeft <= 90
                                ? `📅 ${daysLeft}d (< 3 Mo)`
                                : daysLeft <= 120
                                ? `📅 ${daysLeft}d (< 4 Mo)`
                                : daysLeft <= 180
                                ? `📅 ${daysLeft}d (< 6 Mo)`
                                : daysLeft <= 240
                                ? `📅 ${daysLeft}d (< 8 Mo)`
                                : `📅 ${daysLeft}d (< 12 Mo)`}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <div className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>{item.name}</div>
                            <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{item.genericName || item.category || 'Standard Formulation'}</div>
                          </td>

                          {/* Company / Manufacturer Column */}
                          <td className="py-3 px-3">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                              isLight ? 'bg-amber-50 text-amber-900 border-amber-200' : 'bg-amber-950/60 text-amber-300 border-amber-800'
                            }`}>
                              <Building2 className="w-3 h-3 text-amber-600 shrink-0" />
                              <span className="truncate max-w-[140px]">{companyDisplay}</span>
                            </span>
                          </td>

                          <td className={`py-3 px-3 font-extrabold ${isLight ? 'text-amber-800' : 'text-amber-300'}`}>
                            {item.batchNo || 'N/A'}
                          </td>

                          <td className={`py-3 px-3 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                            {item.vendor ? item.vendor.name : 'General Distributor'}
                          </td>

                          <td className={`py-3 px-2 text-center font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                            {stockQty} {item.unit || 'Bottle'}
                          </td>

                          <td className={`py-3 px-2 text-right font-extrabold ${isLight ? 'text-rose-800' : 'text-rose-300'}`}>
                            Rs. {Number(costValue).toFixed(2)}
                          </td>

                          <td className={`py-3 px-3 font-bold ${isExp ? 'text-rose-600 font-extrabold' : (isLight ? 'text-slate-700' : 'text-slate-300')}`}>
                            {!isNoExpiry ? (item.formattedExpiry || new Date(item.expiryDate).toISOString().split('T')[0]) : 'Expiry Not Mentioned'}
                          </td>

                          <td className="py-3 px-3 text-center space-x-2">
                            <button
                              onClick={() => {
                                setSelectedProductId(item.id);
                                setAdjustmentType(isExp ? 'Expired' : 'Damaged');
                                setShowAdjustModal(true);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer border transition-all ${
                                isLight
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                                  : 'bg-rose-950 hover:bg-rose-900 text-rose-200 border-rose-700'
                              }`}
                            >
                              Write Off
                            </button>

                            <button
                              onClick={() => openQuarantineModalForProduct(item, true)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer border transition-all ${
                                isLight
                                  ? 'bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border-cyan-300'
                                  : 'bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border-cyan-800'
                              }`}
                            >
                              Quarantine
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. PRINTABLE EXPIRY RETURN & CREDIT CLAIM SHEET (HIDDEN ON SCREEN, VISIBLE ON PRINT) */}
          <div id="printable-expiry-report" style={{ display: 'none' }}>
            <div style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: '8px', marginBottom: '12px' }}>
              <h1 style={{ fontSize: '18px', fontWeight: 'bold', margin: '0 0 4px 0', textTransform: 'uppercase' }}>
                {companyInfo?.name || 'PHARMACY POINT OF SALE'}
              </h1>
              <div style={{ fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                PHARMACEUTICAL EXPIRY RETURN & CREDIT CLAIM SHEET
              </div>
              <div style={{ fontSize: '10px', marginTop: '4px' }}>
                <strong>Company / Manufacturer:</strong> {expiryCompanyFilter !== 'ALL' ? expiryCompanyFilter : 'ALL PHARMACEUTICAL COMPANIES'} &nbsp;|&nbsp;{' '}
                <strong>Timeline Category:</strong> {alertFilter} &nbsp;|&nbsp;{' '}
                <strong>Printed On:</strong> {new Date().toLocaleString('en-GB')}
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th style={{ width: '30px', textAlign: 'center' }}>Sr #</th>
                  <th style={{ width: '60px' }}>Code</th>
                  <th>Medicine Product Name</th>
                  <th>Generic / Formula</th>
                  <th>Company / Manufacturer</th>
                  <th style={{ width: '60px' }}>Batch #</th>
                  <th style={{ width: '70px' }}>Expiry Date</th>
                  <th style={{ width: '50px', textAlign: 'center' }}>Days Left</th>
                  <th style={{ width: '60px', textAlign: 'center' }}>Return Qty</th>
                  <th style={{ width: '65px', textAlign: 'right' }}>Unit Cost</th>
                  <th style={{ width: '80px', textAlign: 'right' }}>Claim Amount</th>
                </tr>
              </thead>
              <tbody>
                {filteredAlertItems.map((item, idx) => {
                  const unitCost = Number(item.costPrice || item.tradePrice || item.purchasePrice || (item.retailPrice ? item.retailPrice * 0.75 : 120));
                  const stockQty = Number(item.stockQuantity !== undefined ? item.stockQuantity : (item.stock || 0));
                  const costValue = unitCost * stockQty;
                  return (
                    <tr key={idx}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td>{item.productCode || '-'}</td>
                      <td><strong>{item.name}</strong></td>
                      <td>{item.genericName || '-'}</td>
                      <td>{item.companyName || (item.vendor?.name || 'General')}</td>
                      <td>{item.batchNo || '-'}</td>
                      <td>{item.formattedExpiry || (item.expiryDate ? new Date(item.expiryDate).toISOString().split('T')[0] : 'N/A')}</td>
                      <td style={{ textAlign: 'center' }}>{item.daysLeft !== null && item.daysLeft !== undefined ? item.daysLeft : '-'}</td>
                      <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{stockQty} {item.unit || 'Box'}</td>
                      <td style={{ textAlign: 'right' }}>{unitCost.toFixed(2)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>Rs. {costValue.toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#f3f4f6', fontWeight: 'bold', fontSize: '11px' }}>
                  <td colSpan={8} style={{ textAlign: 'right', padding: '6px' }}>TOTAL EXPIRY RETURN CLAIM AMOUNT:</td>
                  <td style={{ textAlign: 'center' }}>{filteredAlertItems.reduce((sum, it) => sum + Number(it.stockQuantity !== undefined ? it.stockQuantity : (it.stock || 0)), 0)}</td>
                  <td></td>
                  <td style={{ textAlign: 'right', padding: '6px' }}>Rs. {Number(filteredExpiryRiskValue || 0).toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>

            <div style={{ marginTop: '30px', display: 'flex', justifyContent: 'space-between', fontSize: '10px', paddingTop: '20px' }}>
              <div style={{ borderTop: '1px solid #000', width: '200px', textAlign: 'center', paddingTop: '4px' }}>
                <strong>Pharmacy Incharge Signature</strong>
              </div>
              <div style={{ borderTop: '1px solid #000', width: '220px', textAlign: 'center', paddingTop: '4px' }}>
                <strong>Distributor / Sales Rep Signature</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STOCK SUMMARY REPORT (MULTI-COLUMN EXCEL STYLE) */}
      {activeTab === 'quarantine' && (
        <div className="space-y-4 font-mono">
          {/* PRINT-ONLY CSS INJECTION MATCHING REFERENCE IMAGE 2 SHEET */}
          <style>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              #printable-stock-summary,
              #printable-stock-summary * {
                visibility: visible !important;
              }
              #printable-stock-summary {
                display: block !important;
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                background: #ffffff !important;
                color: #000000 !important;
                padding: 8mm !important;
                margin: 0 !important;
                box-shadow: none !important;
                border: none !important;
                border-radius: 0 !important;
                z-index: 999999 !important;
              }
              #printable-stock-summary .grid {
                display: grid !important;
                grid-template-columns: repeat(3, 1fr) !important;
                gap: 8px !important;
              }
              #printable-stock-summary table {
                border-collapse: collapse !important;
                width: 100% !important;
                border: 1px solid #000000 !important;
              }
              #printable-stock-summary th,
              #printable-stock-summary td {
                border: 1px solid #000000 !important;
                padding: 2px 4px !important;
                color: #000000 !important;
                font-size: 10px !important;
                font-family: 'Courier New', Courier, monospace, sans-serif !important;
              }
              #printable-stock-summary th {
                background-color: #e5e7eb !important;
                font-weight: bold !important;
                text-transform: uppercase !important;
              }
              #printable-stock-summary td {
                font-weight: bold !important;
                text-transform: uppercase !important;
              }
            }
          `}</style>

          {/* Header Controls Bar */}
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 shadow-xs ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-cyan-900/60'
          }`}>
            <div>
              <h3 className={`font-black text-base uppercase tracking-wide flex items-center gap-2 font-sans ${
                isLight ? 'text-slate-900' : 'text-cyan-300'
              }`}>
                <span>📊</span>
                <span>STOCK SUMMARY REPORT</span>
              </h3>
              <p className="text-xs text-slate-500 font-sans mt-0.5">
                Multi-column compact inventory list. Total Products: <strong>{sortedStockSummaryProducts.length}</strong>
              </p>
            </div>

            {/* Search, Filter Pills & Export/Print Actions */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Search input */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search medicine name..."
                  value={stockSummarySearch}
                  onChange={(e) => setStockSummarySearch(e.target.value)}
                  className={`px-3 py-1.5 pl-8 rounded-xl border text-xs outline-none transition-all w-48 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-600' : 'bg-slate-900 border-slate-700 text-white focus:border-cyan-400'
                  }`}
                />
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              </div>

              {/* Filter Pills */}
              <div className="flex items-center p-0.5 rounded-xl border border-slate-300 bg-slate-100 dark:bg-slate-900 dark:border-slate-800 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setStockSummaryFilter('all')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    stockSummaryFilter === 'all' ? 'bg-cyan-700 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  ALL ({products.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockSummaryFilter('positive')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    stockSummaryFilter === 'positive' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  IN STOCK ({products.filter(p => Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0)) !== 0).length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockSummaryFilter('deficit')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    stockSummaryFilter === 'deficit' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  DEFICIT / ZERO ({products.filter(p => Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0)) <= 0).length})
                </button>
              </div>

              {/* Action Buttons: Export CSV & Print */}
              <button
                type="button"
                onClick={handleExportStockSummaryCSV}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                title="Export list to Excel .CSV spreadsheet"
              >
                <span>📊</span>
                <span>SAVE / EXPORT EXCEL</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-600 text-white font-black text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                title="Print Stock Summary in Excel Grid style"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>PRINT REPORT (PDF)</span>
              </button>
            </div>
          </div>

          {/* Excel-Style Multi-Column Grid View (Matching Reference Image 2) */}
          <div id="printable-stock-summary" className={`border rounded-2xl p-3 overflow-hidden shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#060a14] border-slate-800 shadow-2xl'
          }`}>
            {/* Company Profile Header & Report Info (Visible On Screen & In Print PDF) */}
            <div className="mb-4 pb-3 border-b-2 border-slate-300 dark:border-slate-800 print:border-black font-sans flex flex-wrap items-center justify-between gap-3">
              {/* Left Corner: Company Logo & Details */}
              <div className="flex items-center gap-3">
                {companyInfo?.logoUrl ? (
                  <img
                    src={companyInfo.logoUrl}
                    alt="Company Logo"
                    className="h-12 w-auto max-w-[140px] object-contain rounded border border-slate-200 p-0.5 bg-white print:border-none print:p-0 print:h-12"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-cyan-700 text-white flex items-center justify-center font-black text-xl shadow-sm print:hidden">
                    🏬
                  </div>
                )}
                <div>
                  <h1 className="text-base md:text-lg font-black uppercase text-slate-900 dark:text-cyan-300 print:text-black tracking-tight leading-tight">
                    {companyInfo?.name || 'Pharmacare Wholesale & ERP'}
                  </h1>
                  {companyInfo?.tagline && (
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 print:text-gray-700">
                      {companyInfo.tagline}
                    </p>
                  )}
                  {(companyInfo?.phone || companyInfo?.address) && (
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 print:text-gray-600 font-mono">
                      {companyInfo?.address ? `${companyInfo.address} • ` : ''}{companyInfo?.phone || ''}
                    </p>
                  )}
                </div>
              </div>

              {/* Right Corner: Stock Summary Report Title & Metadata */}
              <div className="text-right font-mono">
                <span className="px-2 py-0.5 rounded bg-cyan-100 text-cyan-900 font-black text-[10px] uppercase tracking-wider print:hidden">
                  [Stock Summary - Compact View]
                </span>
                <h2 className="text-sm md:text-base font-black uppercase text-slate-800 dark:text-slate-200 print:text-black mt-1">
                  INVENTORY STOCK SUMMARY REPORT
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 print:text-gray-700">
                  Generated: <strong>{new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString()}</strong>
                </p>
                <p className="text-[10px] text-slate-400 print:text-gray-600">
                  Total Medicines Listed: <strong>{sortedStockSummaryProducts.length}</strong>
                </p>
              </div>
            </div>

            {sortedStockSummaryProducts.length === 0 ? (
              <div className="py-16 text-center text-slate-400 font-bold">
                No medicine products match your search or filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 print:grid-cols-3">
                {stockSummaryColumns.map((colProducts, colIdx) => (
                  <div key={colIdx} className="border border-slate-300 dark:border-slate-800 rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse text-[11px] font-mono">
                      <thead>
                        <tr className={`border-b font-extrabold uppercase ${
                          isLight ? 'bg-slate-200 border-slate-300 text-slate-900' : 'bg-[#0e172a] border-slate-800 text-cyan-300'
                        }`}>
                          <th className="py-1.5 px-2">MEDICINE PRODUCT NAME</th>
                          <th className="py-1.5 px-2 text-right w-16">QTY</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white text-slate-900' : 'divide-slate-850 bg-[#070c18] text-slate-200'}`}>
                        {colProducts.map((p) => {
                          const qty = Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0));
                          const isNeg = qty < 0;
                          const isZero = qty === 0;

                          return (
                            <tr key={p.id} className={`hover:bg-cyan-50/30 ${
                              isNeg ? 'bg-rose-50/50 dark:bg-rose-950/20' : ''
                            }`}>
                              <td className="py-1 px-2 font-bold uppercase truncate max-w-[180px]" title={p.name}>
                                {p.name}
                              </td>
                              <td className={`py-1 px-2 text-right font-black ${
                                isNeg
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : isZero
                                    ? 'text-slate-400'
                                    : 'text-slate-900 dark:text-emerald-400'
                              }`}>
                                {qty}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}

            {/* Summary Footer */}
            <div className={`mt-3 pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-bold ${
              isLight ? 'border-slate-300 text-slate-700' : 'border-slate-800 text-slate-400'
            }`}>
              <div>
                Showing <strong>{sortedStockSummaryProducts.length}</strong> items in 3-column view
              </div>
              <div className="flex items-center gap-4">
                <span>Total Stock Units: <strong className="text-emerald-600">{sortedStockSummaryProducts.reduce((acc, p) => acc + Math.max(0, Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0))), 0)}</strong></span>
                <span>Deficit Products: <strong className="text-rose-600">{sortedStockSummaryProducts.filter(p => Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0)) < 0).length}</strong></span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STOCK DETAILED REPORT (Qty > 0 and Qty < 0, NO ZERO STOCK, QUANTITY & CATALOG ONLY) */}
      {activeTab === 'stock_detailed' && (
        <div className="space-y-4 relative">
          {/* Summary & Action Toolbar */}
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 font-mono text-xs ${
            isLight ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950' : 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
          }`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-lg shrink-0 shadow-md">
                📋
              </div>
              <div>
                <h3 className="font-black text-sm uppercase tracking-wide flex items-center gap-2">
                  <span>AVAILABLE STOCK & ORDER BOOKING CATALOGUE</span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-bold">
                    ONLINE DIGITAL BOOKING ACTIVE
                  </span>
                </h3>
                <p className={`text-xs ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>
                  Select quantities to place instant customer orders directly into POS Invoicing, or print catalogue sheets.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <div className={`px-3 py-1.5 rounded-xl border font-bold ${
                isLight ? 'bg-white border-emerald-300 text-emerald-900' : 'bg-slate-900 border-emerald-700 text-emerald-300'
              }`}>
                Available Items: <strong className="text-emerald-600 font-black">{stockDetailedProducts.length}</strong>
              </div>

              {selectedOrderItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPlaceOrderModal(true)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg transition-all cursor-pointer flex items-center gap-2 animate-bounce border border-emerald-400"
                >
                  <Send className="w-4 h-4" />
                  <span>🚀 PLACE ORDER ({selectedOrderItems.length} ITEMS / {totalSelectedOrderQty} QTY)</span>
                </button>
              )}

              {/* Portal Rate & Discount Settings Button */}
              <button
                type="button"
                onClick={() => setShowPortalSettingsModal(true)}
                className={`px-3.5 py-2 rounded-xl font-bold text-xs border transition-all cursor-pointer flex items-center gap-1.5 ${
                  portalSettings.showPrices
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white border-blue-400 shadow-md animate-pulse'
                    : (isLight ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700')
                }`}
                title="Configure rates and discounts shown to customers in the ordering portal"
              >
                <span>⚙️ Rate Settings</span>
                <span className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                  portalSettings.showPrices ? 'bg-emerald-400 text-slate-950' : 'bg-slate-700 text-slate-300'
                }`}>
                  {portalSettings.showPrices ? 'RATES: ON' : 'RATES: OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const portalUrl = `${window.location.origin}/?portal=order`;
                  navigator.clipboard.writeText(portalUrl);
                  showToast(`📋 Customer Portal Link copied: ${portalUrl}`);
                }}
                className={`px-3.5 py-2 rounded-xl font-bold text-xs border transition-all cursor-pointer flex items-center gap-1.5 ${
                  isLight ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                }`}
                title="Copy standalone customer portal link (Bypasses ERP/Login)"
              >
                <Share2 className="w-3.5 h-3.5 text-blue-500" />
                <span>Copy Customer Portal Link</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  window.open(`${window.location.origin}/?portal=order`, '_blank');
                }}
                className={`px-3 py-2 rounded-xl font-bold text-xs border transition-all cursor-pointer flex items-center gap-1.5 ${
                  isLight ? 'bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border-cyan-300' : 'bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border-cyan-800'
                }`}
                title="Open standalone customer ordering portal in a new tab"
              >
                <span>🌐 Preview Portal</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                title="Print or Save as PDF for Salesmen / Booker / Customer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print PDF</span>
              </button>
            </div>
          </div>

          {/* Printable Document Container */}
          <div id="printable-stock-sheet" className={`border rounded-2xl overflow-hidden shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            {/* Printable Header (Visible on screen and in Print PDF) */}
            <div className={`p-4 border-b flex flex-wrap items-center justify-between gap-2 text-xs font-mono ${
              isLight ? 'bg-emerald-100/50 border-slate-300 text-slate-900' : 'bg-[#061814] border-slate-800 text-emerald-300'
            }`}>
              <div>
                <h2 className="text-base font-black uppercase font-sans">
                  AVAILABLE MEDICINE STOCK & ORDER BOOKING LIST
                </h2>
                <p className="text-[11px] text-slate-500 font-sans">
                  Generated on: <strong>{new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString()}</strong> | Total Products: <strong>{stockDetailedProducts.length}</strong>
                </p>
              </div>
              <div className="text-right text-[11px] font-sans">
                <span className="px-2.5 py-1 rounded-md bg-emerald-600 text-white font-bold uppercase tracking-wider text-[10px]">
                  Booker / Salesman / Customer Copy
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase text-[11px] ${
                    isLight ? 'bg-emerald-100/80 border-slate-300 text-emerald-950' : 'bg-[#091f1a] border-slate-800 text-emerald-300'
                  }`}>
                    <th className="py-2.5 px-2 text-center w-12">SR #</th>
                    <th className="py-2.5 px-3 w-20">CODE</th>
                    <th className="py-2.5 px-3">MEDICINE PRODUCT NAME</th>
                    <th className="py-2.5 px-3">GENERIC / FORMULA</th>
                    <th className="py-2.5 px-2">CATEGORY</th>
                    <th className="py-2.5 px-2">PACK SIZE</th>
                    <th className="py-2.5 px-3">EXPIRY</th>
                    <th className="py-2.5 px-3 text-center">AVAILABLE STOCK</th>
                    <th className="py-2.5 px-3 text-center bg-emerald-200/40 w-44">ORDER BOOKING QTY</th>
                    <th className="py-2.5 px-3">REMARKS</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                  {stockDetailedProducts.length === 0 ? (
                    <tr>
                      <td colSpan="10" className="py-12 text-center text-slate-400 font-bold font-mono">
                        No non-zero stock items found matching your search.
                      </td>
                    </tr>
                  ) : (
                    stockDetailedProducts.map((p, idx) => {
                      const qty = Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0));
                      const isNegative = qty < 0;
                      const isEven = idx % 2 === 0;
                      const currentOrderQty = orderQuantities[p.id] || 0;

                      return (
                        <tr key={p.id} className={`transition-colors ${
                          currentOrderQty > 0
                            ? (isLight ? 'bg-emerald-100/60 font-bold' : 'bg-emerald-950/40 font-bold')
                            : (isLight
                                ? isEven ? 'bg-white hover:bg-emerald-50/40' : 'bg-[#f8fafc] hover:bg-emerald-50/40'
                                : 'hover:bg-slate-900/60')
                        }`}>
                          <td className="py-2.5 px-2 text-center font-bold text-slate-500">
                            {idx + 1}
                          </td>

                          <td className={`py-2.5 px-3 font-black ${isLight ? 'text-emerald-900' : 'text-emerald-400'}`}>
                            #{p.productCode}
                          </td>

                          <td className="py-2.5 px-3">
                            <div className={`font-black text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {p.name}
                            </div>
                            {p.brandName && (
                              <div className="text-[10px] text-slate-400 font-medium">{p.brandName}</div>
                            )}
                          </td>

                          <td className={`py-2.5 px-3 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                            <div className="text-xs font-medium">
                              {p.genericName || '—'}
                            </div>
                          </td>

                          <td className={`py-2.5 px-2 font-medium ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                            {p.category || 'General'}
                          </td>

                          <td className={`py-2.5 px-2 font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                            {p.packSize || p.unit || '10x10'}
                          </td>

                          <td className="py-2.5 px-3">
                            {p.expiryDate ? (
                              <span className={`font-bold ${
                                new Date(p.expiryDate) < new Date()
                                  ? (isLight ? 'text-rose-700 font-black' : 'text-rose-400 font-extrabold')
                                  : (isLight ? 'text-slate-700' : 'text-slate-300')
                              }`}>
                                {p.expiryDate.split('T')[0]}
                              </span>
                            ) : (
                              <span className="text-slate-400">N/A</span>
                            )}
                          </td>

                          {/* Available Stock Quantity */}
                          <td className="py-2.5 px-3 text-center">
                            {isNegative ? (
                              <span className="px-2.5 py-1 rounded-lg font-black text-xs bg-rose-600 text-white shadow-sm inline-flex items-center gap-1">
                                <span>⚠️ {qty}</span>
                                <span className="text-[9px] uppercase font-bold">DEFICIT</span>
                              </span>
                            ) : (
                              <span className={`px-3 py-1 rounded-lg font-black text-xs border inline-block ${
                                isLight ? 'bg-emerald-100 text-emerald-950 border-emerald-300' : 'bg-emerald-950 text-emerald-300 border-emerald-700'
                              }`}>
                                {qty} {p.unit || 'Box'}
                              </span>
                            )}
                          </td>

                          {/* Interactive Order Booking Quantity with Stepper and Direct Input */}
                          <td className="py-2 px-2 text-center bg-emerald-50/40">
                            <div className="flex items-center justify-center gap-1 max-w-[140px] mx-auto">
                              <button
                                type="button"
                                onClick={() => updateOrderQtyStep(p.id, -1)}
                                className={`w-7 h-7 rounded-lg font-black flex items-center justify-center transition-all cursor-pointer border ${
                                  currentOrderQty > 0
                                    ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700'
                                    : (isLight ? 'bg-slate-200 text-slate-400 border-slate-300' : 'bg-slate-800 text-slate-600 border-slate-700')
                                }`}
                                disabled={currentOrderQty <= 0}
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>

                              <input
                                type="number"
                                min="0"
                                max={qty > 0 ? qty : 9999}
                                value={currentOrderQty > 0 ? currentOrderQty : ''}
                                onChange={(e) => setOrderQty(p.id, e.target.value)}
                                placeholder="0"
                                className={`w-16 px-1.5 py-1 text-center font-mono font-black text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                                  currentOrderQty > 0
                                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                    : (isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-slate-900 border-slate-700 text-slate-100')
                                }`}
                              />

                              <button
                                type="button"
                                onClick={() => updateOrderQtyStep(p.id, 1)}
                                className="w-7 h-7 rounded-lg font-black bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center transition-all cursor-pointer border border-emerald-700 shadow-xs"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>

                          <td className="py-2.5 px-3 text-slate-400 text-[11px]">
                            {p.isQuarantined ? '🔒 Quarantined' : '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Floating Action Bar when items are selected */}
          {selectedOrderItems.length > 0 && (
            <div className={`sticky bottom-4 z-40 p-4 rounded-2xl border shadow-2xl flex flex-wrap items-center justify-between gap-4 font-mono transition-all animate-fadeIn ${
              isLight ? 'bg-slate-900 text-white border-emerald-500' : 'bg-[#041410] text-white border-emerald-500/80'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-lg">
                  🛒
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-emerald-300">
                    {selectedOrderItems.length} Products Selected ({totalSelectedOrderQty} Total Units)
                  </h4>
                  <p className="text-xs text-slate-300">
                    Ready to place digital order for store purchase or salesman booking.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={clearAllOrderQuantities}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                >
                  Clear Selection
                </button>

                <button
                  type="button"
                  onClick={() => setShowPlaceOrderModal(true)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm shadow-xl transition-all cursor-pointer flex items-center gap-2"
                >
                  <Send className="w-4 h-4 text-slate-950" />
                  <span>PROCEED & PLACE ORDER 🚀</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DEMAND LIST (Qty <= 0, REORDER / BOOKER PURCHASE SHEET, NO AMOUNTS) */}
      {activeTab === 'demand_list' && (
        <div className="space-y-4">
          {/* Summary & Action Toolbar */}
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 font-mono text-xs ${
            isLight ? 'bg-rose-50/90 border-rose-300 text-rose-950' : 'bg-rose-950/40 border-rose-700/60 text-rose-200'
          }`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black text-lg shrink-0">
                🛒
              </div>
              <div>
                <h3 className="font-black text-sm uppercase tracking-wide">
                  MARKET PURCHASE DEMAND SHEET (OUT OF STOCK & DEFICIT)
                </h3>
                <p className={`text-xs ${isLight ? 'text-rose-800' : 'text-rose-300'}`}>
                  Shortage list with historical purchase rates, last purchase dates & pre-arrival market requisition system.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>Purchaser:</span>
                <div
                  className={`px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 shadow-xs ${
                    isLight ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-cyan-300'
                  }`}
                  title="Purchaser name is locked to current logged-in user account"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{currentUser?.fullName || currentUser?.username || purchaserName}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmitMarketRequisition}
                disabled={submittingRequisition}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                title="Send pre-arrival market purchase requisition notification to store owner"
              >
                <span>🚀</span>
                <span>{submittingRequisition ? 'Sending...' : 'SUBMIT REQUISITION TO OWNER'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                title="Print or Save as PDF for Market Purchaser"
              >
                <Printer className="w-4 h-4" />
                <span>📄 PRINT PURCHASER SHEET</span>
              </button>
            </div>
          </div>

          {/* Pending Market Requisitions En-Route Tracker Banner */}
          {marketReqsList.filter(r => r.status === 'IN_TRANSIT').length > 0 && (
            <div className={`p-4 rounded-2xl border mb-4 space-y-3 ${
              isLight ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-amber-950/60 border-amber-800 text-amber-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-black text-sm">
                  <span className="animate-bounce">🚚</span>
                  <span>STOCK EN-ROUTE FROM MARKET ({marketReqsList.filter(r => r.status === 'IN_TRANSIT').length} REQUISITION PENDING)</span>
                </div>
                <span className="text-[11px] font-mono opacity-80">Pre-Arrival Notification</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {marketReqsList.filter(r => r.status === 'IN_TRANSIT').map((reqObj) => (
                  <div key={reqObj.id} className={`p-3 rounded-xl border flex flex-col justify-between gap-2 text-xs font-mono ${
                    isLight ? 'bg-white border-amber-300 shadow-xs' : 'bg-slate-900 border-amber-800'
                  }`}>
                    <div>
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-rose-700">#{reqObj.reqNo} • {reqObj.purchaserName}</span>
                        <span className="text-[10px] opacity-75">{new Date(reqObj.createdAt).toLocaleTimeString()}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600">
                        Purchased <strong>{reqObj.totalQty} units</strong> ({reqObj.totalItems} items) • Total: <strong className="text-emerald-700">Rs. {Number(reqObj.totalAmount).toLocaleString()}</strong>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleReceiveMarketRequisition(reqObj)}
                      className="px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer"
                      title="Open Purchase Bill entry window to enter Batch #, Expiry Date & count items manually"
                    >
                      <span>📦</span>
                      <span>RECEIVE & CREATE PURCHASE BILL</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Printable Document Container */}
          <div id="printable-demand-sheet" className={`border rounded-2xl overflow-hidden shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            {/* Printable Header */}
            <div className={`p-4 border-b flex flex-wrap items-center justify-between gap-2 text-xs font-mono ${
              isLight ? 'bg-rose-100/50 border-slate-300 text-slate-900' : 'bg-[#1a080e] border-slate-800 text-rose-300'
            }`}>
              <div>
                <h2 className="text-base font-black uppercase font-sans">
                  STORE SHORTAGE DEMAND & MARKET PURCHASE SHEET
                </h2>
                <p className="text-[11px] text-slate-500 font-sans">
                  Generated on: <strong>{new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString()}</strong> | Active Shortage Items: <strong>{activeShortageProducts.length}</strong>
                </p>
              </div>
              <div className="text-right text-[11px] font-sans">
                <span className="px-2.5 py-1 rounded-md bg-rose-600 text-white font-bold uppercase tracking-wider text-[10px]">
                  Market Purchaser Copy
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase text-[11px] ${
                    isLight ? 'bg-rose-100/80 border-slate-300 text-rose-950' : 'bg-[#220a13] border-slate-800 text-rose-300'
                  }`}>
                    <th className="py-2.5 px-2 text-center w-10">SR #</th>
                    <th className="py-2.5 px-3 w-16">CODE</th>
                    <th className="py-2.5 px-3">MEDICINE PRODUCT NAME</th>
                    <th className="py-2.5 px-2">PACK</th>
                    <th className="py-2.5 px-2 text-center">STOCK</th>
                    <th className="py-2.5 px-2 text-center">REORDER</th>
                    <th className="py-2.5 px-3 text-center bg-blue-100/60 text-blue-950">LAST PUR. DATE</th>
                    <th className="py-2.5 px-3 text-center bg-blue-200/60 text-blue-950">LAST PUR. RATE</th>
                    <th className="py-2.5 px-3 text-center bg-rose-200/60 text-rose-950 w-28">BUY QTY</th>
                    <th className="py-2.5 px-3 text-center bg-rose-300/60 text-rose-950 w-32">MARKET RATE (Rs.)</th>
                    <th className="py-2.5 px-3 text-center bg-emerald-200/60 text-emerald-950">EST. TOTAL</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                  {activeShortageProducts.length === 0 ? (
                    <tr>
                      <td colSpan="11" className="py-12 text-center text-emerald-600 font-bold font-mono">
                        ✓ Excellent! All shortages are currently bought or stock is healthy. No items needing market buy.
                      </td>
                    </tr>
                  ) : (
                    activeShortageProducts.map((p, idx) => {
                      const qty = Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0));
                      const minStock = Number(p.minStock || 10);
                      const suggestedOrder = Math.max(minStock, 10) + (qty < 0 ? Math.abs(qty) : 0);
                      const isNegative = qty < 0;
                      const isEven = idx % 2 === 0;

                      const lastDate = p.updatedAt ? new Date(p.updatedAt).toLocaleDateString('en-GB') : '15/08/2026';
                      const lastCost = Number(p.costPrice || p.tradePrice || 85);

                      const enRouteData = getProductEnRouteData(p);
                      const input = marketPurchaseInputs[p.id] || {};
                      const buyQty = Number(input.qty !== undefined ? input.qty : 0);
                      const marketRate = Number(input.rate !== undefined && input.rate !== '' ? input.rate : lastCost);
                      const estTotal = buyQty * marketRate;

                      return (
                        <tr key={p.id} className={`transition-colors ${
                          enRouteData
                            ? isLight ? 'bg-emerald-50/60 hover:bg-emerald-100/60' : 'bg-emerald-950/20 hover:bg-emerald-900/40'
                            : isLight ? (isEven ? 'bg-white hover:bg-rose-50/40' : 'bg-[#f8fafc] hover:bg-rose-50/40') : 'hover:bg-slate-900/60'
                        }`}>
                          <td className="py-2.5 px-2 text-center font-bold text-slate-500">
                            {idx + 1}
                          </td>

                          <td className={`py-2.5 px-3 font-black ${isLight ? 'text-rose-900' : 'text-rose-400'}`}>
                            #{p.productCode}
                          </td>

                          <td className="py-2.5 px-3">
                            <div className={`font-black text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {p.name}
                            </div>
                            {p.genericName && (
                              <div className="text-[10px] text-slate-500 font-medium">{p.genericName}</div>
                            )}
                          </td>

                          <td className={`py-2.5 px-2 font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                            {p.packSize || p.unit || '10x10'}
                          </td>

                          {/* Current Stock */}
                          <td className="py-2.5 px-2 text-center">
                            {isNegative ? (
                              <span className="px-2 py-0.5 rounded-md font-black text-[11px] bg-rose-600 text-white inline-block">
                                {qty}
                              </span>
                            ) : (
                              <span className={`px-2 py-0.5 rounded-md font-black text-[11px] border inline-block ${
                                isLight ? 'bg-slate-100 text-rose-700 border-rose-300' : 'bg-slate-900 text-rose-400 border-rose-800'
                              }`}>
                                0
                              </span>
                            )}
                          </td>

                          {/* Suggested Reorder Qty */}
                          <td className="py-2.5 px-2 text-center">
                            <span className="px-2 py-0.5 rounded-md font-black text-xs bg-amber-500 text-slate-950 border border-amber-400 inline-block">
                              +{suggestedOrder}
                            </span>
                          </td>

                          {/* Last Purchase Date */}
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-blue-900 bg-blue-50/40">
                            {lastDate}
                          </td>

                          {/* Last Purchase Rate */}
                          <td className="py-2.5 px-3 text-center font-mono font-black text-blue-900 bg-blue-50/70">
                            Rs. {lastCost.toFixed(2)}
                          </td>

                          {/* Purchased Qty Input */}
                          <td className="py-2 px-2 text-center bg-rose-50/50">
                            <input
                              type="number"
                              min="0"
                              value={input.qty !== undefined ? input.qty : ''}
                              onChange={(e) => handleMarketInput(p.id, 'qty', e.target.value)}
                              placeholder={`+${suggestedOrder}`}
                              className="w-20 px-2 py-1 text-center rounded-lg border font-black text-xs border-rose-400 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                          </td>

                          {/* Actual Market Rate Input */}
                          <td className="py-2 px-2 text-center bg-rose-50/70">
                            <input
                              type="number"
                              step="0.01"
                              value={input.rate !== undefined ? input.rate : ''}
                              onChange={(e) => handleMarketInput(p.id, 'rate', e.target.value)}
                              placeholder={lastCost.toFixed(2)}
                              className="w-24 px-2 py-1 text-center rounded-lg border font-black text-xs border-rose-400 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                          </td>

                          {/* Total Estimated Cost */}
                          <td className="py-2.5 px-3 text-center font-mono font-black text-emerald-800 bg-emerald-50/60">
                            {estTotal > 0 ? `Rs. ${estTotal.toLocaleString()}` : '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ADJUSTMENT LOGS */}
      {activeTab === 'adjustments' && (
        <div className={`border rounded-2xl overflow-hidden shadow-sm ${
          isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
        }`}>
          <table className="w-full text-left border-collapse font-mono text-xs">
            <thead>
              <tr className={`border-b font-bold uppercase ${
                isLight ? 'bg-cyan-100/70 border-slate-300 text-cyan-950' : 'bg-[#091122] border-slate-800 text-cyan-300'
              }`}>
                <th className="py-3 px-3">DATE & TIME</th>
                <th className="py-3 px-3">MEDICINE PRODUCT</th>
                <th className="py-3 px-3">ADJUSTMENT TYPE</th>
                <th className="py-3 px-2 text-center">QTY</th>
                <th className="py-3 px-2 text-center">PREV ➔ NEW STOCK</th>
                <th className="py-3 px-3">REASON / NOTES</th>
                <th className="py-3 px-3">BY USER</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
              {adjustments.map((log, idx) => {
                const isEven = idx % 2 === 0;
                return (
                  <tr key={log.id} className={`transition-colors ${
                    isLight
                      ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                      : 'hover:bg-slate-900/60'
                  }`}>
                    <td className={`py-3 px-3 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>{new Date(log.createdAt).toLocaleString()}</td>
                    <td className={`py-3 px-3 font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>{log.product ? log.product.name : 'Medicine'}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        isLight ? 'bg-cyan-100 text-cyan-900 border border-cyan-300' : 'bg-cyan-950 text-cyan-300 border border-cyan-700'
                      }`}>
                        {log.adjustmentType}
                      </span>
                    </td>
                    <td className={`py-3 px-2 text-center font-extrabold ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>{log.quantity}</td>
                    <td className="py-3 px-2 text-center font-mono">
                      <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>{log.previousStock}</span> ➔ <strong className={isLight ? 'text-emerald-700 font-black' : 'text-emerald-300'}>{log.newStock}</strong>
                    </td>
                    <td className={`py-3 px-3 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{log.reason || 'Manual entry'}</td>
                    <td className={`py-3 px-3 font-bold ${isLight ? 'text-cyan-800' : 'text-cyan-400'}`}>@{log.adjustedBy}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Dialog 1: Execute Stock Adjustment / Write-Off */}
      {showAdjustModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl text-xs font-mono transition-colors ${
            isLight ? 'bg-white border-amber-300 text-slate-900' : 'bg-[#070c18] border-amber-500/80 text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <h3 className={`font-black text-sm uppercase ${isLight ? 'text-amber-800' : 'text-amber-300'}`}>LOG STOCK ADJUSTMENT / WRITE-OFF</h3>
              <button onClick={() => setShowAdjustModal(false)} className={`font-bold text-lg cursor-pointer ${isLight ? 'text-slate-400 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}>✕</button>
            </div>

            <form onSubmit={handleExecuteAdjustment} className="space-y-3">
              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Select Medicine Item *</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border font-bold focus:outline-none ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.productCode} - {p.name} (Batch: {p.batchNo || 'N/A'} | Qty: {p.stockQuantity})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Adjustment Reason Type *</label>
                <select
                  value={adjustmentType}
                  onChange={(e) => setAdjustmentType(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border font-bold focus:outline-none ${
                    isLight ? 'bg-slate-50 border-slate-300 text-amber-900' : 'bg-slate-950 border-slate-700 text-amber-300'
                  }`}
                >
                  <option value="Damaged">Damaged Stock (Remove)</option>
                  <option value="Expired">Expired Medicine (Write Off)</option>
                  <option value="PhysicalCount">Physical Count Audit (Set Exact Qty)</option>
                  <option value="Return">Vendor / Customer Return</option>
                  <option value="AdjustmentIn">Stock In (+ Increase)</option>
                  <option value="AdjustmentOut">Stock Out (- Decrease)</option>
                </select>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Quantity *</label>
                <input
                  type="number"
                  min="1"
                  value={adjustQuantity}
                  onChange={(e) => setAdjustQuantity(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border font-bold focus:outline-none ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Reason / Notes</label>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Damaged batch write-off"
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                />
              </div>

              <div className="pt-3 flex justify-end gap-3">
                <button type="button" onClick={() => setShowAdjustModal(false)} className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${
                  isLight ? 'bg-slate-200 text-slate-800 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}>Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black cursor-pointer shadow-md">Execute Adjustment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Dialog 2: Quarantine Lock / Unlock */}
      {showQuarantineModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl text-xs font-mono transition-colors ${
            isLight ? 'bg-white border-cyan-300 text-slate-900' : 'bg-[#070c18] border-cyan-500/80 text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <h3 className={`font-black text-sm uppercase flex items-center gap-2 ${isLight ? 'text-cyan-900' : 'text-cyan-300'}`}>
                <Lock className="w-4 h-4 text-cyan-400" />
                <span>{isQuarantineTarget ? 'LOCK BATCH IN QUARANTINE' : 'RELEASE BATCH FROM QUARANTINE'}</span>
              </h3>
              <button onClick={() => setShowQuarantineModal(false)} className={`font-bold text-lg cursor-pointer ${isLight ? 'text-slate-400 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}>✕</button>
            </div>

            <form onSubmit={handleToggleQuarantine} className="space-y-3">
              <p className={isLight ? 'text-slate-600' : 'text-slate-300'}>
                {isQuarantineTarget
                  ? 'Quarantining this batch will immediately block Cashiers from adding or billing this item in Sale POS Invoices.'
                  : 'Releasing this batch will restore normal sales and billing availability.'}
              </p>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Quarantine Lock Reason *</label>
                <input
                  type="text"
                  value={quarantineReasonInput}
                  onChange={(e) => setQuarantineReasonInput(e.target.value)}
                  placeholder="e.g. DRAP Recall, Contamination Notice, Damaged Batch"
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                  required={isQuarantineTarget}
                />
              </div>

              <div className="pt-3 flex justify-end gap-3">
                <button type="button" onClick={() => setShowQuarantineModal(false)} className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${
                  isLight ? 'bg-slate-200 text-slate-800 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}>Cancel</button>
                <button type="submit" className={`px-5 py-2 rounded-xl font-black cursor-pointer shadow-md text-white ${
                  isQuarantineTarget ? 'bg-rose-600 hover:bg-rose-500' : 'bg-emerald-600 hover:bg-emerald-500'
                }`}>
                  {isQuarantineTarget ? 'Confirm Quarantine Lock' : 'Confirm Unlock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Dialog 3: Confirm & Place Customer Order */}
      {showPlaceOrderModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl text-xs font-mono transition-colors max-h-[90vh] overflow-y-auto ${
            isLight ? 'bg-white border-emerald-400 text-slate-900' : 'bg-[#06111a] border-emerald-500/80 text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black">
                  🚀
                </div>
                <div>
                  <h3 className={`font-black text-sm uppercase ${isLight ? 'text-emerald-950' : 'text-emerald-300'}`}>
                    CONFIRM & PLACE DIGITAL ORDER
                  </h3>
                  <p className="text-[11px] text-slate-400">Order will be instantly transmitted to the POS Billing counter.</p>
                </div>
              </div>
              <button
                onClick={() => setShowPlaceOrderModal(false)}
                className="text-slate-400 hover:text-white font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePlaceOrderSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Customer / Store Name *
                  </label>
                  <input
                    type="text"
                    value={orderCustomerName}
                    onChange={(e) => setOrderCustomerName(e.target.value)}
                    placeholder="e.g. Al-Madina Pharmacy / Dr. Tariq"
                    className={`w-full px-3 py-2 rounded-xl border font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Contact Phone # *
                  </label>
                  <input
                    type="text"
                    value={orderCustomerPhone}
                    onChange={(e) => setOrderCustomerPhone(e.target.value)}
                    placeholder="e.g. 0300-1234567"
                    className={`w-full px-3 py-2 rounded-xl border font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Delivery Address / Area
                  </label>
                  <input
                    type="text"
                    value={orderCustomerAddress}
                    onChange={(e) => setOrderCustomerAddress(e.target.value)}
                    placeholder="e.g. Main Market, Saddar"
                    className={`w-full px-3 py-2 rounded-xl border font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Order Booker / Salesman Name
                  </label>
                  <input
                    type="text"
                    value={orderBookerName}
                    onChange={(e) => setOrderBookerName(e.target.value)}
                    placeholder="e.g. Farhan (Order Booker)"
                    className={`w-full px-3 py-2 rounded-xl border font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  Special Instructions / Notes
                </label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="e.g. Urgent delivery needed before 4 PM"
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                />
              </div>

              {/* Order Items Table Summary */}
              <div className="space-y-1.5">
                <div className="font-bold flex items-center justify-between text-xs">
                  <span className="text-emerald-500 uppercase tracking-wider">
                    Order Items Summary ({selectedOrderItems.length} Products, {totalSelectedOrderQty} Total Units)
                  </span>
                </div>

                <div className={`border rounded-xl max-h-48 overflow-y-auto ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#030a10] border-slate-800'
                }`}>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-slate-300'}`}>
                        <th className="py-2 px-2.5">Code</th>
                        <th className="py-2 px-2.5">Medicine</th>
                        <th className="py-2 px-2 text-center">Pack</th>
                        <th className="py-2 px-2 text-center">Stock</th>
                        <th className="py-2 px-3 text-center bg-emerald-500/20 font-black text-emerald-400">Order Qty</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                      {selectedOrderItems.map((it) => (
                        <tr key={it.productId}>
                          <td className="py-2 px-2.5 font-bold text-emerald-500">#{it.productCode}</td>
                          <td className="py-2 px-2.5 font-bold">{it.productName}</td>
                          <td className="py-2 px-2 text-center text-slate-400">{it.packSize}</td>
                          <td className="py-2 px-2 text-center text-slate-400">{it.availableStock}</td>
                          <td className="py-2 px-3 text-center font-black bg-emerald-500/10 text-emerald-400">
                            {it.quantity} {it.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowPlaceOrderModal(false)}
                  className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${
                    isLight ? 'bg-slate-200 text-slate-800 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmittingOrder}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs cursor-pointer shadow-xl flex items-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSubmittingOrder ? 'Transmitting Order...' : 'CONFIRM & SUBMIT ORDER NOW 🚀'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Dialog 5: Customer Portal Pricing & Discount Settings Modal */}
      {showPortalSettingsModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border-2 rounded-3xl max-w-4xl w-full p-6 space-y-4 shadow-2xl text-xs font-mono max-h-[92vh] overflow-y-auto transition-colors ${
            isLight ? 'bg-white border-blue-500 text-slate-900' : 'bg-[#060e1c] border-blue-500 text-white'
          }`}>
            {/* Header */}
            <div className={`flex items-center justify-between border-b pb-3 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-black text-lg shadow-lg">
                  ⚙️
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase text-blue-500 font-sans">
                    CUSTOMER ORDER PORTAL RATE & DISCOUNT SETTINGS
                  </h3>
                  <p className="text-[11px] text-slate-400 font-sans">
                    Control whether customers/bookers see rates, and set Net Prices or Discount % per item.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPortalSettingsModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Toggle Section 1: Show Prices / Rates (ON / OFF) */}
            <div className={`p-4 rounded-2xl border space-y-2 ${
              portalSettings.showPrices
                ? (isLight ? 'bg-emerald-50/80 border-emerald-300' : 'bg-emerald-950/30 border-emerald-700/60')
                : (isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-800')
            }`}>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-xs uppercase flex items-center gap-2">
                    <span>1. DISPLAY SELLING RATES IN CUSTOMER PORTAL</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                      portalSettings.showPrices
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-600 text-slate-200'
                    }`}>
                      {portalSettings.showPrices ? '🟢 ENABLED (RATES VISIBLE)' : '🔴 DISABLED (QUANTITY ONLY)'}
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-500 font-sans mt-0.5">
                    {portalSettings.showPrices
                      ? 'Customers and bookers can see selling rates, item discounts, and total bill amounts.'
                      : 'Customers only see Medicine Name, Formula, Pack Size & Expiry (Rates and amounts hidden).'}
                  </p>
                </div>

                {/* Switch Button */}
                <button
                  type="button"
                  onClick={() => setPortalSettings((prev) => ({ ...prev, showPrices: !prev.showPrices }))}
                  className={`px-4 py-2 rounded-xl font-black text-xs transition-all cursor-pointer border ${
                    portalSettings.showPrices
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400 shadow-md'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  {portalSettings.showPrices ? 'Turn OFF' : 'Turn ON Rates'}
                </button>
              </div>
            </div>

            {/* Pricing Mode Section (Active when showPrices is true) */}
            {portalSettings.showPrices && (
              <div className="space-y-3 pt-1">
                <h4 className="font-extrabold text-xs uppercase text-slate-400">
                  2. SELECT PRICING & DISCOUNT STRATEGY FOR CUSTOMERS
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {/* Mode 1: Custom Rates (Default & Recommended) */}
                  <div
                    onClick={() => setPortalSettings((prev) => ({ ...prev, pricingMode: 'custom' }))}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      portalSettings.pricingMode === 'custom'
                        ? (isLight ? 'bg-blue-50 border-blue-500 shadow-md ring-2 ring-blue-400' : 'bg-blue-950/60 border-blue-500 shadow-lg ring-1 ring-blue-500')
                        : (isLight ? 'bg-slate-50 border-slate-200 hover:bg-slate-100' : 'bg-slate-900 border-slate-800 hover:bg-slate-800/80')
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base">🎯</span>
                      <strong className="font-sans text-xs">Custom Item Rates (Selective)</strong>
                    </div>
                    <p className="text-[10.5px] text-slate-400 font-sans">
                      Set Net Price or Discount % per item. Blank items show NO rate (—).
                    </p>
                  </div>

                  {/* Mode 2: Flat Discount % */}
                  <div
                    onClick={() => setPortalSettings((prev) => ({ ...prev, pricingMode: 'discount' }))}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      portalSettings.pricingMode === 'discount'
                        ? (isLight ? 'bg-blue-50 border-blue-500 shadow-md ring-2 ring-blue-400' : 'bg-blue-950/60 border-blue-500 shadow-lg ring-1 ring-blue-500')
                        : (isLight ? 'bg-slate-50 border-slate-200 hover:bg-slate-100' : 'bg-slate-900 border-slate-800 hover:bg-slate-800/80')
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base">🔥</span>
                      <strong className="font-sans text-xs">Flat % Discount on All</strong>
                    </div>
                    <p className="text-[10.5px] text-slate-400 font-sans">
                      Apply a fixed % discount (e.g. 5% or 10% OFF) on all medicines.
                    </p>
                  </div>

                  {/* Mode 3: Standard Rate */}
                  <div
                    onClick={() => setPortalSettings((prev) => ({ ...prev, pricingMode: 'all_standard' }))}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      portalSettings.pricingMode === 'all_standard'
                        ? (isLight ? 'bg-blue-50 border-blue-500 shadow-md ring-2 ring-blue-400' : 'bg-blue-950/60 border-blue-500 shadow-lg ring-1 ring-blue-500')
                        : (isLight ? 'bg-slate-50 border-slate-200 hover:bg-slate-100' : 'bg-slate-900 border-slate-800 hover:bg-slate-800/80')
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base">🏷️</span>
                      <strong className="font-sans text-xs">Standard Trade Price</strong>
                    </div>
                    <p className="text-[10.5px] text-slate-400 font-sans">
                      Display standard Trade Price (T.P) or Retail Price for all items.
                    </p>
                  </div>
                </div>

                {/* Flat Discount Rate Input */}
                {portalSettings.pricingMode === 'discount' && (
                  <div className={`p-4 rounded-2xl border space-y-2 ${
                    isLight ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-amber-950/30 border-amber-700/60 text-amber-200'
                  }`}>
                    <div className="flex items-center gap-4 flex-wrap">
                      <div>
                        <label className="block font-bold text-xs mb-1">
                          Flat Discount Percentage (%):
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={portalSettings.flatDiscountPercent}
                            onChange={(e) => setPortalSettings((prev) => ({
                              ...prev,
                              flatDiscountPercent: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0))
                            }))}
                            className={`w-24 px-3 py-2 rounded-xl border font-bold text-base text-center focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                              isLight ? 'bg-white border-amber-300 text-slate-900' : 'bg-slate-950 border-amber-700 text-white'
                            }`}
                          />
                          <span className="font-bold text-sm">% OFF Entire List</span>
                        </div>
                      </div>

                      <div className="text-xs space-y-1">
                        <span className="text-[11px] text-slate-400 font-sans block">Customer Pricing Preview:</span>
                        <div className="font-bold">
                          Item with T.P Rs. 100.00 ➔ <strong className="text-emerald-500 text-sm">Rs. {(100 * (1 - (portalSettings.flatDiscountPercent || 0) / 100)).toFixed(2)}</strong>
                          <span className="text-[11px] text-emerald-500 ml-1.5">({portalSettings.flatDiscountPercent}% OFF)</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Custom Rates Table (Supports both Net Price & Discount %) */}
                {portalSettings.pricingMode === 'custom' && (
                  <div className="space-y-2.5">
                    {/* Information Strip & Search / Filter Controls */}
                    <div className={`p-3 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-3 ${
                      isLight ? 'bg-blue-50/60 border-blue-200' : 'bg-blue-950/30 border-blue-800/60'
                    }`}>
                      <div className="flex-1 w-full relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={customRatesSearch}
                          onChange={(e) => setCustomRatesSearch(e.target.value)}
                          placeholder="Search product to set Net Price or Disc % (e.g. Ponstan, Acefyl, 5)..."
                          className={`w-full pl-9 pr-3 py-1.5 rounded-xl text-xs font-sans border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400' : 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500'
                          }`}
                        />
                        {customRatesSearch && (
                          <button
                            type="button"
                            onClick={() => setCustomRatesSearch('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white font-bold"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      {/* Filter Pills */}
                      <div className="flex items-center gap-1.5 shrink-0 text-xs font-mono">
                        <button
                          type="button"
                          onClick={() => setCustomRatesFilter('ALL')}
                          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-all ${
                            customRatesFilter === 'ALL'
                              ? 'bg-blue-600 text-white shadow-xs'
                              : (isLight ? 'bg-white text-slate-700 border border-slate-300' : 'bg-slate-800 text-slate-400')
                          }`}
                        >
                          All ({stockDetailedProducts.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomRatesFilter('ONLY_CONFIGURED')}
                          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-all ${
                            customRatesFilter === 'ONLY_CONFIGURED'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : (isLight ? 'bg-white text-slate-700 border border-slate-300' : 'bg-slate-800 text-slate-400')
                          }`}
                        >
                          Configured ({Object.values(portalSettings.customPrices || {}).filter(v => v && (v.rate > 0 || v.discountPercent > 0)).length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPortalSettings((prev) => ({ ...prev, customPrices: {} }))}
                          className="px-2.5 py-1 rounded-lg text-[10.5px] bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950 dark:hover:bg-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-800 font-bold cursor-pointer transition-all"
                          title="Reset all custom rates"
                        >
                          Clear All
                        </button>
                      </div>
                    </div>

                    <div className={`border rounded-2xl max-h-64 overflow-y-auto ${
                      isLight ? 'bg-white border-slate-300' : 'bg-[#040914] border-slate-800'
                    }`}>
                      <table className="w-full text-left text-xs border-collapse font-mono">
                        <thead className="sticky top-0 z-10">
                          <tr className={`border-b ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-slate-300'}`}>
                            <th className="py-2.5 px-3 w-14">Code</th>
                            <th className="py-2.5 px-3">Medicine Product</th>
                            <th className="py-2.5 px-3 text-right w-28">Standard T.P</th>
                            <th className="py-2.5 px-3 text-center w-28 bg-emerald-500/10">Disc % (Off)</th>
                            <th className="py-2.5 px-3 text-center w-36 bg-blue-500/10">Net Selling Price (Rs.)</th>
                            <th className="py-2.5 px-3 text-center w-32">Effective Preview</th>
                            <th className="py-2.5 px-2 text-center w-10">Clear</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                          {stockDetailedProducts
                            .filter((p) => {
                              const customObj = portalSettings.customPrices?.[p.id];
                              const isConfigured = customObj && (Number(customObj.rate) > 0 || Number(customObj.discountPercent) > 0);
                              if (customRatesFilter === 'ONLY_CONFIGURED' && !isConfigured) return false;
                              if (customRatesFilter === 'ONLY_UNCONFIGURED' && isConfigured) return false;
                              if (!customRatesSearch.trim()) return true;
                              const q = customRatesSearch.toLowerCase().trim();
                              return (
                                (p.name && p.name.toLowerCase().includes(q)) ||
                                (p.productCode && String(p.productCode).toLowerCase().includes(q)) ||
                                (p.genericName && p.genericName.toLowerCase().includes(q))
                              );
                            })
                            .map((p) => {
                              const standardTp = Number(p.tradePrice || p.retailPrice || 0);
                              const customObj = portalSettings.customPrices?.[p.id] || {};
                              const hasRate = customObj.rate !== undefined && customObj.rate !== '' && Number(customObj.rate) > 0;
                              const hasDisc = customObj.discountPercent !== undefined && customObj.discountPercent !== '' && Number(customObj.discountPercent) > 0;
                              const isConfigured = hasRate || hasDisc;

                              const rateVal = customObj.rate !== undefined ? customObj.rate : '';
                              const discVal = customObj.discountPercent !== undefined ? customObj.discountPercent : '';

                              return (
                                <tr
                                  key={p.id}
                                  className={`transition-colors ${
                                    isConfigured
                                      ? (isLight ? 'bg-blue-50/70 font-bold' : 'bg-blue-950/30 font-bold')
                                      : (isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-900/60')
                                  }`}
                                >
                                  <td className="py-2 px-3 font-bold text-cyan-600 dark:text-cyan-400">
                                    #{p.productCode}
                                  </td>

                                  <td className="py-2 px-3">
                                    <div className={`font-bold font-sans ${isLight ? 'text-slate-900' : 'text-white'}`}>
                                      {p.name}
                                    </div>
                                    {p.genericName && (
                                      <div className="text-[10px] text-slate-400 font-sans">{p.genericName}</div>
                                    )}
                                  </td>

                                  <td className="py-2 px-3 text-right font-medium text-slate-500 dark:text-slate-400">
                                    Rs. {standardTp.toFixed(2)}
                                  </td>

                                  {/* 1. DISCOUNT % INPUT */}
                                  <td className="py-1.5 px-3 text-center bg-emerald-500/5">
                                    <div className="flex items-center justify-center gap-1">
                                      <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="0.5"
                                        placeholder="0%"
                                        value={discVal}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setPortalSettings((prev) => {
                                            const nextPrices = { ...prev.customPrices };
                                            if (val === '') {
                                              delete nextPrices[p.id];
                                            } else {
                                              const dNum = parseFloat(val) || 0;
                                              const calcRate = standardTp > 0 ? standardTp * (1 - dNum / 100) : 0;
                                              nextPrices[p.id] = {
                                                discountPercent: dNum,
                                                rate: parseFloat(calcRate.toFixed(2)),
                                              };
                                            }
                                            return { ...prev, customPrices: nextPrices };
                                          });
                                        }}
                                        className={`w-20 px-2 py-1 text-center font-bold rounded-lg border text-xs focus:outline-none transition-all ${
                                          isLight
                                            ? 'bg-white border-slate-300 text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-400'
                                            : 'bg-slate-900 border-slate-700 text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500'
                                        }`}
                                      />
                                      <span className="text-slate-400 text-xs">%</span>
                                    </div>
                                  </td>

                                  {/* 2. NET SELLING RATE (Rs.) INPUT */}
                                  <td className="py-1.5 px-3 text-center bg-blue-500/5">
                                    <div className="flex items-center justify-center gap-1">
                                      <span className="text-slate-400 text-[10px]">Rs.</span>
                                      <input
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        placeholder="No Rate"
                                        value={rateVal}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setPortalSettings((prev) => {
                                            const nextPrices = { ...prev.customPrices };
                                            if (val === '') {
                                              delete nextPrices[p.id];
                                            } else {
                                              const rNum = parseFloat(val) || 0;
                                              const calcDisc = standardTp > 0 && rNum < standardTp
                                                ? parseFloat((((standardTp - rNum) / standardTp) * 100).toFixed(1))
                                                : 0;
                                              nextPrices[p.id] = {
                                                rate: rNum,
                                                discountPercent: calcDisc,
                                              };
                                            }
                                            return { ...prev, customPrices: nextPrices };
                                          });
                                        }}
                                        className={`w-24 px-2 py-1 text-center font-bold rounded-lg border text-xs focus:outline-none transition-all ${
                                          isLight
                                            ? 'bg-white border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-400'
                                            : 'bg-slate-900 border-slate-700 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500'
                                        }`}
                                      />
                                    </div>
                                  </td>

                                  {/* Effective Preview Status */}
                                  <td className="py-2 px-3 text-center">
                                    {isConfigured ? (
                                      <span className={`px-2 py-0.5 rounded-lg text-[10.5px] font-black border inline-block ${
                                        isLight
                                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                          : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                                      }`}>
                                        Rs. {Number(customObj.rate || standardTp).toFixed(2)}
                                        {Number(customObj.discountPercent) > 0 && ` (${customObj.discountPercent}%)`}
                                      </span>
                                    ) : (
                                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-medium border inline-block ${
                                        isLight
                                          ? 'bg-slate-100 text-slate-500 border-slate-200'
                                          : 'bg-slate-900 text-slate-500 border-slate-800'
                                      }`}>
                                        No Rate (—)
                                      </span>
                                    )}
                                  </td>

                                  {/* Clear Button */}
                                  <td className="py-2 px-2 text-center">
                                    {isConfigured && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setPortalSettings((prev) => {
                                            const nextPrices = { ...prev.customPrices };
                                            delete nextPrices[p.id];
                                            return { ...prev, customPrices: nextPrices };
                                          });
                                        }}
                                        className="w-6 h-6 rounded-md hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950 dark:hover:text-rose-400 text-slate-400 flex items-center justify-center font-bold text-xs cursor-pointer transition-colors"
                                        title="Clear custom rate"
                                      >
                                        ✕
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Modal Actions */}
            <div className={`pt-3 flex items-center justify-between border-t ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <button
                type="button"
                onClick={() => setShowPortalSettingsModal(false)}
                className={`px-4 py-2.5 rounded-xl font-bold cursor-pointer ${
                  isLight ? 'bg-slate-200 text-slate-800 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => handleSavePortalSettings(portalSettings)}
                disabled={savingPortalSettings}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs cursor-pointer shadow-xl flex items-center gap-2 disabled:opacity-50"
              >
                <span>{savingPortalSettings ? 'Saving Settings...' : '💾 SAVE & APPLY PORTAL SETTINGS'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
