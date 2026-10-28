'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Save, X, Search, Sun, Moon, AlertCircle, ShieldCheck, Edit3, ArrowLeft, Building2, MapPin, Phone, CheckCircle2, Trash2, Calendar } from 'lucide-react';
import apiClient from '../services/apiClient';
import { getActiveBusinessConfig, getActiveBusinessType } from '../utils/businessConfig';

const DEFAULT_VENDORS = [
  { vendorNo: 1, name: 'General Vendor', area: 'Main Wholesale Market', contactNo: 'N/A' },
];

const DEFAULT_SAMPLE_PRODUCTS = [];

const formatLocalDateStr = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// Helper to format any raw date string (ISO ISO 2028-12-01T00:00:00.000Z or 2028-12-01) into DD/MM/YYYY
export const formatExpiryToDDMMYYYY = (val) => {
  if (!val) return '';
  const str = String(val).trim();
  if (!str) return '';

  // 1. If it's an ISO date string like "2028-12-01T00:00:00.000Z" or "2028-12-01"
  if (str.includes('-')) {
    const isoDatePart = str.split('T')[0];
    const parts = isoDatePart.split('-');
    if (parts.length === 3) {
      const [year, month, day] = parts;
      return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
    }
  }

  // 2. If it's already in "DD/MM/YYYY" or "MM/YYYY" format
  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3) {
      const [d, m, y] = parts;
      const fullYear = y.length === 2 ? `20${y}` : y;
      return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${fullYear}`;
    }
    if (parts.length === 2) {
      const [m, y] = parts;
      const fullYear = y.length === 2 ? `20${y}` : y;
      return `01/${m.padStart(2, '0')}/${fullYear}`;
    }
  }

  return str;
};

export default function AddProductForm({
  editingPurchase,
  onFinishEdit,
  onNavigateWindow,
  onOpenProductCatalogModal,
  activeBusiness: propActiveBusiness
}) {
  // Active business configuration (Pharmacy, Garments, Grocery, etc.)
  const [activeBusiness, setActiveBusiness] = useState(() => propActiveBusiness || getActiveBusinessConfig());

  useEffect(() => {
    if (propActiveBusiness) {
      setActiveBusiness(propActiveBusiness);
    }
  }, [propActiveBusiness]);

  useEffect(() => {
    const handleBusinessChange = () => {
      setActiveBusiness(getActiveBusinessConfig());
    };
    window.addEventListener('business_type_changed', handleBusinessChange);
    return () => window.removeEventListener('business_type_changed', handleBusinessChange);
  }, []);

  // Theme Toggle Mode: 'light' (default) | 'dark'
  const [themeMode, setThemeMode] = useState('light');

  // Vendor / Supplier Header State
  const [vendorCode, setVendorCode] = useState('1');
  const [vendorName, setVendorName] = useState('General Vendor');
  const [area, setArea] = useState('Main Wholesale Market');
  const [contactNo, setContactNo] = useState('0300-1112233');
  const [purchaseNumber, setPurchaseNumber] = useState('1');
  const [billDate, setBillDate] = useState(() => formatLocalDateStr(new Date()));

  // Vendor Search Autocomplete Dropdown State
  const [vendorSearchResults, setVendorSearchResults] = useState([]);
  const [showVendorDropdown, setShowVendorDropdown] = useState(false);
  const [selectedVendorSearchIndex, setSelectedVendorSearchIndex] = useState(0);

  // Catalogs fetched live from backend
  const [vendorsList, setVendorsList] = useState(DEFAULT_VENDORS);
  const [productCatalog, setProductCatalog] = useState(DEFAULT_SAMPLE_PRODUCTS);
  const [recentPurchases, setRecentPurchases] = useState([]);

  // Code Autocomplete / Search Dropdown State
  const [codeSearchResults, setCodeSearchResults] = useState([]);
  const [showCodeDropdown, setShowCodeDropdown] = useState(false);
  const [selectedCodeSearchIndex, setSelectedCodeSearchIndex] = useState(0);

  // Active Purchase Bill Items List
  const [items, setItems] = useState([]);
  const [selectedItemIndex, setSelectedItemIndex] = useState(-1); // -1 = input focus, >=0 = table item focus

  // Toast Notification & Unregistered Product Modal State
  const [notification, setNotification] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [unregisteredModal, setUnregisteredModal] = useState({ open: false, name: '', code: '' });

  // Payment Confirmation Modal State & Liquidity Breakdown
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingBillData, setPendingBillData] = useState(null);
  const [accountsLiquidity, setAccountsLiquidity] = useState({ cashInHand: 0, bankBalance: 0 });
  const [paymentChoice, setPaymentChoice] = useState('unpaid'); // 'unpaid' | 'cash' | 'bank' | 'split'
  const [paymentCashAmount, setPaymentCashAmount] = useState('');
  const [paymentBankAmount, setPaymentBankAmount] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Quick Entry Fields
  const [entryProductCode, setEntryProductCode] = useState('');
  const [entryName, setEntryName] = useState('');
  const [entryBatch, setEntryBatch] = useState('');
  const [entryExpiry, setEntryExpiry] = useState('');
  const [entryRetail, setEntryRetail] = useState('');
  const [entryDiscPercent, setEntryDiscPercent] = useState(''); // Disc % after Retail
  const [entryTpAmount, setEntryTpAmount] = useState(''); // S.T.P Price
  const [entryQty, setEntryQty] = useState('');
  const [entryBonus, setEntryBonus] = useState('');
  const [entryStax, setEntryStax] = useState('');
  const [entryExtraDiscPercent, setEntryExtraDiscPercent] = useState(''); // Extra Disc % at the end
  const [entrySellPrice, setEntrySellPrice] = useState(''); // Sell Price (default = S.T.P Price)

  // Product Autocomplete / Search Dropdown State
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [selectedSearchIndex, setSelectedSearchIndex] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Previous / Old Purchase History State for Live Item Tracking
  const [lastPurchaseInfo, setLastPurchaseInfo] = useState(null);
  const [loadingLastPurchase, setLoadingLastPurchase] = useState(false);

  // Refs for Keyboard Navigation & Focus Chain
  const refVendorCode = useRef(null);
  const refVendorName = useRef(null);
  const refProductCode = useRef(null);
  const refItemSearch = useRef(null);
  const refBatch = useRef(null);
  const refExpiry = useRef(null);
  const refRetail = useRef(null);
  const refDiscount = useRef(null);
  const refTpAmount = useRef(null);
  const refQty = useRef(null);
  const refBonus = useRef(null);
  const refStax = useRef(null);
  const refExtraDiscount = useRef(null);
  const refSellPrice = useRef(null);

  const itemRefs = useRef([]);

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const [supplierAgingList, setSupplierAgingList] = useState([]);

  // 1. FETCH LIVE MASTER DATA (VENDORS, PRODUCTS, RECENT PURCHASES, SUPPLIER AGING)
  const loadBackendData = async () => {
    try {
      const [vendorsData, prodsData, purchasesData, suppAgingData] = await Promise.all([
        apiClient.get('/vendors'),
        apiClient.get('/products'),
        apiClient.get('/purchases'),
        apiClient.get('/accounts/supplier-aging'),
      ]);

      if (Array.isArray(suppAgingData)) {
        setSupplierAgingList(suppAgingData);
      }

      if (Array.isArray(vendorsData)) {
        const combinedMap = new Map();
        DEFAULT_VENDORS.forEach((v) => combinedMap.set(v.vendorNo, v));
        vendorsData.forEach((v) => combinedMap.set(v.vendorNo, v));
        const mergedVendors = Array.from(combinedMap.values()).sort((a, b) => a.vendorNo - b.vendorNo);

        setVendorsList(mergedVendors);
        if (mergedVendors.length > 0 && !editingPurchase) {
          const firstV = mergedVendors.find((v) => v.vendorNo === 1) || mergedVendors[0];
          setVendorCode(String(firstV.vendorNo || 1));
          setVendorName(firstV.name || 'General Vendor');
          if (firstV.area) setArea(firstV.area);
          if (firstV.contactNo || firstV.contact) setContactNo(firstV.contactNo || firstV.contact);
        }
      }

      if (Array.isArray(prodsData)) {
        const prodMap = new Map();
        DEFAULT_SAMPLE_PRODUCTS.forEach((p) => prodMap.set(String(p.productCode), p));
        prodsData.forEach((p) => prodMap.set(String(p.productCode || p.id), p));
        const mergedProds = Array.from(prodMap.values());
        setProductCatalog(mergedProds);
      } else {
        setProductCatalog(DEFAULT_SAMPLE_PRODUCTS);
      }

      if (Array.isArray(purchasesData)) {
        const sorted = [...purchasesData].sort((a, b) => {
          const numA = parseInt(a.purchaseNo || a.id, 10);
          const numB = parseInt(b.purchaseNo || b.id, 10);
          if (!isNaN(numA) && !isNaN(numB)) return numB - numA;
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });
        setRecentPurchases(sorted);

        if (!editingPurchase) {
          if (sorted.length > 0) {
            const numericNos = sorted
              .map((p) => parseInt(p.purchaseNo, 10))
              .filter((n) => !isNaN(n));
            const maxNo = numericNos.length > 0 ? Math.max(...numericNos) : 0;
            setPurchaseNumber(String(maxNo + 1));
          } else {
            setPurchaseNumber('1');
          }
        }
      }
    } catch (err) {
      console.warn('Failed to load DB catalogs:', err);
    }
  };

  const handleDeleteRecentPurchase = async (purchase) => {
    if (window.confirm(`Are you sure you want to delete Purchase Bill Card #${purchase.purchaseNo || purchase.id}?`)) {
      try {
        await apiClient.delete(`/purchases/${purchase.id}`);
        showToast(`🗑️ Deleted Purchase Bill #${purchase.purchaseNo}`);
        await loadBackendData();
      } catch (err) {
        showToast('Failed to delete purchase bill.');
      }
    }
  };

  useEffect(() => {
    loadBackendData();
  }, []);

  // Fetch Product Previous / Old Purchase History Live
  useEffect(() => {
    const activeItemName = selectedProduct?.name || entryName.trim();
    const activeItemCode = selectedProduct?.productCode || entryProductCode.trim();
    const activeVendName = vendorName.trim();
    const activeVendCode = vendorCode.trim();

    if (!activeItemName && !activeItemCode) {
      setLastPurchaseInfo(null);
      return;
    }

    let isMounted = true;
    setLoadingLastPurchase(true);

    const timer = setTimeout(async () => {
      try {
        const queryParams = new URLSearchParams();
        if (activeVendCode) queryParams.set('vendorNo', activeVendCode);
        if (activeVendName) queryParams.set('vendorName', activeVendName);
        if (selectedProduct?.id) queryParams.set('productId', selectedProduct.id);
        if (activeItemCode) queryParams.set('productCode', activeItemCode);
        if (activeItemName) queryParams.set('productName', activeItemName);

        const data = await apiClient.get(`/purchases/last-item-purchase?${queryParams.toString()}`);
        if (isMounted) {
          setLastPurchaseInfo(data && data.found ? data : { found: false });
        }
      } catch (err) {
        if (isMounted) setLastPurchaseInfo({ found: false });
      } finally {
        if (isMounted) setLoadingLastPurchase(false);
      }
    }, 180);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [vendorName, vendorCode, entryName, entryProductCode, selectedProduct]);

  // 2. AUTO-FOCUS VENDOR CODE ON ENTRY TO WINDOW 3
  useEffect(() => {
    const timer = setTimeout(() => {
      if (refVendorCode.current) {
        refVendorCode.current.focus();
        if (refVendorCode.current.select) {
          refVendorCode.current.select();
        }
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [editingPurchase]);

  // 3. PREFILL FORM IF EDITING AN EXISTING PURCHASE BILL OR PRELOADING FROM MARKET REQUISITION
  useEffect(() => {
    if (editingPurchase) {
      if (editingPurchase.isFromMarketRequisition || !editingPurchase.purchaseNo) {
        const numericNos = (recentPurchases || [])
          .map((p) => parseInt(p.purchaseNo, 10))
          .filter((n) => !isNaN(n));
        const maxNo = numericNos.length > 0 ? Math.max(...numericNos) : 0;
        setPurchaseNumber(String(maxNo + 1));
      } else {
        setPurchaseNumber(String(editingPurchase.purchaseNo || editingPurchase.id));
      }

      const vName = editingPurchase.vendor ? editingPurchase.vendor.name : editingPurchase.vendorName || 'General Vendor';
      const vCode = editingPurchase.vendor ? String(editingPurchase.vendor.vendorNo) : '1';
      setVendorName(vName);
      setVendorCode(vCode);
      if (editingPurchase.vendor?.area) setArea(editingPurchase.vendor.area);
      if (editingPurchase.vendor?.contactNo || editingPurchase.vendor?.contact) {
        setContactNo(editingPurchase.vendor.contactNo || editingPurchase.vendor.contact);
      }
      if (editingPurchase.purchaseDate || editingPurchase.createdAt) {
        setBillDate(formatLocalDateStr(new Date(editingPurchase.purchaseDate || editingPurchase.createdAt)));
      }

      const raw = editingPurchase.items || [];
      const mapped = raw.map((i, idx) => {
        const tpVal = i.stp !== undefined ? parseFloat(i.stp) : parseFloat(i.price || 0);
        const qty = i.quantity !== undefined ? parseFloat(i.quantity) : parseFloat(i.qty1 || 1);
        const bon = i.bonus !== undefined ? parseFloat(i.bonus) : parseFloat(i.bon || 0);
        const discVal = i.discount !== undefined ? String(i.discount) : (i.disc ? String(i.disc).replace('%', '') : '0');
        const exDiscVal = i.extraDiscount !== undefined ? String(i.extraDiscount) : (i.exDisc ? String(i.exDisc).replace('%', '') : '0');
        const tax = i.salesTax !== undefined ? parseFloat(i.salesTax) : parseFloat(i.stax || 0);
        const rPrice = i.retailPrice !== undefined ? parseFloat(i.retailPrice) : parseFloat(i.retail || (tpVal * 1.15).toFixed(2));
        const sPrice = i.sellPrice !== undefined ? parseFloat(i.sellPrice) : parseFloat(i.sellingPrice || tpVal);

        let computedNet = 0;
        if (i.netAmount !== undefined && !isNaN(parseFloat(i.netAmount)) && parseFloat(i.netAmount) > 0) {
          computedNet = parseFloat(i.netAmount);
        } else if (i.net !== undefined && !isNaN(parseFloat(i.net)) && parseFloat(i.net) > 0) {
          computedNet = parseFloat(i.net);
        } else {
          const subtotal = qty * tpVal;
          const discAmt = subtotal * (parseFloat(discVal || 0) / 100);
          const afterDisc = subtotal - discAmt;
          const exDiscAmt = afterDisc * (parseFloat(exDiscVal || 0) / 100);
          computedNet = afterDisc - exDiscAmt + tax;
        }

        return {
          id: i.id || Date.now() + idx,
          productId: i.productId || i.product?.id,
          code: i.product ? i.product.productCode : (i.code || String(idx + 1)),
          name: i.product ? i.product.name : (i.name || `Medicine ${idx + 1}`),
          batch: i.product ? (i.product.batchNo || 'B-101') : (i.batch || 'B-101'),
          retail: rPrice.toFixed(2),
          stp: tpVal.toFixed(2),
          qty1: qty,
          qty2: 0,
          bon: bon,
          disc: parseFloat(discVal) > 0 ? `${discVal}%` : '0',
          exDisc: parseFloat(exDiscVal) > 0 ? `${exDiscVal}%` : '0',
          stax: tax.toFixed(2),
          sellPrice: sPrice.toFixed(2),
          net: computedNet.toFixed(2),
        };
      });

      setItems(mapped);
      setSelectedItemIndex(-1);

      if (editingPurchase.isFromMarketRequisition) {
        showToast(`🚚 Pre-loaded Market Requisition #${editingPurchase.reqNo} into New Purchase Bill Entry`);
      } else {
        showToast(`✏️ Editing Purchase Bill Card #${editingPurchase.purchaseNo}`);
      }
    }
  }, [editingPurchase, recentPurchases]);

  // Scroll active table item into view
  useEffect(() => {
    if (selectedItemIndex >= 0 && itemRefs.current[selectedItemIndex]) {
      itemRefs.current[selectedItemIndex].scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      });
    }
  }, [selectedItemIndex]);

  // 4. CLEAR FULL FORM & SHORTCUT (F12 / Alt + C / Shift + Delete)
  const handleClearForm = useCallback(() => {
    setItems([]);
    setSelectedItemIndex(-1);
    setEntryProductCode('');
    setEntryName('');
    setEntryBatch('');
    setEntryExpiry('');
    setEntryRetail('');
    setEntryTpAmount('');
    setEntryDiscPercent('15');
    setEntryQty('1');
    setEntryBonus('0');
    setEntryStax('0');
    setEntryExtraDiscPercent('0');
    setEntrySellPrice('');
    setSelectedProduct(null);
    setVendorCode('1');
    setVendorName('General Vendor');
    setArea('Main Wholesale Market');
    setContactNo('N/A');
    setShowVendorDropdown(false);
    setShowSearchDropdown(false);
    setShowCodeDropdown(false);
    showToast('🗑️ Cleared Purchase Bill Form!');
    if (refVendorCode.current) {
      refVendorCode.current.focus();
      if (refVendorCode.current.select) refVendorCode.current.select();
    }
  }, []);

  // F8: Print Purchase Bill Draft Only without saving to Database
  const handlePrintOnlyPurchaseBill = useCallback(() => {
    if (items.length === 0 && !entryName.trim()) {
      showToast('⚠️ Purchase Bill is empty! Add products before printing.', 'error');
      return;
    }
    showToast('🖨️ Printing Purchase Bill Draft (NOT saved to DB)...');
    setTimeout(() => {
      try {
        window.print();
      } catch (err) {
        console.error('Purchase print error:', err);
      }
    }, 250);
  }, [items, entryName]);

  // Backward compatibility alias
  const handleClearAllItems = handleClearForm;

  // 6. INPUT FIELD FORWARD (Enter) & BACKWARD (Left Arrow Key) & DOWN (Table Jump) & UP (Vendor Jump)
  const handleFieldKeyDown = (e, nextRef, prevRef) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (nextRef && nextRef.current) {
        nextRef.current.focus();
        if (nextRef.current.select) nextRef.current.select();
      }
    } else if (e.key === 'ArrowLeft') {
      // BACK ARROW KEY: Move focus BACKWARD to previous input cell!
      if (prevRef && prevRef.current) {
        e.preventDefault();
        prevRef.current.focus();
        if (prevRef.current.select) prevRef.current.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (refVendorName.current) {
        refVendorName.current.focus();
        if (refVendorName.current.select) refVendorName.current.select();
      }
    } else if (e.key === 'ArrowDown') {
      if (!showSearchDropdown && !showVendorDropdown && items.length > 0) {
        e.preventDefault();
        setSelectedItemIndex(0);
        if (e.target && e.target.blur) e.target.blur();
      }
    }
  };

  // 7. VENDOR LIVE SEARCH & AUTOCOMPLETE LOGIC (SEARCH BY VENDOR CODE OR NAME)
  const handleVendorSearchChange = (val, type) => {
    if (type === 'code') setVendorCode(val);
    if (type === 'name') setVendorName(val);

    const activeVendors = vendorsList.length > 0 ? vendorsList : DEFAULT_VENDORS;

    if (!val.trim() || val.trim().toLowerCase() === 'general vendor' || val.trim() === '1') {
      setVendorSearchResults([]);
      setShowVendorDropdown(false);
      if (type === 'name') {
        setVendorCode('1');
        setArea('Main Wholesale Market');
        setContactNo('N/A');
      }
      return;
    }

    const q = val.trim().toLowerCase();

    if (type === 'code') {
      const codeMatches = activeVendors.filter((v) => {
        if (!v) return false;
        const codeStr = String(v.vendorNo || '').toLowerCase().trim();
        return codeStr.includes(q) && codeStr !== '1';
      });

      if (codeMatches.length === 0) {
        setVendorSearchResults([]);
        setShowVendorDropdown(false);
        return;
      }

      setVendorSearchResults(codeMatches);
      setShowVendorDropdown(codeMatches.length > 0);
      setSelectedVendorSearchIndex(0);

      const exact = activeVendors.find((v) => String(v.vendorNo) === val.trim());
      if (exact) {
        setVendorName(exact.name);
        setArea(exact.area || 'Main Wholesale Market');
        setContactNo(exact.contactNo || exact.contact || 'N/A');
      }
      return;
    }

    // type === 'name' -> search only registered non-general suppliers/vendors
    const matches = activeVendors.filter((v) => {
      if (!v) return false;
      const nameStr = v.name ? String(v.name).toLowerCase().trim() : '';
      const codeStr = String(v.vendorNo || '').toLowerCase().trim();
      if (nameStr === 'general vendor' || codeStr === '1') return false;
      return nameStr.includes(q) || (v.area && v.area.toLowerCase().includes(q));
    });

    if (matches.length === 0) {
      // Manual custom vendor name (e.g. Akram) -> stays on Code 1, NO dropdown
      setVendorSearchResults([]);
      setShowVendorDropdown(false);
      setVendorCode('1');
      setArea('Main Wholesale Market');
      setContactNo('N/A');
      return;
    }

    setVendorSearchResults(matches);
    setShowVendorDropdown(matches.length > 0);
    setSelectedVendorSearchIndex(0);

    const exact = matches.find((v) => v.name && v.name.toLowerCase().trim() === q);
    if (exact) {
      setVendorCode(String(exact.vendorNo || 1));
      setArea(exact.area || 'Main Wholesale Market');
      setContactNo(exact.contactNo || exact.contact || 'N/A');
    } else {
      setVendorCode('1');
      setArea('Main Wholesale Market');
      setContactNo('N/A');
    }
  };

  const selectVendorAccount = (v) => {
    setVendorCode(String(v.vendorNo || 1));
    setVendorName(v.name);
    setArea(v.area || 'Main Wholesale Market');
    setContactNo(v.contactNo || v.contact || 'N/A');
    setShowVendorDropdown(false);
    showToast(`🏢 Selected Vendor Account: ${v.name} (#${v.vendorNo})`);

    // Focus into Code cell of quick item entry
    if (refProductCode.current) {
      refProductCode.current.focus();
      if (refProductCode.current.select) refProductCode.current.select();
    }
  };

  const handleVendorSearchKeyDown = (e, type = 'name') => {
    if (e.key === 'ArrowDown') {
      if (showVendorDropdown && vendorSearchResults.length > 0) {
        e.preventDefault();
        setSelectedVendorSearchIndex((prev) => Math.min(prev + 1, vendorSearchResults.length - 1));
      } else if (items.length > 0) {
        e.preventDefault();
        setSelectedItemIndex(0);
      }
    } else if (e.key === 'ArrowUp') {
      if (showVendorDropdown && vendorSearchResults.length > 0) {
        e.preventDefault();
        setSelectedVendorSearchIndex((prev) => Math.max(prev - 1, 0));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const activeVendors = vendorsList.length > 0 ? vendorsList : DEFAULT_VENDORS;
      if (showVendorDropdown && vendorSearchResults.length > 0 && vendorSearchResults[selectedVendorSearchIndex]) {
        selectVendorAccount(vendorSearchResults[selectedVendorSearchIndex]);
      } else {
        if (type === 'code') {
          const val = vendorCode.trim();
          const exact = activeVendors.find((v) => String(v.vendorNo) === val);
          if (exact) {
            selectVendorAccount(exact);
          } else if (refVendorName.current) {
            refVendorName.current.focus();
            if (refVendorName.current.select) refVendorName.current.select();
          }
        } else {
          // type === 'name'
          const nameVal = vendorName.trim().toLowerCase();
          const exact = activeVendors.find((v) => Number(v.vendorNo) !== 1 && v.name && v.name.toLowerCase().trim() === nameVal && v.name.toLowerCase().trim() !== 'general vendor');
          if (exact) {
            selectVendorAccount(exact);
          } else {
            // Manual custom vendor name (e.g. "Akram") -> stays on Code 1
            setShowVendorDropdown(false);
            setVendorCode('1');
            setArea('Main Wholesale Market');
            setContactNo('N/A');
            if (refProductCode.current) {
              refProductCode.current.focus();
              if (refProductCode.current.select) refProductCode.current.select();
            } else if (refItemSearch.current) {
              refItemSearch.current.focus();
              if (refItemSearch.current.select) refItemSearch.current.select();
            }
          }
        }
      }
    } else if (e.key === 'ArrowRight') {
      if (refVendorName.current && document.activeElement === refVendorCode.current) {
        e.preventDefault();
        refVendorName.current.focus();
        if (refVendorName.current.select) refVendorName.current.select();
      }
    } else if (e.key === 'ArrowLeft') {
      if (refVendorCode.current && document.activeElement === refVendorName.current) {
        e.preventDefault();
        refVendorCode.current.focus();
        if (refVendorCode.current.select) refVendorCode.current.select();
      }
    } else if (e.key === 'Escape') {
      setShowVendorDropdown(false);
    }
  };

  // Auto calculate S.T.P Price & Sell Price when Retail or Disc % changes
  const handleRetailChange = (val) => {
    setEntryRetail(val);
    const r = parseFloat(val || '0');
    const d = parseFloat(entryDiscPercent || '0');
    if (r > 0) {
      const tp = (r - (r * d) / 100).toFixed(2);
      setEntryTpAmount(tp);
      setEntrySellPrice(tp); // Default Sell Price = S.T.P Price automatically!
    }
  };

  const handleDiscChange = (val) => {
    setEntryDiscPercent(val);
    const r = parseFloat(entryRetail || '0');
    const d = parseFloat(val || '0');
    if (r > 0) {
      const tp = (r - (r * d) / 100).toFixed(2);
      setEntryTpAmount(tp);
      setEntrySellPrice(tp); // Default Sell Price = S.T.P Price automatically!
    }
  };

  const handleTpAmountChange = (val) => {
    setEntryTpAmount(val);
    setEntrySellPrice(val); // Default Sell Price = S.T.P Price automatically!
  };

  // Product Code Lookup & Auto-fill with Suggestions
  const handleProductCodeChange = (val) => {
    setEntryProductCode(val);
    const activeCatalog = productCatalog.length > 0 ? productCatalog : DEFAULT_SAMPLE_PRODUCTS;

    if (!val.trim()) {
      setCodeSearchResults([]);
      setShowCodeDropdown(false);
      setSelectedProduct(null);
      return;
    }

    const q = val.trim().toLowerCase();
    const matches = activeCatalog.filter(
      (p) =>
        String(p.productCode || '').toLowerCase().includes(q) ||
        (p.barcode && String(p.barcode).toLowerCase().includes(q)) ||
        p.name.toLowerCase().includes(q)
    );

    setCodeSearchResults(matches);
    setShowCodeDropdown(matches.length > 0);
    setSelectedCodeSearchIndex(0);

    const found = activeCatalog.find((p) => String(p.productCode).toLowerCase() === q || (p.barcode && String(p.barcode).toLowerCase() === q));
    if (found) {
      setSelectedProduct(found);
      const tpVal = found.tradePrice ? String(found.tradePrice) : '';
      setEntryName(found.name || '');
      setEntryBatch(found.batchNo || 'B-101');
      setEntryExpiry(formatExpiryToDDMMYYYY(found.expiryDate || found.expiry));
      setEntryRetail(found.retailPrice ? String(found.retailPrice) : '');
      setEntryTpAmount(tpVal);
      setEntrySellPrice(tpVal); // Default Sell Price = S.T.P Price
      setEntryDiscPercent('15');
      setEntryQty('1');
      setEntryBonus('0');
      setEntryStax('0');
      setEntryExtraDiscPercent('0');
    } else {
      setSelectedProduct(null);
    }
  };

  const handleProductCodeKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (showCodeDropdown && codeSearchResults.length > 0) {
        e.preventDefault();
        setSelectedCodeSearchIndex((prev) => Math.min(prev + 1, codeSearchResults.length - 1));
      } else if (items.length > 0) {
        e.preventDefault();
        setSelectedItemIndex(0);
      }
    } else if (e.key === 'ArrowUp') {
      if (showCodeDropdown && codeSearchResults.length > 0) {
        e.preventDefault();
        setSelectedCodeSearchIndex((prev) => Math.max(prev - 1, 0));
      } else if (refVendorName.current) {
        e.preventDefault();
        refVendorName.current.focus();
        if (refVendorName.current.select) refVendorName.current.select();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const activeCatalog = productCatalog.length > 0 ? productCatalog : DEFAULT_SAMPLE_PRODUCTS;
      if (showCodeDropdown && codeSearchResults[selectedCodeSearchIndex]) {
        selectProductItem(codeSearchResults[selectedCodeSearchIndex]);
        setShowCodeDropdown(false);
      } else {
        const val = entryProductCode.trim();
        const found = activeCatalog.find((p) => String(p.productCode).toLowerCase() === val.toLowerCase() || (p.barcode && String(p.barcode).toLowerCase() === val.toLowerCase()));
        if (found) {
          selectProductItem(found);
        } else if (refItemSearch.current) {
          refItemSearch.current.focus();
        }
        setShowCodeDropdown(false);
      }
    } else if (e.key === 'Escape') {
      setShowCodeDropdown(false);
    } else if (e.key === 'ArrowLeft') {
      if (refVendorCode.current) {
        e.preventDefault();
        refVendorCode.current.focus();
      }
    }
  };

  // Product Item Search & Auto-complete (Search by Product Code, Name, or Barcode)
  const handleItemNameSearchChange = (val) => {
    setEntryName(val);
    const activeCatalog = productCatalog.length > 0 ? productCatalog : DEFAULT_SAMPLE_PRODUCTS;

    if (!val.trim()) {
      setSearchResults([]);
      setShowSearchDropdown(false);
      setSelectedProduct(null);
      return;
    }

    const q = val.trim().toLowerCase();
    const matches = activeCatalog.filter((p) => {
      if (!p) return false;
      const nameStr = p.name ? String(p.name).toLowerCase() : '';
      const codeStr = p.productCode !== undefined && p.productCode !== null ? String(p.productCode).toLowerCase() : '';
      const barcodeStr = p.barcode ? String(p.barcode).toLowerCase() : '';
      const nameWords = nameStr.split(/\s+/);
      const wordStartsWith = nameWords.some((w) => w.startsWith(q));

      return nameStr.startsWith(q) || wordStartsWith || codeStr.startsWith(q) || barcodeStr.startsWith(q);
    });

    // Exact code lookup auto-select helper
    const exactCode = activeCatalog.find((p) => String(p.productCode).toLowerCase() === q);
    if (exactCode) {
      setSelectedProduct(exactCode);
    }

    setSearchResults(matches);
    setShowSearchDropdown(matches.length > 0);
    setSelectedSearchIndex(0);
  };

  const selectProductItem = (p) => {
    if (!p) return;
    setSelectedProduct(p);
    const tpVal = p.tradePrice ? String(p.tradePrice) : '';
    setEntryProductCode(String(p.productCode));
    setEntryName(p.name);
    setEntryBatch(p.batchNo || 'B-101');
    setEntryExpiry(formatExpiryToDDMMYYYY(p.expiryDate || p.expiry));
    setEntryRetail(p.retailPrice ? String(p.retailPrice) : '');
    setEntryTpAmount(tpVal);
    setEntrySellPrice(tpVal); // Default Sell Price = S.T.P Price
    setEntryDiscPercent('15');
    setEntryQty('1');
    setEntryBonus('0');
    setEntryStax('0');
    setEntryExtraDiscPercent('0');
    setShowSearchDropdown(false);
    setShowCodeDropdown(false);

    if (refBatch.current) {
      refBatch.current.focus();
      if (refBatch.current.select) refBatch.current.select();
    }
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (showSearchDropdown && searchResults.length > 0) {
        e.preventDefault();
        setSelectedSearchIndex((prev) => Math.min(prev + 1, searchResults.length - 1));
      } else if (items.length > 0) {
        e.preventDefault();
        setSelectedItemIndex(0);
      }
    } else if (e.key === 'ArrowUp') {
      if (showSearchDropdown && searchResults.length > 0) {
        e.preventDefault();
        setSelectedSearchIndex((prev) => Math.max(prev - 1, 0));
      } else if (refVendorName.current) {
        e.preventDefault();
        refVendorName.current.focus();
        if (refVendorName.current.select) refVendorName.current.select();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();

      const q = entryName.trim().toLowerCase();
      if (!q) {
        showToast('⚠️ Please enter a product name or code to search.');
        if (refItemSearch.current) refItemSearch.current.focus();
        return;
      }

      // Check if item is selected from dropdown OR exists in catalog
      let targetProduct = null;

      if (showSearchDropdown && searchResults.length > 0 && searchResults[selectedSearchIndex]) {
        targetProduct = searchResults[selectedSearchIndex];
      } else {
        targetProduct = productCatalog.find(
          (p) =>
            String(p.productCode || '').toLowerCase() === q ||
            p.name.toLowerCase() === q ||
            (p.barcode && String(p.barcode).toLowerCase() === q)
        );

        if (!targetProduct && searchResults.length === 1) {
          targetProduct = searchResults[0];
        }
      }

      if (targetProduct) {
        // PRODUCT EXISTS IN CATALOG! Select item and advance focus to Batch
        selectProductItem(targetProduct);
      } else {
        // STRICT CATALOG CHECK FAIL: Product DOES NOT EXIST!
        // DO NOT MOVE TO NEXT FIELD! Keep focus on search input box and open modal!
        setShowSearchDropdown(false);
        showToast(`❌ Product "${entryName.trim()}" does not exist in Medicine Catalog!`);
        setUnregisteredModal({
          open: true,
          name: entryName.trim(),
          code: '',
        });
        if (refItemSearch.current) {
          refItemSearch.current.focus();
          if (refItemSearch.current.select) refItemSearch.current.select();
        }
      }
    } else if (e.key === 'ArrowLeft') {
      if (!showSearchDropdown && refVendorName.current) {
        e.preventDefault();
        refVendorName.current.focus();
      }
    }
  };

  // 8. Add Product Row to Table
  const handleAddRow = async () => {
    if (!entryName.trim()) {
      showToast('Please enter an Item Name.');
      if (refItemSearch.current) refItemSearch.current.focus();
      return null;
    }

    const rPrice = parseFloat(entryRetail || '0');
    const tpAmt = parseFloat(entryTpAmount || '0');
    const sPrice = parseFloat(entrySellPrice || entryTpAmount || '0');
    const discPct = parseFloat(entryDiscPercent || '0');
    const exDiscPct = parseFloat(entryExtraDiscPercent || '0');
    const qty = parseInt(entryQty || '1', 10);
    const bon = parseInt(entryBonus || '0', 10);
    const tax = parseFloat(entryStax || '0');

    // Unit Cost = STP - (STP * ExtraDisc% / 100) + Tax
    const unitCost = tpAmt - (tpAmt * exDiscPct) / 100 + tax;
    const rowNetTotal = (unitCost * qty).toFixed(2);

    const targetCode = entryProductCode.trim() || String(productCatalog.length + 1);

    // Strict Catalog Check: Product MUST exist in database catalog!
    const existingInCatalog = productCatalog.find(
      (p) => String(p.productCode) === targetCode || p.name.toLowerCase() === entryName.trim().toLowerCase()
    );

    if (!existingInCatalog) {
      // DO NOT AUTO CREATE PRODUCTS ON THE FLY DURING PURCHASE ENTRY
      showToast(`⚠️ Product "${entryName.trim()}" not found in Medicine Catalog!`);
      setUnregisteredModal({
        open: true,
        name: entryName.trim(),
        code: targetCode,
      });
      return null;
    }

    const createdProdId = existingInCatalog.id;

    const newItemObj = {
      id: Date.now(),
      productId: createdProdId,
      code: targetCode,
      name: entryName.trim(),
      batch: entryBatch || 'N/A',
      expiry: formatExpiryToDDMMYYYY(entryExpiry),
      retail: rPrice.toFixed(2),
      disc: discPct > 0 ? `${discPct}%` : '0',
      stp: tpAmt.toFixed(2),
      qty1: qty,
      qty2: 0,
      bon: bon,
      stax: tax.toFixed(2),
      exDisc: exDiscPct > 0 ? `${exDiscPct}%` : '0',
      sellPrice: sPrice.toFixed(2),
      net: rowNetTotal,
    };

    setItems((prev) => [...prev, newItemObj]);
    setSelectedItemIndex(-1);
    showToast(`Added: ${newItemObj.name} (Sell: Rs. ${newItemObj.sellPrice})`);

    // Reset quick entry fields
    setEntryProductCode('');
    setEntryName('');
    setEntryBatch('');
    setEntryExpiry('');
    setEntryRetail('');
    setEntryDiscPercent('');
    setEntryTpAmount('');
    setEntryQty('');
    setEntryBonus('0');
    setEntryStax('0');
    setEntryExtraDiscPercent('');
    setEntrySellPrice('');

    if (refItemSearch.current) {
      refItemSearch.current.focus();
    }

    return newItemObj;
  };

  const handleSellPriceKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddRow();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (refExtraDiscount.current) {
        refExtraDiscount.current.focus();
        if (refExtraDiscount.current.select) refExtraDiscount.current.select();
      }
    } else if (e.key === 'ArrowDown' && items.length > 0) {
      e.preventDefault();
      setSelectedItemIndex(0);
    }
  };

  const handleRemoveRow = (id) => {
    setItems((prev) => {
      const nextItems = prev.filter((item) => item.id !== id);
      if (nextItems.length === 0) {
        setSelectedItemIndex(-1);
      } else if (selectedItemIndex >= nextItems.length) {
        setSelectedItemIndex(nextItems.length - 1);
      }
      return nextItems;
    });
  };

  // Grand Total & Total Units Calculation
  const grandTotal = items.reduce((acc, cur) => acc + parseFloat(cur.net || '0'), 0);
  const totalUnits = items.reduce((sum, cur) => sum + parseInt(cur.qty1 || 1, 10), 0);

  // Live Bonus & Effective Unit Cost Calculator Metrics
  const liveEntryMetrics = useMemo(() => {
    const paidQty = Math.max(0, parseInt(entryQty || '0', 10));
    const bonusQty = Math.max(0, parseInt(entryBonus || '0', 10));
    const totalUnitsCount = paidQty + bonusQty;
    const stp = Math.max(0, parseFloat(entryTpAmount || '0'));
    const exDisc = Math.max(0, parseFloat(entryExtraDiscPercent || '0'));
    const tax = Math.max(0, parseFloat(entryStax || '0'));

    const baseCost = stp - (stp * exDisc) / 100 + tax;
    const netAmountPaid = baseCost * paidQty;

    // Effective Unit Cost = Net Amount Paid / (Paid + Bonus Units)
    const effectiveUnitCost = totalUnitsCount > 0 ? netAmountPaid / totalUnitsCount : stp;

    // Bonus Scheme Discount Equivalent % = (Bonus Units / Total Units) * 100
    const bonusDiscPct = totalUnitsCount > 0 && bonusQty > 0 ? (bonusQty / totalUnitsCount) * 100 : 0;

    // Total Effective Discount % considering Bonus + Extra Disc
    const grossTotalValue = totalUnitsCount * stp;
    const totalEffectiveDiscPct = grossTotalValue > 0 ? ((grossTotalValue - netAmountPaid) / grossTotalValue) * 100 : exDisc;

    return {
      paidQty,
      bonusQty,
      totalUnits: totalUnitsCount,
      netAmountPaid,
      effectiveUnitCost,
      bonusDiscPct,
      totalEffectiveDiscPct,
    };
  }, [entryQty, entryBonus, entryTpAmount, entryExtraDiscPercent, entryStax]);

  const activeVendorAging = useMemo(() => {
    if (!supplierAgingList || supplierAgingList.length === 0) return null;
    return supplierAgingList.find(
      (s) =>
        String(s.vendorNo) === String(vendorCode) ||
        (s.name && vendorName && s.name.toLowerCase().trim() === vendorName.toLowerCase().trim())
    );
  }, [supplierAgingList, vendorCode, vendorName]);

  const activeVendorOldBal = useMemo(() => {
    const rawBal = activeVendorAging ? (activeVendorAging.netPayable !== undefined ? activeVendorAging.netPayable : 0) : 0;
    if (editingPurchase && !editingPurchase.isFromMarketRequisition) {
      const origTotal = parseFloat(editingPurchase.totalAmount || 0);
      return rawBal - origTotal;
    }
    return rawBal;
  }, [activeVendorAging, editingPurchase]);

  const totalVendorDue = useMemo(() => {
    return activeVendorOldBal + grandTotal;
  }, [activeVendorOldBal, grandTotal]);

  // 9. SAVE OR UPDATE PURCHASE BILL IN DATABASE (POST / PUT) - OPENS PAYMENT CONFIRMATION MODAL
  const handleSavePurchaseBill = async () => {
    let currentItems = [...items];

    // If table is empty but user entered item details in entry row, auto-add it first!
    if (currentItems.length === 0 && entryName.trim()) {
      const autoAddedItem = await handleAddRow();
      if (autoAddedItem) {
        currentItems = [autoAddedItem];
      }
    }

    if (currentItems.length === 0) {
      showToast('⚠️ Cannot save empty Purchase Bill! Add at least one item first.');
      if (refProductCode.current) refProductCode.current.focus();
      return;
    }

    const calcGrandTotal = currentItems.reduce((acc, cur) => acc + parseFloat(cur.net || '0'), 0);

    // Fetch live liquidity from accounts summary (Cash in Hand & Bank Balance)
    try {
      const sumData = await apiClient.get('/accounts/summary');
      if (sumData) {
        setAccountsLiquidity({
          cashInHand: Number(sumData.cashInHand || 0),
          bankBalance: Number(sumData.bankBalance !== undefined ? sumData.bankBalance : (sumData.totalBankReceived || 0) - (sumData.totalBankSupplierPayments || 0) - (sumData.totalBankExpenses || 0)),
        });
      }
    } catch (e) {
      console.warn('Could not fetch latest accounts summary:', e);
    }

    setPendingBillData({
      items: currentItems,
      grandTotal: calcGrandTotal,
    });
    setPaymentChoice('unpaid');
    setPaymentCashAmount(String(calcGrandTotal));
    setPaymentBankAmount(String(calcGrandTotal));
    setPaymentNotes(`Payment for Purchase Bill #${purchaseNumber} - ${vendorName}`);
    setShowPaymentModal(true);
  };

  // Direct Execution after user confirms payment choice in modal
  const executeSavePurchaseWithPayment = async () => {
    if (!pendingBillData) return;
    const { items: currentItems, grandTotal: calcGrandTotal } = pendingBillData;

    setIsSaving(true);
    try {
      const isGeneralVendor = String(vendorCode) === '1' || !vendorCode || (vendorName && vendorName.toLowerCase().includes('general'));
      let finalVendorName = (vendorName || 'General Vendor').trim();
      if (isGeneralVendor && finalVendorName && finalVendorName.toLowerCase() !== 'general vendor') {
        if (!finalVendorName.toLowerCase().includes('cash purchase')) {
          finalVendorName = `${finalVendorName} (cash purchase)`;
        }
      }

      const payload = {
        purchaseNo: purchaseNumber,
        vendorCode: isGeneralVendor ? '1' : String(vendorCode || '1'),
        vendorName: finalVendorName,
        vendorArea: area || 'Main Wholesale Market',
        salesman: 'Default Salesman',
        totalAmount: calcGrandTotal,
        purchaseDate: billDate,
        items: currentItems,
      };

      let createdPur = null;
      if (editingPurchase && editingPurchase.id) {
        createdPur = await apiClient.put(`/purchases/${editingPurchase.id}`, payload);
      } else {
        createdPur = await apiClient.post('/purchases', payload);
      }

      // Determine payment amounts based on user choice:
      let cashAmt = 0;
      let bankAmt = 0;

      if (paymentChoice === 'cash') {
        cashAmt = Math.min(calcGrandTotal, parseFloat(paymentCashAmount || '0'));
      } else if (paymentChoice === 'bank') {
        bankAmt = Math.min(calcGrandTotal, parseFloat(paymentBankAmount || '0'));
      } else if (paymentChoice === 'split') {
        cashAmt = parseFloat(paymentCashAmount || '0');
        bankAmt = parseFloat(paymentBankAmount || '0');
      }

      const activeVendor = vendorsList.find(v => String(v.vendorNo) === String(vendorCode) || v.name === vendorName);
      const vendorPartyId = activeVendor ? activeVendor.id : null;

      // 1. Post Cash SupplierPayment Voucher if cash paid > 0 (Deducts from Cash in Hand)
      if (cashAmt > 0) {
        await apiClient.post('/accounts/voucher', {
          transactionType: 'SupplierPayment',
          partyType: 'Vendor',
          partyId: vendorPartyId,
          partyName: finalVendorName,
          amount: cashAmt,
          paymentMethod: 'Cash',
          referenceNo: `BILL-${purchaseNumber}-CASH`,
          description: `Cash payment for Purchase Bill #${purchaseNumber} to ${finalVendorName}`,
        });
      }

      // 2. Post BankTransfer SupplierPayment Voucher if bank paid > 0 (Deducts from Bank Account)
      if (bankAmt > 0) {
        await apiClient.post('/accounts/voucher', {
          transactionType: 'SupplierPayment',
          partyType: 'Vendor',
          partyId: vendorPartyId,
          partyName: finalVendorName,
          amount: bankAmt,
          paymentMethod: 'BankTransfer',
          referenceNo: `BILL-${purchaseNumber}-BANK`,
          description: `Bank transfer payment for Purchase Bill #${purchaseNumber} to ${finalVendorName}`,
        });
      }

      const totalPaid = cashAmt + bankAmt;
      const unpaidBalance = calcGrandTotal - totalPaid;

      if (totalPaid > 0) {
        showToast(`✅ Purchase Bill #${purchaseNumber} saved! Paid Rs. ${totalPaid.toLocaleString()} (${cashAmt > 0 ? `Cash: ${cashAmt}` : ''} ${bankAmt > 0 ? `Bank: ${bankAmt}` : ''}), Remaining: Rs. ${unpaidBalance.toLocaleString()}`);
      } else {
        showToast(`✅ Purchase Bill #${purchaseNumber} saved as UNPAID (Credit: Rs. ${calcGrandTotal.toLocaleString()})! Added to accounts.`);
      }

      // If this Purchase Bill was generated from a Market Requisition, update its status to RECEIVED
      if (editingPurchase && editingPurchase.requisitionId) {
        try {
          await apiClient.patch(`/inventory/market-requisitions/${editingPurchase.requisitionId}/status`, { status: 'RECEIVED' });
          window.dispatchEvent(new CustomEvent('market_requisition_submitted'));
        } catch (reqErr) {
          console.error('Error updating market requisition status:', reqErr);
        }
      }

      // Broadcast real-time ledger updates
      window.dispatchEvent(new CustomEvent('supplier_ledger_updated'));
      window.dispatchEvent(new CustomEvent('customer_ledger_updated'));
      window.dispatchEvent(new CustomEvent('invoice_created'));

      setShowPaymentModal(false);
      setPendingBillData(null);

      if (editingPurchase && onFinishEdit) {
        onFinishEdit();
      } else {
        setItems([]);
        setSelectedItemIndex(-1);
        const nextPurNo = String(parseInt(purchaseNumber, 10) + 1 || 2);
        setPurchaseNumber(nextPurNo);
        setVendorCode('1');
        setVendorName('General Vendor');
        setArea('Main Wholesale Market');
        setContactNo('N/A');
        setEntryProductCode('');
        setEntryName('');
        setEntryBatch('');
        setEntryRetail('');
        setEntryDiscPercent('');
        setEntryTpAmount('');
        setEntryQty('');
        setEntrySellPrice('');
        loadBackendData();
      }
    } catch (err) {
      console.error('Failed to save purchase bill with payment:', err);
      showToast('❌ Error saving purchase bill or posting payment.');
    } finally {
      setIsSaving(false);
    }
  };

  // 10. GLOBAL KEYBOARD NAVIGATION (F3, F4, F5, F6, F8, F9, F12, CTRL+S, ALT+C, UP/DOWN ARROW IN TABLE)
  const handleGlobalKeyDown = useCallback((e) => {
    // Esc: Close active dropdowns or navigate
    if (e.key === 'Escape') {
      setShowVendorDropdown(false);
      setShowSearchDropdown(false);
      setShowCodeDropdown(false);
      return;
    }

    // F3: Focus Product Search (Item Name) Input
    if (e.key === 'F3') {
      e.preventDefault();
      e.stopPropagation();
      setSelectedItemIndex(-1);
      if (refItemSearch.current) {
        refItemSearch.current.focus();
        if (refItemSearch.current.select) refItemSearch.current.select();
      }
      return;
    }

    // F4 or Ctrl + S: Save Purchase Bill
    if (e.key === 'F4' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's')) {
      e.preventDefault();
      e.stopPropagation();
      handleSavePurchaseBill();
      return;
    }

    // F5: Save & Ask for the Money (Opens Payment / Settlement Modal)
    if (e.key === 'F5') {
      e.preventDefault();
      e.stopPropagation();
      handleSavePurchaseBill();
      return;
    }

    // F6: Open Add New Product Catalog Modal
    if (e.key === 'F6') {
      e.preventDefault();
      e.stopPropagation();
      if (onOpenProductCatalogModal) {
        onOpenProductCatalogModal({ name: entryName, code: entryProductCode });
      } else if (onNavigateWindow) {
        onNavigateWindow('product-master');
      } else {
        setUnregisteredModal({ open: true, name: entryName, code: entryProductCode });
      }
      return;
    }

    // F8: Print Only (Do NOT Save)
    if (e.key === 'F8') {
      e.preventDefault();
      e.stopPropagation();
      handlePrintOnlyPurchaseBill();
      return;
    }

    // F9: Remove Selected Line Item from Purchase Bill Card
    if (e.key === 'F9') {
      e.preventDefault();
      e.stopPropagation();
      if (selectedItemIndex >= 0 && items[selectedItemIndex]) {
        handleRemoveRow(items[selectedItemIndex].id);
      } else {
        showToast('⚠️ Highlight a line item in the table to delete (or use Delete key)');
      }
      return;
    }

    // F12 or Alt + C or Shift + Delete: Clear Form
    if (e.key === 'F12' || (e.altKey && e.key.toLowerCase() === 'c') || (e.shiftKey && e.key === 'Delete')) {
      e.preventDefault();
      e.stopPropagation();
      handleClearForm();
      return;
    }

    // TABLE KEYBOARD NAVIGATION (WHEN AN ITEM IN TABLE IS HIGHLIGHTED)
    if (selectedItemIndex >= 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedItemIndex((prev) => Math.min(prev + 1, items.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (selectedItemIndex === 0) {
          // IF ON 1ST ITEM & PRESS UP ARROW: JUMP BACK UP TO SEARCH CELL
          setSelectedItemIndex(-1);
          if (refItemSearch.current) {
            refItemSearch.current.focus();
            if (refItemSearch.current.select) refItemSearch.current.select();
          }
        } else {
          setSelectedItemIndex((prev) => prev - 1);
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        // Delete selected item row
        e.preventDefault();
        const itemToRemove = items[selectedItemIndex];
        if (itemToRemove) {
          handleRemoveRow(itemToRemove.id);
        }
      }
    }
  }, [
    selectedItemIndex,
    items,
    handleClearForm,
    handlePrintOnlyPurchaseBill,
    handleSavePurchaseBill,
    handleRemoveRow,
    entryName,
    entryProductCode,
    onOpenProductCatalogModal,
    onNavigateWindow
  ]);

  useEffect(() => {
    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [handleGlobalKeyDown]);

  const isLight = themeMode === 'light';

  return (
    <div className={`h-[calc(100vh-42px)] max-h-[calc(100vh-42px)] font-sans p-2 flex flex-col overflow-hidden select-none transition-colors duration-300 ${isLight ? 'bg-[#edf2f7] text-slate-900' : 'bg-[#04060c] text-slate-100'
      }`}>
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-12 right-6 z-50 bg-emerald-800 text-white px-5 py-2 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce border border-emerald-500">
          <ShieldCheck className="w-4 h-4 text-emerald-300" />
          <span>{notification}</span>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* MAIN FIXED VIEWPORT WRAPPER (ZERO PAGE SCROLL - MAX TABLE)     */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="w-full flex-1 flex flex-col min-h-0 space-y-1.5 overflow-hidden">
        {/* EDITING / MARKET REQUISITION STATUS BANNER STRIP */}
        {editingPurchase && (
          <div className={`shrink-0 text-white px-3 py-1 rounded-lg shadow-xs flex items-center justify-between font-mono text-xs border ${editingPurchase.isFromMarketRequisition
              ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 border-emerald-300'
              : 'bg-gradient-to-r from-amber-600 via-amber-500 to-orange-600 border-amber-300'
            }`}>
            <div className="flex items-center gap-2">
              {editingPurchase.isFromMarketRequisition ? (
                <CheckCircle2 className="w-3.5 h-3.5 animate-pulse text-emerald-200" />
              ) : (
                <Edit3 className="w-3.5 h-3.5 animate-pulse text-amber-200" />
              )}
              <span className="font-black uppercase tracking-wide">
                {editingPurchase.isFromMarketRequisition
                  ? `🚀 NEW PURCHASE BILL PRE-LOADED FROM MARKET REQUISITION #${editingPurchase.reqNo} (PURCHASER: ${editingPurchase.purchaserName || 'Wholesale Market'})`
                  : `EDIT MODE ACTIVE: CARD #${editingPurchase.purchaseNo}`}
              </span>
            </div>

            <button
              onClick={onFinishEdit}
              className={`px-2.5 py-0.5 rounded font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer border ${editingPurchase.isFromMarketRequisition
                  ? 'bg-emerald-950 hover:bg-black text-emerald-200 border-emerald-500/50'
                  : 'bg-amber-950 hover:bg-black text-amber-200 border-amber-500/50'
                }`}
            >
              <ArrowLeft className="w-3 h-3" />
              <span>{editingPurchase.isFromMarketRequisition ? 'Back to Demand Sheet' : 'Cancel Edit'}</span>
            </button>
          </div>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* CONSOLIDATED VENDOR & PURCHASE CARD HEADER ROW (COMPACT)      */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={`shrink-0 border rounded-lg px-2.5 py-1.5 shadow-xs transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-cyan-500/50'
          }`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {/* Vendor Code & Live Search Inputs */}
            <div className="flex flex-wrap items-center gap-2.5 relative">
              {/* Vendor Code Input */}
              <div className="flex items-center gap-1.5">
                <span className="font-black text-slate-700 text-[11px] uppercase">VENDOR CODE:</span>
                <input
                  ref={refVendorCode}
                  type="text"
                  value={vendorCode}
                  onChange={(e) => handleVendorSearchChange(e.target.value, 'code')}
                  onKeyDown={(e) => handleVendorSearchKeyDown(e, 'code')}
                  onFocus={(e) => {
                    setSelectedItemIndex(-1);
                    setShowVendorDropdown(false);
                    if (e.target && e.target.select) e.target.select();
                  }}
                  onBlur={() => {
                    const val = vendorCode.trim();
                    const activeVendors = vendorsList.length > 0 ? vendorsList : DEFAULT_VENDORS;
                    const exact = activeVendors.find((v) => String(v.vendorNo) === val);
                    if (exact) {
                      selectVendorAccount(exact);
                    }
                  }}
                  className={`w-16 px-2 py-0.5 rounded border font-mono font-black text-sm text-center focus:outline-none focus:ring-2 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#050b17] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                    }`}
                  placeholder="Code"
                  title="Type Vendor Code or Name (F8)"
                />
              </div>

              {/* Vendor Name Search Input */}
              <div className="flex items-center gap-1.5 relative flex-1 md:flex-initial">
                <span className="font-black text-slate-700 text-[11px] uppercase">NAME / ACCOUNT:</span>
                <div className="relative">
                  <input
                    ref={refVendorName}
                    type="text"
                    value={vendorName}
                    onChange={(e) => handleVendorSearchChange(e.target.value, 'name')}
                    onKeyDown={(e) => handleVendorSearchKeyDown(e, 'name')}
                    onFocus={(e) => {
                      setSelectedItemIndex(-1);
                      setShowVendorDropdown(false);
                      if (e.target && e.target.select) e.target.select();
                    }}
                    onBlur={() => {
                      const nameVal = vendorName.trim().toLowerCase();
                      if (!nameVal || nameVal === 'general vendor') return;
                      const activeVendors = vendorsList.length > 0 ? vendorsList : DEFAULT_VENDORS;
                      const exact = activeVendors.find((v) => Number(v.vendorNo) !== 1 && v.name && v.name.toLowerCase().trim() === nameVal && v.name.toLowerCase().trim() !== 'general vendor');
                      if (exact) {
                        selectVendorAccount(exact);
                      }
                    }}
                    className={`w-48 sm:w-60 px-2 py-0.5 rounded border font-black text-xs focus:outline-none focus:ring-2 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#050b17] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                      }`}
                    placeholder="Type supplier / vendor name..."
                  />

                  {/* Floating Autocomplete Dropdown for Vendors */}
                  {showVendorDropdown && vendorSearchResults.length > 0 && (
                    <div className="absolute left-0 top-full mt-1 w-72 bg-slate-900 border-2 border-cyan-500 rounded-xl shadow-2xl z-50 max-h-48 overflow-y-auto divide-y divide-slate-800">
                      {vendorSearchResults.map((v, idx) => (
                        <div
                          key={v.id || v.vendorNo || idx}
                          onClick={() => selectVendorAccount(v)}
                          className={`p-2 cursor-pointer flex items-center justify-between text-xs ${idx === selectedVendorSearchIndex ? 'bg-cyan-700 text-white font-bold' : 'hover:bg-slate-800 text-slate-200'
                            }`}
                        >
                          <div>
                            <div className="font-bold text-white">{v.name}</div>
                            <div className="text-[10px] text-cyan-300 opacity-80">📍 {v.area || 'Wholesale'}</div>
                          </div>
                          <span className="font-mono text-xs font-black bg-cyan-950 text-cyan-300 px-2 py-0.5 rounded border border-cyan-700">
                            #{v.vendorNo}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Vendor Info Inline Badges */}
              <div className="flex items-center gap-2 text-[10.5px] font-mono">
                <span className={`font-bold px-2 py-0.5 rounded border ${isLight ? 'bg-cyan-50 text-cyan-900 border-cyan-200' : 'bg-cyan-950 text-cyan-200 border-cyan-800'
                  }`}>
                  📍 {area || 'Main Wholesale Market'}
                </span>
                <span className={`font-bold px-2 py-0.5 rounded border ${isLight ? 'bg-slate-100 text-slate-800 border-slate-300' : 'bg-slate-900 text-slate-200 border-slate-700'
                  }`}>
                  📞 {contactNo || 'N/A'}
                </span>

                {/* Live Vendor Balance Badge */}
                <span
                  className={`font-bold px-2 py-0.5 rounded border text-[10.5px] font-mono flex items-center gap-1 shadow-xs ${activeVendorOldBal > 0
                    ? isLight ? 'bg-rose-100 text-rose-900 border-rose-300' : 'bg-rose-950/80 text-rose-300 border-rose-800'
                    : activeVendorOldBal < 0
                      ? isLight ? 'bg-blue-100 text-blue-900 border-blue-300' : 'bg-blue-950/80 text-cyan-300 border-blue-800'
                      : isLight ? 'bg-emerald-100 text-emerald-900 border-emerald-300' : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                    }`}
                  title={activeVendorOldBal < 0 ? 'Advance payment made to vendor' : 'Outstanding payable balance to vendor'}
                >
                  <span>{activeVendorOldBal > 0 ? '🔴 Bal Due:' : activeVendorOldBal < 0 ? '🔵 Advance Paid:' : '🟢 Bal:'}</span>
                  <span className="font-black">
                    {activeVendorOldBal < 0
                      ? `- Rs. ${Math.abs(activeVendorOldBal).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                      : `Rs. ${activeVendorOldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                    }
                  </span>
                </span>
              </div>
            </div>

            {/* Purchase Card # & Theme Switcher */}
            <div className="flex items-center gap-2.5 font-mono">
              {/* Purchase Bill Date Input */}
              <div className="flex items-center gap-1">
                <span className="font-black text-xs text-slate-700 uppercase flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                  DATE:
                </span>
                <input
                  type="date"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                  className={`px-2 py-0.5 rounded border font-mono font-bold text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#050b17] border-slate-700 text-slate-100'
                    }`}
                />
              </div>

              <div className="flex items-center gap-1">
                <span className="font-black text-xs text-slate-700 uppercase">CARD #:</span>
                <span className={`font-mono font-black text-base px-2.5 py-0.5 rounded border ${isLight ? 'bg-slate-900 text-cyan-300 border-slate-700' : 'bg-[#050b17] text-cyan-300 border-cyan-500/50'
                  }`}>
                  #{purchaseNumber}
                </span>
              </div>

              <button
                onClick={() => setThemeMode(isLight ? 'dark' : 'light')}
                className={`p-1 rounded border flex items-center justify-center transition-all cursor-pointer ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-[#0e1c30] hover:bg-[#152a48] text-cyan-300 border-cyan-500/50'
                  }`}
                title="Toggle Theme"
              >
                {isLight ? <Moon className="w-3.5 h-3.5 text-indigo-600" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
              </button>
            </div>
          </div>
        </div>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* KEYBOARD SHORTCUTS LEGEND BAR (COMPACT F-KEYS BAR)            */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={`shrink-0 px-2.5 py-1 rounded-lg border flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-mono select-none ${isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#061022] border-cyan-900/60 text-cyan-300'
          }`}>
          <div className="flex flex-wrap items-center gap-2">
            <span 
              onClick={() => {
                setSelectedItemIndex(-1);
                if (refItemSearch.current) refItemSearch.current.focus();
              }}
              className="px-1.5 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-black text-[10px] cursor-pointer"
            >
              F3
            </span>
            <span className="font-semibold cursor-pointer" onClick={() => {
              setSelectedItemIndex(-1);
              if (refItemSearch.current) refItemSearch.current.focus();
            }}>
              Search Product
            </span>

            <span className="text-slate-400">|</span>
            <span 
              onClick={handleSavePurchaseBill}
              className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] cursor-pointer"
            >
              F4 / Ctrl+S
            </span>
            <span className="font-semibold cursor-pointer" onClick={handleSavePurchaseBill}>Save Bill</span>

            <span className="text-slate-400">|</span>
            <span 
              onClick={handleSavePurchaseBill}
              className="px-1.5 py-0.5 rounded bg-purple-600 hover:bg-purple-500 text-white font-black text-[10px] cursor-pointer"
              title="Save Bill & Settle Payment Modal (F5)"
            >
              F5
            </span>
            <span className="font-semibold cursor-pointer hover:underline" onClick={handleSavePurchaseBill} title="Save Bill & Settle Payment Modal (F5)">
              Save & Pay (Ask Money)
            </span>

            <span className="text-slate-400">|</span>
            <span 
              onClick={() => {
                if (onOpenProductCatalogModal) {
                  onOpenProductCatalogModal({ name: entryName, code: entryProductCode });
                } else if (onNavigateWindow) {
                  onNavigateWindow('product-master');
                } else {
                  setUnregisteredModal({ open: true, name: entryName, code: entryProductCode });
                }
              }}
              className="px-1.5 py-0.5 rounded bg-teal-600 hover:bg-teal-500 text-white font-black text-[10px] cursor-pointer"
            >
              F6
            </span>
            <span className="font-semibold cursor-pointer" onClick={() => {
              if (onOpenProductCatalogModal) {
                onOpenProductCatalogModal({ name: entryName, code: entryProductCode });
              } else if (onNavigateWindow) {
                onNavigateWindow('product-master');
              } else {
                setUnregisteredModal({ open: true, name: entryName, code: entryProductCode });
              }
            }}>+ New Product</span>

            <span className="text-slate-400">|</span>
            <span 
              onClick={handlePrintOnlyPurchaseBill}
              className="px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-black text-[10px] cursor-pointer"
              title="Print Purchase Bill draft without saving (F8)"
            >
              F8
            </span>
            <span 
              onClick={handlePrintOnlyPurchaseBill}
              className="font-semibold cursor-pointer hover:underline"
              title="Print Purchase Bill draft without saving (F8)"
            >
              Print (No Save)
            </span>

            <span className="text-slate-400">|</span>
            <span 
              onClick={() => {
                if (selectedItemIndex >= 0 && items[selectedItemIndex]) {
                  handleRemoveRow(items[selectedItemIndex].id);
                } else {
                  showToast('⚠️ Highlight a line item in the table to delete');
                }
              }}
              className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-black text-[10px] cursor-pointer"
            >
              F9
            </span>
            <span className="font-semibold cursor-pointer" onClick={() => {
              if (selectedItemIndex >= 0 && items[selectedItemIndex]) {
                handleRemoveRow(items[selectedItemIndex].id);
              } else {
                showToast('⚠️ Highlight a line item in the table to delete');
              }
            }}>Delete Row</span>

            <span className="text-slate-400">|</span>
            <span 
              onClick={handleClearForm}
              className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-white font-black text-[10px] cursor-pointer"
              title="Clear all fields & reset form (F12)"
            >
              F12
            </span>
            <span 
              onClick={handleClearForm}
              className="font-semibold cursor-pointer hover:underline"
              title="Clear all fields & reset form (F12)"
            >
              Clear Form
            </span>
          </div>

          <div className="text-[10px] text-slate-500 font-bold hidden md:inline-block">
            <span>Enter: Advance | ← : Back | ↓ : Table Focus</span>
          </div>
        </div>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* QUICK ITEM ENTRY INPUT BAR (COMPACT & HIGHLY ACCESSIBLE)      */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={`shrink-0 border rounded-lg px-2.5 py-1.5 shadow-xs space-y-1 relative transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#060b17] border-cyan-500/40'
          }`}>
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-600 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span>⚡ QUICK PRODUCT LINE ITEM ENTRY</span>
              <button
                onClick={() => {
                  if (onOpenProductCatalogModal) {
                    onOpenProductCatalogModal({ name: entryName, code: entryProductCode });
                  } else if (onNavigateWindow) {
                    onNavigateWindow('product-master');
                  }
                }}
                className="px-2 py-0.5 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-700 text-cyan-300 font-bold text-[9px] cursor-pointer flex items-center gap-1 transition-all"
                title="Open Medicine Master Catalog to register new products (Shortcut: F6)"
              >
                <span>➕ Add New Product Catalog (F6)</span>
              </button>
            </div>
            <span className="text-slate-600 font-mono font-bold text-[9.5px]">
              PRESS ENTER TO ADVANCE | BACK ARROW ← TO GO BACKWARD | DOWN ARROW ↓ FOR TABLE
            </span>
          </div>

          {/* ───────────────────────────────────────────────────────────── */}
          {/* PREVIOUS / OLD PURCHASE RECORD ALERT BANNER                   */}
          {/* ───────────────────────────────────────────────────────────── */}
          {(entryProductCode.trim() || entryName.trim() || selectedProduct) && (
            <div className="pt-0.5 pb-0.5">
              {loadingLastPurchase ? (
                <div className={`px-2.5 py-1 rounded-md border text-[11px] font-mono flex items-center gap-2 animate-pulse ${
                  isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-950/40 border-amber-800/60 text-amber-300'
                }`}>
                  <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  <span>Checking previous purchase record...</span>
                </div>
              ) : lastPurchaseInfo && lastPurchaseInfo.found ? (
                <div className={`px-2.5 py-1 rounded-md border flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-mono shadow-xs transition-all ${
                  isLight ? 'bg-gradient-to-r from-amber-50 via-amber-100/70 to-yellow-50 border-amber-400 text-slate-900' : 'bg-gradient-to-r from-[#1c1808] via-[#241e0a] to-[#171407] border-amber-500/80 text-amber-200'
                }`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white font-black text-[9.5px] uppercase tracking-wide shadow-2xs">
                      📦 OLD PURCHASE
                    </span>
                    <span>You purchased on</span>
                    <strong className="text-cyan-700 dark:text-cyan-300 font-black px-1 rounded bg-cyan-500/10 border border-cyan-500/30">
                      {lastPurchaseInfo.date}
                    </strong>
                    <span>at rate:</span>
                    <strong className="text-emerald-700 dark:text-emerald-400 text-xs px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 font-black">
                      {parseFloat(lastPurchaseInfo.stp || 0).toFixed(2)}({lastPurchaseInfo.discount || 0}%{Number(lastPurchaseInfo.extraDiscount || 0) > 0 ? ` + ${lastPurchaseInfo.extraDiscount}% Ex` : ''})
                    </strong>
                    <span>from</span>
                    <strong className="underline decoration-amber-500/60 text-slate-900 dark:text-amber-100">
                      {lastPurchaseInfo.vendorName}
                    </strong>
                    <span className="opacity-75">(Card/Bill #{lastPurchaseInfo.purchaseNo})</span>
                  </div>

                  <div className="flex items-center gap-2.5 font-bold text-[11px]">
                    <span>
                      Qty: <strong className="text-slate-900 dark:text-white font-mono">{lastPurchaseInfo.quantity}</strong>
                      {Number(lastPurchaseInfo.bonus || 0) > 0 && <span className="text-purple-700 dark:text-purple-300 ml-0.5 font-mono">+{lastPurchaseInfo.bonus} Bon</span>}
                    </span>
                    {Number(lastPurchaseInfo.netAmount || 0) > 0 && (
                      <>
                        <span className="text-slate-400 font-normal">|</span>
                        <span>Net: <strong className="text-emerald-700 dark:text-emerald-400 font-mono">Rs. {Number(lastPurchaseInfo.netAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className={`px-2.5 py-0.5 rounded-md border text-[10.5px] font-mono flex items-center gap-1.5 ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-slate-900/60 border-slate-800 text-slate-400'
                }`}>
                  <span>ℹ️ No previous purchase record found for this product (First-time Purchase).</span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-12 gap-1.5 items-end">
            {/* 1. Dedicated Product Code Entry Cell */}
            <div className="col-span-1 relative">
              <label className="block text-[9.5px] font-bold text-cyan-500 uppercase mb-0.5">Code</label>
              <input
                ref={refProductCode}
                type="text"
                value={entryProductCode}
                onChange={(e) => handleProductCodeChange(e.target.value)}
                onKeyDown={handleProductCodeKeyDown}
                onFocus={() => {
                  setSelectedItemIndex(-1);
                  if (entryProductCode.trim() && codeSearchResults.length > 0) {
                    setShowCodeDropdown(true);
                  }
                }}
                onBlur={() => {
                  const activeCatalog = productCatalog.length > 0 ? productCatalog : DEFAULT_SAMPLE_PRODUCTS;
                  const val = entryProductCode.trim();
                  if (val) {
                    const found = activeCatalog.find((p) => String(p.productCode).toLowerCase() === val.toLowerCase() || (p.barcode && String(p.barcode).toLowerCase() === val.toLowerCase()));
                    if (found) {
                      selectProductItem(found);
                    }
                  }
                }}
                placeholder="1001"
                className={`w-full px-2 py-0.5 rounded border font-mono font-bold text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#040812] border-slate-700 text-cyan-300 focus:ring-cyan-400'
                  }`}
              />

              {/* Code Autocomplete Dropdown */}
              {showCodeDropdown && codeSearchResults.length > 0 && (
                <div className="absolute left-0 top-full mt-1 min-w-[320px] bg-slate-900 border-2 border-cyan-500 rounded-xl shadow-2xl z-50 max-h-60 overflow-y-auto divide-y divide-slate-800 font-mono">
                  {codeSearchResults.map((p, idx) => (
                    <div
                      key={p.id || idx}
                      onClick={() => selectProductItem(p)}
                      className={`p-2 cursor-pointer flex items-center justify-between text-xs ${idx === selectedCodeSearchIndex ? 'bg-cyan-700 text-white font-bold' : 'hover:bg-slate-800 text-slate-200'
                        }`}
                    >
                      <span className="font-mono font-bold text-cyan-300">#{p.productCode}</span>
                      <span className="font-sans truncate ml-2 text-slate-100">{p.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Product Search Cell (By Name or Formula) */}
            <div className="col-span-2 relative">
              <label className="block text-[9.5px] font-bold text-slate-700 uppercase mb-0.5">
                Product Search (Name - F3)
              </label>
              <input
                ref={refItemSearch}
                type="text"
                value={entryName}
                onChange={(e) => handleItemNameSearchChange(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="Type item name or formula..."
                className={`w-full px-2 py-0.5 rounded border font-bold text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#040812] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                  }`}
              />

              {/* Autocomplete Dropdown Menu */}
              {showSearchDropdown && searchResults.length > 0 && (
                <div className="absolute left-0 top-full mt-1 min-w-[500px] max-w-[600px] w-max bg-slate-900 border-2 border-cyan-500 rounded-xl shadow-2xl z-50 max-h-72 overflow-y-auto divide-y divide-slate-800 font-mono">
                  {searchResults.map((p, idx) => {
                    const availStock = p.stockQuantity !== undefined ? p.stockQuantity : (p.stock !== undefined ? p.stock : 100);
                    return (
                      <div
                        key={p.id || idx}
                        onClick={() => selectProductItem(p)}
                        className={`p-2.5 cursor-pointer flex items-center justify-between text-xs ${idx === selectedSearchIndex ? 'bg-cyan-700 text-white font-bold' : 'hover:bg-slate-800 text-slate-200'
                          }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="font-extrabold text-xs text-white">{p.name}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-black shrink-0 ${availStock <= 0
                            ? 'bg-rose-950 text-rose-300 border border-rose-700'
                            : availStock <= (p.minStock || 10)
                              ? 'bg-amber-950 text-amber-300 border border-amber-700'
                              : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                            }`}>
                            QTY: {availStock}
                          </span>
                        </div>
                        <span className="font-mono text-xs opacity-90 shrink-0 ml-4 font-bold text-cyan-300">
                          #{p.productCode} | TP: Rs.{p.tradePrice}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Batch */}
            <div>
              <label className="block text-[9.5px] font-bold text-slate-700 uppercase mb-0.5">Batch</label>
              <input
                ref={refBatch}
                type="text"
                value={entryBatch}
                onChange={(e) => setEntryBatch(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refExpiry, refItemSearch)}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="B-101"
                className={`w-full px-2 py-0.5 rounded border font-mono text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#040812] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                  }`}
              />
            </div>

            {/* 3.5. Expiry */}
            <div>
              <label className="block text-[9.5px] font-bold text-rose-700 uppercase mb-0.5">Expiry</label>
              <input
                ref={refExpiry}
                type="text"
                value={entryExpiry}
                onChange={(e) => setEntryExpiry(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refRetail, refBatch)}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="12/28"
                className={`w-full px-2 py-0.5 rounded border font-mono text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-rose-50 border-rose-300 text-rose-900 focus:ring-rose-500' : 'bg-[#1c080e] border-rose-800 text-rose-300 focus:ring-rose-400'
                  }`}
              />
            </div>

            {/* 4. Retail */}
            <div>
              <label className="block text-[9.5px] font-bold text-slate-700 uppercase mb-0.5">Retail</label>
              <input
                ref={refRetail}
                type="number"
                step="0.01"
                value={entryRetail}
                onChange={(e) => handleRetailChange(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refDiscount, refExpiry)}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="300"
                className={`w-full px-2 py-0.5 rounded border font-mono text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#040812] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                  }`}
              />
            </div>

            {/* 5. Disc % */}
            <div>
              <label className="block text-[9.5px] font-bold text-amber-700 uppercase mb-0.5">Disc %</label>
              <input
                ref={refDiscount}
                type="number"
                step="0.1"
                value={entryDiscPercent}
                onChange={(e) => handleDiscChange(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refTpAmount, refRetail)}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="15"
                className={`w-full px-2 py-0.5 rounded border font-mono font-bold text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-amber-50 border-amber-300 text-amber-900 focus:ring-amber-500' : 'bg-[#1c1204] border-amber-700 text-amber-300 focus:ring-amber-400'
                  }`}
              />
            </div>

            {/* 6. STP (Trade Price) */}
            <div>
              <label className="block text-[9.5px] font-bold text-slate-700 uppercase mb-0.5">S.T.P Price</label>
              <input
                ref={refTpAmount}
                type="number"
                step="0.01"
                value={entryTpAmount}
                onChange={(e) => handleTpAmountChange(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refQty, refDiscount)}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="255"
                className={`w-full px-2 py-0.5 rounded border font-mono text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#040812] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                  }`}
              />
            </div>

            {/* 7. Quantity */}
            <div>
              <label className="block text-[9.5px] font-bold text-slate-700 uppercase mb-0.5">Quantity</label>
              <input
                ref={refQty}
                type="number"
                value={entryQty}
                onChange={(e) => setEntryQty(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refBonus, refTpAmount)}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="10"
                className={`w-full px-2 py-0.5 rounded border font-mono font-bold text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#040812] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                  }`}
              />
            </div>

            {/* 8. Bonus */}
            <div>
              <label className="block text-[9.5px] font-bold text-slate-700 uppercase mb-0.5">Bonus</label>
              <input
                ref={refBonus}
                type="number"
                value={entryBonus}
                onChange={(e) => setEntryBonus(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refStax, refQty)}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="0"
                className={`w-full px-2 py-0.5 rounded border font-mono text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#040812] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                  }`}
              />
            </div>

            {/* 9. S.Tax */}
            <div>
              <label className="block text-[9.5px] font-bold text-slate-700 uppercase mb-0.5">S.Tax</label>
              <input
                ref={refStax}
                type="number"
                step="0.01"
                value={entryStax}
                onChange={(e) => setEntryStax(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refExtraDiscount, refBonus)}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="0"
                className={`w-full px-2 py-0.5 rounded border font-mono text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500' : 'bg-[#040812] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                  }`}
              />
            </div>

            {/* 10. Ex.Disc % */}
            <div>
              <label className="block text-[9.5px] font-bold text-emerald-700 uppercase mb-0.5">Ex.Disc %</label>
              <input
                ref={refExtraDiscount}
                type="number"
                step="0.1"
                value={entryExtraDiscPercent}
                onChange={(e) => setEntryExtraDiscPercent(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refSellPrice, refStax)}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="0"
                className={`w-full px-2 py-0.5 rounded border font-mono font-bold text-xs focus:outline-none focus:ring-1 ${isLight ? 'bg-emerald-50 border-emerald-300 text-emerald-900 focus:ring-emerald-500' : 'bg-[#041a10] border-emerald-700 text-emerald-300 focus:ring-emerald-400'
                  }`}
              />
            </div>

            {/* 11. SELL PRICE */}
            <div>
              <label className="block text-[9.5px] font-bold text-cyan-700 uppercase mb-0.5">Sell Price</label>
              <input
                ref={refSellPrice}
                type="number"
                step="0.01"
                value={entrySellPrice}
                onChange={(e) => setEntrySellPrice(e.target.value)}
                onKeyDown={handleSellPriceKeyDown}
                onFocus={() => setSelectedItemIndex(-1)}
                placeholder="255"
                className={`w-full px-2 py-0.5 rounded border font-mono font-black text-xs focus:outline-none focus:ring-2 ${isLight ? 'bg-cyan-50 border-cyan-400 text-cyan-950 focus:ring-cyan-600' : 'bg-[#051c2c] border-cyan-500 text-cyan-200 focus:ring-cyan-400'
                  }`}
                title="Default: S.T.P Price (Can be edited)"
              />
            </div>
          </div>

          {/* Live Bonus & Effective Unit Cost Calculator Banner */}
          {liveEntryMetrics.totalUnits > 0 && (
            <div className="mt-1 p-1.5 rounded-lg bg-gradient-to-r from-emerald-950 via-teal-950 to-slate-950 text-emerald-300 border border-emerald-500/40 font-mono text-[10.5px] flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-2">
                <span className="bg-emerald-500 text-slate-950 font-black px-2 py-0.5 rounded text-[9.5px] uppercase tracking-wider">
                  🎁 SCHEME {liveEntryMetrics.bonusQty > 0 ? `(${liveEntryMetrics.paidQty} + ${liveEntryMetrics.bonusQty})` : 'STANDARD'}
                </span>
                <span>
                  Total Stock Units: <strong className="text-white font-black">{liveEntryMetrics.totalUnits} Packs</strong> ({liveEntryMetrics.paidQty} Paid {liveEntryMetrics.bonusQty > 0 ? `+ ${liveEntryMetrics.bonusQty} Free Bonus` : ''})
                </span>
              </div>

              <div className="flex items-center gap-3">
                {liveEntryMetrics.bonusQty > 0 && (
                  <span className="text-amber-300">
                    Bonus Equivalent Disc: <strong className="font-extrabold">{liveEntryMetrics.bonusDiscPct.toFixed(2)}%</strong>
                  </span>
                )}
                <span className="text-emerald-200">
                  Effective Unit Cost: <strong className="text-white font-black text-xs">Rs. {liveEntryMetrics.effectiveUnitCost.toFixed(2)} / pack</strong>
                </span>
                <span className="text-cyan-300 font-bold bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-700">
                  Effective Total Disc: <strong>{liveEntryMetrics.totalEffectiveDiscPct.toFixed(2)}%</strong>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* EXPANDED MAXIMUM HEIGHT DATAGRID TABLE CONTAINER (FLEX-1)     */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={`flex-1 min-h-0 border rounded-lg overflow-hidden shadow-xs flex flex-col transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#040812] border-slate-800'
          }`}>
          {/* Scrollable table body area */}
          <div className="overflow-x-auto overflow-y-auto h-full flex-1">
            <table className="w-full text-left border-collapse font-sans text-xs">
              <thead>
                <tr className={`border-b font-black uppercase tracking-wider text-[11px] select-none sticky top-0 z-10 ${isLight ? 'bg-[#e0f2fe] border-slate-300 text-[#0f172a]' : 'bg-[#091122] border-cyan-500/40 text-teal-300'
                  }`}>
                  <th className="py-1.5 px-3 text-center w-10 border-r border-slate-300/60">SR #</th>
                  <th className="py-1.5 px-3 text-center w-16 border-r border-slate-300/60">CODE</th>
                  <th className="py-1.5 px-4 text-left border-r border-slate-300/60">ITEM NAME</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60">BATCH</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60 text-rose-700 font-bold">EXPIRY</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60">RETAIL</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60 text-amber-700">DISC %</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60">S.T.P (RS.)</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60">QTY</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60">BONUS</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60">S.TAX</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60 text-emerald-700">EX.DISC %</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300/60 text-cyan-600 font-black">SELL PRICE</th>
                  <th className="py-1.5 px-4 text-right font-black">NET AMOUNT (PKR)</th>
                  <th className="py-1.5 px-3 text-center w-10">ACT</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800/40'}`}>
                {items.length > 0 ? (
                  items.map((item, idx) => {
                    const isSelectedRow = idx === selectedItemIndex;
                    const isEven = idx % 2 === 0;

                    return (
                      <tr
                        key={item.id || idx}
                        ref={(el) => (itemRefs.current[idx] = el)}
                        onClick={() => setSelectedItemIndex(idx)}
                        className={`transition-all cursor-pointer ${isSelectedRow
                          ? isLight
                            ? 'bg-[#0284c7] text-white font-black ring-2 ring-cyan-600'
                            : 'bg-cyan-900/90 border-cyan-400 text-cyan-100 font-bold ring-2 ring-cyan-400'
                          : isLight
                            ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                            : isEven ? 'bg-[#080f1e] hover:bg-[#111c33]' : 'bg-[#0d162b] hover:bg-[#111c33]'
                          }`}
                      >
                        <td className={`py-1.5 px-3 text-center font-mono font-bold border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-500 border-slate-200' : 'text-slate-500 border-slate-800/40'
                          }`}>
                          #{idx + 1}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono font-bold border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-700 border-slate-200' : 'text-cyan-400 border-slate-800/40'
                          }`}>
                          #{item.code}
                        </td>
                        <td className={`py-1.5 px-4 text-left font-bold border-r ${isSelectedRow ? 'text-white font-black' : isLight ? 'text-slate-900 border-slate-200' : 'text-slate-100 border-slate-800/40'
                          }`}>
                          {item.name}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-400 border-slate-800/40'
                          }`}>
                          {item.batch}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white font-bold' : isLight ? 'text-rose-800 border-slate-200' : 'text-rose-400 border-slate-800/40'
                          }`}>
                          {formatExpiryToDDMMYYYY(item.expiry)}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-400 border-slate-800/40'
                          }`}>
                          Rs. {parseFloat(item.retail || '0').toFixed(2)}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono font-bold border-r ${isSelectedRow ? 'text-white font-black' : isLight ? 'text-amber-800 border-slate-200' : 'text-amber-400 border-slate-800/40'
                          }`}>
                          {item.disc}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-300 border-slate-800/40'
                          }`}>
                          Rs. {parseFloat(item.stp).toFixed(2)}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono font-bold border-r ${isSelectedRow ? 'text-white font-black' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-200 border-slate-800/40'
                          }`}>
                          {item.qty1}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-400 border-slate-800/40'
                          }`}>
                          {item.bon}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-400 border-slate-800/40'
                          }`}>
                          Rs. {parseFloat(item.stax || '0').toFixed(2)}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono font-bold border-r ${isSelectedRow ? 'text-white font-black' : isLight ? 'text-emerald-800 border-slate-200' : 'text-emerald-400 border-slate-800/40'
                          }`}>
                          {item.exDisc}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-mono font-black border-r ${isSelectedRow ? 'text-white font-black' : isLight ? 'text-cyan-900 border-slate-200' : 'text-cyan-300 border-slate-800/40'
                          }`}>
                          Rs. {parseFloat(item.sellPrice || item.stp).toFixed(2)}
                        </td>
                        <td className={`py-1.5 px-4 text-right font-mono font-black ${isSelectedRow ? 'text-white text-sm' : isLight ? 'text-[#0f172a]' : 'text-emerald-300'
                          }`}>
                          Rs. {parseFloat(item.net).toFixed(2)}
                        </td>
                        <td className="py-1.5 px-3 text-center">
                          <button
                            onClick={() => handleRemoveRow(item.id)}
                            className={`font-bold p-1 cursor-pointer ${isSelectedRow ? 'text-white hover:text-rose-200' : 'text-rose-500 hover:text-rose-700'
                              }`}
                            title="Remove Row (F9 / Delete key)"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="15" className="py-12 text-center text-slate-400 font-semibold">
                      No line items added yet. Use the quick entry bar above to add products.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* ALWAYS VISIBLE COMPACT BOTTOM ACTION BAR                     */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={`shrink-0 border rounded-lg px-2.5 py-1.5 flex flex-col sm:flex-row items-center justify-between gap-2 shadow-md transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#050b17] border-cyan-900 shadow-inner'
          }`}>
          <div className="flex items-center gap-2.5">
            <div className={`font-mono font-black text-xs px-3 py-1 rounded border ${isLight ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-[#0b1629] border-cyan-500/60 text-cyan-300'
              }`}>
              TOTAL: {items.length} PRODUCTS ({totalUnits} UNITS) {selectedItemIndex >= 0 ? `(ROW: #${selectedItemIndex + 1})` : ''}
            </div>

            {/* CLEAR ALL ITEMS BUTTON */}
            {items.length > 0 && (
              <button
                onClick={handleClearAllItems}
                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-xs transition-all flex items-center gap-1 cursor-pointer"
                title="Clear All Items from Card (Shortcut: F12 / Alt + C)"
              >
                <Trash2 className="w-3 h-3" />
                <span>CLEAR ALL (F12)</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
            {/* 3-Pillar Vendor Breakdown */}
            <div className="flex items-center gap-2 font-mono">
              <div className={`border rounded-lg px-3 py-1 text-right shadow-2xs ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-[#081020] border-slate-800'}`}>
                <span className="text-[8px] font-black uppercase text-cyan-500 block">1. Live Bill</span>
                <span className={`text-xs font-black ${isLight ? 'text-slate-900' : 'text-cyan-300'}`}>
                  Rs. {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className={`border rounded-lg px-3 py-1 text-right shadow-2xs ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-[#081020] border-slate-800'}`}>
                <span className="text-[8px] font-black uppercase text-amber-500 block">2. Old Bal</span>
                <span className={`text-xs font-black ${activeVendorOldBal < 0 ? 'text-blue-500' : activeVendorOldBal > 0 ? 'text-rose-500' : 'text-slate-400'}`}>
                  {activeVendorOldBal < 0
                    ? `- Rs. ${Math.abs(activeVendorOldBal).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                    : `Rs. ${activeVendorOldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                  }
                </span>
              </div>

              <div className={`border-2 rounded-lg px-3.5 py-1 text-right shadow-sm ${isLight ? 'border-sky-400 bg-[#e0f2fe]' : 'border-emerald-400 bg-gradient-to-br from-[#04281b] to-[#071f16]'}`}>
                <span className={`text-[8.5px] font-black uppercase tracking-wider block ${isLight ? 'text-[#0369a1]' : 'text-emerald-400'}`}>
                  3. Net Payable (PKR)
                </span>
                <span className={`font-mono font-black text-sm md:text-base ${totalVendorDue < 0 ? 'text-blue-400' : isLight ? 'text-[#0f172a]' : 'text-emerald-300 drop-shadow-[0_0_10px_rgba(52,211,153,0.5)]'}`}>
                  {totalVendorDue < 0
                    ? `- Rs. ${Math.abs(totalVendorDue).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : `Rs. ${totalVendorDue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  }
                </span>
              </div>
            </div>

            <button
              onClick={handleSavePurchaseBill}
              disabled={isSaving}
              className={`px-5 py-2 rounded-xl font-extrabold text-xs shadow-lg transition-all flex items-center gap-2 cursor-pointer ${editingPurchase && !editingPurchase.isFromMarketRequisition
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-amber-500/30'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-emerald-500/30'
                }`}
            >
              <Save className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'SAVING TO DB...'
                  : editingPurchase && !editingPurchase.isFromMarketRequisition
                    ? `SAVE EDITED CARD #${purchaseNumber} (F4 / Ctrl+S)`
                    : `SAVE PURCHASE BILL CARD #${purchaseNumber} (F4 / Ctrl+S)`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* UNREGISTERED PRODUCT CATALOG ALERT MODAL                       */}
      {/* ───────────────────────────────────────────────────────────── */}
      {unregisteredModal.open && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-mono">
          <div className="bg-[#091122] border-2 border-rose-500 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-950/80 border border-rose-700 flex items-center justify-center text-rose-400 text-2xl font-black shrink-0">
                ⚠️
              </div>
              <div>
                <h2 className="text-base font-black text-rose-400 uppercase tracking-wide font-sans">
                  Product Not Found in Medicine Catalog
                </h2>
                <p className="text-xs text-slate-400">
                  Unregistered medicines cannot be auto-added in Purchase Bills.
                </p>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold">Entered Product:</span>
                <span className="font-black text-cyan-300 font-sans text-sm">{unregisteredModal.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold">Entered Code:</span>
                <span className="font-bold text-amber-300">#{unregisteredModal.code}</span>
              </div>
              <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/80">
                To maintain catalog integrity, please define this medicine's details, formula, and multi-tier pricing in the <strong className="text-white">Medicine Master Catalog</strong> first.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setUnregisteredModal({ open: false, name: '', code: '' })}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs border border-slate-700 transition-colors cursor-pointer"
              >
                Close & Cancel
              </button>

              <button
                type="button"
                onClick={async () => {
                  const targetName = unregisteredModal.name;
                  const targetCode = unregisteredModal.code;
                  try {
                    showToast(`⚡ Registering "${targetName}" to catalog...`);
                    const newProd = await apiClient.post('/products', {
                      productCode: targetCode || undefined,
                      name: targetName,
                      tradePrice: parseFloat(entryTpAmount || '0') || 86,
                      retailPrice: parseFloat(entryRetail || entryTpAmount || '0') || 100,
                      costPrice: parseFloat(entryTpAmount || '0') || 86,
                      category: 'Tablets',
                      batchNo: entryBatch || 'B-101',
                    });
                    if (newProd) {
                      setProductCatalog((prev) => [newProd, ...prev]);
                      showToast(`✅ "${newProd.name}" registered & added!`);
                      setUnregisteredModal({ open: false, name: '', code: '' });

                      const rPrice = parseFloat(entryRetail || newProd.retailPrice || '0');
                      const tpAmt = parseFloat(entryTpAmount || newProd.tradePrice || '0');
                      const sPrice = parseFloat(entrySellPrice || entryTpAmount || '0');
                      const discPct = parseFloat(entryDiscPercent || '0');
                      const exDiscPct = parseFloat(entryExtraDiscPercent || '0');
                      const qty = parseInt(entryQty || '1', 10);
                      const bon = parseInt(entryBonus || '0', 10);
                      const tax = parseFloat(entryStax || '0');
                      const unitCost = tpAmt - (tpAmt * exDiscPct) / 100 + tax;
                      const rowNetTotal = (unitCost * qty).toFixed(2);

                      const newItemObj = {
                        id: Date.now(),
                        productId: newProd.id,
                        code: String(newProd.productCode),
                        name: newProd.name,
                        batch: entryBatch || 'B-101',
                        expiry: formatExpiryToDDMMYYYY(entryExpiry),
                        retail: rPrice.toFixed(2),
                        disc: discPct > 0 ? `${discPct}%` : '0',
                        stp: tpAmt.toFixed(2),
                        qty1: qty,
                        qty2: 0,
                        bon: bon,
                        stax: tax.toFixed(2),
                        exDisc: exDiscPct > 0 ? `${exDiscPct}%` : '0',
                        sellPrice: sPrice.toFixed(2),
                        net: rowNetTotal,
                      };

                      setItems((prev) => [...prev, newItemObj]);
                      setEntryProductCode('');
                      setEntryName('');
                      if (refItemSearch.current) refItemSearch.current.focus();
                    }
                  } catch (err) {
                    console.error('Quick register error:', err);
                    showToast(`❌ Failed: ${err.message || 'Error registering item'}`);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>⚡ Quick Register & Add to Bill</span>
              </button>

              <button
                onClick={() => {
                  const targetName = unregisteredModal.name;
                  const targetCode = unregisteredModal.code;
                  setUnregisteredModal({ open: false, name: '', code: '' });
                  if (onOpenProductCatalogModal) {
                    onOpenProductCatalogModal({ name: targetName, code: targetCode });
                  } else if (onNavigateWindow) {
                    onNavigateWindow('product-master');
                  }
                }}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-cyan-600/30 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>➕ Full Details Modal</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* PURCHASE BILL SAVE & PAYMENT CONFIRMATION MODAL WITH LIQUIDITY */}
      {/* ───────────────────────────────────────────────────────────── */}
      {showPaymentModal && pendingBillData && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-mono">
          <div className={`border-2 rounded-3xl p-6 max-w-2xl w-full shadow-2xl space-y-5 transition-all ${isLight ? 'bg-white border-blue-500 text-slate-900 shadow-blue-500/20' : 'bg-[#080f20] border-cyan-500 text-slate-100'
            }`}>
            {/* Modal Header */}
            <div className={`flex items-center justify-between border-b pb-3.5 ${isLight ? 'border-slate-200' : 'border-slate-800'
              }`}>
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl font-black shrink-0 border ${isLight ? 'bg-blue-100 border-blue-300 text-blue-700' : 'bg-cyan-950/80 border-cyan-700 text-cyan-300'
                  }`}>
                  💳
                </div>
                <div>
                  <h2 className={`text-base font-black uppercase tracking-wide font-sans ${isLight ? 'text-blue-900' : 'text-cyan-400'
                    }`}>
                    Purchase Bill #{purchaseNumber} Payment Confirmation
                  </h2>
                  <p className={`text-xs font-sans ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Vendor: <strong className={isLight ? 'text-slate-900 font-extrabold' : 'text-white'}>{vendorName || (vendorsList.find(v => String(v.vendorNo) === String(vendorCode))?.name) || 'Supplier / Vendor'}</strong> | Bill Total: <strong className={isLight ? 'text-blue-700 font-extrabold' : 'text-cyan-300'}>Rs. {pendingBillData.grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className={`text-lg font-bold p-1 rounded-lg cursor-pointer ${isLight ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-100' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
              >
                ✕
              </button>
            </div>

            {/* REAL-TIME ACCOUNTS LIQUIDITY CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Card 1: Cash in Hand */}
              <div className={`p-4 rounded-2xl border-2 transition-all ${isLight
                  ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950 shadow-xs'
                  : 'bg-[#031c13] border-emerald-600/80 text-emerald-100 shadow-md'
                }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-black uppercase tracking-wider ${isLight ? 'text-emerald-800' : 'text-emerald-400'
                    }`}>
                    💵 Present Cash in Hand
                  </span>
                  <span className={`text-[10px] px-2.5 py-0.5 rounded font-black border ${isLight ? 'bg-emerald-200 text-emerald-900 border-emerald-400' : 'bg-emerald-900/80 text-emerald-200 border-emerald-600'
                    }`}>
                    Till Liquidity
                  </span>
                </div>
                <div className={`text-2xl font-black font-mono mt-1 ${isLight ? 'text-emerald-700' : 'text-emerald-400'
                  }`}>
                  Rs. {accountsLiquidity.cashInHand.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
                <p className={`text-[11px] mt-0.5 font-medium ${isLight ? 'text-emerald-700' : 'text-slate-400'
                  }`}>
                  Available physical cash in cash register
                </p>
              </div>

              {/* Card 2: Bank Account Balance */}
              <div className={`p-4 rounded-2xl border-2 transition-all ${isLight
                  ? 'bg-blue-50/90 border-blue-300 text-blue-950 shadow-xs'
                  : 'bg-[#06142e] border-blue-600/80 text-blue-100 shadow-md'
                }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-black uppercase tracking-wider ${isLight ? 'text-blue-800' : 'text-blue-400'
                    }`}>
                    🏦 Amount in the Bank
                  </span>
                  <span className={`text-[10px] px-2.5 py-0.5 rounded font-black border ${isLight ? 'bg-blue-200 text-blue-900 border-blue-400' : 'bg-blue-900/80 text-blue-200 border-blue-600'
                    }`}>
                    Bank Liquidity
                  </span>
                </div>
                <div className={`text-2xl font-black font-mono mt-1 ${isLight ? 'text-blue-700' : 'text-blue-400'
                  }`}>
                  Rs. {accountsLiquidity.bankBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
                <p className={`text-[11px] mt-0.5 font-medium ${isLight ? 'text-blue-700' : 'text-slate-400'
                  }`}>
                  Available balance in bank & online accounts
                </p>
              </div>
            </div>

            {/* Main Question & Choice Selection */}
            <div className="space-y-3 pt-1">
              <label className={`block text-xs font-black uppercase tracking-wider font-sans ${isLight ? 'text-slate-800 font-extrabold' : 'text-slate-200'
                }`}>
                Do you want to make payment for this purchase bill now?
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Option 1: Unpaid / Credit */}
                <div
                  onClick={() => setPaymentChoice('unpaid')}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${paymentChoice === 'unpaid'
                      ? (isLight ? 'border-rose-500 bg-rose-50 ring-2 ring-rose-300 shadow-md' : 'border-rose-500 bg-rose-950/60 ring-2 ring-rose-500/50 shadow-md')
                      : (isLight ? 'border-slate-200 bg-slate-50/70 hover:border-slate-300' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700')
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-black text-xs ${isLight ? 'text-rose-700' : 'text-rose-400'
                      }`}>
                      🔴 NO — Unpaid (On Credit)
                    </span>
                    <input
                      type="radio"
                      checked={paymentChoice === 'unpaid'}
                      onChange={() => setPaymentChoice('unpaid')}
                      className="accent-rose-600 w-4 h-4 cursor-pointer"
                    />
                  </div>
                  <p className={`text-[11px] mt-1.5 font-sans ${isLight ? 'text-slate-600' : 'text-slate-400'
                    }`}>
                    Bill adds to vendor's payable ledger as balance due. No cash/bank deduction.
                  </p>
                </div>

                {/* Option 2: Cash in Hand */}
                <div
                  onClick={() => {
                    setPaymentChoice('cash');
                    setPaymentCashAmount(String(pendingBillData.grandTotal));
                  }}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${paymentChoice === 'cash'
                      ? (isLight ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-300 shadow-md' : 'border-emerald-500 bg-emerald-950/60 ring-2 ring-emerald-500/50 shadow-md')
                      : (isLight ? 'border-slate-200 bg-slate-50/70 hover:border-slate-300' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700')
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-black text-xs ${isLight ? 'text-emerald-800' : 'text-emerald-400'
                      }`}>
                      💵 YES — Cash in Hand
                    </span>
                    <input
                      type="radio"
                      checked={paymentChoice === 'cash'}
                      onChange={() => {
                        setPaymentChoice('cash');
                        setPaymentCashAmount(String(pendingBillData.grandTotal));
                      }}
                      className="accent-emerald-600 w-4 h-4 cursor-pointer"
                    />
                  </div>
                  <p className={`text-[11px] mt-1.5 font-sans ${isLight ? 'text-slate-600' : 'text-slate-400'
                    }`}>
                    Deduct paid amount from Cash in Hand and post Supplier Payment voucher.
                  </p>
                </div>

                {/* Option 3: Bank Transfer */}
                <div
                  onClick={() => {
                    setPaymentChoice('bank');
                    setPaymentBankAmount(String(pendingBillData.grandTotal));
                  }}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${paymentChoice === 'bank'
                      ? (isLight ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-300 shadow-md' : 'border-blue-500 bg-blue-950/60 ring-2 ring-blue-500/50 shadow-md')
                      : (isLight ? 'border-slate-200 bg-slate-50/70 hover:border-slate-300' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700')
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-black text-xs ${isLight ? 'text-blue-800' : 'text-blue-400'
                      }`}>
                      🏦 YES — Bank Transfer
                    </span>
                    <input
                      type="radio"
                      checked={paymentChoice === 'bank'}
                      onChange={() => {
                        setPaymentChoice('bank');
                        setPaymentBankAmount(String(pendingBillData.grandTotal));
                      }}
                      className="accent-blue-600 w-4 h-4 cursor-pointer"
                    />
                  </div>
                  <p className={`text-[11px] mt-1.5 font-sans ${isLight ? 'text-slate-600' : 'text-slate-400'
                    }`}>
                    Deduct paid amount from Bank Account and post Supplier Payment voucher.
                  </p>
                </div>

                {/* Option 4: Split Payment */}
                <div
                  onClick={() => {
                    setPaymentChoice('split');
                    const half = (pendingBillData.grandTotal / 2).toFixed(2);
                    setPaymentCashAmount(half);
                    setPaymentBankAmount((pendingBillData.grandTotal - parseFloat(half)).toFixed(2));
                  }}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${paymentChoice === 'split'
                      ? (isLight ? 'border-cyan-600 bg-cyan-50 ring-2 ring-cyan-300 shadow-md' : 'border-cyan-500 bg-cyan-950/60 ring-2 ring-cyan-500/50 shadow-md')
                      : (isLight ? 'border-slate-200 bg-slate-50/70 hover:border-slate-300' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700')
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-black text-xs ${isLight ? 'text-cyan-800' : 'text-cyan-300'
                      }`}>
                      ⚡ YES — Split (Cash + Bank)
                    </span>
                    <input
                      type="radio"
                      checked={paymentChoice === 'split'}
                      onChange={() => setPaymentChoice('split')}
                      className="accent-cyan-600 w-4 h-4 cursor-pointer"
                    />
                  </div>
                  <p className={`text-[11px] mt-1.5 font-sans ${isLight ? 'text-slate-600' : 'text-slate-400'
                    }`}>
                    Pay partly from Cash in Hand and partly from Bank Account.
                  </p>
                </div>
              </div>

              {/* Dynamic Inputs depending on choice */}
              {paymentChoice === 'cash' && (
                <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${isLight ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-950/80 border-emerald-600/70'
                  }`}>
                  <label className={`text-xs font-black ${isLight ? 'text-emerald-900' : 'text-emerald-300'}`}>
                    Cash Amount to Deduct (PKR):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={paymentCashAmount}
                    onChange={(e) => setPaymentCashAmount(e.target.value)}
                    className={`w-44 px-3.5 py-2 rounded-xl border font-mono font-black text-sm text-right focus:outline-none focus:ring-2 ${isLight
                        ? 'bg-white border-emerald-400 text-emerald-950 focus:ring-emerald-500'
                        : 'bg-slate-900 border-emerald-500 text-emerald-300 focus:ring-emerald-400'
                      }`}
                  />
                </div>
              )}

              {paymentChoice === 'bank' && (
                <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${isLight ? 'bg-blue-50/70 border-blue-300' : 'bg-slate-950/80 border-blue-600/70'
                  }`}>
                  <label className={`text-xs font-black ${isLight ? 'text-blue-900' : 'text-blue-300'}`}>
                    Bank Amount to Deduct (PKR):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={paymentBankAmount}
                    onChange={(e) => setPaymentBankAmount(e.target.value)}
                    className={`w-44 px-3.5 py-2 rounded-xl border font-mono font-black text-sm text-right focus:outline-none focus:ring-2 ${isLight
                        ? 'bg-white border-blue-400 text-blue-950 focus:ring-blue-500'
                        : 'bg-slate-900 border-blue-500 text-blue-300 focus:ring-blue-400'
                      }`}
                  />
                </div>
              )}

              {paymentChoice === 'split' && (
                <div className={`p-3.5 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 gap-3.5 ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950/80 border-cyan-700/60'
                  }`}>
                  <div>
                    <label className={`text-[11px] font-black block mb-1 ${isLight ? 'text-emerald-900' : 'text-emerald-300'}`}>
                      💵 Cash Amount (PKR):
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={paymentCashAmount}
                      onChange={(e) => setPaymentCashAmount(e.target.value)}
                      className={`w-full px-3.5 py-2 rounded-xl border font-mono font-black text-sm text-right focus:outline-none focus:ring-2 ${isLight
                          ? 'bg-white border-emerald-400 text-emerald-950 focus:ring-emerald-500'
                          : 'bg-slate-900 border-emerald-500 text-emerald-300 focus:ring-emerald-400'
                        }`}
                    />
                  </div>
                  <div>
                    <label className={`text-[11px] font-black block mb-1 ${isLight ? 'text-blue-900' : 'text-blue-300'}`}>
                      🏦 Bank Amount (PKR):
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={paymentBankAmount}
                      onChange={(e) => setPaymentBankAmount(e.target.value)}
                      className={`w-full px-3.5 py-2 rounded-xl border font-mono font-black text-sm text-right focus:outline-none focus:ring-2 ${isLight
                          ? 'bg-white border-blue-400 text-blue-950 focus:ring-blue-500'
                          : 'bg-slate-900 border-blue-500 text-blue-300 focus:ring-blue-400'
                        }`}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className={`flex items-center justify-end gap-3 pt-3 border-t ${isLight ? 'border-slate-200' : 'border-slate-800'
              }`}>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                disabled={isSaving}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs border transition-colors cursor-pointer ${isLight
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={executeSavePurchaseWithPayment}
                disabled={isSaving}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Processing & Saving...' : 'Confirm & Save Purchase Bill'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* PRINT-ONLY CSS & DRAFT CONTAINER (FOR F8 PRINT ONLY FEATURE)  */}
      {/* ───────────────────────────────────────────────────────────── */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-purchase-bill-draft,
          #printable-purchase-bill-draft * {
            visibility: visible !important;
          }
          #printable-purchase-bill-draft {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #000000 !important;
            padding: 8mm !important;
            margin: 0 !important;
            z-index: 999999 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
          }
          @page {
            size: A4 portrait;
            margin: 6mm 8mm;
          }
        }
      `}</style>

      <div id="printable-purchase-bill-draft" className="hidden print:block font-sans text-black bg-white">
        {/* Header */}
        <div className="border-b-2 border-black pb-3 mb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">
              {activeBusiness?.name || 'PHARMACY POS & ERP'}
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              {activeBusiness?.address || 'Main Wholesale Market'} • Contact: {activeBusiness?.phone || 'N/A'}
            </p>
            <div className="mt-1 inline-block px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-400 rounded text-[11px] font-bold">
              ⚠️ DRAFT PURCHASE BILL COPY (PRINT ONLY - NOT POSTED TO LEDGER)
            </div>
          </div>
          <div className="text-right font-mono">
            <div className="text-base font-black text-slate-900">BILL CARD #{purchaseNumber}</div>
            <div className="text-xs text-slate-600 font-bold">DATE: {billDate}</div>
            <div className="text-[11px] text-slate-500">PRINTED: {new Date().toLocaleTimeString()}</div>
          </div>
        </div>

        {/* Vendor Info Box */}
        <div className="grid grid-cols-2 gap-4 p-2.5 bg-slate-50 border border-slate-300 rounded-lg mb-4 text-xs font-mono">
          <div>
            <span className="font-bold text-slate-500 block text-[10px]">SUPPLIER / VENDOR:</span>
            <span className="font-black text-sm text-slate-900">{vendorName || 'General Vendor'} (Code: #{vendorCode})</span>
            <span className="text-slate-600 block text-[11px]">📍 {area || 'Main Wholesale Market'}</span>
          </div>
          <div className="text-right">
            <span className="font-bold text-slate-500 block text-[10px]">PREVIOUS OUTSTANDING:</span>
            <span className="font-black text-xs text-slate-800">
              Rs. {activeVendorOldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
            <span className="font-bold text-slate-500 block text-[10px] mt-0.5">NET TOTAL DUE:</span>
            <span className="font-black text-xs text-emerald-800">
              Rs. {totalVendorDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* Item Table */}
        <table className="w-full text-xs font-mono border-collapse border border-slate-400 mb-4">
          <thead>
            <tr className="bg-slate-200 text-slate-900 border-b border-slate-400 font-black">
              <th className="p-1.5 border border-slate-400 text-center w-8">#</th>
              <th className="p-1.5 border border-slate-400 text-left">ITEM NAME / DESCRIPTION</th>
              <th className="p-1.5 border border-slate-400 text-center w-16">BATCH</th>
              <th className="p-1.5 border border-slate-400 text-center w-16">EXP</th>
              <th className="p-1.5 border border-slate-400 text-right w-16">RETAIL</th>
              <th className="p-1.5 border border-slate-400 text-right w-16">S.T.P</th>
              <th className="p-1.5 border border-slate-400 text-center w-12">QTY</th>
              <th className="p-1.5 border border-slate-400 text-center w-12">BON</th>
              <th className="p-1.5 border border-slate-400 text-center w-14">DISC%</th>
              <th className="p-1.5 border border-slate-400 text-right w-24">NET (PKR)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.id || idx} className="border-b border-slate-300">
                <td className="p-1.5 border border-slate-300 text-center font-bold">{idx + 1}</td>
                <td className="p-1.5 border border-slate-300 font-sans font-bold text-slate-900">
                  {item.name} <span className="text-[10px] font-mono text-slate-500">(#{item.code})</span>
                </td>
                <td className="p-1.5 border border-slate-300 text-center">{item.batch || '—'}</td>
                <td className="p-1.5 border border-slate-300 text-center">{item.expiry || '—'}</td>
                <td className="p-1.5 border border-slate-300 text-right">{parseFloat(item.retail || 0).toFixed(2)}</td>
                <td className="p-1.5 border border-slate-300 text-right font-bold">{parseFloat(item.stp || 0).toFixed(2)}</td>
                <td className="p-1.5 border border-slate-300 text-center font-black">{item.qty1 || item.quantity || 1}</td>
                <td className="p-1.5 border border-slate-300 text-center">{item.bon || 0}</td>
                <td className="p-1.5 border border-slate-300 text-center">{item.disc || '0'}</td>
                <td className="p-1.5 border border-slate-300 text-right font-black">
                  Rs. {parseFloat(item.net || 0).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-black border-t-2 border-slate-500">
              <td colSpan="6" className="p-2 border border-slate-400 text-right uppercase">
                BILL TOTALS ({items.length} ITEMS, {totalUnits} UNITS):
              </td>
              <td className="p-2 border border-slate-400 text-center">{totalUnits}</td>
              <td colSpan="2" className="p-2 border border-slate-400"></td>
              <td className="p-2 border border-slate-400 text-right text-sm">
                Rs. {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </td>
            </tr>
          </tfoot>
        </table>

        {/* Footer info */}
        <div className="flex justify-between items-center text-[10px] text-slate-500 pt-3 border-t border-slate-300">
          <div>Prepared by: Cashier / Purchase Officer</div>
          <div>Physically Verified by: ____________________</div>
          <div>Authorized Sign: ____________________</div>
        </div>
      </div>
    </div>
  );
}
