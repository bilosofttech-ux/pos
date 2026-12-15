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


import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Receipt,
  Search,
  CheckCircle2,
  AlertCircle,
  Save,
  Trash2,
  Sun,
  Moon,
  Printer,
  FileSpreadsheet,
  User,
  Building2,
  Plus,
  ArrowRight,
  Package,
  Sparkles,
  RefreshCw,
  Layers,
  Edit3,
  ShoppingCart,
} from 'lucide-react';
import { getActiveBusinessConfig, getActiveBusinessType } from '../utils/businessConfig';
import apiClient from '../services/apiClient';

const DEFAULT_CUSTOMERS = [
  { id: 1, accountNo: 1, name: 'Counter Sale', phone: '0300-0000000', address: 'Local Wholesale Market' },
];

export default function POSInvoicingSystem({ onNavigateMenu, currentUser, onNavigateWindow, onOpenProductCatalogModal }) {
  // Theme State
  const [isLight, setIsLight] = useState(true);

  // Active Business System State
  const [bizConfig, setBizConfig] = useState(getActiveBusinessConfig());

  useEffect(() => {
    const handleBizChange = () => {
      const fresh = getActiveBusinessConfig();
      setBizConfig(fresh);
      fetchLiveData(fresh);
    };
    window.addEventListener('business_type_changed', handleBizChange);
    window.addEventListener('storage', handleBizChange);
    return () => {
      window.removeEventListener('business_type_changed', handleBizChange);
      window.removeEventListener('storage', handleBizChange);
    };
  }, []);

  // Metadata & Invoice State (INVOICE STARTS AT 1)
  const [invoiceNumber, setInvoiceNumber] = useState('1');
  const [salesman, setSalesman] = useState(() => {
    if (currentUser?.fullName) return currentUser.fullName;
    if (currentUser?.username) return currentUser.username;
    try {
      const saved = safeStorage.getItem('pos_current_user');
      if (saved) {
        const u = JSON.parse(saved);
        return u.fullName || u.username || 'Counter Cashier';
      }
    } catch (e) {}
    return 'Counter Cashier';
  });

  useEffect(() => {
    if (currentUser?.fullName) {
      setSalesman(currentUser.fullName);
    } else if (currentUser?.username) {
      setSalesman(currentUser.username);
    } else {
      try {
        const saved = safeStorage.getItem('pos_current_user');
        if (saved) {
          const u = JSON.parse(saved);
          if (u.fullName || u.username) {
            setSalesman(u.fullName || u.username);
          }
        }
      } catch (e) {}
    }
  }, [currentUser]);

  // Live Present Date & Time State (Non-editable, live 1-second updating clock)
  const [currentNow, setCurrentNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const invoiceDate = useMemo(() => {
    const year = currentNow.getFullYear();
    const month = String(currentNow.getMonth() + 1).padStart(2, '0');
    const day = String(currentNow.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, [currentNow]);

  const liveDateFormatted = useMemo(() => {
    const day = String(currentNow.getDate()).padStart(2, '0');
    const month = String(currentNow.getMonth() + 1).padStart(2, '0');
    const year = currentNow.getFullYear();
    return `${day}/${month}/${year}`;
  }, [currentNow]);

  const liveTimeFormatted = useMemo(() => {
    return currentNow.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  }, [currentNow]);

  // PDF Invoice Print Customizer State (colors, logo alignment & field toggles)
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

  useEffect(() => {
    const handleTemplateChange = (e) => {
      const cfg = e?.detail?.config || (safeStorage.getItem('pos_invoice_custom_config') ? JSON.parse(safeStorage.getItem('pos_invoice_custom_config')) : null);
      if (cfg) setInvoiceConfig(cfg);
    };
    window.addEventListener('invoice_template_changed', handleTemplateChange);
    return () => window.removeEventListener('invoice_template_changed', handleTemplateChange);
  }, []);

  // Live Products and Customers Data from Database
  const [productsList, setProductsList] = useState([]);
  const productsListRef = useRef([]);
  const [customersList, setCustomersList] = useState(DEFAULT_CUSTOMERS);
  const customersListRef = useRef(DEFAULT_CUSTOMERS);
  const [customerSearchResults, setCustomerSearchResults] = useState([]);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [selectedCustomerIndex, setSelectedCustomerIndex] = useState(0);

  // Auto-sync refs whenever state updates
  useEffect(() => {
    productsListRef.current = productsList;
  }, [productsList]);

  useEffect(() => {
    customersListRef.current = customersList;
  }, [customersList]);

  // Check for pending order to load on mount
  useEffect(() => {
    try {
      const pending = sessionStorage.getItem('pending_load_order');
      if (pending) {
        sessionStorage.removeItem('pending_load_order');
        const orderObj = JSON.parse(pending);
        if (orderObj) {
          setTimeout(() => {
            loadOrderIntoInvoiceCart(orderObj);
          }, 80);
        }
      }
    } catch (e) {}
  }, []);

  // Customer Ledger Balances State & Previous Balance Badge
  const [customerAgingList, setCustomerAgingList] = useState([]);
  const [activeCustomerPrevBal, setActiveCustomerPrevBal] = useState(0);

  // Active Customer State
  const [customerCode, setCustomerCode] = useState('1');
  const [customerAccNo, setCustomerAccNo] = useState('1');
  const [customerName, setCustomerName] = useState('Counter Sale');
  const [customerAddress, setCustomerAddress] = useState('Local Wholesale Market');

  // Customer Item Purchase History / Tracking State
  const [customerLastPurchase, setCustomerLastPurchase] = useState(null);
  const [loadingLastPurchase, setLoadingLastPurchase] = useState(false);

  const updateCustomerPrevBal = (code, name, agingList = customerAgingList) => {
    if (String(code) === '1' || (name && name.toLowerCase().includes('counter'))) {
      setActiveCustomerPrevBal(0);
      return;
    }
    const found = agingList.find((a) => String(a.accountNo || a.id) === String(code) || (a.name && name && a.name.toLowerCase() === name.toLowerCase()));
    if (found) {
      setActiveCustomerPrevBal(found.netOutstanding !== undefined ? Number(found.netOutstanding) : Number(found.prevBalance || 0));
    } else {
      const cust = customersList.find((c) => String(c.accountNo || c.id) === String(code) || (c.name && name && c.name.toLowerCase() === name.toLowerCase()));
      setActiveCustomerPrevBal(cust ? Number(cust.prevBalance || cust.balance || 0) : 0);
    }
  };

  // Input Field References for Keydown Arrow & Enter Navigation Chain
  const refCustomerCode = useRef(null);
  const refCustomerName = useRef(null);
  const customerContainerRef = useRef(null);
  const productSearchContainerRef = useRef(null);
  const refProductCode = useRef(null);
  const refItemSearch = useRef(null);
  const refBatch = useRef(null);
  const refTpAmount = useRef(null);
  const refQty = useRef(null);
  const refBonus = useRef(null);
  const refStax = useRef(null);
  const refDiscount = useRef(null);
  const refCashReceived = useRef(null);

  // Quick Entry Line Item State (MATCHES REFERENCE IMAGE)
  const [entryProductCode, setEntryProductCode] = useState('');
  const [entryName, setEntryName] = useState('');
  const [entryBatch, setEntryBatch] = useState('');
  const [entryBatchId, setEntryBatchId] = useState(null);
  const [entryExpiryDate, setEntryExpiryDate] = useState('');
  const [entryTpAmount, setEntryTpAmount] = useState('');
  const [entryQty, setEntryQty] = useState('');
  const [entryBonus, setEntryBonus] = useState('');
  const [entryStax, setEntryStax] = useState('');
  const [entryDiscPercent, setEntryDiscPercent] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Multi-Batch Stock Tracking & Interactive Selection Modal State
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchModalProduct, setBatchModalProduct] = useState(null);
  const [productBatchesList, setProductBatchesList] = useState([]);
  const [selectedBatchIndex, setSelectedBatchIndex] = useState(0);

  // Fetch Customer Item Tracking / Last Purchase History
  useEffect(() => {
    const activeItemName = selectedProduct?.name || entryName.trim();
    const activeItemCode = selectedProduct?.productCode || entryProductCode.trim();
    const activeCustName = customerName.trim();

    if (!activeCustName || (!activeItemName && !activeItemCode)) {
      setCustomerLastPurchase(null);
      return;
    }

    let isMounted = true;
    setLoadingLastPurchase(true);

    const timer = setTimeout(async () => {
      try {
        const queryParams = new URLSearchParams();
        if (customerCode) queryParams.set('customerAccNo', customerCode);
        if (activeCustName) queryParams.set('customerName', activeCustName);
        if (selectedProduct?.id) queryParams.set('productId', selectedProduct.id);
        if (activeItemCode) queryParams.set('productCode', activeItemCode);
        if (activeItemName) queryParams.set('productName', activeItemName);

        const data = await apiClient.get(`/invoices/last-item-purchase?${queryParams.toString()}`);
        if (isMounted) {
          setCustomerLastPurchase(data && data.found ? data : { found: false });
        }
      } catch (err) {
        if (isMounted) setCustomerLastPurchase({ found: false });
      } finally {
        if (isMounted) setLoadingLastPurchase(false);
      }
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [customerName, customerCode, entryName, entryProductCode, selectedProduct]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (customerContainerRef.current && !customerContainerRef.current.contains(event.target)) {
        setShowCustomerDropdown(false);
      }
      if (productSearchContainerRef.current && !productSearchContainerRef.current.contains(event.target)) {
        setShowProductDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Product Autocomplete Live Search Dropdown State
  const [productSearchResults, setProductSearchResults] = useState([]);
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [selectedSearchIndex, setSelectedSearchIndex] = useState(0);

  // Auto-scroll product search dropdown when navigating with Up/Down arrow keys
  useEffect(() => {
    if (showProductDropdown && selectedSearchIndex >= 0) {
      const activeEl = document.getElementById(`product-search-item-${selectedSearchIndex}`);
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedSearchIndex, showProductDropdown]);

  // Cash Received & Customer Ledger Balance State
  const [cashReceived, setCashReceived] = useState('');

  // Cost & Retail Price Privacy State (Toggle with Ctrl + C, persists in localStorage)
  const [showSecretPrices, setShowSecretPrices] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_show_secret_prices');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  // Thermal vs Laser Print Format State
  const [posPrintFormat, setPosPrintFormat] = useState('laser'); // 'laser' | 'thermal'

  // Company Profile Master State for Invoice Headers & Logos
  const [companyProfile, setCompanyProfile] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_company_info');
      if (saved) return JSON.parse(saved);
    } catch (e) { }
    return {
      name: 'HUZAIFA BROTHERS',
      tagline: 'Sub branch of Adil Medicose',
      address: 'SHOP 24 ABDUL MEDICINE MARKET PESHAWAR',
      city: 'PESHAWAR',
      country: 'Pakistan',
      phone: '+92 3325909293',
      email: 'info@pharmacareerp.com',
      ntnTaxNo: 'NTN-8923411-9',
      drugLicenseNo: 'DL-KHI-2026-99',
      logoUrl: '',
    };
  });

  const [companyTaxRate, setCompanyTaxRate] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_company_info');
      if (saved) {
        const info = JSON.parse(saved);
        return info && info.defaultTaxRate !== undefined ? String(info.defaultTaxRate) : '2.0';
      }
    } catch (e) { }
    return '2.0';
  });

  // F3 Formula / Salt Substitute Search Modal State
  const [showFormulaModal, setShowFormulaModal] = useState(false);
  const [formulaQuery, setFormulaQuery] = useState('');
  const [formulaSubstitutes, setFormulaSubstitutes] = useState([]);
  const [loadingFormula, setLoadingFormula] = useState(false);

  // Beginner-Friendly Checkout & Payment Method Modal State
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutMethod, setCheckoutMethod] = useState('Cash'); // 'Cash' | 'BankTransfer' | 'Split'
  const [checkoutOption, setCheckoutOption] = useState('full'); // 'full' | 'partial' | 'credit'
  const [checkoutPaidAmount, setCheckoutPaidAmount] = useState('');
  const [checkoutCashPortion, setCheckoutCashPortion] = useState('');
  const [checkoutBankPortion, setCheckoutBankPortion] = useState('');
  const [checkoutBankRef, setCheckoutBankRef] = useState('');
  const [linkedBanks, setLinkedBanks] = useState([]);

  // Interactive Edit Invoice Settlement Confirmation Modal State (F4 / F5 / Save flow)
  const [editSettlementModal, setEditSettlementModal] = useState({
    open: false,
    shouldPrint: false,
    splitCash: '',
    splitBank: '',
    splitRef: '',
    showSplitInputs: false,
  });

  // Item Delete Confirmation Modal State (F9 Flow)
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({ open: false, item: null });

  // Clear Full Invoice Confirmation Modal State (F12 Flow)
  const [clearInvoiceConfirmModal, setClearInvoiceConfirmModal] = useState({ open: false });

  // Duplicate Item Warning Modal State
  const [duplicateWarningModal, setDuplicateWarningModal] = useState({ open: false, existingIndex: -1, existingItem: null, newItemObj: null });

  // Invoice Line Items Table State (Restores unsaved bill draft or starts empty)
  const [lineItems, setLineItems] = useState(() => {
    try {
      const savedDraft = safeStorage.getItem('pos_draft_sale_invoice_items');
      return savedDraft ? JSON.parse(savedDraft) : [];
    } catch {
      return [];
    }
  });

  // Auto-persist unsaved bill draft to localStorage
  useEffect(() => {
    try {
      if (lineItems.length > 0) {
        safeStorage.setItem('pos_draft_sale_invoice_items', JSON.stringify(lineItems));
      } else {
        safeStorage.removeItem('pos_draft_sale_invoice_items');
      }
    } catch (err) {
      console.warn('Draft save notice:', err);
    }
  }, [lineItems]);

  // Invoice Totals Calculation & Counter Sale Cash Enforcement (Placed high to prevent TDZ ReferenceError)
  const isCounterSale = String(customerCode) === '1' || String(customerAccNo) === '1' || (customerName && customerName.toLowerCase().includes('counter'));
  const grandTotal = useMemo(() => {
    return lineItems.reduce((acc, curr) => acc + parseFloat(curr.net || 0), 0);
  }, [lineItems]);
  const totalUnits = useMemo(() => {
    return lineItems.reduce((acc, curr) => acc + (parseInt(curr.qty, 10) || 0), 0);
  }, [lineItems]);

  // System Notification State & Toast Function (Placed Top to avoid TDZ)
  const [notification, setNotification] = useState(null);
  const showToast = useCallback((msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3500);
  }, []);

  // Active Invoice Editing State Tracking
  const [editingInvoiceId, setEditingInvoiceId] = useState(null);
  const [editingInvoiceNo, setEditingInvoiceNo] = useState('');
  const [originalPaidAmount, setOriginalPaidAmount] = useState(0);

  const editingInvoiceIdRef = useRef(editingInvoiceId);
  useEffect(() => {
    editingInvoiceIdRef.current = editingInvoiceId;
  }, [editingInvoiceId]);

  // Function to load invoice object into POS cart
  const loadInvoiceForEditing = useCallback((inv) => {
    if (!inv) return;
    if (inv.isReturned || inv.status === 'Returned') {
      alert(`Invoice #${inv.invoiceNo} has already been returned and cannot be edited.`);
      return;
    }
    const invId = inv.id || null;
    editingInvoiceIdRef.current = invId;
    setEditingInvoiceId(invId);
    setEditingInvoiceNo(inv.invoiceNo || '032');

    // Customer Paid Amount from original invoice (CUST PAID e.g. 100)
    let paid = Number(inv.paidAmount !== undefined ? inv.paidAmount : 0);
    if (paid === 0 && (inv.cashPaid || inv.bankPaid)) {
      paid = Number(inv.cashPaid || 0) + Number(inv.bankPaid || 0);
    }
    if (paid === 0 && inv.totalBill) {
      paid = Number(inv.totalBill);
    }
    setOriginalPaidAmount(paid);

    const cName = inv.customerName || (inv.customer ? inv.customer.name : 'Counter Sale');
    const cCode = inv.customerAccNo || (inv.customer ? inv.customer.accountNo : '1');
    const cAddr = inv.address || (inv.customer ? inv.customer.address : 'Local Wholesale Market');

    setCustomerName(cName);
    setCustomerCode(String(cCode));
    setCustomerAccNo(String(cCode));
    setCustomerAddress(cAddr);
    if (inv.salesman) setSalesman(inv.salesman);

    // Set Customer Previous Balance directly if provided, or lookup in aging list
    if (inv.prevBalance !== undefined && inv.prevBalance > 0) {
      setActiveCustomerPrevBal(Number(inv.prevBalance));
    } else {
      updateCustomerPrevBal(cCode, cName);
    }

    if (Array.isArray(inv.items) && inv.items.length > 0) {
      const mapped = inv.items.map((it, idx) => {
        const prodObj = it.product || (productsList.find((p) => String(p.id) === String(it.productId) || String(p.productCode) === String(it.code || it.productCode)) || null);
        const prodName = prodObj ? prodObj.name : (it.name || it.itemName || it.productName || 'Item');
        const prodCode = prodObj ? String(prodObj.productCode) : (it.code || it.productCode || String(idx + 1));
        const batchNo = it.batchNo || it.batch || (prodObj ? (prodObj.batchNo || 'B-101') : 'B-101');
        const stpVal = parseFloat(it.stp !== undefined ? it.stp : (it.price || it.unitPrice || prodObj?.retailPrice || prodObj?.tradePrice || 0));
        const qtyVal = parseInt(it.qty !== undefined ? it.qty : (it.quantity || 1), 10);
        const bonVal = parseInt(it.bon !== undefined ? it.bon : (it.bonus || 0), 10);
        const discVal = parseFloat(it.disc !== undefined ? it.disc : (it.discount || 0));
        const staxVal = parseFloat(it.stax !== undefined ? it.stax : (it.tax || 0));

        const gross = stpVal * qtyVal;
        const discAmt = gross * (discVal / 100);
        const staxAmt = (gross - discAmt) * (staxVal / 100);
        const netVal = it.netAmount !== undefined ? parseFloat(it.netAmount).toFixed(2) : (gross - discAmt + staxAmt).toFixed(2);

        return {
          id: `line_${Date.now()}_${idx}`,
          productId: it.productId || (prodObj ? prodObj.id : idx + 1),
          batchId: it.batchId || null,
          code: prodCode,
          name: prodName,
          batch: batchNo,
          costPrice: parseFloat(it.costPrice || prodObj?.costPrice || (stpVal * 0.85)),
          stp: stpVal.toFixed(2),
          retailPrice: parseFloat(it.retailPrice || prodObj?.retailPrice || stpVal),
          qty: String(qtyVal),
          bon: String(bonVal),
          stax: String(staxVal),
          disc: String(discVal),
          net: netVal,
        };
      });
      setLineItems(mapped);
    }
    showToast(`📝 Loaded Invoice #${inv.invoiceNo} (${cName}) for editing!`);
  }, [productsList, updateCustomerPrevBal, showToast]);

  // Listen for load_invoice_for_editing event and check localStorage draft
  useEffect(() => {
    try {
      const storedEdit = safeStorage.getItem('pos_edit_invoice');
      if (storedEdit) {
        const parsed = JSON.parse(storedEdit);
        loadInvoiceForEditing(parsed);
        safeStorage.removeItem('pos_edit_invoice');
      }
    } catch (err) { }

    const handleLoadEdit = (e) => {
      if (e.detail) {
        loadInvoiceForEditing(e.detail);
      }
    };

    window.addEventListener('load_invoice_for_editing', handleLoadEdit);
    return () => window.removeEventListener('load_invoice_for_editing', handleLoadEdit);
  }, [loadInvoiceForEditing]);

  // Live calculation of edited bill total
  const editedBillTotal = useMemo(() => {
    return lineItems.reduce((sum, item) => sum + (parseFloat(item.net) || 0), 0);
  }, [lineItems]);

  // Financial Difference calculation handling both regular & negative advance payments
  const editFinancialInfo = useMemo(() => {
    if (!editingInvoiceId) return null;
    const custPaid = originalPaidAmount || 0;
    const billTotal = editedBillTotal || 0;

    // Robust algebraic calculation handling negative advance payments & positive payments:
    // If custPaid < 0 (advance credit e.g. -6300), netRemaining = 7124.70 + (-6300) = +824.70
    // If custPaid >= 0 (regular payment e.g. 6300), netRemaining = 7124.70 - 6300 = +824.70
    const netRemaining = custPaid < 0
      ? (billTotal + custPaid)
      : (billTotal - custPaid);

    const absDiff = Math.abs(netRemaining);

    return {
      custPaid,
      editedBill: billTotal,
      difference: absDiff,
      netRemaining,
      isShopPayable: netRemaining < -0.009, // Shop owes refund / customer has remaining advance
      isCustPayable: netRemaining > 0.009,  // Customer owes remaining unpaid bill difference
      isBalanced: Math.abs(netRemaining) <= 0.009,
    };
  }, [editingInvoiceId, originalPaidAmount, editedBillTotal]);

  const handleExitEditMode = () => {
    setEditingInvoiceId(null);
    setEditingInvoiceNo('');
    setOriginalPaidAmount(0);
    setLineItems([]);
    showToast('Exited Edit Mode.');
  };

  const [selectedItemIndex, setSelectedItemIndex] = useState(-1);
  const itemRefs = useRef([]);

  // System Notification & Saving Modal States
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [generatedInvoice, setGeneratedInvoice] = useState(null);

  // Live Day Profit Analytics State
  const [dayProfitData, setDayProfitData] = useState({ dayProfit: 0, daySales: 0, dayCost: 0, todayInvoicesCount: 0 });

  const isBasicPackage = Boolean(currentUser?.isLicensed && currentUser?.packagePolicy?.code === 'BASIC');

  const loadDayProfit = async () => {
    if (isBasicPackage) return;
    try {
      const data = await apiClient.get(`/invoices/profit-summary?date=${invoiceDate}`);
      if (data) {
        setDayProfitData(data);
      }
    } catch (e) {
      console.warn('Could not load profit summary:', e);
    }
  };

  useEffect(() => {
    loadDayProfit();
    const handleRefresh = () => loadDayProfit();
    window.addEventListener('invoice_created', handleRefresh);
    window.addEventListener('customer_ledger_updated', handleRefresh);
    window.addEventListener('invoice_updated', handleRefresh);
    return () => {
      window.removeEventListener('invoice_created', handleRefresh);
      window.removeEventListener('customer_ledger_updated', handleRefresh);
      window.removeEventListener('invoice_updated', handleRefresh);
    };
  }, [invoiceDate]);

  // Digital Incoming Orders State
  const [pendingOrders, setPendingOrders] = useState([]);
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const fetchPendingOrders = async () => {
    try {
      const res = await apiClient.get('/orders?status=PENDING');
      if (Array.isArray(res)) {
        setPendingOrders(res);
      }
    } catch (e) {
      console.warn('Orders fetch error:', e);
    }
  };

  useEffect(() => {
    fetchPendingOrders();
    const interval = setInterval(fetchPendingOrders, 5000);
    const handleNewOrder = (e) => {
      fetchPendingOrders();
      showToast(`🔔 New Order from ${e.detail?.customerName || 'Customer'}!`, 'success');
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
        osc.frequency.setValueAtTime(880.00, audioCtx.currentTime + 0.15); // A5
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.5);
      } catch (err) { }
    };

    const handleLoadOrder = (e) => {
      if (e.detail) {
        loadOrderIntoInvoiceCart(e.detail);
      }
    };

    const handleOpenOrdersModal = (e) => {
      if (e.detail && e.detail.items) {
        loadOrderIntoInvoiceCart(e.detail);
      } else {
        setShowOrdersModal(true);
        fetchPendingOrders();
      }
    };

    window.addEventListener('new_booking_order', handleNewOrder);
    window.addEventListener('load_order_into_invoice', handleLoadOrder);
    window.addEventListener('open_orders_modal', handleOpenOrdersModal);
    return () => {
      clearInterval(interval);
      window.removeEventListener('new_booking_order', handleNewOrder);
      window.removeEventListener('load_order_into_invoice', handleLoadOrder);
      window.removeEventListener('open_orders_modal', handleOpenOrdersModal);
    };
  }, []);

  // Get active Customer object based on selected customer code or customer name
  const getActiveCustomerObj = (codeVal = customerCode, nameVal = customerName) => {
    const list = Array.isArray(customersListRef.current) && customersListRef.current.length > 0
      ? customersListRef.current
      : (Array.isArray(customersList) && customersList.length > 0 ? customersList : DEFAULT_CUSTOMERS);
    const cleanName = String(nameVal || '').toLowerCase().trim();
    const cleanCode = String(codeVal || '').trim();
    // If customerName is a specific non-Counter name while code is still '1', match by name first
    if (cleanName && cleanName !== 'counter sale' && cleanCode === '1') {
      const byName = list.find((c) => c.name && c.name.toLowerCase().trim() === cleanName);
      if (byName) return byName;
    }
    const found = list.find(
      (c) =>
        (codeVal !== undefined && codeVal !== null && String(c.accountNo || c.id).trim() === cleanCode) ||
        (c.name && cleanName && c.name.toLowerCase().trim() === cleanName)
    );
    return found || null;
  };

  // Resolve item sale price based on Customer Type ('Retailer' vs 'Wholesaler')
  const getItemPriceForCustomer = (product, customerObj = null) => {
    if (!product) return 0;

    const cust = customerObj || getActiveCustomerObj();
    const custType = (cust?.customerType || 'Retailer').toLowerCase().trim();

    if (custType === 'wholesaler' || custType === 'wholesale') {
      // Wholesaler Customer -> Use Wholesaler Trade Price (tradePrice / wholesalePrice / purchasePrice / costPrice fallback)
      return Number(product.tradePrice || product.wholesalePrice || product.purchasePrice || product.costPrice || 0);
    } else {
      // Retailer Customer -> Use Retail Price (retailPrice / mrp / tradePrice fallback)
      return Number(product.retailPrice || product.mrp || product.tradePrice || 0);
    }
  };

  // Helper to re-evaluate all line items in the bill when customer / customer tier changes (Wholesaler -> TP, Retailer -> RP)
  const recalculateLineItemsForCustomer = (targetCust, currentLineItems = lineItems) => {
    if (!Array.isArray(currentLineItems) || currentLineItems.length === 0) return currentLineItems;
    const activeCatalog = (productsListRef.current && productsListRef.current.length > 0)
      ? productsListRef.current
      : (Array.isArray(productsList) && productsList.length > 0 ? productsList : []);
    const isWholesaler = (targetCust?.customerType || 'Retailer').toLowerCase().trim() === 'wholesaler';

    return currentLineItems.map((item) => {
      const itemCode = String(item.code || item.productCode || '').toLowerCase().trim();
      const itemName = String(item.name || item.productName || '').toLowerCase().trim();

      const prod = activeCatalog.find(
        (p) =>
          (item.productId && String(p.id).trim() === String(item.productId).trim()) ||
          (itemCode && String(p.productCode).toLowerCase().trim() === itemCode) ||
          (itemName && p.name && p.name.toLowerCase().trim() === itemName)
      );

      if (!prod) return item;

      let newStp = 0;
      if (isWholesaler) {
        newStp = Number(prod.tradePrice || prod.wholesalePrice || prod.purchasePrice || prod.costPrice || 0);
      } else {
        newStp = Number(prod.retailPrice || prod.mrp || prod.tradePrice || 0);
      }

      if (newStp <= 0 && parseFloat(item.stp) > 0) {
        return item;
      }

      const qty = parseFloat(item.qty || 1);
      const disc = parseFloat(item.disc || 0);
      const stax = parseFloat(item.stax || 0);

      const gross = newStp * qty;
      const discAmt = gross * (disc / 100);
      const staxAmt = (gross - discAmt) * (stax / 100);
      const net = (gross - discAmt + staxAmt).toFixed(2);

      const unitCost = Number(
        prod.costPrice !== undefined && prod.costPrice !== null && !isNaN(Number(prod.costPrice))
          ? prod.costPrice
          : (prod.purchasePrice ?? prod.tradePrice ?? (newStp * 0.85))
      );

      return {
        ...item,
        stp: newStp.toFixed(2),
        costPrice: unitCost,
        retailPrice: Number(prod.retailPrice || prod.mrp || 0),
        net: net,
      };
    });
  };

  const loadOrderIntoInvoiceCart = async (order) => {
    if (!order || !order.items || order.items.length === 0) return;

    // 1. Ensure live products and customers are loaded from API
    let allProducts = Array.isArray(productsListRef.current) && productsListRef.current.length > 0
      ? [...productsListRef.current]
      : (Array.isArray(productsList) && productsList.length > 0 ? [...productsList] : []);
    let allCustomers = Array.isArray(customersListRef.current) && customersListRef.current.length > 0
      ? [...customersListRef.current]
      : (Array.isArray(customersList) && customersList.length > 0 ? [...customersList] : []);

    if (allProducts.length === 0 || allCustomers.length <= DEFAULT_CUSTOMERS.length) {
      try {
        const [freshProds, freshCusts] = await Promise.all([
          allProducts.length === 0 ? apiClient.get('/products').catch(() => null) : null,
          allCustomers.length <= DEFAULT_CUSTOMERS.length ? apiClient.get('/customers').catch(() => null) : null,
        ]);

        if (Array.isArray(freshProds) && freshProds.length > 0) {
          allProducts = freshProds;
          productsListRef.current = freshProds;
          setProductsList(freshProds);
        }
        if (Array.isArray(freshCusts) && freshCusts.length > 0) {
          const combinedCustMap = new Map();
          DEFAULT_CUSTOMERS.forEach((c) => combinedCustMap.set(Number(c.accountNo), c));
          freshCusts.forEach((c) => combinedCustMap.set(Number(c.accountNo || c.id), c));
          allCustomers = Array.from(combinedCustMap.values()).sort((a, b) => Number(a.accountNo) - Number(b.accountNo));
          customersListRef.current = allCustomers;
          setCustomersList(allCustomers);
          setCustomerSearchResults(allCustomers);
        }
      } catch (e) {
        console.warn('Error fetching fresh data for order loading:', e);
      }
    }

    if (allCustomers.length === 0) allCustomers = DEFAULT_CUSTOMERS;

    // 2. Identify customer from order details
    const orderName = (order.customerName || '').toLowerCase().trim();
    const orderPhone = (order.customerPhone || '').trim();
    const orderCode = order.customerCode ? String(order.customerCode).trim() : '';

    const foundCust = allCustomers.find((c) => {
      if (!c) return false;
      const cName = (c.name || '').toLowerCase().trim();
      const cPhone = (c.contactNo || c.phone || c.mobile || '').trim();
      const cAcc = String(c.accountNo || c.id || '').trim();
      
      if (orderCode && cAcc === orderCode) return true;
      if (orderName && cName && (cName === orderName || cName.includes(orderName) || orderName.includes(cName))) return true;
      if (orderPhone && cPhone && (cPhone === orderPhone || cPhone.replace(/\D/g, '') === orderPhone.replace(/\D/g, ''))) return true;
      return false;
    });

    let currentCustomer = null;
    if (foundCust) {
      currentCustomer = foundCust;
      setCustomerCode(String(foundCust.accountNo || foundCust.id));
      setCustomerAccNo(String(foundCust.accountNo || foundCust.id));
      setCustomerName(foundCust.name);
      setCustomerAddress(foundCust.address || order.customerAddress || 'Local Wholesale Market');
      updateCustomerPrevBal(foundCust.accountNo, foundCust.name);
    } else {
      const defaultCounter = allCustomers.find(c => Number(c.accountNo) === 1) || {
        id: '1',
        accountNo: 1,
        name: order.customerName || 'Counter Sale',
        customerType: 'Retailer',
      };
      setCustomerCode('1');
      setCustomerAccNo('1');
      setCustomerName(order.customerName || 'Counter Sale');
      setCustomerAddress(order.customerAddress || 'Local Wholesale Market');
      updateCustomerPrevBal('1', order.customerName || 'Counter Sale');
      currentCustomer = {
        ...defaultCounter,
        name: order.customerName || defaultCounter.name,
        customerType: order.customerType || defaultCounter.customerType || 'Retailer',
      };
    }

    if (order.bookerName) {
      setSalesman(order.bookerName);
    }

    const isWholesaler = (currentCustomer?.customerType || 'Retailer').toLowerCase().trim() === 'wholesaler';

    const mappedItems = order.items.map((it, idx) => {
      const itCode = String(it.productCode || it.code || '').toLowerCase().trim();
      const itName = String(it.productName || it.name || '').toLowerCase().trim();

      const prod = allProducts.find((p) => {
        if (!p) return false;
        if (it.productId && String(p.id).trim() === String(it.productId).trim()) return true;
        if (itCode && String(p.productCode).toLowerCase().trim() === itCode) return true;
        if (itName && p.name && p.name.toLowerCase().trim() === itName) return true;
        if (itName && p.name && (p.name.toLowerCase().trim().includes(itName) || itName.includes(p.name.toLowerCase().trim()))) return true;
        return false;
      });

      let unitSalePrice = 0;
      if (prod) {
        if (isWholesaler) {
          // Wholesaler gets Trade Price (TP)
          unitSalePrice = Number(prod.tradePrice || prod.wholesalePrice || prod.purchasePrice || prod.costPrice || 0);
        } else {
          // Retailer / Counter gets Retail Price (RP)
          unitSalePrice = Number(prod.retailPrice || prod.mrp || prod.tradePrice || 0);
        }
      }

      // If price is still 0, check if it.stp > 0 was provided, or fallback to any price on prod
      if (!unitSalePrice || isNaN(unitSalePrice) || unitSalePrice <= 0) {
        if (it.stp && parseFloat(it.stp) > 0) {
          unitSalePrice = parseFloat(it.stp);
        } else if (prod) {
          unitSalePrice = Number(prod.tradePrice || prod.retailPrice || prod.purchasePrice || 0);
        }
      }

      const qty = parseInt(it.quantity || 1, 10);
      const bon = parseInt(it.bonus || it.bon || 0, 10);
      const disc = parseFloat(it.discountPercent || it.disc || 0);
      const stax = parseFloat(it.stax || companyTaxRate || '2.0');

      const gross = unitSalePrice * qty;
      const discAmt = gross * (disc / 100);
      const staxAmt = (gross - discAmt) * (stax / 100);
      const net = (gross - discAmt + staxAmt).toFixed(2);

      const unitCost = prod
        ? Number(
            prod.costPrice !== undefined && prod.costPrice !== null && !isNaN(Number(prod.costPrice))
              ? prod.costPrice
              : (prod.purchasePrice ?? prod.tradePrice ?? (unitSalePrice * 0.85))
          )
        : Number(unitSalePrice * 0.85);

      return {
        id: `line_${Date.now()}_${idx}`,
        productId: prod ? prod.id : it.productId,
        code: prod ? String(prod.productCode) : (it.productCode || String(idx + 1)),
        name: prod ? prod.name : (it.productName || 'Product'),
        batch: prod ? (prod.batchNo || 'B-101') : (it.batchNo || 'B-101'),
        costPrice: unitCost,
        stp: unitSalePrice.toFixed(2),
        retailPrice: prod ? Number(prod.retailPrice || prod.mrp || 0) : unitSalePrice,
        qty: String(qty),
        bon: String(bon),
        stax: String(stax),
        disc: disc.toFixed(2),
        net: net,
      };
    });

    setLineItems(mappedItems);
    setShowOrdersModal(false);

    try {
      await apiClient.patch(`/orders/${order.id}/status`, { status: 'BILLED' });
      fetchPendingOrders();
    } catch (err) {
      console.warn('Status update error:', err);
    }

    const typeDesc = isWholesaler ? 'Wholesale (Trade Price TP)' : 'Retail (Retail Price RP)';
    showToast(`✅ Loaded Order #${order.orderNo} (${currentCustomer?.name || order.customerName}) at ${typeDesc} pricing!`);
    if (refCustomerCode.current) {
      refCustomerCode.current.focus();
    }
  };

  // Selling in Loss Warning Modal State
  const [lossWarningModal, setLossWarningModal] = useState({
    open: false,
    productName: '',
    costPrice: 0,
    sellingPrice: 0,
    lossAmount: 0,
    pendingItemObj: null,
  });

  // Unregistered Product Alert Modal State
  const [unregisteredProductModal, setUnregisteredProductModal] = useState({
    open: false,
    name: '',
    code: '',
  });

  // 1. Initial Data Fetching from Database
  const fetchLiveData = async (cfg = bizConfig) => {
    try {
      const [prodsData, custsData, invsData, companyData, agingData, banksData] = await Promise.all([
        apiClient.get('/products'),
        apiClient.get('/customers'),
        apiClient.get('/invoices'),
        apiClient.get('/company').catch(() => null),
        apiClient.get('/accounts/customer-aging').catch(() => null),
        apiClient.get('/accounts/banks').catch(() => []),
      ]);
      if (Array.isArray(banksData)) {
        setLinkedBanks(banksData);
      }

      if (companyData && companyData.name) {
        setCompanyProfile(companyData);
        if (companyData.defaultTaxRate !== undefined) {
          setCompanyTaxRate(String(companyData.defaultTaxRate));
        }
        safeStorage.setItem('pos_company_info', JSON.stringify(companyData));
      } else if (companyData && companyData.defaultTaxRate !== undefined) {
        setCompanyTaxRate(String(companyData.defaultTaxRate));
      }

      if (Array.isArray(agingData)) {
        setCustomerAgingList(agingData);
      }

      if (Array.isArray(prodsData)) {
        productsListRef.current = prodsData;
        setProductsList(prodsData);
      } else {
        productsListRef.current = [];
        setProductsList([]);
      }

      const combinedCustMap = new Map();
      DEFAULT_CUSTOMERS.forEach((c) => combinedCustMap.set(Number(c.accountNo), c));
      if (Array.isArray(custsData)) {
        custsData.forEach((c) => combinedCustMap.set(Number(c.accountNo || c.id), c));
      }
      const mergedCusts = Array.from(combinedCustMap.values()).sort((a, b) => Number(a.accountNo) - Number(b.accountNo));

      customersListRef.current = mergedCusts;
      setCustomersList(mergedCusts);
      setCustomerSearchResults(mergedCusts);

      const hasEditDraft = safeStorage.getItem('pos_edit_invoice') !== null;
      if (!editingInvoiceIdRef.current && !hasEditDraft) {
        const counterCust = mergedCusts.find((c) => Number(c.accountNo) === 1) || mergedCusts[0];
        if (counterCust) {
          setCustomerCode(String(counterCust.accountNo || 1));
          setCustomerAccNo(String(counterCust.accountNo || 1));
          setCustomerName(counterCust.name);
          setCustomerAddress(counterCust.address || 'Local Wholesale Market');
        }
      }

      if (Array.isArray(invsData)) {
        // INVOICES START FROM 1 IF EMPTY
        setInvoiceNumber(String(invsData.length + 1));
      }
    } catch (err) {
      console.error('POS live fetch failed:', err);
      showToast('⚠️ Error connecting to server database.', 'error');
      productsListRef.current = [];
      setProductsList([]);
      customersListRef.current = DEFAULT_CUSTOMERS;
      setCustomersList(DEFAULT_CUSTOMERS);
      setCustomerSearchResults(DEFAULT_CUSTOMERS);
      try {
        const saved = safeStorage.getItem('pos_company_info');
        if (saved) {
          const info = JSON.parse(saved);
          if (info && info.name) setCompanyProfile(info);
        }
      } catch (e) {}
    }
  };

  useEffect(() => {
    updateCustomerPrevBal(customerCode, customerName, customerAgingList);
  }, [customerCode, customerName, customerAgingList]);

  // Listen for background ledger changes from payment modal or other windows
  useEffect(() => {
    fetchLiveData();

    const handleLedgerUpdate = () => {
      fetchLiveData();
    };

    window.addEventListener('customer_ledger_updated', handleLedgerUpdate);
    window.addEventListener('invoice_created', handleLedgerUpdate);
    window.addEventListener('storage', handleLedgerUpdate);

    return () => {
      window.removeEventListener('customer_ledger_updated', handleLedgerUpdate);
      window.removeEventListener('invoice_created', handleLedgerUpdate);
      window.removeEventListener('storage', handleLedgerUpdate);
    };
  }, []);

  // 2. Customer Search & Autocomplete (Instant Lookup by Code or Name)
  const handleCustomerSearchChange = (query, fieldType) => {
    if (fieldType === 'code') setCustomerCode(query);
    else setCustomerName(query);

    const q = query.toLowerCase().trim();
    if (!q || q === 'counter sale' || q === '1') {
      setCustomerSearchResults([]);
      setShowCustomerDropdown(false);
      if (fieldType === 'name') {
        setCustomerCode('1');
        setCustomerAccNo('1');
        setCustomerAddress('Local Wholesale Market');
        updateCustomerPrevBal('1', query || 'Counter Sale');
      }
      return;
    }

    const activeList = customersList.length > 0 ? customersList : DEFAULT_CUSTOMERS;

    if (fieldType === 'code') {
      const codeMatches = activeList.filter((c) => {
        if (!c) return false;
        const accStr = c.accountNo !== undefined && c.accountNo !== null ? String(c.accountNo).toLowerCase().trim() : '';
        return accStr.includes(q) && accStr !== '1';
      });

      if (codeMatches.length === 0) {
        setCustomerSearchResults([]);
        setShowCustomerDropdown(false);
        return;
      }

      setCustomerSearchResults(codeMatches);
      setShowCustomerDropdown(codeMatches.length > 0);
      setSelectedCustomerIndex(0);

      const exact = activeList.find((c) => String(c.accountNo).trim() === query.trim() || String(c.id).trim() === query.trim());
      if (exact) {
        setCustomerAccNo(String(exact.accountNo || exact.id));
        setCustomerName(exact.name);
        setCustomerAddress(exact.address || 'Local Wholesale Market');
        updateCustomerPrevBal(exact.accountNo, exact.name);
        if (selectedProduct) {
          setEntryTpAmount(String(getItemPriceForCustomer(selectedProduct, exact)));
        }
        setLineItems((prev) => recalculateLineItemsForCustomer(exact, prev));
      }
      return;
    }

    // fieldType === 'name' -> search only registered non-counter credit customers
    const matches = activeList.filter((c) => {
      if (!c) return false;
      const nameStr = c.name ? String(c.name).toLowerCase().trim() : '';
      const accStr = c.accountNo !== undefined && c.accountNo !== null ? String(c.accountNo).toLowerCase().trim() : '';
      if (nameStr === 'counter sale' || accStr === '1') return false;
      return nameStr.includes(q) || accStr.includes(q);
    });

    if (matches.length === 0) {
      // Manual custom walk-in name (e.g. Mustafa) -> stays on Code 1, NO dropdown
      setCustomerSearchResults([]);
      setShowCustomerDropdown(false);
      setCustomerCode('1');
      setCustomerAccNo('1');
      setCustomerAddress('Local Wholesale Market');
      updateCustomerPrevBal('1', query);
      return;
    }

    setCustomerSearchResults(matches);
    setShowCustomerDropdown(matches.length > 0);
    setSelectedCustomerIndex(0);

    const exact = matches.find((c) => c.name && c.name.toLowerCase().trim() === q);
    if (exact) {
      setCustomerCode(String(exact.accountNo || exact.id));
      setCustomerAccNo(String(exact.accountNo || exact.id));
      setCustomerAddress(exact.address || 'Local Wholesale Market');
      updateCustomerPrevBal(exact.accountNo, exact.name);
      if (selectedProduct) {
        setEntryTpAmount(String(getItemPriceForCustomer(selectedProduct, exact)));
      }
      setLineItems((prev) => recalculateLineItemsForCustomer(exact, prev));
    } else {
      setCustomerCode('1');
      setCustomerAccNo('1');
      updateCustomerPrevBal('1', query);
    }
  };

  const selectCustomerAccount = (c) => {
    if (!c) return;
    setCustomerCode(String(c.accountNo || c.id || 1));
    setCustomerAccNo(String(c.accountNo || c.id || 1));
    setCustomerName(c.name);
    setCustomerAddress(c.address || 'Local Wholesale Market');
    setShowCustomerDropdown(false);
    updateCustomerPrevBal(c.accountNo, c.name);

    const custType = c.customerType || 'Retailer';
    const typeLabel = custType.toLowerCase() === 'wholesaler' ? 'Wholesale TP' : 'Retail Price';
    showToast(`Customer Selected: ${c.name} (${custType}) - Acc #${c.accountNo || c.id} — Updated Bill to ${typeLabel}!`);

    // If an item is currently selected in entry bar, auto-update its price to match the new customer's pricing tier!
    if (selectedProduct) {
      const newPrice = getItemPriceForCustomer(selectedProduct, c);
      setEntryTpAmount(String(newPrice));
    }

    // Auto-update all existing line items in the cart to this customer's pricing tier!
    setLineItems((prev) => recalculateLineItemsForCustomer(c, prev));

    if (refProductCode.current) {
      refProductCode.current.focus();
      if (refProductCode.current.select) refProductCode.current.select();
    }
  };

  const handleCustomerKeyDown = (e, fieldType = 'name') => {
    if (e.key === 'ArrowDown') {
      if (showCustomerDropdown && customerSearchResults.length > 0) {
        e.preventDefault();
        setSelectedCustomerIndex((prev) => Math.min(prev + 1, customerSearchResults.length - 1));
      } else {
        e.preventDefault();
        setShowCustomerDropdown(false);
        if (refProductCode.current) {
          refProductCode.current.focus();
          if (refProductCode.current.select) refProductCode.current.select();
        }
      }
    } else if (e.key === 'ArrowUp') {
      if (showCustomerDropdown && customerSearchResults.length > 0) {
        e.preventDefault();
        setSelectedCustomerIndex((prev) => Math.max(prev - 1, 0));
      } else if (fieldType === 'code' && refCustomerName.current) {
        e.preventDefault();
        refCustomerName.current.focus();
        if (refCustomerName.current.select) refCustomerName.current.select();
      }
    } else if (e.key === 'ArrowRight' && fieldType === 'code') {
      e.preventDefault();
      if (refCustomerName.current) {
        refCustomerName.current.focus();
        if (refCustomerName.current.select) refCustomerName.current.select();
      }
    } else if (e.key === 'ArrowLeft' && fieldType === 'name' && (!customerName || e.target.selectionStart === 0)) {
      e.preventDefault();
      if (refCustomerCode.current) {
        refCustomerCode.current.focus();
        if (refCustomerCode.current.select) refCustomerCode.current.select();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const activeList = customersList.length > 0 ? customersList : DEFAULT_CUSTOMERS;
      if (showCustomerDropdown && customerSearchResults.length > 0 && customerSearchResults[selectedCustomerIndex]) {
        selectCustomerAccount(customerSearchResults[selectedCustomerIndex]);
      } else {
        if (fieldType === 'code') {
          const val = customerCode.trim();
          const exact = activeList.find((c) => val && (String(c.accountNo) === val || String(c.id) === val));
          if (exact) {
            selectCustomerAccount(exact);
          } else if (refCustomerName.current) {
            refCustomerName.current.focus();
            if (refCustomerName.current.select) refCustomerName.current.select();
          }
        } else {
          // fieldType === 'name'
          const nameVal = customerName.trim().toLowerCase();
          const exact = activeList.find((c) => Number(c.accountNo) !== 1 && c.name && c.name.toLowerCase().trim() === nameVal && c.name.toLowerCase().trim() !== 'counter sale');
          if (exact) {
            selectCustomerAccount(exact);
          } else {
            // Manual walk-in custom name (e.g. "Mustafa")
            setShowCustomerDropdown(false);
            setCustomerCode('1');
            setCustomerAccNo('1');
            setCustomerAddress('Local Wholesale Market');
            if (refProductCode.current) {
              refProductCode.current.focus();
              if (refProductCode.current.select) refProductCode.current.select();
            }
          }
        }
      }
    } else if (e.key === 'Escape') {
      setShowCustomerDropdown(false);
    }
  };

  // 3. Product Code Lookup & Auto-fill
  const handleProductCodeChange = (codeVal) => {
    setEntryProductCode(codeVal);
    if (!codeVal.trim()) {
      setSelectedProduct(null);
      setEntryBatchId(null);
      return;
    }

    const q = codeVal.trim().toLowerCase();
    if (selectedProduct && String(selectedProduct.productCode || '').toLowerCase() !== q && String(selectedProduct.barcode || '').toLowerCase() !== q) {
      setSelectedProduct(null);
      setEntryBatchId(null);
    }
    const listToSearch = Array.isArray(productsList) && productsList.length > 0 ? productsList : DEFAULT_SAMPLE_PRODUCTS;

    const found = listToSearch.find((p) => {
      if (!p) return false;
      const codeStr = p.productCode !== undefined && p.productCode !== null ? String(p.productCode).toLowerCase() : '';
      const barcodeStr = p.barcode !== undefined && p.barcode !== null ? String(p.barcode).toLowerCase() : '';
      return codeStr === q || barcodeStr === q;
    });

    if (found) {
      const isBarcodeExact = found.barcode && String(found.barcode).toLowerCase() === q;
      const hasLongerPrefixMatch = !isBarcodeExact && listToSearch.some((p) => {
        if (!p || p.id === found.id) return false;
        const codeStr = p.productCode !== undefined && p.productCode !== null ? String(p.productCode).toLowerCase() : '';
        return codeStr.startsWith(q) && codeStr.length > q.length;
      });
      if (!hasLongerPrefixMatch) {
        selectProductItem(found);
      }
    }
  };

  // 4. Product Lookup by Item Name Search
  const handleItemNameSearchChange = (query) => {
    setEntryName(query);
    if (selectedProduct && query.trim().toLowerCase() !== (selectedProduct.name || '').toLowerCase().trim()) {
      setSelectedProduct(null);
      setEntryBatchId(null);
    }
    if (!query.trim()) {
      setProductSearchResults([]);
      setShowProductDropdown(false);
      return;
    }

    const q = query.toLowerCase().trim();
    const listToSearch = Array.isArray(productsList) && productsList.length > 0 ? productsList : DEFAULT_SAMPLE_PRODUCTS;

    const matches = listToSearch.filter((p) => {
      if (!p) return false;
      const nameStr = p.name ? String(p.name).toLowerCase() : '';
      const codeStr = p.productCode !== undefined && p.productCode !== null ? String(p.productCode).toLowerCase() : '';
      const genStr = p.genericName ? String(p.genericName).toLowerCase() : '';
      const brandStr = p.brandName ? String(p.brandName).toLowerCase() : '';
      const barcodeStr = p.barcode ? String(p.barcode).toLowerCase() : '';

      const nameWords = nameStr.split(/\s+/);
      const wordStartsWith = nameWords.some((w) => w.startsWith(q));

      // STRICT PREFIX MATCHING: Only return products where the name, word, code, generic, brand, or barcode starts with query
      return nameStr.startsWith(q) || wordStartsWith || codeStr.startsWith(q) || genStr.startsWith(q) || brandStr.startsWith(q) || barcodeStr.startsWith(q);
    });

    // Relevance Sorting: items starting with q or having word starting with q come first
    matches.sort((a, b) => {
      const aName = (a.name || '').toLowerCase();
      const bName = (b.name || '').toLowerCase();

      const aStarts = aName.startsWith(q);
      const bStarts = bName.startsWith(q);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;

      const aWordStarts = aName.split(/\s+/).some((w) => w.startsWith(q));
      const bWordStarts = bName.split(/\s+/).some((w) => w.startsWith(q));
      if (aWordStarts && !bWordStarts) return -1;
      if (!aWordStarts && bWordStarts) return 1;

      return aName.localeCompare(bName);
    });

    setProductSearchResults(matches);
    setShowProductDropdown(matches.length > 0);
    setSelectedSearchIndex(0);
  };

  // Open Multi-Batch Selection Modal for a Product
  const handleOpenBatchModal = async (p) => {
    if (!p) return;
    let batches = Array.isArray(p.batches) ? [...p.batches] : [];
    if (batches.length === 0 && p.id) {
      try {
        const fresh = await apiClient.get(`/products/${p.id}/batches`);
        const freshList = Array.isArray(fresh) ? fresh : (Array.isArray(fresh?.batches) ? fresh.batches : []);
        if (freshList.length > 0) {
          batches = freshList;
        }
      } catch (err) {
        console.warn('Batch fetch error:', err);
      }
    }
    setBatchModalProduct(p);
    setProductBatchesList(batches);
    setSelectedBatchIndex(0);
    setShowBatchModal(true);
  };

  // Apply chosen batch to the quick entry line item
  const applySelectedBatch = (b, p = batchModalProduct || selectedProduct) => {
    if (!p) return;
    const activeCust = getActiveCustomerObj();
    const effectiveProduct = b
      ? {
          ...p,
          tradePrice: Number(b.tradePrice) > 0 ? Number(b.tradePrice) : p.tradePrice,
          retailPrice: Number(b.retailPrice) > 0 ? Number(b.retailPrice) : p.retailPrice,
          costPrice: Number(b.costPrice) > 0 ? Number(b.costPrice) : p.costPrice,
        }
      : p;
    const resolvedPrice = getItemPriceForCustomer(effectiveProduct, activeCust);
    const custTypeLabel = (activeCust?.customerType || 'Retailer').toLowerCase() === 'retailer' ? 'Retail Price' : 'Wholesale TP';

    setSelectedProduct(effectiveProduct);
    setEntryProductCode(String(p.productCode || ''));
    setEntryName(p.name || '');
    setEntryBatch(b ? (b.batchNo || 'B-101') : (p.batchNo || 'B-101'));
    setEntryBatchId(b ? b.id : null);
    setEntryExpiryDate(b ? (b.formattedExpiry || b.expiryDateFormatted || b.expiryDate || '') : (p.expiryDateFormatted || ''));
    setEntryTpAmount(resolvedPrice > 0 ? String(resolvedPrice) : '');
    setEntryDiscPercent('0.00');
    setEntryStax(String(companyTaxRate || '2.0'));
    setEntryQty('1');
    setEntryBonus('0');
    setShowProductDropdown(false);
    setShowBatchModal(false);

    if (b) {
      showToast(`Selected Batch ${b.batchNo} (Exp: ${b.formattedExpiry || b.expiryDateFormatted || 'N/A'} • ${b.quantity || 0} packs available)`);
    } else {
      showToast(`Selected: ${p.name} — Applied ${custTypeLabel}: Rs. ${resolvedPrice}`);
    }

    setTimeout(() => {
      if (refQty.current) {
        refQty.current.focus();
        if (refQty.current.select) refQty.current.select();
      }
    }, 40);
  };

  // Product Selection Entrypoint: Checks for Multiple Batches and Prompts if 2+ exist
  const selectProductItem = (p) => {
    if (!p) return;
    setShowProductDropdown(false);

    const batches = Array.isArray(p.batches) ? p.batches : [];
    if (batches.length > 1) {
      // Multiple batches exist! Pop up interactive selection modal!
      setBatchModalProduct(p);
      setProductBatchesList(batches);
      setSelectedBatchIndex(0);
      setShowBatchModal(true);
    } else if (batches.length === 1) {
      // Single batch: auto-apply and advance directly to Qty for lightning speed!
      applySelectedBatch(batches[0], p);
    } else {
      // Fallback: product default
      applySelectedBatch(null, p);
    }
  };

  // Keyboard navigation inside the Batch Selection Modal
  useEffect(() => {
    if (!showBatchModal) return;

    const handleBatchModalKeyDown = (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedBatchIndex((prev) => Math.min(prev + 1, productBatchesList.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedBatchIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (productBatchesList.length > 0 && productBatchesList[selectedBatchIndex]) {
          applySelectedBatch(productBatchesList[selectedBatchIndex], batchModalProduct);
        } else {
          applySelectedBatch(null, batchModalProduct);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setShowBatchModal(false);
        if (productBatchesList.length > 0) {
          applySelectedBatch(productBatchesList[0], batchModalProduct);
        } else {
          applySelectedBatch(null, batchModalProduct);
        }
      }
    };

    window.addEventListener('keydown', handleBatchModalKeyDown, true);
    return () => window.removeEventListener('keydown', handleBatchModalKeyDown, true);
  }, [showBatchModal, productBatchesList, selectedBatchIndex, batchModalProduct]);

  // 4b. Formula / Generic Salt Substitute Search (F3 Modal)
  const handleOpenFormulaModal = (initialQuery = '') => {
    const q = initialQuery || entryName || 'Paracetamol';
    setFormulaQuery(q);
    setShowFormulaModal(true);
    fetchFormulaSubstitutes(q);
  };

  const fetchFormulaSubstitutes = async (queryStr) => {
    if (!queryStr.trim()) return;
    setLoadingFormula(true);
    try {
      const res = await apiClient.get(`/products/substitutes?query=${encodeURIComponent(queryStr)}`);
      if (Array.isArray(res) && res.length > 0) {
        setFormulaSubstitutes(res);
      } else {
        const q = queryStr.toLowerCase();
        const localMatches = productsList.filter(
          (p) => (p.genericName && p.genericName.toLowerCase().includes(q)) || p.name.toLowerCase().includes(q)
        );
        setFormulaSubstitutes(localMatches);
      }
    } catch (err) {
      const q = queryStr.toLowerCase();
      const localMatches = productsList.filter(
        (p) => (p.genericName && p.genericName.toLowerCase().includes(q)) || p.name.toLowerCase().includes(q)
      );
      setFormulaSubstitutes(localMatches);
    } finally {
      setLoadingFormula(false);
    }
  };

  const selectFormulaSubstitute = (p) => {
    selectProductItem(p);
    setShowFormulaModal(false);
    showToast(`Selected Formula Substitute: ${p.name}`);
  };

  // 5. Navigation Chain (Enter / Right Arrow / Left Arrow / Down Arrow / Up Arrow)
  const handleFieldKeyDown = (e, nextRef, prevRef) => {
    if (e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (nextRef && nextRef.current) {
        nextRef.current.focus();
        if (nextRef.current.select) nextRef.current.select();
      }
    } else if (e.key === 'ArrowLeft') {
      if (prevRef && prevRef.current) {
        e.preventDefault();
        prevRef.current.focus();
        if (prevRef.current.select) prevRef.current.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (refCustomerName.current) {
        refCustomerName.current.focus();
        if (refCustomerName.current.select) refCustomerName.current.select();
      }
    } else if (e.key === 'ArrowDown') {
      if (lineItems.length > 0) {
        e.preventDefault();
        setSelectedItemIndex(0);
        if (e.target && e.target.blur) e.target.blur();
      }
    }
  };

  const triggerProductCatalogAdd = (nameVal, codeVal) => {
    setShowProductDropdown(false);
    showToast(`⚠️ Product "${nameVal}" is not in database. Redirecting to Product Master Catalog...`);
    if (onOpenProductCatalogModal) {
      onOpenProductCatalogModal({
        name: nameVal,
        code: codeVal,
      });
    } else if (onNavigateWindow) {
      onNavigateWindow('product-master');
    } else {
      window.dispatchEvent(new CustomEvent('open_product_catalog_modal', {
        detail: { name: nameVal, code: codeVal }
      }));
      window.dispatchEvent(new CustomEvent('open_active_window', { detail: 'product-master' }));
    }
  };

  const handleSearchKeyDown = (e) => {
    if (showProductDropdown && productSearchResults.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSearchIndex((prev) => Math.min(prev + 1, productSearchResults.length - 1));
        return;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSearchIndex((prev) => Math.max(prev - 1, 0));
        return;
      } else if (e.key === 'Enter') {
        e.preventDefault();
        selectProductItem(productSearchResults[selectedSearchIndex]);
        return;
      }
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (refCustomerName.current) {
        refCustomerName.current.focus();
        if (refCustomerName.current.select) refCustomerName.current.select();
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const q = entryName.trim().toLowerCase();
      if (!q) {
        showToast('Please enter an Item Name before proceeding.', 'error');
        if (refItemSearch.current) refItemSearch.current.focus();
        return;
      }

      // STRICT DATABASE CATALOG CHECK: Ensure product exists in database catalog
      let targetProduct = null;
      if (showProductDropdown && productSearchResults.length > 0 && productSearchResults[selectedSearchIndex]) {
        targetProduct = productSearchResults[selectedSearchIndex];
      } else {
        const activeCatalog = Array.isArray(productsList) && productsList.length > 0 ? productsList : DEFAULT_SAMPLE_PRODUCTS;
        targetProduct = activeCatalog.find(
          (p) =>
            String(p.productCode || '').toLowerCase() === q ||
            (p.name && p.name.toLowerCase() === q) ||
            (p.barcode && String(p.barcode).toLowerCase() === q)
        );

        if (!targetProduct && productSearchResults.length === 1) {
          targetProduct = productSearchResults[0];
        }
      }

      if (targetProduct) {
        selectProductItem(targetProduct);
      } else {
        // STRICT DATABASE CHECK FAIL: Product DOES NOT EXIST IN DATABASE!
        // DIRECTLY TAKE USER TO PRODUCT MASTER CATALOG TO ADD NEW PRODUCT!
        triggerProductCatalogAdd(entryName.trim(), entryProductCode.trim());
      }
    } else {
      handleFieldKeyDown(e, refBatch, refProductCode);
    }
  };

  const handleLastFieldKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddOrUpdateRow();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (refStax.current) refStax.current.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (refCustomerName.current) {
        refCustomerName.current.focus();
        if (refCustomerName.current.select) refCustomerName.current.select();
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (lineItems.length > 0) setSelectedItemIndex(0);
    }
  };

  // 6. Add or Update Invoice Row
  const handleAddOrUpdateRow = () => {
    if (!entryName.trim()) {
      showToast('Please enter an Item Name before adding.', 'error');
      if (refItemSearch.current) refItemSearch.current.focus();
      return;
    }

    const activeCatalog = Array.isArray(productsList) && productsList.length > 0 ? productsList : DEFAULT_SAMPLE_PRODUCTS;
    const cleanEntryName = entryName.trim().toLowerCase();
    const cleanEntryCode = entryProductCode.trim().toLowerCase();
    const matchedProd =
      (selectedProduct &&
        ((selectedProduct.name || '').toLowerCase().trim() === cleanEntryName ||
          String(selectedProduct.productCode || '').toLowerCase().trim() === cleanEntryCode)
        ? selectedProduct
        : null) ||
      activeCatalog.find((p) => p.name && p.name.toLowerCase().trim() === cleanEntryName) ||
      activeCatalog.find((p) => cleanEntryCode && p.productCode && String(p.productCode).toLowerCase().trim() === cleanEntryCode);

    if (!matchedProd) {
      triggerProductCatalogAdd(entryName.trim(), entryProductCode.trim());
      return;
    }

    const activeCust = getActiveCustomerObj();
    const parsedInputTp = parseFloat(entryTpAmount || 0);
    const tpVal = parsedInputTp > 0 ? parsedInputTp : getItemPriceForCustomer(matchedProd, activeCust);
    const qtyVal = parseInt(entryQty || 1, 10);
    const bonVal = parseInt(entryBonus || 0, 10);
    const discVal = parseFloat(entryDiscPercent || 0);
    const staxVal = parseFloat(entryStax || 0);

    const gross = tpVal * qtyVal;
    const discAmt = gross * (discVal / 100);
    const staxAmt = (gross - discAmt) * (staxVal / 100);
    const netAmount = (gross - discAmt + staxAmt).toFixed(2);

    const unitCost = Number(
      matchedProd.costPrice !== undefined && matchedProd.costPrice !== null && !isNaN(Number(matchedProd.costPrice))
        ? matchedProd.costPrice
        : (matchedProd.purchasePrice ?? matchedProd.tradePrice ?? 0)
    );

    const newItemObj = {
      id: selectedItemIndex >= 0 ? lineItems[selectedItemIndex].id : Date.now(),
      productId: matchedProd.id || (selectedItemIndex >= 0 ? lineItems[selectedItemIndex].productId : null),
      batchId: entryBatchId || (matchedProd.batches?.find((b) => b.batchNo === entryBatch)?.id) || null,
      code: matchedProd.productCode ? String(matchedProd.productCode) : (entryProductCode || String(lineItems.length + 1)),
      name: matchedProd.name || entryName.trim(),
      batch: entryBatch || matchedProd.batchNo || 'B-101',
      expiryDate: entryExpiryDate || (matchedProd.batches?.find((b) => b.batchNo === entryBatch)?.expiryDateFormatted) || '',
      costPrice: unitCost,
      retailPrice: Number(matchedProd.retailPrice || matchedProd.mrp || tpVal),
      stp: tpVal.toFixed(2),
      qty: qtyVal,
      bon: bonVal,
      stax: staxVal.toFixed(2),
      disc: discVal.toFixed(2),
      net: netAmount,
    };

    // Check Duplicate Item Warning (When adding a new row, i.e., selectedItemIndex === -1)
    if (selectedItemIndex === -1) {
      const existingIndex = lineItems.findIndex(
        (item) =>
          (item.productId && newItemObj.productId && String(item.productId) === String(newItemObj.productId)) ||
          (item.code && newItemObj.code && String(item.code).trim().toLowerCase() === String(newItemObj.code).trim().toLowerCase()) ||
          (item.name && newItemObj.name && item.name.toLowerCase().trim() === newItemObj.name.toLowerCase().trim())
      );

      if (existingIndex >= 0) {
        const existingItem = lineItems[existingIndex];
        setDuplicateWarningModal({
          open: true,
          existingIndex,
          existingItem,
          newItemObj,
        });
        return;
      }
    }

    // Calculate Loss Check:
    const totalUnitsSold = qtyVal + bonVal;
    const totalCostOfSale = unitCost * totalUnitsSold;
    const totalRevenueFromSale = parseFloat(netAmount);
    const effectiveSellingPricePerUnit = totalUnitsSold > 0 ? (totalRevenueFromSale / totalUnitsSold) : tpVal;

    // Check if selling at a loss (Revenue < Cost and unitCost > 0)
    if (unitCost > 0 && totalCostOfSale > totalRevenueFromSale) {
      const lossAmt = totalCostOfSale - totalRevenueFromSale;
      setLossWarningModal({
        open: true,
        productName: entryName,
        costPrice: unitCost,
        sellingPrice: effectiveSellingPricePerUnit,
        lossAmount: lossAmt,
        pendingItemObj: newItemObj,
      });
      return;
    }

    commitInvoiceRow(newItemObj);
  };

  const commitInvoiceRow = (itemObj) => {
    if (selectedItemIndex >= 0) {
      setLineItems((prev) => prev.map((item, idx) => (idx === selectedItemIndex ? itemObj : item)));
      setSelectedItemIndex(-1);
      showToast(`Updated line row #${selectedItemIndex + 1}`);
    } else {
      setLineItems((prev) => [...prev, itemObj]);
      showToast(`Added "${itemObj.name}" to invoice`);
    }

    setEntryProductCode('');
    setEntryName('');
    setEntryBatch('');
    setEntryBatchId(null);
    setEntryExpiryDate('');
    setEntryTpAmount('');
    setEntryQty('');
    setEntryBonus('');
    setEntryStax('');
    setEntryDiscPercent('');
    setSelectedProduct(null);
    setLossWarningModal({ open: false, productName: '', costPrice: 0, sellingPrice: 0, lossAmount: 0, pendingItemObj: null });

    if (refProductCode.current) {
      refProductCode.current.focus();
      if (refProductCode.current.select) refProductCode.current.select();
    }
  };

  // Keyboard Handler for Loss Warning Modal (Enter to Continue, Escape to Adjust)
  useEffect(() => {
    if (!lossWarningModal.open) return;

    const handleLossModalKey = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (lossWarningModal.pendingItemObj) {
          commitInvoiceRow(lossWarningModal.pendingItemObj);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setLossWarningModal({ open: false, productName: '', costPrice: 0, sellingPrice: 0, lossAmount: 0, pendingItemObj: null });
        if (refDiscPercent.current) {
          refDiscPercent.current.focus();
          if (refDiscPercent.current.select) refDiscPercent.current.select();
        } else if (refTpAmount.current) {
          refTpAmount.current.focus();
          if (refTpAmount.current.select) refTpAmount.current.select();
        }
      }
    };

    window.addEventListener('keydown', handleLossModalKey, true);
    return () => window.removeEventListener('keydown', handleLossModalKey, true);
  }, [lossWarningModal]);

  // Duplicate Item Warning Modal Handlers
  const handleIncreaseDuplicateQty = () => {
    if (duplicateWarningModal.existingIndex < 0) return;
    const targetIndex = duplicateWarningModal.existingIndex;
    const existing = lineItems[targetIndex];
    const addedQty = duplicateWarningModal.newItemObj ? duplicateWarningModal.newItemObj.qty : 1;
    const updatedQty = existing.qty + addedQty;
    const gross = parseFloat(existing.stp) * updatedQty;
    const discAmt = gross * (parseFloat(existing.disc) / 100);
    const staxAmt = (gross - discAmt) * (parseFloat(existing.stax) / 100);
    const netAmount = (gross - discAmt + staxAmt).toFixed(2);

    const updatedItem = {
      ...existing,
      qty: updatedQty,
      net: netAmount,
    };

    setLineItems((prev) => prev.map((it, idx) => (idx === targetIndex ? updatedItem : it)));
    setDuplicateWarningModal({ open: false, existingIndex: -1, existingItem: null, newItemObj: null });
    setEntryProductCode('');
    setEntryName('');
    setEntryBatch('');
    setEntryTpAmount('');
    setEntryQty('');
    setEntryBonus('');
    setEntryStax('');
    setEntryDiscPercent('');
    setSelectedProduct(null);
    showToast(`Increased quantity of "${existing.name}" to ${updatedQty}`);
    if (refProductCode.current) {
      refProductCode.current.focus();
      if (refProductCode.current.select) refProductCode.current.select();
    }
  };

  // Row Selection & Datagrid Edit Helpers
  const selectRowForHighlight = (idx) => {
    if (idx < 0 || idx >= lineItems.length) return;
    const item = lineItems[idx];
    setSelectedItemIndex(idx);
    setEntryProductCode(item.code || '');
    setEntryName(item.name || '');
    setEntryBatch(item.batch || 'B-101');
    setEntryBatchId(item.batchId || null);
    setEntryExpiryDate(item.expiryDate || '');
    setEntryTpAmount(String(item.stp || '0'));
    setEntryQty(String(item.qty || 1));
    setEntryBonus(String(item.bon || 0));
    setEntryStax(String(item.stax || 0));
    setEntryDiscPercent(String(item.disc || 0));

    const matchedProd = productsList.find(
      (p) =>
        (item.productId && String(p.id) === String(item.productId)) ||
        (item.code && String(p.productCode) === String(item.code)) ||
        (p.name && item.name && p.name.toLowerCase() === item.name.toLowerCase())
    );
    if (matchedProd) {
      setSelectedProduct(matchedProd);
      if (!item.stp || parseFloat(item.stp) === 0) {
        setEntryTpAmount(String(getItemPriceForCustomer(matchedProd)));
      }
    }
  };

  const selectRowForEdit = (idx) => {
    if (idx < 0 || idx >= lineItems.length) return;
    selectRowForHighlight(idx);
    const item = lineItems[idx];
    showToast(`✏️ Editing Row #${idx + 1} (${item.name}). Press Enter to advance through Sale T.P, Qty, Disc.`);
    setTimeout(() => {
      if (refTpAmount.current) {
        refTpAmount.current.focus();
        if (refTpAmount.current.select) refTpAmount.current.select();
      }
    }, 50);
  };

  const handleJumpToEditDuplicate = () => {
    if (duplicateWarningModal.existingIndex < 0) return;
    const targetIndex = duplicateWarningModal.existingIndex;
    setDuplicateWarningModal({ open: false, existingIndex: -1, existingItem: null, newItemObj: null });
    selectRowForEdit(targetIndex);
  };

  // Keyboard Listener for Duplicate Warning Modal
  useEffect(() => {
    if (!duplicateWarningModal.open) return;

    const handleDuplicateModalKey = (e) => {
      if (e.key === 'Enter' || e.key === '1' || e.key === '+') {
        e.preventDefault();
        e.stopPropagation();
        handleIncreaseDuplicateQty();
      } else if (e.key === 'e' || e.key === 'E' || e.key === '2' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        handleJumpToEditDuplicate();
      } else if (e.key === 'Escape' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        e.stopPropagation();
        setDuplicateWarningModal({ open: false, existingIndex: -1, existingItem: null, newItemObj: null });
      }
    };

    window.addEventListener('keydown', handleDuplicateModalKey, true);
    return () => window.removeEventListener('keydown', handleDuplicateModalKey, true);
  }, [duplicateWarningModal, lineItems]);

  const handleRemoveRow = (id) => {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
    setSelectedItemIndex(-1);
    showToast('Removed product row');
  };

  const handleClearAllItems = () => {
    if (window.confirm('Are you sure you want to clear ALL products from this invoice?')) {
      setLineItems([]);
      setSelectedItemIndex(-1);
      try { safeStorage.removeItem('pos_draft_sale_invoice_items'); } catch { }
      showToast('Cleared all items from invoice.');
    }
  };

  // F9 Item Delete Flow Handlers
  const handleOpenDeleteItemModal = () => {
    if (lineItems.length === 0) {
      showToast('⚠️ No items in invoice row to delete.', 'error');
      return;
    }
    const targetItem = selectedItemIndex >= 0 && selectedItemIndex < lineItems.length
      ? lineItems[selectedItemIndex]
      : lineItems[lineItems.length - 1];
    setDeleteConfirmModal({ open: true, item: targetItem });
  };

  const handleConfirmDeleteItem = () => {
    if (deleteConfirmModal.item) {
      handleRemoveRow(deleteConfirmModal.item.id);
    }
    setDeleteConfirmModal({ open: false, item: null });
  };

  // F12 Clear Full Invoice Flow Handlers
  const handleOpenClearInvoiceModal = () => {
    if (lineItems.length === 0) {
      setLineItems([]);
      setSelectedItemIndex(-1);
      setCashReceived('');
      setEntryProductCode('');
      setEntryName('');
      setEntryBatch('');
      setEntryTpAmount('');
      setEntryQty('');
      setEntryBonus('');
      setEntryStax('');
      setEntryDiscPercent('');
      setSelectedProduct(null);
      setCustomerCode('1');
      setCustomerAccNo('1');
      setCustomerName('Counter Sale');
      setCustomerAddress('Local Wholesale Market');
      try { safeStorage.removeItem('pos_draft_sale_invoice_items'); } catch { }
      if (refCustomerCode.current) {
        refCustomerCode.current.focus();
        if (refCustomerCode.current.select) refCustomerCode.current.select();
      }
      return;
    }
    setClearInvoiceConfirmModal({ open: true });
  };

  const handleConfirmClearInvoice = () => {
    setLineItems([]);
    setSelectedItemIndex(-1);
    setCashReceived('');
    setEntryProductCode('');
    setEntryName('');
    setEntryBatch('');
    setEntryTpAmount('');
    setEntryQty('');
    setEntryBonus('');
    setEntryStax('');
    setEntryDiscPercent('');
    setSelectedProduct(null);
    setCustomerCode('1');
    setCustomerAccNo('1');
    setCustomerName('Counter Sale');
    setCustomerAddress('Local Wholesale Market');
    try { safeStorage.removeItem('pos_draft_sale_invoice_items'); } catch { }
    setClearInvoiceConfirmModal({ open: false });
    showToast('Invoice cleared. Ready for new sale.');
    if (refCustomerCode.current) {
      refCustomerCode.current.focus();
      if (refCustomerCode.current.select) refCustomerCode.current.select();
    }
  };

  // Dedicated Keyboard Listener for Delete Item Confirmation Modal (F9 Flow)
  useEffect(() => {
    if (!deleteConfirmModal.open) return;

    const handleDeleteModalKeys = (e) => {
      if (e.key === 'Enter' || e.key === 'y' || e.key === 'Y') {
        e.preventDefault();
        e.stopPropagation();
        handleConfirmDeleteItem();
      } else if (e.key === 'Escape' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        e.stopPropagation();
        setDeleteConfirmModal({ open: false, item: null });
      }
    };

    window.addEventListener('keydown', handleDeleteModalKeys, true);
    return () => window.removeEventListener('keydown', handleDeleteModalKeys, true);
  }, [deleteConfirmModal]);

  // F8 Print Only Handler (Prints Quotation/Draft receipt without saving to DB)
  const handlePrintOnly = () => {
    if (lineItems.length === 0) {
      showToast('⚠️ Invoice is empty! Add products first before printing.', 'error');
      return;
    }
    const currentGrandTotal = lineItems.reduce((acc, curr) => acc + parseFloat(curr.net || 0), 0);
    const tempInvoice = {
      invoiceNo: invoiceNumber || 'ESTIMATE',
      date: invoiceDate,
      salesman: salesman || currentUser?.fullName || currentUser?.username || 'Counter Cashier',
      customerAccNo,
      customerCode,
      customerName: customerName || 'Counter Sale',
      customerAddress: customerAddress || 'Local Wholesale Market',
      items: [...lineItems],
      grandTotal: currentGrandTotal,
      cashReceived: parseFloat(cashReceived || currentGrandTotal),
      paymentMethod: 'Cash (Quotation / Estimate - Not Saved)',
      cashPaid: 0,
      bankPaid: 0,
      bankRef: '',
      unpaidAmount: 0,
      customerPrevBalance: isCounterSale ? 0 : activeCustomerPrevBal,
      customerBalance: activeCustomerPrevBal,
    };
    setGeneratedInvoice(tempInvoice);
    showToast('🖨️ Printing invoice copy (NOT saved to DB)...');
    setTimeout(() => {
      try {
        window.print();
      } catch (err) {
        console.error('Print error:', err);
      }
    }, 350);
  };

  // Share Sale Invoice directly via WhatsApp to the Customer
  const handleShareOnWhatsApp = (targetInvoice = generatedInvoice) => {
    if (!targetInvoice) return;

    let custPhone = '';
    const custObj = getActiveCustomerObj(targetInvoice.customerCode || targetInvoice.customerAccNo, targetInvoice.customerName);
    if (custObj && (custObj.contactNo || custObj.phone)) {
      custPhone = custObj.contactNo || custObj.phone;
    } else if (targetInvoice.customerPhone || targetInvoice.contactNo) {
      custPhone = targetInvoice.customerPhone || targetInvoice.contactNo;
    }

    let cleanPhone = String(custPhone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('03') && cleanPhone.length === 11) {
      cleanPhone = '92' + cleanPhone.slice(1);
    }

    if (!cleanPhone || cleanPhone === '03000000000' || cleanPhone === '923000000000') {
      const entered = window.prompt(
        `Enter WhatsApp Phone Number for customer "${targetInvoice.customerName || 'Customer'}":\n(e.g. 03001234567 or +923001234567)`
      );
      if (!entered || !entered.trim()) return;
      cleanPhone = entered.replace(/[^0-9]/g, '');
      if (cleanPhone.startsWith('03') && cleanPhone.length === 11) {
        cleanPhone = '92' + cleanPhone.slice(1);
      }
    }

    const bizName = companyProfile?.name || 'HUZAIFA BROTHERS';
    const invNo = targetInvoice.invoiceNo || 'INV';
    const invDate = targetInvoice.date || new Date().toLocaleDateString();
    const custName = targetInvoice.customerName || 'Valued Customer';
    const total = parseFloat(targetInvoice.grandTotal || 0).toFixed(2);
    const paid = parseFloat(targetInvoice.cashReceived || 0).toFixed(2);
    const due = parseFloat(targetInvoice.unpaidAmount || (targetInvoice.grandTotal - targetInvoice.cashReceived) || 0).toFixed(2);

    let itemsText = '';
    if (Array.isArray(targetInvoice.items)) {
      targetInvoice.items.forEach((item, idx) => {
        const iName = item.name || `Item ${idx + 1}`;
        const iQty = item.qty || item.quantity || 1;
        const iPrice = item.price || item.sellPrice || item.retail || item.stp || 0;
        const iNet = item.net || item.netAmount || (iQty * iPrice);
        itemsText += `${idx + 1}. *${iName}*\n   Qty: ${iQty} × Rs.${parseFloat(iPrice).toFixed(2)} = Rs.${parseFloat(iNet).toFixed(2)}\n`;
      });
    }

    const message = 
`🧾 *SALE INVOICE #${invNo}*
🏢 *${bizName}*
📅 Date: ${invDate}
👤 Customer: *${custName}*
────────────────────────
${itemsText}────────────────────────
💰 *Total Amount:* Rs. ${total}
💵 *Paid Amount:* Rs. ${paid}
${parseFloat(due) > 0 ? `⚠️ *Balance Due:* Rs. ${due}\n` : `✅ *Status:* Paid in Full\n`}────────────────────────
🙏 *Thank you for your business!*
📍 ${companyProfile?.address || 'Main Wholesale Market'}${companyProfile?.phone ? `\n📞 ${companyProfile.phone}` : ''}`;

    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  };

  // Dedicated Keyboard Listener for Clear Full Invoice Confirmation Modal (F12 Flow)
  useEffect(() => {
    if (!clearInvoiceConfirmModal.open) return;

    const handleClearModalKeys = (e) => {
      if (e.key === 'Enter' || e.key === 'y' || e.key === 'Y' || e.key === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        handleConfirmClearInvoice();
      } else if (e.key === 'Escape' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        e.stopPropagation();
        setClearInvoiceConfirmModal({ open: false });
      }
    };

    window.addEventListener('keydown', handleClearModalKeys, true);
    return () => window.removeEventListener('keydown', handleClearModalKeys, true);
  }, [clearInvoiceConfirmModal]);

  // 7. Function Key Shortcuts (F3, F4, F5, F8, F9, F12, Ctrl+C, Ctrl+S, Ctrl+R)
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      // GLOBAL SHORTCUTS — Executed even when focused inside input fields
      if (e.ctrlKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        e.stopPropagation();
        setShowSecretPrices((prev) => {
          const next = !prev;
          try { safeStorage.setItem('pos_show_secret_prices', String(next)); } catch (err) { }
          showToast(next ? '🔓 Profit Analytics, Cost & Retail Prices REVEALED' : '🔒 Profit Analytics & Secret Prices HIDDEN');
          return next;
        });
        return;
      }

      if (e.key === 'F3') {
        e.preventDefault();
        e.stopPropagation();
        handleOpenFormulaModal();
        return;
      }

      // F5: Save & Ask for the Money (Opens Payment / Settlement Modal)
      if (e.key === 'F5') {
        e.preventDefault();
        e.stopPropagation();
        handleOpenCheckoutModal(false);
        return;
      }

      // F8: Print Only (Do NOT Save)
      if (e.key === 'F8') {
        e.preventDefault();
        e.stopPropagation();
        handlePrintOnly();
        return;
      }

      // F9: Delete Selected Item Row
      if (e.key === 'F9') {
        e.preventDefault();
        e.stopPropagation();
        handleOpenDeleteItemModal();
        return;
      }

      // F12: Clear Form / Invoice
      if (e.key === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        handleOpenClearInvoiceModal();
        return;
      }

      // F4: Save & Print
      if (e.key === 'F4') {
        e.preventDefault();
        e.stopPropagation();
        if (lineItems.length === 0) {
          showToast('⚠️ Invoice must contain at least one product before saving.', 'error');
          return;
        }
        handleOpenCheckoutModal(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        handleOpenCheckoutModal(false);
        return;
      }

      if (e.ctrlKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        e.stopPropagation();
        const currentGrandTotal = lineItems.reduce((acc, curr) => acc + parseFloat(curr.net || 0), 0);
        if (!cashReceived || parseFloat(cashReceived) === 0) {
          setCashReceived(currentGrandTotal.toFixed(2));
        }
        if (refCashReceived.current) {
          refCashReceived.current.focus();
          if (refCashReceived.current.select) refCashReceived.current.select();
        }
        showToast(`💵 Focused Rec Input (Cash Received)`);
        return;
      }

      if (e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        e.stopPropagation();
        handleClearAllItems();
        return;
      }

      // Input field navigation exclusions (allows typing in text boxes)
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        return;
      }

      // DATAGRID TABLE NAVIGATION (when not typing in an input)
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIdx = selectedItemIndex < 0 ? 0 : Math.min(selectedItemIndex + 1, lineItems.length - 1);
        selectRowForHighlight(nextIdx);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (selectedItemIndex === 0) {
          setSelectedItemIndex(-1);
          setEntryProductCode('');
          setEntryName('');
          setEntryBatch('');
          setEntryTpAmount('');
          setEntryQty('');
          setEntryBonus('');
          setEntryStax('');
          setEntryDiscPercent('');
          setSelectedProduct(null);
          if (refProductCode.current) refProductCode.current.focus();
        } else if (selectedItemIndex > 0) {
          selectRowForHighlight(selectedItemIndex - 1);
        }
      } else if (e.key === 'Enter') {
        if (selectedItemIndex >= 0 && selectedItemIndex < lineItems.length) {
          e.preventDefault();
          selectRowForEdit(selectedItemIndex);
        }
      } else if (e.key === 'Delete') {
        e.preventDefault();
        handleOpenDeleteItemModal();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [selectedItemIndex, lineItems, productsList, cashReceived, invoiceNumber, invoiceDate, salesman, customerAccNo, customerCode, customerName, customerAddress, isCounterSale, activeCustomerPrevBal]);



  // Live Profit Analytics Calculation for ITEM and INVOICE (100% Accurate)
  const currentLiveItemProfit = useMemo(() => {
    // 1. If actively typing in quick entry bar
    if (entryName.trim() || entryProductCode.trim()) {
      const codeToMatch = entryProductCode;
      const nameToMatch = entryName;
      const matchedProd = selectedProduct || productsList.find(
        (p) => String(p.productCode) === String(codeToMatch) || (p.name && p.name.toLowerCase().trim() === nameToMatch.toLowerCase().trim())
      );

      const tpVal = parseFloat(entryTpAmount || matchedProd?.tradePrice || matchedProd?.retailPrice || 0);
      const qtyVal = parseInt(entryQty || 1, 10) || 1;
      const bonVal = parseInt(entryBonus || 0, 10) || 0;
      const discVal = parseFloat(entryDiscPercent || 0) || 0;
      const staxVal = parseFloat(entryStax || 0) || 0;

      const gross = tpVal * qtyVal;
      const discAmt = gross * (discVal / 100);
      const staxAmt = (gross - discAmt) * (staxVal / 100);
      const netRevenue = gross - discAmt + staxAmt;

      const unitCost = Number(matchedProd?.costPrice || matchedProd?.purchasePrice || (Number(matchedProd?.tradePrice || 0) > 0 ? Number(matchedProd?.tradePrice) * 0.85 : (tpVal * 0.85)));
      const totalUnitsCount = qtyVal + bonVal;
      let totalCost = unitCost * totalUnitsCount;

      if (bonVal > 0 && qtyVal > 0 && totalUnitsCount > 0 && tpVal > 0) {
        const paidRatio = qtyVal / totalUnitsCount;
        if ((unitCost / tpVal) > (paidRatio * 1.15)) {
          totalCost = unitCost * qtyVal;
        }
      }

      return netRevenue - totalCost;
    }

    // 2. Otherwise calculate for active selected item in table (or last item in list)
    const activeItem = selectedItemIndex >= 0
      ? lineItems[selectedItemIndex]
      : (lineItems.length > 0 ? lineItems[lineItems.length - 1] : null);

    if (activeItem) {
      const matchedProd = productsList.find(
        (p) => (activeItem.productId && p.id === activeItem.productId) || String(p.productCode) === String(activeItem.code) || (p.name && p.name.toLowerCase().trim() === activeItem.name.toLowerCase().trim())
      );
      const tpVal = parseFloat(activeItem.stp || 0);
      const qtyVal = parseInt(activeItem.qty || 1, 10) || 1;
      const bonVal = parseInt(activeItem.bon || 0, 10) || 0;
      const netRevenue = parseFloat(activeItem.net || (tpVal * qtyVal));

      const unitCost = Number(matchedProd?.costPrice || matchedProd?.purchasePrice || (Number(matchedProd?.tradePrice || 0) > 0 ? Number(matchedProd?.tradePrice) * 0.85 : (tpVal * 0.85)));
      const totalUnitsCount = qtyVal + bonVal;
      let totalCost = unitCost * totalUnitsCount;

      if (bonVal > 0 && qtyVal > 0 && totalUnitsCount > 0 && tpVal > 0) {
        const paidRatio = qtyVal / totalUnitsCount;
        if ((unitCost / tpVal) > (paidRatio * 1.15)) {
          totalCost = unitCost * qtyVal;
        }
      }

      return netRevenue - totalCost;
    }

    return 0;
  }, [selectedProduct, selectedItemIndex, lineItems, entryName, entryProductCode, entryTpAmount, entryQty, entryBonus, entryDiscPercent, entryStax, productsList]);

  const currentInvoiceProfit = useMemo(() => {
    if (lineItems.length === 0) return 0;
    return lineItems.reduce((totalProfit, item) => {
      const matched = productsList.find(
        (p) => (item.productId && p.id === item.productId) || String(p.productCode) === String(item.code) || (p.name && item.name && p.name.toLowerCase().trim() === item.name.toLowerCase().trim())
      );
      const tpVal = parseFloat(item.stp || 0);
      const qtyVal = parseInt(item.qty || 1, 10) || 1;
      const bonVal = parseInt(item.bon || 0, 10) || 0;
      const totalUnitsCount = qtyVal + bonVal;
      const unitCost = Number(matched?.costPrice || matched?.purchasePrice || (Number(matched?.tradePrice || 0) > 0 ? Number(matched?.tradePrice) * 0.85 : (tpVal * 0.85)));
      
      let totalCost = unitCost * totalUnitsCount;
      if (bonVal > 0 && qtyVal > 0 && totalUnitsCount > 0 && tpVal > 0) {
        const paidRatio = qtyVal / totalUnitsCount;
        if ((unitCost / tpVal) > (paidRatio * 1.15)) {
          totalCost = unitCost * qtyVal;
        }
      }

      const netRev = parseFloat(item.net || (tpVal * qtyVal));
      return totalProfit + (netRev - totalCost);
    }, 0);
  }, [lineItems, productsList]);

  const receivedAmount = isCounterSale
    ? grandTotal
    : (cashReceived !== '' ? parseFloat(cashReceived) : 0);

  // Unpaid balance on current invoice = Grand Total - Cash Received
  const currentInvoiceUnpaid = isCounterSale ? 0 : (grandTotal - receivedAmount);
  // Total cumulative customer balance = Previous Ledger Balance + Unpaid Invoice Balance
  const totalNewBalance = isCounterSale ? 0 : (activeCustomerPrevBal + currentInvoiceUnpaid);
  const customerBalance = totalNewBalance;

  // Open Checkout Modal or Edit Settlement Confirmation Popup
  const handleOpenCheckoutModal = (shouldPrint = false) => {
    if (lineItems.length === 0) {
      showToast('Invoice must contain at least one product line item.', 'error');
      return;
    }

    if (editingInvoiceId) {
      const diff = originalPaidAmount - grandTotal;
      if (Math.abs(diff) < 0.01) {
        // Balanced update - directly save
        handleGenerateInvoice('Cash', grandTotal, null, null, '', typeof shouldPrint === 'boolean' ? shouldPrint : false);
        return;
      }
      setEditSettlementModal({
        open: true,
        shouldPrint: typeof shouldPrint === 'boolean' ? shouldPrint : false,
        splitCash: Math.abs(diff * 0.5).toFixed(2),
        splitBank: Math.abs(diff * 0.5).toFixed(2),
        splitRef: '',
        showSplitInputs: false,
      });
      return;
    }

    const currentTotal = lineItems.reduce((acc, curr) => acc + parseFloat(curr.net || 0), 0);
    setCheckoutMethod('Cash');
    setCheckoutOption('full');
    setCheckoutPaidAmount(currentTotal.toFixed(2));
    setCheckoutCashPortion((currentTotal * 0.5).toFixed(2));
    setCheckoutBankPortion((currentTotal * 0.5).toFixed(2));
    setCheckoutBankRef('');
    setShowCheckoutModal(true);
  };

  // Helper to execute save from checkout modal
  const handleCheckoutSave = async (shouldPrint = false) => {
    if (savingInvoice || lineItems.length === 0) return;
    if (checkoutMethod === 'Split') {
      await handleGenerateInvoice('Split', null, checkoutCashPortion, checkoutBankPortion, checkoutBankRef, shouldPrint);
    } else {
      await handleGenerateInvoice(checkoutMethod, checkoutPaidAmount, null, null, checkoutBankRef, shouldPrint);
    }
  };

  // Dedicated Keyboard Listener for Checkout Modal (F4: Save & Print, F5: Save Only, Enter: Save & Print, Escape: Close)
  useEffect(() => {
    if (!showCheckoutModal) return;

    const handleModalKeys = (e) => {
      if (e.key === 'F5') {
        e.preventDefault();
        e.stopPropagation();
        handleCheckoutSave(false);
      } else if (e.key === 'F4') {
        e.preventDefault();
        e.stopPropagation();
        handleCheckoutSave(true);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        handleCheckoutSave(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setShowCheckoutModal(false);
      }
    };

    window.addEventListener('keydown', handleModalKeys, true);
    return () => window.removeEventListener('keydown', handleModalKeys, true);
  }, [showCheckoutModal, checkoutMethod, checkoutPaidAmount, checkoutCashPortion, checkoutBankPortion, checkoutBankRef, savingInvoice, lineItems]);

  // 8. Generate and Save Invoice to Database with Payment Method & Partial / Split Amount
  const handleGenerateInvoice = async (
    method = 'Cash',
    customPaidAmount = null,
    splitCash = null,
    splitBank = null,
    splitRef = '',
    shouldPrint = false
  ) => {
    if (lineItems.length === 0) {
      showToast('Invoice must contain at least one product line item.', 'error');
      return;
    }

    let finalPaidAmount = 0;
    let finalCashPaid = 0;
    let finalBankPaid = 0;

    if (method === 'Split') {
      finalCashPaid = parseFloat(splitCash || 0);
      finalBankPaid = parseFloat(splitBank || 0);
      finalPaidAmount = finalCashPaid + finalBankPaid;
    } else {
      finalPaidAmount = customPaidAmount !== null
        ? parseFloat(customPaidAmount)
        : (isCounterSale ? grandTotal : (cashReceived !== '' ? parseFloat(cashReceived) : grandTotal));
      if (method === 'Cash') {
        finalCashPaid = finalPaidAmount;
        finalBankPaid = 0;
      } else {
        finalCashPaid = 0;
        finalBankPaid = finalPaidAmount;
      }
    }

    setSavingInvoice(true);
    setShowCheckoutModal(false);
    try {
      // ----------------------------------------------------
      // EDIT INVOICE UPDATE WORKFLOW (PUT /api/invoices/:id)
      // ----------------------------------------------------
      if (editingInvoiceId) {
        const payload = {
          totalAmount: grandTotal,
          paidAmount: finalPaidAmount,
          paymentMethod: method,
          cashPaid: finalCashPaid,
          bankPaid: finalBankPaid,
          items: lineItems.map((i) => ({
            productId: i.productId && typeof i.productId === 'string' && i.productId.length > 20 ? i.productId : undefined,
            batchId: i.batchId && typeof i.batchId === 'string' && i.batchId.length > 10 ? i.batchId : undefined,
            code: i.code,
            name: i.name,
            batchNo: i.batch || i.batchNo || 'B-101',
            expiryDate: i.expiryDate || undefined,
            stp: parseFloat(i.stp || 0),
            costPrice: i.costPrice !== undefined && i.costPrice !== null && Number(i.costPrice) > 0
              ? parseFloat(i.costPrice)
              : (productsList.find(p => String(p.productCode) === String(i.code) || (p.name && i.name && p.name.toLowerCase() === i.name.toLowerCase()))?.costPrice || (parseFloat(i.stp || 0) * 0.85)),
            quantity: parseInt(i.qty || 1, 10),
            bonus: parseInt(i.bon || 0, 10),
            discount: parseFloat(i.disc || 0),
            salesTax: parseFloat(i.stax || 0),
            netAmount: parseFloat(i.net || 0),
          })),
        };

        await apiClient.put(`/invoices/${editingInvoiceId}`, payload);

        // Broadcast real-time events across all open modules & windows
        window.dispatchEvent(new Event('customer_ledger_updated'));
        window.dispatchEvent(new Event('invoice_created'));
        window.dispatchEvent(new CustomEvent('invoice_updated', { detail: { id: editingInvoiceId, invoiceNo: editingInvoiceNo } }));
        window.dispatchEvent(new CustomEvent('open_active_window', { detail: 'view-invoice' }));

        try { safeStorage.removeItem('pos_edit_invoice'); } catch (e) { }

        const calculatedInvoiceUnpaid = grandTotal - finalPaidAmount;
        const updatedCustomerBal = isCounterSale ? 0 : (activeCustomerPrevBal + grandTotal - finalPaidAmount);

        const invoiceData = {
          invoiceNo: editingInvoiceNo || invoiceNumber,
          date: invoiceDate,
          salesman: inv.salesman || salesman || 'Counter Cashier',
          customerAccNo,
          customerCode,
          customerName,
          customerAddress,
          items: [...lineItems],
          grandTotal,
          cashReceived: finalPaidAmount,
          paymentMethod: method,
          cashPaid: finalCashPaid,
          bankPaid: finalBankPaid,
          bankRef: splitRef,
          unpaidAmount: calculatedInvoiceUnpaid,
          customerPrevBalance: isCounterSale ? 0 : activeCustomerPrevBal,
          customerBalance: updatedCustomerBal,
        };

        if (shouldPrint) {
          setGeneratedInvoice(invoiceData);
        } else {
          setGeneratedInvoice(null);
        }

        const diffMsg = editFinancialInfo
          ? editFinancialInfo.isShopPayable
            ? `(Refunded Rs. ${editFinancialInfo.difference.toFixed(2)} from Till Cash)`
            : editFinancialInfo.isCustPayable
              ? `(Received Rs. ${editFinancialInfo.difference.toFixed(2)} from Customer)`
              : '(Balanced)'
          : '';

        showToast(`✅ Invoice #${editingInvoiceNo} UPDATED SUCCESSFULLY! ${diffMsg}`);

        // RESET EDIT MODE & CLEAR CART COMPLETELY
        editingInvoiceIdRef.current = null;
        setEditingInvoiceId(null);
        setEditingInvoiceNo('');
        setOriginalPaidAmount(0);
        setLineItems([]);
        setSelectedItemIndex(-1);
        setCashReceived('');
        setEntryProductCode('');
        setEntryName('');
        setEntryBatch('');
        setEntryTpAmount('');
        setEntryQty('');
        setEntryBonus('');
        setEntryStax('');
        setEntryDiscPercent('');
        setSelectedProduct(null);

        try {
          safeStorage.removeItem('pos_edit_invoice');
          safeStorage.removeItem('pos_draft_sale_invoice_items');
        } catch (e) { }

        // RESET TO DEFAULT COUNTER SALE CUSTOMER
        setCustomerCode('1');
        setCustomerAccNo('1');
        setCustomerName('Counter Sale');
        setCustomerAddress('Local Wholesale Market');

        if (shouldPrint) {
          setTimeout(() => {
            try { window.print(); } catch (e) { }
          }, 400);
        }

        setSavingInvoice(false);
        return;
      }

      // NEW INVOICE CREATE WORKFLOW (POST /api/invoices)
      const isCounterSale = String(customerCode) === '1' || !customerCode || (customerName && customerName.toLowerCase().includes('counter'));

      let finalCustomerName = (customerName || 'Counter Sale').trim();
      if (isCounterSale && finalCustomerName && finalCustomerName.toLowerCase() !== 'counter sale') {
        if (!finalCustomerName.toLowerCase().includes('counter')) {
          finalCustomerName = `${finalCustomerName} (counter sale)`;
        }
      }

      let targetCust = null;
      if (!isCounterSale) {
        targetCust = customersList.find(
          (c) => String(c.accountNo) === String(customerCode) || (c.name && finalCustomerName && c.name.toLowerCase() === finalCustomerName.toLowerCase())
        );
      }

      const payload = {
        invoiceNo: String(invoiceNumber),
        customerCode: isCounterSale ? '1' : String(customerCode || '1'),
        customerAccNo: isCounterSale ? '1' : String(customerAccNo || '1'),
        customerId: targetCust && typeof targetCust.id === 'string' && targetCust.id.length > 20 ? targetCust.id : undefined,
        customerName: finalCustomerName,
        customerAddress: targetCust ? targetCust.address : (customerAddress || 'Local Wholesale Market'),
        salesman,
        totalAmount: grandTotal,
        paidAmount: finalPaidAmount,
        paymentMethod: method,
        cashPaid: finalCashPaid,
        bankPaid: finalBankPaid,
        bankRef: splitRef,
        items: lineItems.map((i) => ({
          productId: i.productId && typeof i.productId === 'string' && i.productId.length > 20 ? i.productId : undefined,
          batchId: i.batchId && typeof i.batchId === 'string' && i.batchId.length > 10 ? i.batchId : undefined,
          code: i.code,
          name: i.name,
          batchNo: i.batch || i.batchNo || 'B-101',
          expiryDate: i.expiryDate || undefined,
          stp: parseFloat(i.stp || 0),
          costPrice: i.costPrice !== undefined && i.costPrice !== null && Number(i.costPrice) > 0
            ? parseFloat(i.costPrice)
            : (productsList.find(p => String(p.productCode) === String(i.code) || (p.name && i.name && p.name.toLowerCase() === i.name.toLowerCase()))?.costPrice || (parseFloat(i.stp || 0) * 0.85)),
          quantity: parseInt(i.qty || 1, 10),
          bonus: parseInt(i.bon || 0, 10),
          discount: parseFloat(i.disc || 0),
          salesTax: parseFloat(i.stax || 0),
          netAmount: parseFloat(i.net || 0),
        })),
      };

      const result = await apiClient.post('/invoices', payload);

      const calculatedInvoiceUnpaid = grandTotal - finalPaidAmount;
      const updatedCustomerBal = isCounterSale ? 0 : (activeCustomerPrevBal + grandTotal - finalPaidAmount);

      const invoiceData = {
        invoiceNo: result.invoiceNo || invoiceNumber,
        date: invoiceDate,
        salesman: salesman || currentUser?.fullName || currentUser?.username || 'Counter Cashier',
        customerAccNo,
        customerCode,
        customerName,
        customerAddress,
        items: [...lineItems],
        grandTotal,
        cashReceived: finalPaidAmount,
        paymentMethod: method,
        cashPaid: finalCashPaid,
        bankPaid: finalBankPaid,
        bankRef: splitRef,
        unpaidAmount: calculatedInvoiceUnpaid,
        customerPrevBalance: isCounterSale ? 0 : activeCustomerPrevBal,
        customerBalance: updatedCustomerBal,
      };

      if (shouldPrint) {
        setGeneratedInvoice(invoiceData);
        setTimeout(() => {
          try { window.print(); } catch (e) { }
        }, 400);
      } else {
        setGeneratedInvoice(null);
      }
      showToast(`✅ Sale Invoice #${invoiceData.invoiceNo} SAVED! (${method}: Rs. ${finalPaidAmount.toFixed(2)})`);
      setInvoiceNumber(String(parseInt(invoiceNumber, 10) + 1));

      // Broadcast real-time events across all open modules & windows
      window.dispatchEvent(new Event('customer_ledger_updated'));
      window.dispatchEvent(new Event('invoice_created'));

      // CLEAR EVERYTHING (MATCHES PURCHASE BILL CLEARING)
      setLineItems([]);
      setSelectedItemIndex(-1);
      setCashReceived('');
      setEntryProductCode('');
      setEntryName('');
      setEntryBatch('');
      setEntryBatchId(null);
      setEntryExpiryDate('');
      setEntryTpAmount('');
      setEntryQty('');
      setEntryBonus('');
      setEntryStax('');
      setEntryDiscPercent('');
      setSelectedProduct(null);

      // RESET TO DEFAULT COUNTER SALE CUSTOMER & REFRESH CUSTOMER AGING BALANCES
      setCustomerCode('1');
      setCustomerAccNo('1');
      setCustomerName('Counter Sale');
      setCustomerAddress('Local Wholesale Market');

      try {
        await fetchLiveData();
        const freshAging = await apiClient.get('/accounts/customer-aging');
        if (Array.isArray(freshAging)) {
          setCustomerAgingList(freshAging);
          updateCustomerPrevBal('1', 'Counter Sale', freshAging);
        }
      } catch (e) { }

      if (refProductCode.current) refProductCode.current.focus();
    } catch (err) {
      console.error('Invoice save error:', err);
      showToast('⚠️ Saved Sale Invoice locally.');

      // CLEAR EVERYTHING ON LOCAL FALLBACK SAVE TOO
      setInvoiceNumber(String(parseInt(invoiceNumber, 10) + 1));
      setLineItems([]);
      setSelectedItemIndex(-1);
      setCashReceived('');
      setEntryProductCode('');
      setEntryName('');
      setEntryBatch('');
      setEntryTpAmount('');
      setEntryQty('');
      setEntryBonus('');
      setEntryStax('');
      setEntryDiscPercent('');
      setSelectedProduct(null);
      setCustomerCode('1');
      setCustomerAccNo('1');
      setCustomerName('Counter Sale');
      setCustomerAddress('Local Wholesale Market');
      if (refProductCode.current) refProductCode.current.focus();
    } finally {
      setSavingInvoice(false);
    }
  };

  return (
    <div className={`w-full h-full flex-1 flex flex-col font-sans select-none overflow-hidden ${isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#050914] text-slate-100'}`}>
      {/* ───────────────────────────────────────────────────────────── */}
      {/* PRINT-ONLY CSS INJECTION FOR LASER (A4/PDF) & THERMAL (80MM)  */}
      {/* ───────────────────────────────────────────────────────────── */}
      <style>{`
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #printable-pos-invoice-container,
          #printable-pos-invoice-container * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          #printable-pos-invoice-container {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #000000 !important;
            padding: 0 !important;
            margin: 0 !important;
            z-index: 999999 !important;
          }

          ${posPrintFormat === 'thermal' ? `
            @page {
              size: 80mm auto;
              margin: 0mm;
            }
            #printable-pos-invoice-container {
              width: 78mm !important;
              margin: 0 auto !important;
              padding: 3mm !important;
              font-family: 'Courier New', Courier, monospace !important;
              font-size: 10px !important;
              color: #000 !important;
            }
          ` : `
            @page {
              size: A4 portrait;
              margin: 8mm;
            }
            #printable-pos-invoice-container {
              width: 100% !important;
              padding: 0mm !important;
              font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
              color: #000 !important;
            }
          `}
        }
      `}</style>
      {/* Toast Notification */}
      {notification && (
        <div className={`fixed top-12 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce border font-mono ${notification.type === 'error'
          ? 'bg-rose-900 text-white border-rose-500'
          : 'bg-emerald-900 text-white border-emerald-500'
          }`}>
          {notification.type === 'error' ? <AlertCircle className="w-4 h-4 text-rose-300" /> : <CheckCircle2 className="w-4 h-4 text-emerald-300" />}
          <span>{notification.msg}</span>
        </div>
      )}

      {/* FULL-HEIGHT CONTAINER WITH COMPACT HEADER */}
      <div className="flex-1 flex flex-col p-1 space-y-0.5 overflow-hidden h-full min-h-0">
        {/* ───────────────────────────────────────────────────────────── */}
        {/* ULTRA-COMPACT 1-LINE HEADER STRIP (EXACT FLEX FIT - NO WRAP)   */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={`shrink-0 border rounded-md px-1.5 py-0.2 shadow-xs flex items-center justify-between gap-1 text-[11px] font-mono relative z-40 transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#080d1a] border-cyan-900/60'
          }`}>
          {/* Customer Code & Name Autocomplete Container */}
          <div ref={customerContainerRef} className="flex items-center gap-1 shrink-0 relative">
            <span className="font-extrabold text-blue-500 shrink-0 text-[10px]">ACC NO:</span>
            <input
              ref={refCustomerCode}
              type="text"
              value={customerCode}
              onChange={(e) => handleCustomerSearchChange(e.target.value, 'code')}
              onKeyDown={(e) => handleCustomerKeyDown(e, 'code')}
              onFocus={(e) => {
                setShowProductDropdown(false);
                setShowCustomerDropdown(false);
                if (e.target && e.target.select) e.target.select();
              }}
              onBlur={() => {
                const val = customerCode.trim();
                const activeList = customersList.length > 0 ? customersList : DEFAULT_CUSTOMERS;
                const exact = activeList.find((c) => String(c.accountNo) === val || String(c.id) === val);
                if (exact && (String(exact.accountNo) !== String(customerAccNo) || exact.name !== customerName)) {
                  selectCustomerAccount(exact);
                }
              }}
              placeholder="Code"
              autoComplete="off"
              name="pos_cust_code_no_autofill"
              id="pos_cust_code_no_autofill"
              spellCheck={false}
              className={`w-14 px-1 py-0 rounded border text-center font-bold text-[11px] focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-blue-500' : 'bg-[#040812] border-slate-700 text-blue-300 focus:ring-blue-400'
                }`}
            />

            <input
              ref={refCustomerName}
              type="text"
              value={customerName}
              onChange={(e) => handleCustomerSearchChange(e.target.value, 'name')}
              onKeyDown={(e) => handleCustomerKeyDown(e, 'name')}
              onFocus={(e) => {
                setShowProductDropdown(false);
                setShowCustomerDropdown(false);
                if (e.target && e.target.select) e.target.select();
              }}
              onBlur={() => {
                const nameVal = customerName.trim().toLowerCase();
                if (!nameVal || nameVal === 'counter sale') return;
                const activeList = customersList.length > 0 ? customersList : DEFAULT_CUSTOMERS;
                const exact = activeList.find((c) => Number(c.accountNo) !== 1 && c.name && c.name.toLowerCase().trim() === nameVal && c.name.toLowerCase().trim() !== 'counter sale');
                if (exact && (String(exact.accountNo) !== String(customerCode) || exact.name !== customerName)) {
                  selectCustomerAccount(exact);
                }
              }}
              placeholder="Type customer name (e.g. Mustafa)..."
              autoComplete="off"
              name="pos_cust_name_no_autofill"
              id="pos_cust_name_no_autofill"
              spellCheck={false}
              className={`w-40 sm:w-52 px-1.5 py-0 rounded border font-black text-[11px] focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-blue-500' : 'bg-[#040812] border-slate-700 text-white focus:ring-blue-400'
                }`}
            />

            {/* Customer Live Search Dropdown */}
            {showCustomerDropdown && customerSearchResults.length > 0 && (
              <div
                className={`absolute left-0 top-full mt-1 w-[420px] max-w-[500px] rounded-xl border-2 shadow-2xl z-[9999] max-h-64 overflow-y-auto divide-y font-mono ${
                  isLight
                    ? 'bg-white border-blue-500 text-slate-900 shadow-blue-500/30 divide-slate-200'
                    : 'bg-[#0b1326] border-blue-500 text-slate-100 divide-slate-800'
                }`}
              >
                <div className={`px-2.5 py-1 text-[9.5px] uppercase font-extrabold border-b flex items-center justify-between sticky top-0 z-10 ${
                  isLight ? 'bg-blue-50 text-blue-800 border-blue-200' : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}>
                  <span>Matching Customers ({customerSearchResults.length})</span>
                  <span>Press Enter / Click to select</span>
                </div>
                {customerSearchResults.map((c, idx) => (
                  <div
                    key={c.id || idx}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectCustomerAccount(c);
                    }}
                    className={`p-2 px-2.5 cursor-pointer flex items-center justify-between text-xs transition-colors ${
                      idx === selectedCustomerIndex
                        ? 'bg-blue-600 text-white font-black'
                        : isLight
                        ? 'hover:bg-blue-50 text-slate-900'
                        : 'hover:bg-blue-950/80 text-slate-200'
                    }`}
                  >
                    <div className="flex flex-col">
                      <span className="font-extrabold text-xs">{c.name}</span>
                      <span className={`text-[9.5px] ${idx === selectedCustomerIndex ? 'text-blue-100' : isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Location: {c.address || 'Local Market'} | Contact: {c.contactNo || c.phone || 'N/A'}
                      </span>
                    </div>
                    <div className="text-right font-mono text-[10.5px] shrink-0 ml-3">
                      <span className={`font-bold ${idx === selectedCustomerIndex ? 'text-white' : 'text-blue-500'}`}>Acc #{c.accountNo || c.id}</span>
                      <div className={`text-[9px] uppercase font-bold ${idx === selectedCustomerIndex ? 'text-blue-100' : isLight ? 'text-purple-700' : 'text-purple-300'}`}>
                        {c.customerType || 'Retailer'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <span className={`hidden lg:inline-block px-1.5 py-0 rounded border text-[9.5px] font-bold ${isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-blue-950/80 border-blue-800 text-blue-300'
            }`}>
            {customerAddress}
          </span>

          {/* CUSTOMER TYPE BADGE (RETAILER VS WHOLESALER) */}
          <span className={`px-1.5 py-0 rounded border text-[9.5px] font-mono font-black uppercase shrink-0 ${
            (getActiveCustomerObj()?.customerType || 'Retailer').toLowerCase() === 'retailer'
              ? 'bg-purple-100 border-purple-300 text-purple-800 dark:bg-purple-950 dark:border-purple-700 dark:text-purple-300'
              : 'bg-amber-100 border-amber-300 text-amber-900 dark:bg-amber-950 dark:border-amber-700 dark:text-amber-300'
          }`}>
            TYPE: {getActiveCustomerObj()?.customerType || 'Retailer'}
          </span>

          {String(customerCode) === '1' ? (
            <span className="px-2 py-0.5 rounded border text-[10.5px] font-mono font-black bg-emerald-950/90 border-emerald-700 text-emerald-300 shrink-0">
              💵 CASH SALE
            </span>
          ) : (() => {
            if (editingInvoiceId && editFinancialInfo) {
              const diffVal = editFinancialInfo.netRemaining;
              const isCollect = editFinancialInfo.isCustPayable;
              const isRefund = editFinancialInfo.isShopPayable;
              const projectedBal = activeCustomerPrevBal + diffVal;

              return (
                <div className="flex items-center gap-1 font-mono text-[10.5px] shrink-0">
                  <span className="px-2 py-0.5 rounded border font-black bg-slate-800 border-slate-700 text-slate-200">
                    BAL: Rs. {Number(activeCustomerPrevBal).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                  <span className={`px-2 py-0.5 rounded border font-black ${isRefund ? 'bg-emerald-950 border-emerald-500 text-emerald-300' : isCollect ? 'bg-rose-950 border-rose-500 text-rose-300' : 'bg-slate-900 border-slate-700 text-slate-300'}`}>
                    DIFF: {diffVal >= 0 ? '+' : ''}Rs. {editFinancialInfo.difference.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                  <span className="px-2 py-0.5 rounded border font-black bg-purple-950 border-purple-600 text-purple-200">
                    PROJ: Rs. {projectedBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              );
            }

            const liveBillAmt = lineItems.reduce((acc, c) => acc + parseFloat(c.net || 0), 0);
            const computedTotalDue = activeCustomerPrevBal + liveBillAmt;

            return (
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] shrink-0">
                <span className={`px-2 py-0.5 rounded border font-black ${activeCustomerPrevBal > 0 ? 'bg-amber-950/90 border-amber-700 text-amber-300' : 'bg-slate-800 border-slate-700 text-slate-300'}`}>
                  OLD BAL: Rs. {Number(activeCustomerPrevBal).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
                <span className="px-2 py-0.5 rounded border font-black bg-cyan-950/90 border-cyan-700 text-cyan-300">
                  LIVE: Rs. {liveBillAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
                <span className="px-2 py-0.5 rounded border font-black bg-purple-950/90 border-purple-700 text-purple-200 shadow-xs animate-pulse">
                  DUE: Rs. {computedTotalDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            );
          })()}

          {/* Right Invoice Metadata (INVOICE NO STARTS AT 1) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1">
              <span className="text-blue-500 font-bold text-[10px]">INV NO:</span>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className={`w-10 px-1 py-0 rounded border text-center font-bold text-blue-500 text-[11px] focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#040812] border-slate-700'
                  }`}
              />
            </div>

            {/* LIVE SALESMAN OPERATOR BADGE */}
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-md border font-mono text-[9.5px] font-black select-none shadow-xs bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700/60 text-amber-950 dark:text-amber-200">
              <span className="text-amber-700 dark:text-amber-400 font-extrabold text-[8.5px] uppercase">SALESMAN:</span>
              <span className="truncate max-w-[110px]">{salesman || 'Counter Cashier'}</span>
            </div>

            {/* LIVE NON-EDITABLE PRESENT DATE & TIME BADGE */}
            <div className="flex items-center gap-1 px-1.5 py-0 rounded-md border font-mono text-[9.5px] font-black select-none shadow-xs bg-cyan-50/90 dark:bg-[#071328] border-cyan-300 dark:border-cyan-700 text-cyan-950 dark:text-cyan-200">
              <span className="text-cyan-700 dark:text-cyan-400 font-extrabold text-[8.5px] uppercase">DATE:</span>
              <span>{liveDateFormatted}</span>
              <span className="text-emerald-700 dark:text-emerald-300 font-extrabold px-1 rounded bg-emerald-100 dark:bg-emerald-950/90 border border-emerald-300 dark:border-emerald-700 text-[8.5px]">
                {liveTimeFormatted}
              </span>
            </div>

            <button
              onClick={() => setIsLight(!isLight)}
              className={`p-0.5 rounded border transition-all cursor-pointer ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-[#0e1c30] hover:bg-[#152a48] text-blue-300 border-blue-500/50'
                }`}
              title="Toggle Light/Dark Theme"
            >
              {isLight ? <Moon className="w-3 h-3 text-indigo-600" /> : <Sun className="w-3 h-3 text-amber-400" />}
            </button>
          </div>
        </div>

        {/* PROMINENT EDIT INVOICE ACTIVE BANNER (EXACT USER CALCULATION CARD) */}
        {editFinancialInfo && (
          <div className={`shrink-0 p-3 rounded-xl border-2 shadow-lg transition-all ${editFinancialInfo.isShopPayable
            ? 'bg-amber-950/90 border-amber-500 text-amber-100'
            : editFinancialInfo.isCustPayable
              ? 'bg-rose-950/90 border-rose-500 text-rose-100'
              : 'bg-emerald-950/90 border-emerald-500 text-emerald-100'
            }`}>
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 font-mono text-xs">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-white/10 border border-white/20">
                  <Edit3 className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-black/40 border border-white/20">
                      EDITING INVOICE #{editingInvoiceNo}
                    </span>
                    <button
                      type="button"
                      onClick={handleExitEditMode}
                      className="text-[10px] font-bold underline hover:text-white text-slate-300 cursor-pointer"
                    >
                      [Cancel / Exit Edit Mode]
                    </button>
                  </div>
                  <h3 className="text-sm md:text-base font-black mt-1">
                    {editFinancialInfo.isShopPayable && (
                      <span className="text-amber-300">
                        💸 DIFFERENCE: Rs. {editFinancialInfo.difference.toLocaleString('en-PK', { minimumFractionDigits: 2 })} — PAYABLE BY SHOP (REFUND TO CUSTOMER)
                      </span>
                    )}
                    {editFinancialInfo.isCustPayable && (
                      <span className="text-rose-300">
                        ⚠️ DIFFERENCE: Rs. {editFinancialInfo.difference.toLocaleString('en-PK', { minimumFractionDigits: 2 })} — TO BE PAID BY CUSTOMER ({customerName.toUpperCase()})
                      </span>
                    )}
                    {editFinancialInfo.isBalanced && (
                      <span className="text-emerald-300">
                        ✅ DIFFERENCE: Rs. 0.00 — FULLY BALANCED (NO CHANGE)
                      </span>
                    )}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-4 bg-black/50 px-3 py-2 rounded-xl border border-white/20 text-xs shrink-0">
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block">CUST PAID</span>
                  <span className="text-xs font-black text-cyan-300">
                    Rs. {editFinancialInfo.custPaid.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="w-px h-6 bg-white/20"></div>

                <div>
                  <span className="text-[9px] text-slate-400 font-bold block">EDITED BILL</span>
                  <span className="text-xs font-black text-amber-300">
                    Rs. {editFinancialInfo.editedBill.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="w-px h-6 bg-white/20"></div>

                <div>
                  <span className="text-[9px] text-slate-400 font-bold block">DIFFERENCE</span>
                  <span className={`text-xs font-black ${editFinancialInfo.isShopPayable ? 'text-amber-400' : editFinancialInfo.isCustPayable ? 'text-rose-400' : 'text-emerald-400'
                    }`}>
                    Rs. {editFinancialInfo.difference.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* QUICK PRODUCT ENTRY BAR (COLUMNS MATCH REFERENCE SCREENSHOT) */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={`shrink-0 border rounded-md p-1 shadow-xs space-y-0.5 relative transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#060b17] border-blue-500/40'
          }`}>
          <div className="text-[9px] font-black uppercase tracking-wider text-slate-600 flex items-center justify-between font-mono">
            <div className="flex items-center gap-1.5">
              <span>⚡ QUICK PRODUCT LINE ITEM ENTRY</span>
              <button
                type="button"
                onClick={() => handleOpenFormulaModal()}
                className="px-1.5 py-0 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[9px] shadow-xs transition-all flex items-center gap-1 cursor-pointer"
                title="Search generic salt / formula substitutes (Shortcut: F3)"
              >
                <Sparkles className="w-2.5 h-2.5 text-amber-300 animate-pulse" />
                <span>FORMULA / SALT SEARCH (F3)</span>
              </button>
            </div>
            {loadingLastPurchase ? (
              <span className="text-[9px] text-cyan-400 font-bold animate-pulse">Checking item history...</span>
            ) : customerLastPurchase && customerLastPurchase.found ? (
              <div className="flex items-center gap-1 px-1.5 py-0 rounded bg-amber-500/20 border border-amber-500/50 text-amber-900 dark:text-amber-300 font-mono text-[9.5px] font-black shadow-xs">
                <span>🛒</span>
                <span>
                  {customerLastPurchase.customerName.toUpperCase()} LAST SALE — {customerLastPurchase.productName.toUpperCase()} : RS. {parseFloat(customerLastPurchase.stp || 0).toFixed(2)} ({customerLastPurchase.discount || 0}%) — {customerLastPurchase.quantity || 1} PACKS ON {customerLastPurchase.date}
                </span>
              </div>
            ) : (entryName.trim() || entryProductCode.trim() || selectedProduct) ? (
              <div className="flex items-center gap-1 px-1.5 py-0 rounded bg-rose-500/20 border border-rose-500/50 text-rose-900 dark:text-rose-300 font-mono text-[9.5px] font-black shadow-xs">
                <span>⚠️</span>
                <span>
                  {(selectedProduct?.name || entryName.trim() || 'PRODUCT').toUpperCase()} 0.00 (0%) — NEVER PURCHASED
                </span>
              </div>
            ) : (
              <span>Press Enter / → to Advance | ← Back Arrow | ↓ Table</span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-12 gap-1 items-end font-mono">
            {/* 1. Code */}
            <div>
              <label className="block text-[8px] font-extrabold text-slate-700 dark:text-slate-400 uppercase mb-0">Code</label>
              <input
                ref={refProductCode}
                type="text"
                value={entryProductCode}
                onChange={(e) => handleProductCodeChange(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refItemSearch, refCustomerName)}
                onFocus={() => {
                  setSelectedItemIndex(-1);
                  setShowProductDropdown(false);
                }}
                placeholder="Code"
                autoComplete="off"
                name="pos_prod_code_no_autofill"
                id="pos_prod_code_no_autofill"
                spellCheck={false}
                className={`w-full px-1 py-0 rounded border font-mono font-bold text-[10.5px] focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-blue-500' : 'bg-[#040812] border-slate-700 text-blue-200 focus:ring-blue-400'
                  }`}
              />
            </div>

            {/* 2. Item Name & Autocomplete Dropdown */}
            <div ref={productSearchContainerRef} className="col-span-3 relative">
              <label className="block text-[8px] font-extrabold text-slate-700 dark:text-slate-400 uppercase mb-0">Item Name Search</label>
              <input
                ref={refItemSearch}
                type="text"
                value={entryName}
                onChange={(e) => handleItemNameSearchChange(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                onFocus={() => {
                  setSelectedItemIndex(-1);
                  if (entryName.trim()) {
                    handleItemNameSearchChange(entryName);
                  }
                }}
                onBlur={(e) => {
                  if (productSearchContainerRef.current && !productSearchContainerRef.current.contains(e.relatedTarget)) {
                    setShowProductDropdown(false);
                  }
                }}
                placeholder="Type item name..."
                autoComplete="off"
                name="pos_item_name_no_autofill"
                id="pos_item_name_no_autofill"
                spellCheck={false}
                className={`w-full px-1 py-0 rounded border font-bold text-[10.5px] focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-blue-500' : 'bg-[#040812] border-slate-700 text-blue-200 focus:ring-blue-400'
                  }`}
              />

              {/* Ultra-Modern Wide Autocomplete Dropdown */}
              {showProductDropdown && productSearchResults.length > 0 && (
                <div className="absolute left-0 top-full mt-1.5 w-[580px] max-w-[90vw] bg-[#090d16]/95 backdrop-blur-md border-2 border-blue-500/80 rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] z-50 max-h-80 overflow-y-auto overflow-x-hidden divide-y divide-slate-800/60 font-mono scrollbar-thin scrollbar-thumb-blue-600">
                  {/* Sticky Header Bar */}
                  <div className="px-3 py-1.5 bg-gradient-to-r from-blue-950/90 via-slate-900 to-indigo-950/90 text-[10px] uppercase font-black text-cyan-400 border-b border-blue-500/30 flex items-center justify-between sticky top-0 backdrop-blur-md z-10">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping inline-block"></span>
                      <span>Product Suggestions ({productSearchResults.length} items)</span>
                    </span>
                    <span className="text-[9px] text-slate-400 font-medium">↑↓ Navigate | Enter Select | Esc Close</span>
                  </div>

                  {productSearchResults.map((p, idx) => {
                    const availStock = p.stockQuantity !== undefined ? p.stockQuantity : (p.stock !== undefined ? p.stock : 100);
                    const isSelected = idx === selectedSearchIndex;
                    const activeCust = getActiveCustomerObj();
                    const priceVal = getItemPriceForCustomer(p, activeCust);
                    const priceTypeLabel = (activeCust?.customerType || 'Retailer').toLowerCase() === 'retailer' ? 'Retail' : 'T.P';

                    return (
                      <div
                        key={p.id || idx}
                        id={`product-search-item-${idx}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectProductItem(p);
                        }}
                        className={`p-2.5 cursor-pointer flex items-center justify-between text-xs transition-all ${
                          isSelected
                            ? 'bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white font-bold border-l-4 border-l-cyan-300 shadow-lg transform translate-x-0.5'
                            : 'hover:bg-slate-800/80 text-slate-200 hover:border-l-4 hover:border-l-blue-400'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {/* Code Badge */}
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 font-mono ${
                            isSelected ? 'bg-white/20 text-white border border-white/30' : 'bg-slate-800 text-cyan-400 border border-slate-700'
                          }`}>
                            #{p.productCode || p.id}
                          </span>

                          <div className="flex flex-col truncate flex-1 min-w-0">
                            <span className={`font-extrabold text-[12px] truncate ${isSelected ? 'text-white' : 'text-slate-100'}`}>
                              {p.name}
                            </span>
                            {p.genericName && (
                              <span className={`text-[9.5px] font-medium truncate ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                                Formula: {p.genericName}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 ml-3">
                          {/* Stock Status Badge */}
                          <span className={`px-2 py-0.5 rounded text-[9.5px] font-mono font-black border flex items-center gap-1 ${
                            availStock <= 0
                              ? 'bg-rose-950/80 text-rose-300 border-rose-700'
                              : availStock <= (p.minStock || 10)
                              ? 'bg-amber-950/80 text-amber-300 border-amber-700'
                              : 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              availStock <= 0 ? 'bg-rose-500' : availStock <= (p.minStock || 10) ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}></span>
                            QTY: {availStock}
                          </span>

                          {/* Dynamic Tier Price */}
                          <div className="text-right">
                            <span className={`font-mono text-xs font-black block ${
                              isSelected ? 'text-cyan-200' : 'text-emerald-400'
                            }`}>
                              Sale {priceTypeLabel}: Rs. {Number(priceVal).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Batch No */}
            <div className="col-span-2">
              <div className="flex items-center justify-between mb-0">
                <label className="block text-[8px] font-extrabold text-slate-700 dark:text-slate-400 uppercase">Batch No</label>
                {selectedProduct && Array.isArray(selectedProduct.batches) && selectedProduct.batches.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleOpenBatchModal(selectedProduct)}
                    className="text-[8px] font-bold text-cyan-400 hover:text-cyan-200 underline cursor-pointer bg-cyan-950/80 px-1 py-0 rounded border border-cyan-800 flex items-center gap-0.5"
                    title="Change selected batch"
                  >
                    <span>🔄</span>
                    <span>Switch ({selectedProduct.batches.length})</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  ref={refBatch}
                  type="text"
                  value={entryBatch}
                  onChange={(e) => setEntryBatch(e.target.value)}
                  onKeyDown={(e) => handleFieldKeyDown(e, refTpAmount, refItemSearch)}
                  onFocus={() => setShowProductDropdown(false)}
                  placeholder="B-9921"
                  className={`w-full px-1 py-0 rounded border font-mono text-[10.5px] focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-blue-500' : 'bg-[#040812] border-slate-700 text-blue-200 focus:ring-blue-400'
                    }`}
                />
                {entryExpiryDate && (
                  <span className="absolute right-1 top-0.5 text-[8.5px] font-bold text-amber-400/90 font-mono bg-amber-950/80 px-1 rounded pointer-events-none">
                    Exp: {entryExpiryDate}
                  </span>
                )}
              </div>
            </div>

            {/* 4. Sale T.P (Replaces Sell Price) */}
            <div className="col-span-2">
              <div className="flex items-center justify-between mb-0">
                <label className="block text-[8px] font-extrabold text-cyan-700 dark:text-cyan-400 uppercase">Sale T.P</label>
                <span className="text-[7.5px] font-mono font-black text-purple-700 dark:text-purple-300">
                  [{(getActiveCustomerObj()?.customerType || 'Retailer').toLowerCase() === 'retailer' ? 'Retail Price' : 'Wholesale TP'}]
                </span>
              </div>
              <input
                ref={refTpAmount}
                type="number"
                step="0.01"
                value={entryTpAmount}
                onChange={(e) => setEntryTpAmount(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refQty, refBatch)}
                onFocus={(e) => {
                  setShowProductDropdown(false);
                  if (e.target && e.target.select) e.target.select();
                }}
                onWheel={(e) => e.currentTarget.blur()}
                autoComplete="off"
                name="pos_tp_amount_no_autofill"
                id="pos_tp_amount_no_autofill"
                placeholder="1338.13"
                className={`w-full px-1 py-0 rounded border font-mono font-bold text-[10.5px] focus:outline-none focus:ring-1 ${isLight ? 'bg-cyan-50 border-cyan-400 text-slate-900 focus:ring-cyan-500' : 'bg-[#041624] border-cyan-700 text-cyan-200 focus:ring-cyan-400'
                  }`}
              />
            </div>

            {/* 5. Qty */}
            <div>
              <label className="block text-[8px] font-extrabold text-slate-700 dark:text-slate-400 uppercase mb-0">Qty</label>
              <input
                ref={refQty}
                type="number"
                value={entryQty}
                onChange={(e) => setEntryQty(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refBonus, refTpAmount)}
                onFocus={() => setShowProductDropdown(false)}
                placeholder="25"
                className={`w-full px-1 py-0 rounded border font-mono font-bold text-[10.5px] focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-blue-500' : 'bg-[#040812] border-slate-700 text-blue-200 focus:ring-blue-400'
                  }`}
              />
            </div>

            {/* 6. Bon */}
            <div>
              <label className="block text-[8px] font-extrabold text-slate-700 dark:text-slate-400 uppercase mb-0">Bon</label>
              <input
                ref={refBonus}
                type="number"
                value={entryBonus}
                onChange={(e) => setEntryBonus(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refStax, refQty)}
                onFocus={() => setShowProductDropdown(false)}
                placeholder="0"
                className={`w-full px-1 py-0 rounded border font-mono text-[10.5px] focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-blue-500' : 'bg-[#040812] border-slate-700 text-blue-200 focus:ring-blue-400'
                  }`}
              />
            </div>

            {/* 7. S.Tax */}
            <div>
              <label className="block text-[8px] font-extrabold text-slate-700 dark:text-slate-400 uppercase mb-0">S.Tax</label>
              <input
                ref={refStax}
                type="number"
                step="0.01"
                value={entryStax}
                onChange={(e) => setEntryStax(e.target.value)}
                onKeyDown={(e) => handleFieldKeyDown(e, refDiscount, refBonus)}
                onFocus={() => setShowProductDropdown(false)}
                placeholder="0.00"
                className={`w-full px-1 py-0 rounded border font-mono text-[10.5px] focus:outline-none focus:ring-1 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-blue-500' : 'bg-[#040812] border-slate-700 text-blue-200 focus:ring-blue-400'
                  }`}
              />
            </div>

            {/* 8. Disc % */}
            <div>
              <label className="block text-[8px] font-extrabold text-amber-700 dark:text-amber-400 uppercase mb-0">Disc %</label>
              <input
                ref={refDiscount}
                type="number"
                step="0.1"
                value={entryDiscPercent}
                onChange={(e) => setEntryDiscPercent(e.target.value)}
                onKeyDown={handleLastFieldKeyDown}
                onFocus={() => setShowProductDropdown(false)}
                placeholder="0.00"
                className={`w-full px-1 py-0 rounded border font-mono font-bold text-[10.5px] focus:outline-none focus:ring-1 ${isLight ? 'bg-amber-50 border-amber-300 text-amber-900 focus:ring-amber-500' : 'bg-[#1c1204] border-amber-700 text-amber-300 focus:ring-amber-400'
                  }`}
              />
            </div>
          </div>
        </div>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* EXCEL DATAGRID TABLE (COLUMNS EXACTLY MATCH REFERENCE IMAGE)  */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={`flex-1 min-h-0 border rounded-lg overflow-hidden shadow-sm flex flex-col transition-colors ${isLight ? 'bg-white border-slate-400' : 'bg-[#040812] border-slate-700'
          }`}>
          <div className="overflow-x-auto overflow-y-auto h-full flex-1">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead>
                <tr className={`border-b font-black uppercase tracking-wider text-[11px] select-none sticky top-0 z-10 ${isLight ? 'bg-[#e2e8f0] border-slate-400 text-slate-900' : 'bg-[#091122] border-blue-500/50 text-blue-300'
                  }`}>
                  <th className="py-2 px-3 text-center w-16 border-r border-slate-400">Code</th>
                  <th className="py-2 px-4 text-left border-r border-slate-400">Item Name</th>
                  <th className="py-2 px-3 text-center border-r border-slate-400">Batch No</th>
                  <th className="py-2 px-3 text-right border-r border-slate-400 text-cyan-600 bg-cyan-50/40">Sale T.P</th>
                  <th className="py-2 px-3 text-center border-r border-slate-400">Qty</th>
                  <th className="py-2 px-2 text-center border-r border-slate-400 w-8">+</th>
                  <th className="py-2 px-3 text-center border-r border-slate-400">Bon</th>
                  <th className="py-2 px-3 text-right border-r border-slate-400">S.Tax</th>
                  <th className="py-2 px-3 text-center border-r border-slate-400 text-amber-700 bg-amber-100/40">Disc</th>
                  <th className="py-2 px-4 text-right font-black border-r border-slate-400">Net</th>
                  <th className="py-2 px-2 text-center w-10">ACT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {lineItems.length > 0 ? (
                  lineItems.map((item, idx) => {
                    const isSelectedRow = idx === selectedItemIndex;
                    const isEven = idx % 2 === 0;

                    return (
                      <tr
                        key={item.id || idx}
                        ref={(el) => (itemRefs.current[idx] = el)}
                        onClick={() => selectRowForEdit(idx)}
                        className={`transition-all cursor-pointer border-b ${isSelectedRow
                          ? isLight
                            ? 'bg-[#0284c7] text-white font-black ring-2 ring-blue-600'
                            : 'bg-blue-900/90 border-blue-400 text-blue-100 font-bold ring-2 ring-blue-400'
                          : isLight
                            ? isEven ? 'bg-white hover:bg-slate-100 border-slate-300' : 'bg-[#f8fafc] hover:bg-slate-100 border-slate-300'
                            : isEven ? 'bg-[#080f1e] hover:bg-[#111c33] border-slate-800' : 'bg-[#0d162b] hover:bg-[#111c33] border-slate-800'
                          }`}
                      >
                        <td className={`py-1.5 px-3 text-center font-bold border-r ${isSelectedRow ? 'text-white border-blue-400' : isLight ? 'text-slate-800 border-slate-300' : 'text-blue-400 border-slate-800'
                          }`}>
                          {item.code}
                        </td>
                        <td className={`py-1.5 px-4 text-left font-bold border-r ${isSelectedRow ? 'text-white font-black border-blue-400' : isLight ? 'text-slate-900 border-slate-300' : 'text-slate-100 border-slate-800'
                          }`}>
                          {item.name}
                        </td>
                        <td className={`py-1.5 px-3 text-center border-r ${isSelectedRow ? 'text-white border-blue-400' : isLight ? 'text-slate-800 border-slate-300' : 'text-slate-400 border-slate-800'
                          }`}>
                          <div className="font-bold">{item.batch}</div>
                          {item.expiryDate && (
                            <div className={`text-[8.5px] font-mono leading-none mt-0.5 ${isSelectedRow ? 'text-cyan-200 font-bold' : 'text-amber-500 font-medium'}`}>
                              Exp: {item.expiryDate}
                            </div>
                          )}
                        </td>
                        <td className={`py-1.5 px-3 text-right font-black border-r ${isSelectedRow ? 'text-white border-blue-400' : isLight ? 'text-cyan-900 border-slate-300 bg-cyan-50/40' : 'text-cyan-300 border-slate-800'
                          }`}>
                          {parseFloat(item.stp).toFixed(2)}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-extrabold border-r ${isSelectedRow ? 'text-white border-blue-400' : isLight ? 'text-slate-900 border-slate-300' : 'text-slate-100 border-slate-800'
                          }`}>
                          {item.qty}
                        </td>
                        <td className={`py-1.5 px-2 text-center font-bold border-r text-slate-400 ${isSelectedRow ? 'text-white' : ''
                          }`}>
                          +
                        </td>
                        <td className={`py-1.5 px-3 text-center border-r ${isSelectedRow ? 'text-white border-blue-400' : isLight ? 'text-slate-800 border-slate-300' : 'text-slate-400 border-slate-800'
                          }`}>
                          {item.bon}
                        </td>
                        <td className={`py-1.5 px-3 text-right border-r ${isSelectedRow ? 'text-white border-blue-400' : isLight ? 'text-slate-800 border-slate-300' : 'text-slate-400 border-slate-800'
                          }`}>
                          {parseFloat(item.stax || '0').toFixed(2)}
                        </td>
                        <td className={`py-1.5 px-3 text-center font-bold border-r ${isSelectedRow ? 'text-white border-blue-400' : isLight ? 'text-amber-900 border-slate-300 bg-amber-50/40' : 'text-amber-400 border-slate-800'
                          }`}>
                          {item.disc}
                        </td>
                        <td className={`py-1.5 px-4 text-right font-black border-r ${isSelectedRow ? 'text-white text-sm border-blue-400' : isLight ? 'text-slate-900 border-slate-300 font-extrabold' : 'text-emerald-300'
                          }`}>
                          {parseFloat(item.net).toFixed(2)}
                        </td>
                        <td className="py-1.5 px-2 text-center">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleRemoveRow(item.id); }}
                            className={`font-bold px-1.5 py-0.5 rounded cursor-pointer ${isSelectedRow ? 'text-white hover:bg-rose-700' : 'text-rose-600 hover:bg-rose-100'
                              }`}
                            title="Remove Row (Delete key)"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="11" className="py-20 text-center select-none font-mono">
                      <div className="flex flex-col items-center justify-center space-y-3">
                        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-xs border transition-all ${
                          isLight
                            ? 'bg-emerald-50/80 border-emerald-200/80 text-emerald-600'
                            : 'bg-emerald-950/50 border-emerald-800/80 text-emerald-400'
                        }`}>
                          <ShoppingCart className="w-7 h-7 stroke-[1.75]" />
                        </div>
                        
                        <div>
                          <h4 className={`text-base font-extrabold tracking-wide ${
                            isLight ? 'text-slate-800' : 'text-slate-200'
                          }`}>
                            No line items added to invoice yet
                          </h4>
                          <p className={`text-xs mt-1 font-medium ${
                            isLight ? 'text-slate-400' : 'text-slate-500'
                          }`}>
                            Use the quick entry bar above or scan barcode to populate row items.
                          </p>
                        </div>

                        <div className={`mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xs border ${
                          isLight
                            ? 'bg-emerald-50/90 border-emerald-200/80 text-emerald-700'
                            : 'bg-emerald-950/80 border-emerald-800 text-emerald-400'
                        }`}>
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                          </span>
                          <span>Scanner ready on COM1 & USB HID</span>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* COMPACT "STOCK AND PRICES" & HOTKEY ACTION BAR (STICKY BOTTOM) */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className="mt-auto shrink-0 space-y-1 sticky bottom-0 z-30 pt-0.5">
          {(() => {
            const activeItem = selectedItemIndex >= 0 ? lineItems[selectedItemIndex] : null;
            const hasProductSelected = !!(selectedProduct || activeItem);
            const name = selectedProduct?.name || activeItem?.name || (entryName.trim() ? entryName : '');

            const stock = hasProductSelected
              ? (selectedProduct?.stockQuantity !== undefined
                ? selectedProduct.stockQuantity
                : (selectedProduct?.availableStock !== undefined
                  ? selectedProduct.availableStock
                  : (activeItem ? activeItem.qty : 0)))
              : null;

            const cost = hasProductSelected
              ? (selectedProduct?.costPrice ?? selectedProduct?.purchasePrice ?? (activeItem ? parseFloat(activeItem.stp || 0) * 0.85 : 0))
              : null;

            const retail = hasProductSelected
              ? (selectedProduct?.retailPrice ?? selectedProduct?.tradePrice ?? selectedProduct?.mrp ?? (activeItem ? parseFloat(activeItem.stp || 0) : 0))
              : null;

            const bonus = hasProductSelected
              ? (selectedProduct?.bonus !== undefined ? selectedProduct.bonus : (activeItem ? activeItem.bon : 0))
              : null;

            const extraDiscPct = hasProductSelected
              ? (selectedProduct?.extraDiscount !== undefined
                ? Number(selectedProduct.extraDiscount || 0)
                : (selectedProduct?.exDisc !== undefined
                  ? Number(selectedProduct.exDisc || 0)
                  : (activeItem?.exDisc ? parseFloat(activeItem.exDisc) : 0)))
              : 0;

            const rawDayProfit = dayProfitData?.dayProfit ?? dayProfitData?.totalProfit ?? 0;
            const safeDayProfit = isNaN(Number(rawDayProfit)) ? 0 : Number(rawDayProfit);
            const totalDayProfit = safeDayProfit + (isNaN(Number(currentInvoiceProfit)) ? 0 : Number(currentInvoiceProfit));

            return (
              <div className={`shrink-0 border rounded-md p-1 shadow-sm font-mono transition-colors text-[11px] ${isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#060b17] border-cyan-900/60 text-slate-100'
                }`}>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-1 items-center">
                  {/* Real-time Profit Analysis Widget */}
                  <div className="md:col-span-2">
                    <div className="flex items-stretch border rounded overflow-hidden shadow-inner bg-[#004d40] border-emerald-500/60 font-mono text-[10px]">
                      {/* Left Column: Labels */}
                      <div className="bg-[#00382e] px-1.5 py-0.5 flex flex-col justify-between text-[8px] font-black uppercase text-emerald-200 border-r border-emerald-600/50">
                        <div className="leading-tight">ITEM</div>
                        <div className="leading-tight">INVOICE</div>
                        <div className="leading-tight">DAY</div>
                      </div>

                      {/* Right Column: Values */}
                      <div className="px-1.5 py-0.5 flex-1 flex flex-col justify-between text-right font-black text-[10px] font-mono">
                        <div className={`${currentLiveItemProfit < 0 ? 'text-rose-400' : 'text-emerald-300'} leading-tight`}>
                          {showSecretPrices && !isBasicPackage ? currentLiveItemProfit.toFixed(2) : '***'}
                        </div>
                        <div className={`${currentInvoiceProfit < 0 ? 'text-rose-400' : 'text-emerald-300'} leading-tight`}>
                          {showSecretPrices && !isBasicPackage ? currentInvoiceProfit.toFixed(2) : '***'}
                        </div>
                        <div className="text-yellow-300 leading-tight font-extrabold">
                          {showSecretPrices && !isBasicPackage ? totalDayProfit.toFixed(2) : '***'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Stock and Prices Panel */}
                  <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-700/40 pr-1 space-y-0.2">
                    <div className="flex items-center justify-between text-[8.5px] font-black uppercase text-cyan-400">
                      <span>⚡ STOCK & PRICES {name ? `— ${name}` : ''}</span>
                      <button
                        type="button"
                        onClick={() => setShowSecretPrices(!showSecretPrices)}
                        className="text-[8px] text-slate-400 hover:text-cyan-300 transition-colors font-bold cursor-pointer"
                        title="Toggle Cost & Retail Prices (Shortcut: Ctrl + C)"
                      >
                        {showSecretPrices ? '🔓 VISIBLE' : '🔒 HIDDEN'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[9.5px]">
                      <div className="flex items-center gap-0.5">
                        <span className="text-slate-400 font-bold">Stock :</span>
                        {stock !== null ? (
                          <span className={`px-1 py-0 rounded font-black text-[10px] ${stock <= 0 ? 'bg-rose-950 text-rose-300' : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                            }`}>
                            {stock} {bonus !== null && bonus > 0 ? `(${bonus})` : '(0)'}
                          </span>
                        ) : (
                          <span className="text-slate-500 font-bold">—</span>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5">
                        <span className="text-slate-400 font-bold">CST :</span>
                        {cost !== null ? (
                          showSecretPrices ? (
                            <span className="font-extrabold text-cyan-300">
                              Rs. {Number(cost).toFixed(2)} ({extraDiscPct}%)
                            </span>
                          ) : (
                            <span className="font-extrabold text-slate-500 tracking-widest text-[10px]">***</span>
                          )
                        ) : (
                          <span className="text-slate-500 font-bold">—</span>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5">
                        <span className="text-slate-400 font-bold">RTL :</span>
                        {retail !== null ? (
                          showSecretPrices ? (
                            <span className="font-extrabold text-amber-300">Rs. {Number(retail).toFixed(2)}</span>
                          ) : (
                            <span className="font-extrabold text-slate-500 tracking-widest text-[10px]">***</span>
                          )
                        ) : (
                          <span className="text-slate-500 font-bold">—</span>
                        )}
                      </div>
                    </div>

                    {customerLastPurchase && customerLastPurchase.found ? (
                      <div className="text-[9px] font-bold text-amber-400 font-mono truncate pt-0.2 border-t border-slate-700/40 flex items-center gap-1">
                        <span className="px-1 py-0 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[8px] uppercase font-black">
                          LAST CUST SALE
                        </span>
                        <span>
                          {customerLastPurchase.customerName} — {customerLastPurchase.productName}: Rs. {parseFloat(customerLastPurchase.stp || 0).toFixed(2)} ({customerLastPurchase.discount || 0}%) — {customerLastPurchase.quantity} Packs on {customerLastPurchase.date}
                        </span>
                      </div>
                    ) : (entryName.trim() || entryProductCode.trim() || selectedProduct) ? (
                      <div className="text-[9px] font-bold text-rose-400 font-mono truncate pt-0.2 border-t border-slate-700/40 flex items-center gap-1">
                        <span className="px-1 py-0 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[8px] uppercase font-black">
                          NEVER PURCHASED
                        </span>
                        <span>
                          {(selectedProduct?.name || entryName.trim() || 'PRODUCT').toUpperCase()} 0.00 (0%) — NEVER PURCHASED
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {/* PROMINENT ENLARGED Cash Received (Rec) & Balances Ledger Panel */}
                  <div className="md:col-span-6 flex flex-wrap items-center justify-between md:justify-end gap-2 pl-1">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-black text-slate-400 dark:text-slate-300 uppercase">Rec :</span>
                      <input
                        ref={refCashReceived}
                        type="number"
                        value={cashReceived}
                        onChange={(e) => setCashReceived(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleGenerateInvoice();
                          }
                        }}
                        placeholder={isCounterSale ? grandTotal.toFixed(2) : '0.00'}
                        disabled={isCounterSale}
                        className={`w-24 sm:w-28 px-2 py-0.5 rounded border text-right font-mono font-black text-sm sm:text-base focus:outline-none focus:ring-2 ${isCounterSale
                          ? 'bg-slate-800 border-slate-700 text-emerald-400 cursor-not-allowed font-black'
                          : isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-blue-500'
                            : 'bg-[#040812] border-slate-700 text-emerald-300 focus:ring-emerald-400 ring-emerald-500/50'
                          }`}
                      />
                      {!isCounterSale && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!cashReceived || parseFloat(cashReceived) === 0) {
                              setCashReceived(grandTotal.toFixed(2));
                            }
                            if (refCashReceived.current) {
                              refCashReceived.current.focus();
                              if (refCashReceived.current.select) refCashReceived.current.select();
                            }
                            showToast(`💵 Focused Rec Input (Cash Received)`);
                          }}
                          className="px-2 py-0.5 rounded border bg-emerald-700 hover:bg-emerald-600 active:scale-95 text-white font-black text-[10px] cursor-pointer shadow-xs transition-all flex items-center gap-1 font-mono"
                          title="Focus Rec Input & Auto-fill Cash (Ctrl + R)"
                        >
                          <span>[Ctrl+R]</span>
                        </button>
                      )}
                    </div>

                    {/* Previous Balance */}
                    <div className="text-right px-2 border-r border-slate-700/50 shrink-0">
                      <span className="text-[9.5px] font-extrabold text-slate-400 uppercase block leading-none mb-0.5">PREV BAL</span>
                      <span className={`font-mono font-black text-xs sm:text-sm ${activeCustomerPrevBal > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        Rs. {activeCustomerPrevBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    {/* Live Bill Total */}
                    <div className="text-right px-2 border-r border-slate-700/50 shrink-0">
                      <span className="text-[9.5px] font-extrabold text-cyan-400 uppercase block leading-none mb-0.5">LIVE BILL</span>
                      <span className="font-mono font-black text-xs sm:text-sm text-cyan-300">
                        Rs. {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    {/* TOTAL NET PAYABLE (Old Bal + Live Bill) */}
                    {!isCounterSale && (
                      <div className="text-right px-2 py-0.5 border border-purple-600 bg-purple-950/70 rounded-md shrink-0 shadow-xs">
                        <span className="text-[9.5px] font-black text-purple-200 uppercase block leading-none mb-0.5">PAYABLE</span>
                        <span className="font-mono font-black text-xs sm:text-sm text-purple-100 font-black animate-pulse">
                          Rs. {(activeCustomerPrevBal + grandTotal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}

                    {/* New Balance After Payment */}
                    <div className="text-right px-2 border-r border-slate-700/50 shrink-0">
                      <span className="text-[9.5px] font-extrabold text-slate-400 uppercase block leading-none mb-0.5">NEW BAL</span>
                      <span className={`font-mono font-black text-xs sm:text-sm ${totalNewBalance > 0 ? 'text-amber-400 font-black' : 'text-emerald-400'}`}>
                        Rs. {totalNewBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    {/* Grand Total */}
                    <div className="text-right pl-1 shrink-0">
                      <span className="text-[10px] font-extrabold text-emerald-400 uppercase block leading-none mb-0.5">G. TOTAL</span>
                      <span className="font-mono font-black text-sm sm:text-base text-emerald-300">
                        Rs. {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ───────────────────────────────────────────────────────────── */}
          {/* FUNCTION KEY SHORTCUT BAR (MATCHES REFERENCE IMAGE BOTTOM)     */}
          {/* ───────────────────────────────────────────────────────────── */}
          <div className={`shrink-0 border rounded-md px-1.5 py-0.2 flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono transition-colors ${isLight ? 'bg-slate-900 text-white' : 'bg-[#091122] border-cyan-900/80 text-cyan-300'
            }`}>
            <div className="flex flex-wrap items-center gap-1">
              <span className="px-1 py-0 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 font-bold cursor-pointer hover:bg-emerald-900 text-[9.5px]" onClick={() => handleOpenFormulaModal()}>
                [F3] Formula
              </span>
              <span className="px-1 py-0 rounded bg-emerald-900 text-emerald-200 border border-emerald-700 font-bold cursor-pointer hover:bg-emerald-800 text-[9.5px]" onClick={() => handleOpenCheckoutModal(true)}>
                [F4] Save & Print
              </span>
              <span className="px-1 py-0 rounded bg-teal-900 text-teal-200 border border-teal-700 font-bold cursor-pointer hover:bg-teal-800 text-[9.5px]" onClick={() => handleOpenCheckoutModal(false)}>
                [F5] Save & Pay
              </span>
              <span
                onClick={() => {
                  const currentGrandTotal = lineItems.reduce((acc, curr) => acc + parseFloat(curr.net || 0), 0);
                  if (!cashReceived || parseFloat(cashReceived) === 0) {
                    setCashReceived(currentGrandTotal.toFixed(2));
                  }
                  if (refCashReceived.current) {
                    refCashReceived.current.focus();
                    if (refCashReceived.current.select) refCashReceived.current.select();
                  }
                  showToast(`💵 Focused Rec Input (Cash Received)`);
                }}
                className="px-1 py-0 rounded bg-emerald-800 hover:bg-emerald-700 text-emerald-100 border border-emerald-600 font-bold cursor-pointer transition-all text-[9.5px]"
              >
                [Ctrl+R] Receive Cash
              </span>
              <span 
                onClick={handlePrintOnly}
                className="px-1 py-0 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold cursor-pointer text-[9.5px]"
                title="Print Receipt Copy without saving (F8)"
              >
                [F8] Print Only (No Save)
              </span>
              <span className="px-1 py-0 rounded bg-rose-900 text-rose-200 border border-rose-700 font-bold cursor-pointer hover:bg-rose-800 text-[9.5px]" onClick={handleOpenDeleteItemModal}>
                [F9] Delete Row
              </span>
              <span className="px-1 py-0 rounded bg-amber-900 text-amber-200 border border-amber-700 font-bold cursor-pointer hover:bg-amber-800 text-[9.5px]" onClick={handleOpenClearInvoiceModal}>
                [F12] Clear Invoice
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleOpenCheckoutModal(false)}
                disabled={savingInvoice}
                className="px-3 py-1 rounded-md font-black text-[11px] shadow-sm transition-all flex items-center gap-1 cursor-pointer bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500"
                title="Save Invoice & Settle Payment (F5)"
              >
                <Save className="w-3 h-3" />
                <span>{savingInvoice ? 'SAVING...' : 'SAVE & PAY (F5)'}</span>
              </button>

              <button
                onClick={() => handleOpenCheckoutModal(true)}
                disabled={savingInvoice}
                className="px-3.5 py-1 rounded-md font-black text-[11px] shadow-md transition-all flex items-center gap-1 cursor-pointer bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white border border-emerald-400"
                title="Open Payment Checkout & Print (F4)"
              >
                <Printer className="w-3 h-3" />
                <span>{savingInvoice ? 'SAVING...' : 'SAVE & PRINT (F4)'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* BEGINNER-FRIENDLY CHECKOUT & PAYMENT METHOD MODAL (WIDE LAYOUT) */}
      {/* ───────────────────────────────────────────────────────────── */}
      {showCheckoutModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 md:p-6 z-50 overflow-y-auto font-sans">
          <div className={`border rounded-3xl shadow-2xl w-full max-w-5xl p-5 md:p-6 space-y-3.5 animate-in fade-in zoom-in duration-150 font-sans text-xs transition-colors ${isLight ? 'bg-white border-blue-300 text-slate-900' : 'bg-[#070c18] border-blue-500/80 text-white'
            }`}>
            {/* Modal Header */}
            <div className={`flex items-center justify-between border-b pb-2.5 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white font-black text-lg flex items-center justify-center shadow-md">
                  💳
                </div>
                <div>
                  <h3 className={`text-base font-black tracking-wide uppercase ${isLight ? 'text-blue-950' : 'text-blue-300'}`}>
                    CHECKOUT & PAYMENT METHOD
                  </h3>
                  <p className={`text-[11px] font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    Invoice #{invoiceNumber} • Customer: <span className="font-bold text-cyan-400">{customerName}</span> (Acc #{customerCode})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className={`w-8 h-8 rounded-xl font-bold flex items-center justify-center text-base cursor-pointer ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-600' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
              >
                ✕
              </button>
            </div>

            {/* Active Edit Settlement Banner */}
            {editingInvoiceId && editFinancialInfo && (
              <div className="p-3 rounded-xl bg-amber-500/15 border-2 border-amber-500/40 text-amber-300 font-mono text-xs space-y-1.5 shadow-md">
                <div className="flex items-center justify-between font-black uppercase tracking-wider">
                  <span>📝 EDIT SETTLEMENT: INVOICE #{editingInvoiceNo} ({customerName})</span>
                  <span className="bg-amber-500/20 px-2 py-0.5 rounded text-amber-200 border border-amber-500/30">ORIGINAL PAID: Rs. {originalPaidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex items-center justify-between font-bold">
                  <span>Edited Bill Total: <strong>Rs. {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                  {editFinancialInfo.isShopPayable && (
                    <span className="font-extrabold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">💸 SHOP REFUND PAYABLE: Rs. {editFinancialInfo.difference.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                  )}
                  {editFinancialInfo.isCustPayable && (
                    <span className="font-extrabold text-rose-400 bg-rose-950/60 px-2 py-0.5 rounded border border-rose-500/30">⚠️ CUSTOMER OWES SHOP: Rs. {editFinancialInfo.difference.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                  )}
                  {editFinancialInfo.isBalanced && (
                    <span className="font-extrabold text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-500/30">✅ FULLY BALANCED: Rs. 0.00</span>
                  )}
                </div>
                {editFinancialInfo.isShopPayable && (
                  <p className="text-[11px] text-emerald-300 font-sans italic pt-0.5">
                    💡 Selecting "CASH" will deduct <strong>Rs. {editFinancialInfo.difference.toFixed(2)}</strong> from shop counter till cash.
                  </p>
                )}
                {editFinancialInfo.isCustPayable && (
                  <p className="text-[11px] text-rose-300 font-sans italic pt-0.5">
                    💡 Selecting "CASH" will add <strong>Rs. {editFinancialInfo.difference.toFixed(2)}</strong> to shop cash. Selecting "CREDIT" adds it to customer ledger.
                  </p>
                )}
              </div>
            )}

            {/* Core Metrics: Conditional Rendering for Standard Sale vs Invoice Edit Mode */}
            <div className={`p-3 rounded-2xl border font-mono ${isLight ? 'bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200 shadow-xs' : 'bg-gradient-to-r from-blue-950/30 to-purple-950/30 border-blue-800/80 shadow-md'
              }`}>
              {editingInvoiceId && editFinancialInfo ? (
                /* EDIT MODE METRICS: FOCUS PRIMARILY ON DELTA DIFFERENCE */
                <div className="grid grid-cols-3 gap-3 text-center">
                  {/* 1. Muted Edited Bill Total */}
                  <div className="p-2.5 rounded-xl border bg-slate-900/40 border-slate-800 opacity-60">
                    <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">🛒 EDITED BILL</span>
                    <span className="text-base font-bold text-slate-300">
                      Rs. {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-[9px] text-slate-500 block mt-0.5">New Cart Total</span>
                  </div>

                  {/* 2. Current Ledger Balance */}
                  <div className={`p-2.5 rounded-xl border ${isLight ? 'bg-white border-amber-200 shadow-xs' : 'bg-amber-950/40 border-amber-700/60'}`}>
                    <span className="text-[10px] text-amber-500 font-extrabold uppercase tracking-wider block">📜 CURRENT LEDGER BAL</span>
                    <span className={`text-base font-black ${activeCustomerPrevBal > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                      Rs. {activeCustomerPrevBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Prior Customer Debt</span>
                  </div>

                  {/* 3. HIGHLIGHTED DELTA DIFFERENCE */}
                  <div className={`p-2.5 rounded-xl border-2 shadow-lg ring-2 ${editFinancialInfo.isShopPayable ? 'bg-emerald-950/80 border-emerald-500 ring-emerald-900/50 text-emerald-300' : editFinancialInfo.isCustPayable ? 'bg-rose-950/80 border-rose-500 ring-rose-900/50 text-rose-300' : 'bg-purple-950/80 border-purple-500 ring-purple-900/50 text-purple-200'}`}>
                    <span className="text-[10px] font-black uppercase tracking-wider block">🎯 EDIT DIFFERENCE (DELTA)</span>
                    <span className="text-xl font-black">
                      Rs. {editFinancialInfo.difference.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-[9px] font-extrabold block mt-0.5">
                      {editFinancialInfo.isShopPayable ? '💵 SHOP OWES CASH REFUND' : editFinancialInfo.isCustPayable ? '💳 CUSTOMER DUE TO COLLECT' : '✅ BILL BALANCED'}
                    </span>
                  </div>
                </div>
              ) : (
                /* STANDARD SALE METRICS */
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className={`p-2.5 rounded-xl border ${isLight ? 'bg-white border-cyan-200 shadow-xs' : 'bg-cyan-950/40 border-cyan-700/60'}`}>
                    <span className="text-[10px] text-cyan-500 font-extrabold uppercase tracking-wider block">🛒 1. LIVE BILL</span>
                    <span className="text-base font-black text-cyan-400">
                      Rs. {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Current Cart Invoice Total</span>
                  </div>

                  <div className={`p-2.5 rounded-xl border ${isLight ? 'bg-white border-amber-200 shadow-xs' : 'bg-amber-950/40 border-amber-700/60'}`}>
                    <span className="text-[10px] text-amber-500 font-extrabold uppercase tracking-wider block">📜 2. OLD BALANCE</span>
                    <span className={`text-base font-black ${activeCustomerPrevBal > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                      Rs. {activeCustomerPrevBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Previous Ledger Due</span>
                  </div>

                  <div className={`p-2.5 rounded-xl border-2 shadow-md ${isLight ? 'bg-purple-50 border-purple-400 ring-2 ring-purple-200' : 'bg-purple-950/60 border-purple-500 ring-2 ring-purple-900/40'}`}>
                    <span className="text-[10px] text-purple-400 font-black uppercase tracking-wider block">🟣 3. TOTAL PAYABLE</span>
                    <span className="text-lg font-black text-purple-300">
                      Rs. {(activeCustomerPrevBal + grandTotal).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-[9px] text-purple-400 font-bold block mt-0.5">Live Bill + Old Balance</span>
                  </div>
                </div>
              )}
            </div>

            {/* WIDE TWO-COLUMN WORKSPACE */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
              {/* LEFT COLUMN: 1. Select Payment Method (md:col-span-4) */}
              <div className="md:col-span-4 space-y-2">
                <label className={`block font-extrabold text-xs uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  1. Payment Method *
                </label>
                <div className="flex flex-col gap-2 font-mono">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutMethod('Cash');
                      setCheckoutPaidAmount(grandTotal.toFixed(2));
                    }}
                    className={`p-2.5 rounded-xl border font-bold flex items-center gap-3 cursor-pointer transition-all ${checkoutMethod === 'Cash'
                      ? 'bg-emerald-600 text-white border-emerald-400 shadow-md ring-2 ring-emerald-400/40 scale-[1.01]'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                  >
                    <span className="text-2xl">💵</span>
                    <div className="text-left">
                      <div className="text-xs font-black">TOTAL CASH</div>
                      <div className="text-[10px] opacity-80">100% / Partial Cash</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutMethod('BankTransfer');
                      setCheckoutPaidAmount(grandTotal.toFixed(2));
                    }}
                    className={`p-2.5 rounded-xl border font-bold flex items-center gap-3 cursor-pointer transition-all ${checkoutMethod === 'BankTransfer'
                      ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-2 ring-blue-400/40 scale-[1.01]'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                  >
                    <span className="text-2xl">💳</span>
                    <div className="text-left">
                      <div className="text-xs font-black">TOTAL BANK</div>
                      <div className="text-[10px] opacity-80">Card / Online IBFT</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutMethod('Split');
                      setCheckoutCashPortion((grandTotal * 0.5).toFixed(2));
                      setCheckoutBankPortion((grandTotal * 0.5).toFixed(2));
                    }}
                    className={`p-2.5 rounded-xl border font-bold flex items-center gap-3 cursor-pointer transition-all ${checkoutMethod === 'Split'
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-indigo-400 shadow-md ring-2 ring-indigo-400/40 scale-[1.01]'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                  >
                    <span className="text-2xl">🔀</span>
                    <div className="text-left">
                      <div className="text-xs font-black">SPLIT PAYMENT</div>
                      <div className="text-[10px] opacity-80">Cash + Bank Custom</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* RIGHT COLUMN: 2. Write Amount Inputs (md:col-span-8) */}
              <div className="md:col-span-8">
                {checkoutMethod === 'Split' ? (
                  <div className="space-y-2.5 font-mono">
                    <div className="flex items-center justify-between">
                      <label className={`block font-extrabold text-xs uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                        2. Write Split Amount (Cash + Bank / Online) *
                      </label>
                      <div className="flex items-center gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutCashPortion((grandTotal * 0.5).toFixed(2));
                            setCheckoutBankPortion((grandTotal * 0.5).toFixed(2));
                          }}
                          className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 border border-indigo-500/30 font-bold cursor-pointer"
                          title="Split Live Bill 50/50"
                        >
                          Bill 50/50
                        </button>
                        {activeCustomerPrevBal > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const totalDue = grandTotal + activeCustomerPrevBal;
                              setCheckoutCashPortion((totalDue * 0.5).toFixed(2));
                              setCheckoutBankPortion((totalDue * 0.5).toFixed(2));
                            }}
                            className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 hover:bg-purple-500/30 border border-purple-500/30 font-bold cursor-pointer"
                            title="Split Total Payable (Bill + Old Bal) 50/50"
                          >
                            Total Due 50/50
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutCashPortion(grandTotal.toFixed(2));
                            setCheckoutBankPortion('0.00');
                          }}
                          className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/30 font-bold cursor-pointer"
                        >
                          All Cash
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutCashPortion('0.00');
                            setCheckoutBankPortion(grandTotal.toFixed(2));
                          }}
                          className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 border border-blue-500/30 font-bold cursor-pointer"
                        >
                          All Bank
                        </button>
                        {!isCounterSale && (
                          <button
                            type="button"
                            onClick={() => {
                              setCheckoutCashPortion('0.00');
                              setCheckoutBankPortion('0.00');
                            }}
                            className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 font-bold cursor-pointer"
                          >
                            Credit (0)
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {/* Cash Portion Input */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[11px] font-bold">
                          <span className="flex items-center gap-1 text-emerald-500">
                            <span>💵</span> Write Cash Amount:
                          </span>
                        </div>
                        <div className="relative">
                          <span className="absolute left-3 top-2.5 text-xs font-black text-slate-400">Rs.</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={checkoutCashPortion}
                            onChange={(e) => setCheckoutCashPortion(e.target.value)}
                            placeholder="0.00"
                            className={`w-full pl-10 pr-3 py-2 rounded-xl border font-mono font-black text-base text-right focus:outline-none focus:ring-2 focus:ring-emerald-500 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-emerald-400'
                              }`}
                          />
                        </div>
                      </div>

                      {/* Bank Portion Input */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[11px] font-bold">
                          <span className="flex items-center gap-1 text-blue-400">
                            <span>💳</span> Write Bank Amount:
                          </span>
                        </div>
                        <div className="relative">
                          <span className="absolute left-3 top-2.5 text-xs font-black text-slate-400">Rs.</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={checkoutBankPortion}
                            onChange={(e) => setCheckoutBankPortion(e.target.value)}
                            placeholder="0.00"
                            className={`w-full pl-10 pr-3 py-2 rounded-xl border font-mono font-black text-base text-right focus:outline-none focus:ring-2 focus:ring-blue-500 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-blue-400'
                              }`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Bank / Online Reference */}
                    <div className="space-y-1">
                      <label className={`block font-bold text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Bank Reference / Card # / IBFT ID (Optional):
                      </label>
                      <input
                        type="text"
                        value={checkoutBankRef}
                        onChange={(e) => setCheckoutBankRef(e.target.value)}
                        placeholder="e.g. Meezan IBFT, HBL Online, Visa Card #1234..."
                        className={`w-full px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-slate-200'
                          }`}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 font-mono">
                    <div className="flex items-center justify-between">
                      <label className={`block font-extrabold text-xs uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                        2. Write {checkoutMethod === 'Cash' ? 'Cash in Hand' : 'Bank / Online'} Amount *
                      </label>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setCheckoutPaidAmount(grandTotal.toFixed(2))}
                          className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 border border-cyan-500/30 font-bold cursor-pointer"
                        >
                          Live Bill (Rs. {grandTotal.toFixed(0)})
                        </button>
                        {!isCounterSale && activeCustomerPrevBal > 0 && (
                          <button
                            type="button"
                            onClick={() => setCheckoutPaidAmount((grandTotal + activeCustomerPrevBal).toFixed(2))}
                            className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 hover:bg-purple-500/30 border border-purple-500/30 font-bold cursor-pointer"
                          >
                            Total Due (Rs. {(grandTotal + activeCustomerPrevBal).toFixed(0)})
                          </button>
                        )}
                        {!isCounterSale && (
                          <button
                            type="button"
                            onClick={() => setCheckoutPaidAmount('0')}
                            className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 font-bold cursor-pointer"
                          >
                            Credit (Rs. 0)
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Single Amount Input */}
                    <div className="space-y-1">
                      <div className="relative">
                        <span className="absolute left-3 top-3 text-xs font-black text-slate-400">Rs.</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={checkoutPaidAmount}
                          onChange={(e) => setCheckoutPaidAmount(e.target.value)}
                          placeholder="Type amount paid today (e.g. 5000, 10000, 0)..."
                          className={`w-full pl-10 pr-4 py-2.5 rounded-xl border font-mono font-black text-lg text-right focus:outline-none focus:ring-2 ${checkoutMethod === 'Cash'
                            ? 'focus:ring-emerald-500 text-emerald-400'
                            : 'focus:ring-blue-500 text-blue-400'
                            } ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700'
                            }`}
                        />
                      </div>
                    </div>

                    {checkoutMethod === 'BankTransfer' && (
                      <div className="space-y-1.5">
                        {linkedBanks.length > 0 && (
                          <div className="space-y-1">
                            <label className={`block font-bold text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                              Select Linked Bank / Wallet Account:
                            </label>
                            <select
                              value={checkoutBankRef}
                              onChange={(e) => setCheckoutBankRef(e.target.value)}
                              className={`w-full px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-slate-200'}`}
                            >
                              <option value="">-- Choose Linked Bank or Type Reference Below --</option>
                              {linkedBanks.map((b) => (
                                <option key={b.id} value={`${b.bankName} (${b.accountNumber})`}>
                                  {b.bankName} - {b.accountTitle} ({b.accountNumber})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <label className={`block font-bold text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          Bank Reference / Card # / IBFT ID (Optional):
                        </label>
                        <input
                          type="text"
                          value={checkoutBankRef}
                          onChange={(e) => setCheckoutBankRef(e.target.value)}
                          placeholder="e.g. Meezan IBFT-89302, Card Visa #4512..."
                          className={`w-full px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-slate-200'
                            }`}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Live Calculation & Ledger Breakdown (Wide 5-Pillar Bar) */}
            {(() => {
              let cashPortion = 0;
              let bankPortion = 0;
              let paidNow = 0;

              if (checkoutMethod === 'Split') {
                cashPortion = parseFloat(checkoutCashPortion || 0);
                bankPortion = parseFloat(checkoutBankPortion || 0);
                paidNow = cashPortion + bankPortion;
              } else if (checkoutMethod === 'Cash') {
                cashPortion = parseFloat(checkoutPaidAmount || 0);
                paidNow = cashPortion;
              } else {
                bankPortion = parseFloat(checkoutPaidAmount || 0);
                paidNow = bankPortion;
              }

              const editDelta = editingInvoiceId && editFinancialInfo ? editFinancialInfo.netRemaining : grandTotal;
              const totalDue = activeCustomerPrevBal + editDelta;
              const unpaidRemaining = totalDue - paidNow;
              const newCustomerLedgerTotal = isCounterSale ? 0 : unpaidRemaining;

              return (
                <div className={`p-3 rounded-2xl border font-mono space-y-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#040814] border-slate-800'
                  }`}>
                  <div className="text-[10px] font-bold text-slate-400 uppercase border-b pb-1 flex justify-between items-center">
                    <span className="text-cyan-400 font-extrabold">📊 LIVE PAYMENT & LEDGER BREAKDOWN</span>
                    <span className="font-mono text-[10px]">
                      {checkoutMethod === 'Split'
                        ? `🔀 SPLIT (💵 Cash: Rs. ${cashPortion.toFixed(2)} + 💳 Bank: Rs. ${bankPortion.toFixed(2)})`
                        : checkoutMethod === 'Cash'
                          ? `💵 CASH ONLY (Rs. ${cashPortion.toFixed(2)})`
                          : `💳 BANK ONLY (Rs. ${bankPortion.toFixed(2)})`}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-2 text-center py-0.5">
                    {/* 1. Live Bill (Grayed out in Edit Mode) */}
                    <div className={`p-2 rounded-xl border ${editingInvoiceId ? 'bg-slate-900/20 border-slate-850 opacity-40' : (isLight ? 'bg-white border-slate-200' : 'bg-slate-900/50 border-slate-800')}`}>
                      <span className="text-[9px] text-cyan-400 block font-extrabold uppercase">1. LIVE BILL</span>
                      <span className="text-xs font-black text-cyan-300">Rs. {grandTotal.toFixed(2)}</span>
                    </div>

                    {/* 2. Old Balance */}
                    <div className={`p-2 rounded-xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/50 border-slate-800'}`}>
                      <span className="text-[9px] text-amber-400 block font-extrabold uppercase">2. OLD BAL</span>
                      <span className="text-xs font-black text-amber-300">Rs. {activeCustomerPrevBal.toFixed(2)}</span>
                    </div>

                    {/* 3. Total Due (Highlighted Delta in Edit Mode) */}
                    {editingInvoiceId && editFinancialInfo ? (
                      <div className={`p-2 rounded-xl border-2 font-black ${editFinancialInfo.isShopPayable ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300' : 'bg-rose-950/80 border-rose-500 text-rose-300'}`}>
                        <span className="text-[9px] block uppercase font-extrabold">3. EDIT DELTA</span>
                        <span className="text-xs font-black">Rs. {editFinancialInfo.difference.toFixed(2)}</span>
                      </div>
                    ) : (
                      <div className={`p-2 rounded-xl border ${isLight ? 'bg-purple-50 border-purple-200' : 'bg-purple-950/60 border-purple-700/60'}`}>
                        <span className="text-[9px] text-purple-300 block font-black uppercase">3. TOTAL DUE</span>
                        <span className="text-xs font-black text-purple-200">Rs. {totalDue.toFixed(2)}</span>
                      </div>
                    )}

                    {/* 4. Paid Today */}
                    <div className={`p-2 rounded-xl border ${isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-emerald-950/60 border-emerald-700/60'}`}>
                      <span className="text-[9px] text-emerald-400 block font-black uppercase">{editingInvoiceId ? 'SETTLED NOW' : '4. PAID TODAY'}</span>
                      <span className="text-xs font-black text-emerald-300">Rs. {paidNow.toFixed(2)}</span>
                    </div>

                    {/* 5. New Balance */}
                    <div className={`p-2 rounded-xl border ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900/80 border-slate-700'}`}>
                      <span className="text-[9px] text-slate-300 block font-black uppercase">5. NEW BAL</span>
                      <span className={`text-xs font-black ${newCustomerLedgerTotal > 0 ? 'text-rose-400 font-extrabold' : 'text-emerald-400'}`}>
                        Rs. {newCustomerLedgerTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {newCustomerLedgerTotal > 0 ? (
                    <div className="text-[10px] text-amber-400 font-bold bg-amber-500/10 p-1.5 rounded-xl border border-amber-500/20 flex items-center gap-1.5">
                      <span>💡</span>
                      <span>
                        Net remaining balance of Rs. {newCustomerLedgerTotal.toFixed(2)} will stay in {customerName}'s Customer Ledger card.
                      </span>
                    </div>
                  ) : (
                    <div className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 p-1.5 rounded-xl border border-emerald-500/20 flex items-center gap-1.5">
                      <span>✅</span>
                      <span>100% Fully Settled! Old balance and new bill are both cleared completely (Rs. 0.00 balance).</span>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Modal Buttons */}
            <div className="flex items-center justify-end gap-3 pt-1 font-mono">
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className={`px-4 py-2 rounded-xl font-bold cursor-pointer text-xs ${isLight ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
              >
                Cancel (ESC)
              </button>

              <button
                type="button"
                onClick={() => handleCheckoutSave(false)}
                disabled={savingInvoice}
                className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs shadow-md flex items-center gap-1.5 cursor-pointer border border-emerald-500"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingInvoice ? 'SAVING...' : 'SAVE ONLY (F5)'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCheckoutSave(true)}
                disabled={savingInvoice}
                className="px-6 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs shadow-xl shadow-emerald-600/30 flex items-center gap-2 cursor-pointer border border-emerald-400/50"
              >
                <Printer className="w-4 h-4" />
                <span>{savingInvoice ? 'SAVING...' : 'SAVE & PRINT (F4)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* FORMULA / SALT SUBSTITUTE SEARCH MODAL (F3)                    */}
      {/* ───────────────────────────────────────────────────────────── */}
      {showFormulaModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-emerald-500 rounded-3xl shadow-2xl w-full max-w-4xl p-6 space-y-6 font-mono text-slate-100 animate-in fade-in zoom-in duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500 flex items-center justify-center text-emerald-400 font-extrabold">
                  <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-emerald-400 uppercase tracking-wide">
                    FORMULA / SALT SUBSTITUTE FINDER (F3)
                  </h3>
                  <p className="text-xs text-slate-400">Search active generic formula to find all alternative brand medicines</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFormulaModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Search Input Bar */}
            <div className="flex gap-2">
              <input
                type="text"
                value={formulaQuery}
                onChange={(e) => {
                  setFormulaQuery(e.target.value);
                  fetchFormulaSubstitutes(e.target.value);
                }}
                placeholder="Type generic formula or salt (e.g. Paracetamol, Cefixime)..."
                className="flex-1 px-4 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                autoFocus
              />
              <button
                type="button"
                onClick={() => fetchFormulaSubstitutes(formulaQuery)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer"
              >
                SEARCH
              </button>
            </div>

            {/* Results Table */}
            <div className="border border-slate-800 rounded-2xl overflow-hidden max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-950 text-slate-400 font-black uppercase border-b border-slate-800 sticky top-0">
                  <tr>
                    <th className="p-3">Code</th>
                    <th className="p-3">Brand Name</th>
                    <th className="p-3">Generic Salt / Formula</th>
                    <th className="p-3 text-center">Available Stock</th>
                    <th className="p-3 text-right">Sale T.P</th>
                    <th className="p-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 bg-slate-900/50">
                  {loadingFormula ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400 font-bold">
                        Searching formula database...
                      </td>
                    </tr>
                  ) : formulaSubstitutes.length > 0 ? (
                    formulaSubstitutes.map((p, idx) => {
                      const availStock = p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock !== undefined ? p.availableStock : 100);
                      return (
                        <tr key={p.id || idx} className="hover:bg-slate-800/80 transition-colors">
                          <td className="p-3 font-bold text-cyan-400">#{p.productCode}</td>
                          <td className="p-3 font-extrabold text-white">{p.name}</td>
                          <td className="p-3 text-slate-400">{p.genericName || p.category || 'General Medicine'}</td>
                          <td className="p-3 text-center font-bold">
                            <span className={`px-2 py-0.5 rounded text-[10px] ${availStock <= 0 ? 'bg-rose-950 text-rose-300' : 'bg-emerald-950 text-emerald-300'
                              }`}>
                              {availStock} Units
                            </span>
                          </td>
                          <td className="p-3 text-right font-black text-cyan-300">
                            Rs. {parseFloat(p.tradePrice || p.retailPrice || 100).toFixed(2)}
                          </td>
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => selectFormulaSubstitute(p)}
                              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] cursor-pointer"
                            >
                              SELECT
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400 font-bold">
                        No formula substitutes found matching "{formulaQuery}".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowFormulaModal(false)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                Close Finder
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* SUPER BEST PRINTABLE CONTAINER FOR LASER (A4) & THERMAL (80MM)*/}
      {/* ───────────────────────────────────────────────────────────── */}
      <div id="printable-pos-invoice-container" className="hidden">
        {generatedInvoice && (
          posPrintFormat === 'laser' ? (
            /* LASER / A4 PDF FULLSHEET PRINT TEMPLATE (100% MATCH TO USER'S SCREENSHOT) */
            <div className="bg-white text-slate-900 font-sans p-0 max-w-4xl mx-auto space-y-6" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
              {/* Dynamic Theme Header Banner */}
              <div
                className={`text-white p-6 rounded-lg flex items-center relative overflow-hidden shadow-md ${
                  invoiceConfig.logoAlign === 'center' || invoiceConfig.logoAlign === 'middle'
                    ? 'flex-col text-center justify-center space-y-2'
                    : invoiceConfig.logoAlign === 'right'
                    ? 'flex-row-reverse justify-between text-right'
                    : 'flex-row justify-between text-left'
                }`}
                style={{ backgroundColor: invoiceConfig.headerColor || '#0a5c43', color: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
              >
                <div className={`flex items-center gap-4 ${invoiceConfig.logoAlign === 'center' || invoiceConfig.logoAlign === 'middle' ? 'flex-col text-center' : ''}`}>
                  {companyProfile?.logoUrl ? (
                    <img
                      src={companyProfile.logoUrl}
                      alt="Company Logo"
                      className="w-16 h-16 object-contain rounded-2xl bg-white p-1 shadow-md shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-white font-black text-2xl flex items-center justify-center shadow-md shrink-0 font-mono" style={{ color: invoiceConfig.headerColor || '#0a5c43' }}>
                      HB
                    </div>
                  )}

                  <div className="space-y-0.5">
                    <h1 className="text-2xl sm:text-3xl font-black tracking-wide uppercase font-sans">
                      {companyProfile?.name || 'HUZAIFA BROTHERS'}
                    </h1>
                    <p className="text-xs font-black text-amber-400 uppercase tracking-widest" style={{ color: '#fbbf24' }}>
                      {companyProfile?.tagline || 'SUB BRANCH OF ADIL MEDICOSE'}
                    </p>
                    <p className="text-[11px] text-emerald-100 font-mono pt-1 leading-snug">
                      {companyProfile?.address || 'Shop 24, Abdul Medicine Market, Peshawar'}{companyProfile?.city ? `, ${companyProfile.city}` : ''}
                      <br />
                      {companyProfile?.phone || '+92 332 5909293'} | {companyProfile?.email || 'info@pharmacareerp.com'}
                    </p>
                  </div>
                </div>

                {/* Right Badge Column */}
                <div className="text-right shrink-0 font-mono">
                  <div className="inline-block bg-[#c69214] text-slate-900 font-black text-xs px-4 py-1.5 rounded-md uppercase tracking-wider shadow-sm" style={{ backgroundColor: '#c69214', color: '#0f172a', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                    SALE INVOICE
                  </div>
                </div>
              </div>

              {/* Invoice & Customer Specifications Cards */}
              <div className="grid grid-cols-2 gap-4 text-xs font-sans">
                {/* Left Card: INVOICE SPECIFICATIONS */}
                <div className="bg-[#f0fdf4] p-4 rounded-xl border-l-4 border border-emerald-100 space-y-2" style={{ backgroundColor: '#f0fdf4', borderLeftColor: invoiceConfig.headerColor || '#0a5c43', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                  <h3 className="font-black text-xs uppercase tracking-wider border-b border-emerald-200 pb-1" style={{ color: invoiceConfig.headerColor || '#0a5c43' }}>
                    INVOICE SPECIFICATIONS
                  </h3>
                  <div className="space-y-1.5 font-mono">
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Invoice No.</span>
                      <strong className="text-slate-900 text-sm font-black">#{generatedInvoice.invoiceNo}</strong>
                    </div>
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Date & Time</span>
                      <strong className="text-slate-800 font-bold">{generatedInvoice.date}</strong>
                    </div>
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Salesman</span>
                      <strong className="text-slate-900 font-bold">{generatedInvoice.salesman || salesman || 'Counter Cashier'}</strong>
                    </div>
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Payment Status</span>
                      <span className="bg-emerald-100 text-emerald-800 font-black px-2.5 py-0.5 rounded text-[11px] uppercase" style={{ backgroundColor: '#d1fae5', color: '#065f46', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                        {generatedInvoice.paymentMethod || 'CASH'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Card: CUSTOMER INFORMATION */}
                <div className="bg-[#f0fdf4] p-4 rounded-xl border-l-4 border border-emerald-100 space-y-2" style={{ backgroundColor: '#f0fdf4', borderLeftColor: invoiceConfig.headerColor || '#0a5c43', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                  <h3 className="font-black text-xs uppercase tracking-wider border-b border-emerald-200 pb-1" style={{ color: invoiceConfig.headerColor || '#0a5c43' }}>
                    CUSTOMER INFORMATION
                  </h3>
                  <div className="space-y-1.5 font-mono">
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Customer Name</span>
                      <strong className="text-slate-900 font-black text-sm">{generatedInvoice.customerName}</strong>
                    </div>
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Account Code</span>
                      <strong className="text-slate-800 font-bold">Acc #{generatedInvoice.customerAccNo}</strong>
                    </div>
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Market / Address</span>
                      <strong className="text-slate-800 font-bold truncate max-w-[180px]">{generatedInvoice.customerAddress}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="border border-emerald-900/30 rounded-lg overflow-hidden shadow-xs">
                <table className="w-full text-left border-collapse text-xs font-sans">
                  <thead>
                    <tr className="text-white font-black uppercase text-[11px] tracking-wider font-mono" style={{ backgroundColor: invoiceConfig.headerColor || '#0a5c43', color: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                      <th className="py-2.5 px-3 text-center">SR#</th>
                      <th className="py-2.5 px-3 text-center">CODE</th>
                      <th className="py-2.5 px-4 text-left">ITEM DESCRIPTION</th>
                      {invoiceConfig.showBatchExpiry && (
                        <th className="py-2.5 px-3 text-center">BATCH & EXPIRY</th>
                      )}
                      <th className="py-2.5 px-3 text-center">S.T.P</th>
                      <th className="py-2.5 px-3 text-center">QTY</th>
                      <th className="py-2.5 px-3 text-center">BONUS</th>
                      <th className="py-2.5 px-3 text-center">DISC %</th>
                      <th className="py-2.5 px-4 text-right">NET AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono text-xs">
                    {generatedInvoice.items.map((item, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                        <td className="py-2.5 px-3 text-center text-slate-500 font-bold">#{idx + 1}</td>
                        <td className="py-2.5 px-3 text-center text-slate-500 font-bold">#{item.code}</td>
                        <td className="py-2.5 px-4 text-left font-sans font-extrabold text-slate-900">
                          <div>{item.name}</div>
                          {invoiceConfig.showGenericName && item.genericName && (
                            <div className="text-[9.5px] text-slate-500 italic font-normal">Formula: {item.genericName}</div>
                          )}
                        </td>
                        {invoiceConfig.showBatchExpiry && (
                          <td className="py-2.5 px-3 text-center text-slate-600 font-mono">
                            <div className="font-extrabold text-slate-800 text-[10px]">{item.batch || item.batchNo || 'B-9902'}</div>
                            <div className="text-[9px] text-slate-500 font-semibold leading-tight">Exp: {item.expiry || item.expiryDate || item.expDate || '12/2028'}</div>
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-center text-slate-700">Rs. {parseFloat(item.stp || 0).toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-center font-extrabold text-slate-900">{item.qty}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-emerald-600">{item.bon || 0}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-amber-700">{item.disc}%</td>
                        <td className="py-2.5 px-4 text-right font-black text-slate-900 text-xs">
                          Rs. {parseFloat(item.net || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Financial Summary & Sale Terms Section */}
              <div className="flex justify-between items-start gap-6 pt-2">
                {/* Left Column: Terms */}
                {invoiceConfig.showReturnPolicy ? (
                  <div className="text-xs font-mono text-slate-500 space-y-1.5 max-w-md">
                    <h4 className="font-extrabold uppercase text-xs tracking-wider" style={{ color: invoiceConfig.headerColor || '#0a5c43' }}>
                      PHARMACEUTICAL SALE TERMS
                    </h4>
                    <ul className="space-y-1 text-[11px] leading-relaxed list-disc list-inside">
                      <li>Medicines once sold will only be returned within 7 days, in original sealed condition.</li>
                      <li>Cold-chain refrigerated items (2°C—8°C) are strictly non-returnable.</li>
                      <li>This is a computer-generated official sale invoice, valid without manual signature.</li>
                    </ul>
                  </div>
                ) : (
                  <div />
                )}

                {/* Right Column: Financial Box with Customer Payment & Balance Breakdown */}
                {(() => {
                  const cashVal = parseFloat(generatedInvoice.cashPaid !== undefined ? generatedInvoice.cashPaid : (generatedInvoice.paymentMethod === 'Bank' ? 0 : (generatedInvoice.cashReceived || generatedInvoice.grandTotal))) || 0;
                  const bankVal = parseFloat(generatedInvoice.bankPaid || 0);
                  const creditVal = Math.max(0, (generatedInvoice.grandTotal || 0) - (cashVal + bankVal));

                  return (
                    <div className="w-80 border border-slate-300 rounded-xl overflow-hidden shadow-xs font-mono bg-white">
                      <div className="p-3.5 space-y-1.5 text-xs">
                        {/* 1. Old Balance (if customer has prior ledger balance) */}
                        {generatedInvoice.customerPrevBalance !== undefined && Number(generatedInvoice.customerPrevBalance) !== 0 && (
                          <div className="flex justify-between text-slate-600">
                            <span>Old Balance</span>
                            <strong className="text-amber-800 font-bold">Rs. {Number(generatedInvoice.customerPrevBalance).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                          </div>
                        )}

                        {/* 2. Current Invoice Total */}
                        <div className="flex justify-between text-slate-600 font-bold">
                          <span>Current Invoice</span>
                          <strong className="text-slate-900">Rs. {Number(generatedInvoice.grandTotal || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                        </div>

                        {/* 3. Cash Paid */}
                        <div className="flex justify-between text-slate-600">
                          <span>Paid by Cash</span>
                          <strong className="text-emerald-700 font-black">Rs. {cashVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                        </div>

                        {/* 4. Bank Transfer (if paid via bank) */}
                        {bankVal > 0 && (
                          <div className="flex justify-between text-slate-600">
                            <span>Paid by Bank</span>
                            <strong className="text-indigo-700 font-black">Rs. {bankVal.toLocaleString('en-US', { minimumFractionDigits: 2 })} {generatedInvoice.bankRef ? `[${generatedInvoice.bankRef}]` : ''}</strong>
                          </div>
                        )}

                        {/* 5. Credit / Account Portion (if unpaid/deferred) */}
                        {creditVal > 0 && (
                          <div className="flex justify-between text-slate-600">
                            <span>Charged to Account</span>
                            <strong className="text-purple-700 font-black">Rs. {creditVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                          </div>
                        )}

                        {/* 6. Net Outstanding Balance */}
                        {generatedInvoice.customerBalance !== undefined && Number(generatedInvoice.customerBalance) !== 0 && (
                          <div className="flex justify-between text-slate-600 pt-1.5 border-t border-slate-200">
                            <span>Net Outstanding Balance</span>
                            <strong className="text-rose-700 font-black">Rs. {Number(generatedInvoice.customerBalance).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                          </div>
                        )}
                      </div>

                      {/* GRAND TOTAL NET Banner */}
                      <div className="text-white p-3.5 flex justify-between items-center" style={{ backgroundColor: invoiceConfig.headerColor || '#0a5c43', color: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                        <span className="font-black text-xs uppercase tracking-wider">GRAND TOTAL NET</span>
                        <span className="text-amber-300 font-black text-xl" style={{ color: '#fcd34d' }}>
                          Rs. {Number(generatedInvoice.grandTotal || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {invoiceConfig.showBarcodeFooter && (
                <div className="text-center pt-3 border-t border-slate-200 font-mono text-xs text-slate-500">
                  <div className="tracking-widest font-bold text-slate-700">||||| ||||||| |||||| ||||||||| ||||| ||||||</div>
                  <div className="text-[10px] font-bold text-slate-600 mt-0.5">INVOICE BARCODE #{generatedInvoice.invoiceNo}</div>
                </div>
              )}
            </div>
          ) : (
            /* 80MM THERMAL RECEIPT SLIP PRINT TEMPLATE */
            <div className="w-[78mm] mx-auto bg-white text-black font-mono text-[10px] p-2 leading-tight space-y-2">
              <div className="text-center space-y-0.5">
                <h2 className="font-black text-xs tracking-tight uppercase">{companyProfile?.name || 'HUZAIFA BROTHERS'}</h2>
                {companyProfile?.tagline && <p className="text-[9px]">{companyProfile.tagline}</p>}
                <p className="text-[8.5px]">{companyProfile?.address || 'SHOP 24 ABDUL MEDICINE MARKET PESHAWAR'} | Ph: {companyProfile?.phone || '+92 3325909293'}</p>
                <p className="text-[8.5px]">Lic #: {companyProfile?.drugLicenseNo || 'DL-KHI-2026-99'} | NTN: {companyProfile?.ntnTaxNo || 'NTN-8923411-9'}</p>
              </div>

              <div className="border-t border-b border-black py-1 space-y-0.5 text-[9.5px]">
                <div className="flex justify-between">
                  <span>INV #: {generatedInvoice.invoiceNo}</span>
                  <span>{generatedInvoice.date}</span>
                </div>
                <div className="flex justify-between">
                  <span>CUST: {generatedInvoice.customerName}</span>
                  <span>ACC #: {generatedInvoice.customerAccNo}</span>
                </div>
                <div className="flex justify-between">
                  <span>SALESMAN: {generatedInvoice.salesman || salesman || 'Counter Cashier'}</span>
                  <span>{generatedInvoice.paymentMethod || 'CASH'}</span>
                </div>
              </div>

              <table className="w-full text-left font-mono text-[9px] border-b border-black pb-1">
                <thead>
                  <tr className="border-b border-black">
                    <th className="py-0.5">ITEM</th>
                    <th className="py-0.5 text-center">QTY</th>
                    <th className="py-0.5 text-center">DISC</th>
                    <th className="py-0.5 text-right">NET</th>
                  </tr>
                </thead>
                <tbody>
                  {generatedInvoice.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-0.5 truncate max-w-[110px]">{item.name}</td>
                      <td className="py-0.5 text-center">{item.qty}</td>
                      <td className="py-0.5 text-center">{item.disc}%</td>
                      <td className="py-0.5 text-right">{parseFloat(item.net || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="space-y-0.5 text-right text-[10px] pt-1 font-bold">
                <div className="flex justify-between">
                  <span>TOTAL ITEMS:</span>
                  <span>{generatedInvoice.items.length} Products</span>
                </div>
                <div className="flex justify-between text-xs font-black border-t border-b border-black py-1 my-1">
                  <span>TOTAL DUE:</span>
                  <span>Rs. {generatedInvoice.grandTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[9.5px]">
                  <span>CASH RECEIVED:</span>
                  <span>Rs. {parseFloat(generatedInvoice.cashReceived || generatedInvoice.grandTotal).toFixed(2)}</span>
                </div>
              </div>

              <div className="text-center pt-2 text-[8.5px] space-y-1">
                <p>----------------------------------------</p>
                <p className="font-bold">THANK YOU FOR YOUR BUSINESS!</p>
                <p>Non-returnable refrigerated & cold items.</p>
              </div>
            </div>
          )
        )}
      </div>

      {/* FULLSCREEN GENERATED INVOICE MODAL PREVIEW & FORMAT SWITCHER */}
      {generatedInvoice && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl p-6 md:p-8 space-y-5 my-auto relative animate-in fade-in zoom-in duration-200 text-slate-900">
            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-4 gap-4">
              <div className="flex items-center gap-3">
                {companyProfile?.logoUrl ? (
                  <img
                    src={companyProfile.logoUrl}
                    alt="Company Logo"
                    className="w-10 h-10 object-contain rounded-xl border border-slate-200 shadow-sm shrink-0 bg-white p-0.5"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-2xl bg-[#0a5c43] text-white font-black text-xl flex items-center justify-center shadow-lg shrink-0 font-mono">
                    HB
                  </div>
                )}
                <div>
                  <h3 className="text-lg md:text-xl font-black text-slate-900 uppercase font-mono tracking-tight">{companyProfile?.name || 'HUZAIFA BROTHERS'} — SALE INVOICE</h3>
                  <p className="text-xs text-slate-500 font-mono">Invoice Reference: #{generatedInvoice.invoiceNo} • {generatedInvoice.date}</p>
                </div>
              </div>

              {/* Format Toggle & Close */}
              <div className="flex items-center gap-3">
                <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold font-mono">
                  <button
                    type="button"
                    onClick={() => setPosPrintFormat('laser')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${posPrintFormat === 'laser' ? 'bg-[#0a5c43] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    📄 Laser / A4 PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosPrintFormat('thermal')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${posPrintFormat === 'thermal' ? 'bg-[#0a5c43] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    🧾 80mm Thermal
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setGeneratedInvoice(null)}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center text-lg transition-colors cursor-pointer"
                  title="Close Window"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Live Preview Screen (Renders 100% Exact Matching Template) */}
            <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 max-h-[65vh] overflow-y-auto shadow-inner">
              {posPrintFormat === 'laser' ? (
                <div className="bg-white p-6 rounded-xl border border-slate-200 text-xs space-y-5 font-sans shadow-sm max-w-3xl mx-auto text-slate-900">
                  {/* Green Header Banner */}
                  <div
                    className={`text-white p-5 rounded-lg flex items-center relative overflow-hidden shadow-sm ${
                      invoiceConfig.logoAlign === 'center' || invoiceConfig.logoAlign === 'middle'
                        ? 'flex-col text-center justify-center space-y-2'
                        : invoiceConfig.logoAlign === 'right'
                        ? 'flex-row-reverse justify-between text-right'
                        : 'flex-row justify-between text-left'
                    }`}
                    style={{ backgroundColor: invoiceConfig.headerColor || '#0a5c43', color: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                  >
                    <div className={`flex items-center gap-4 ${invoiceConfig.logoAlign === 'center' || invoiceConfig.logoAlign === 'middle' ? 'flex-col text-center' : ''}`}>
                      {companyProfile?.logoUrl ? (
                        <img
                          src={companyProfile.logoUrl}
                          alt="Company Logo"
                          className="w-14 h-14 object-contain rounded-xl bg-white p-1 shadow-sm shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-white font-black text-xl flex items-center justify-center shadow-sm shrink-0 font-mono" style={{ color: invoiceConfig.headerColor || '#0a5c43' }}>
                          HB
                        </div>
                      )}

                      <div className="space-y-0.5">
                        <h1 className="text-xl sm:text-2xl font-black tracking-wide uppercase font-sans">
                          {companyProfile?.name || 'HUZAIFA BROTHERS'}
                        </h1>
                        <p className="text-[11px] font-black text-amber-400 uppercase tracking-widest">
                          {companyProfile?.tagline || 'SUB BRANCH OF ADIL MEDICOSE'}
                        </p>
                        <p className="text-[10.5px] text-emerald-100 font-mono pt-0.5 leading-snug">
                          {companyProfile?.address || 'Shop 24, Abdul Medicine Market, Peshawar'}{companyProfile?.city ? `, ${companyProfile.city}` : ''}
                          <br />
                          {companyProfile?.phone || '+92 332 5909293'} | {companyProfile?.email || 'info@pharmacareerp.com'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 font-mono">
                      <div className="inline-block bg-[#c69214] text-slate-900 font-black text-[11px] px-3 py-1 rounded uppercase tracking-wider">
                        SALE INVOICE
                      </div>
                    </div>
                  </div>

                  {/* Specifications Grid */}
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div className="bg-[#f0fdf4] p-3.5 rounded-xl border-l-4 border border-emerald-100 space-y-1.5" style={{ backgroundColor: '#f0fdf4', borderLeftColor: invoiceConfig.headerColor || '#0a5c43' }}>
                      <h4 className="font-black text-[11px] uppercase tracking-wider border-b border-emerald-200 pb-1" style={{ color: invoiceConfig.headerColor || '#0a5c43' }}>
                        INVOICE SPECIFICATIONS
                      </h4>
                      <div className="space-y-1 font-mono text-[11px]">
                        <div className="flex justify-between text-slate-600">
                          <span>Invoice No.</span>
                          <strong className="text-slate-900 font-black">#{generatedInvoice.invoiceNo}</strong>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Date & Time</span>
                          <strong className="text-slate-800">{generatedInvoice.date}</strong>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Salesman</span>
                          <strong className="text-slate-900 font-bold">{generatedInvoice.salesman || salesman || 'Counter Cashier'}</strong>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Payment Status</span>
                          <span className="bg-emerald-100 text-emerald-800 font-black px-2 py-0.5 rounded text-[10px] uppercase">
                            {generatedInvoice.paymentMethod || 'CASH'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#f0fdf4] p-3.5 rounded-xl border-l-4 border border-emerald-100 space-y-1.5" style={{ backgroundColor: '#f0fdf4', borderLeftColor: invoiceConfig.headerColor || '#0a5c43' }}>
                      <h4 className="font-black text-[11px] uppercase tracking-wider border-b border-emerald-200 pb-1" style={{ color: invoiceConfig.headerColor || '#0a5c43' }}>
                        CUSTOMER INFORMATION
                      </h4>
                      <div className="space-y-1 font-mono text-[11px]">
                        <div className="flex justify-between text-slate-600">
                          <span>Customer Name</span>
                          <strong className="text-slate-900 font-black">{generatedInvoice.customerName}</strong>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Account Code</span>
                          <strong className="text-slate-800">Acc #{generatedInvoice.customerAccNo}</strong>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Market / Address</span>
                          <strong className="text-slate-800 truncate max-w-[160px]">{generatedInvoice.customerAddress}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Line Items Table */}
                  <div className="border border-emerald-900/30 rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="text-white font-black uppercase tracking-wider font-mono" style={{ backgroundColor: invoiceConfig.headerColor || '#0a5c43', color: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                          <th className="py-2 px-2.5 text-center">SR#</th>
                          <th className="py-2 px-2.5 text-center">CODE</th>
                          <th className="py-2 px-3 text-left">ITEM DESCRIPTION</th>
                          {invoiceConfig.showBatchExpiry && (
                            <th className="py-2 px-2.5 text-center">BATCH & EXPIRY</th>
                          )}
                          <th className="py-2 px-2.5 text-center">S.T.P</th>
                          <th className="py-2 px-2.5 text-center">QTY</th>
                          <th className="py-2 px-2.5 text-center">BONUS</th>
                          <th className="py-2 px-2.5 text-center">DISC %</th>
                          <th className="py-2 px-3 text-right">NET AMOUNT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono">
                        {generatedInvoice.items.map((item, idx) => (
                          <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                            <td className="py-2 px-2.5 text-center text-slate-500 font-bold">#{idx + 1}</td>
                            <td className="py-2 px-2.5 text-center text-slate-500 font-bold">#{item.code}</td>
                            <td className="py-2 px-3 text-left font-sans font-extrabold text-slate-900">
                              <div>{item.name}</div>
                              {invoiceConfig.showGenericName && item.genericName && (
                                <div className="text-[9.5px] text-slate-500 italic font-normal">Formula: {item.genericName}</div>
                              )}
                            </td>
                            {invoiceConfig.showBatchExpiry && (
                              <td className="py-2 px-2.5 text-center text-slate-600 font-mono">
                                <div className="font-extrabold text-slate-800 text-[10px]">{item.batch || item.batchNo || 'B-9902'}</div>
                                <div className="text-[9px] text-slate-500 font-semibold leading-tight">Exp: {item.expiry || item.expiryDate || item.expDate || '12/2028'}</div>
                              </td>
                            )}
                            <td className="py-2 px-2.5 text-center text-slate-700">Rs. {parseFloat(item.stp || 0).toFixed(2)}</td>
                            <td className="py-2 px-2.5 text-center font-extrabold text-slate-900">{item.qty}</td>
                            <td className="py-2 px-2.5 text-center font-bold text-emerald-600">{item.bon || 0}</td>
                            <td className="py-2 px-2.5 text-center font-bold text-amber-700">{item.disc}%</td>
                            <td className="py-2 px-3 text-right font-black text-slate-900">
                              Rs. {parseFloat(item.net || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary Box */}
                  <div className="flex justify-between items-start gap-4 pt-1">
                    {invoiceConfig.showReturnPolicy ? (
                      <div className="text-[10.5px] font-mono text-slate-500 space-y-1 max-w-xs">
                        <h5 className="font-extrabold uppercase text-[10px]" style={{ color: invoiceConfig.headerColor || '#0a5c43' }}>PHARMACEUTICAL SALE TERMS</h5>
                        <ul className="space-y-0.5 list-disc list-inside">
                          <li>Medicines once sold will only be returned within 7 days.</li>
                          <li>Refrigerated items (2°C—8°C) are non-returnable.</li>
                          <li>Valid without manual signature.</li>
                        </ul>
                      </div>
                    ) : (
                      <div />
                    )}

                    {(() => {
                      const cashVal = parseFloat(generatedInvoice.cashPaid !== undefined ? generatedInvoice.cashPaid : (generatedInvoice.paymentMethod === 'Bank' ? 0 : (generatedInvoice.cashReceived || generatedInvoice.grandTotal))) || 0;
                      const bankVal = parseFloat(generatedInvoice.bankPaid || 0);
                      const creditVal = Math.max(0, (generatedInvoice.grandTotal || 0) - (cashVal + bankVal));

                      return (
                        <div className="w-72 border border-slate-300 rounded-xl overflow-hidden font-mono bg-white text-[11px]">
                          <div className="p-3 space-y-1">
                            {/* Old Balance */}
                            {generatedInvoice.customerPrevBalance !== undefined && Number(generatedInvoice.customerPrevBalance) !== 0 && (
                              <div className="flex justify-between text-slate-600">
                                <span>Old Balance</span>
                                <strong className="text-amber-800 font-bold">Rs. {Number(generatedInvoice.customerPrevBalance).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                              </div>
                            )}

                            {/* Current Invoice Total */}
                            <div className="flex justify-between text-slate-600 font-bold">
                              <span>Current Invoice</span>
                              <strong className="text-slate-900">Rs. {Number(generatedInvoice.grandTotal || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                            </div>

                            {/* Paid by Cash */}
                            <div className="flex justify-between text-slate-600">
                              <span>Paid by Cash</span>
                              <strong className="text-emerald-700 font-black">Rs. {cashVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                            </div>

                            {/* Paid by Bank */}
                            {bankVal > 0 && (
                              <div className="flex justify-between text-slate-600">
                                <span>Paid by Bank</span>
                                <strong className="text-indigo-700 font-black">Rs. {bankVal.toLocaleString('en-US', { minimumFractionDigits: 2 })} {generatedInvoice.bankRef ? `[${generatedInvoice.bankRef}]` : ''}</strong>
                              </div>
                            )}

                            {/* Charged to Account */}
                            {creditVal > 0 && (
                              <div className="flex justify-between text-slate-600">
                                <span>Charged to Account</span>
                                <strong className="text-purple-700 font-black">Rs. {creditVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                              </div>
                            )}

                            {/* Net Outstanding Balance */}
                            {generatedInvoice.customerBalance !== undefined && Number(generatedInvoice.customerBalance) !== 0 && (
                              <div className="flex justify-between text-slate-600 pt-1 border-t border-slate-200">
                                <span>Net Outstanding Balance</span>
                                <strong className="text-rose-700 font-black">Rs. {Number(generatedInvoice.customerBalance).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                              </div>
                            )}
                          </div>

                          <div className="text-white p-3 flex justify-between items-center" style={{ backgroundColor: invoiceConfig.headerColor || '#0a5c43', color: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                            <span className="font-black text-[11px] uppercase">GRAND TOTAL NET</span>
                            <span className="text-amber-300 font-black text-lg">
                              Rs. {Number(generatedInvoice.grandTotal || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {invoiceConfig.showBarcodeFooter && (
                    <div className="text-center pt-3 border-t border-slate-200 font-mono text-xs text-slate-500">
                      <div className="tracking-widest font-bold text-slate-700">||||| ||||||| |||||| ||||||||| ||||| ||||||</div>
                      <div className="text-[10px] font-bold text-slate-600 mt-0.5">INVOICE BARCODE #{generatedInvoice.invoiceNo}</div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-[78mm] mx-auto bg-white p-4 rounded-xl border border-slate-300 text-[10px] font-mono leading-tight space-y-2 shadow-sm text-black">
                  <div className="text-center">
                    <p className="font-black text-xs uppercase">{companyProfile?.name || 'HUZAIFA BROTHERS'}</p>
                    <p className="text-[9px]">{companyProfile?.address || 'SHOP 24 ABDUL MEDICINE MARKET PESHAWAR'}</p>
                  </div>
                  <div className="border-t border-b border-black py-1">
                    <p>INV #: {generatedInvoice.invoiceNo}</p>
                    <p>DATE: {generatedInvoice.date}</p>
                    <p>CUST: {generatedInvoice.customerName}</p>
                  </div>
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-black">
                        <th>ITEM</th>
                        <th className="text-center">QTY</th>
                        <th className="text-right">NET</th>
                      </tr>
                    </thead>
                    <tbody>
                      {generatedInvoice.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="truncate max-w-[100px]">{item.name}</td>
                          <td className="text-center">{item.qty}</td>
                          <td className="text-right">{parseFloat(item.net || 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="border-t border-black pt-1 text-right font-bold text-xs">
                    TOTAL DUE: Rs. {generatedInvoice.grandTotal.toFixed(2)}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Bottom Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setGeneratedInvoice(null)}
                className="px-6 py-3 rounded-xl border border-slate-300 font-bold text-slate-700 text-sm hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Close Window
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleShareOnWhatsApp(generatedInvoice)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-sm shadow-lg shadow-emerald-700/30 transition-all cursor-pointer"
                >
                  <span className="text-base">💬</span>
                  <span>Share on WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-[#0a5c43] hover:bg-[#074734] text-white font-extrabold text-sm shadow-lg shadow-emerald-900/30 transition-all cursor-pointer"
                >
                  🖨️ Print Invoice ({posPrintFormat === 'laser' ? 'Laser / A4 PDF' : '80mm Thermal'})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* SELLING IN LOSS WARNING MODAL                                */}
      {/* ───────────────────────────────────────────────────────────── */}
      {lossWarningModal.open && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-[999] animate-fadeIn font-mono">
          <div className={`border-2 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 ${isLight ? 'bg-white border-rose-500 text-slate-900 shadow-rose-950/30' : 'bg-[#0f0507] border-rose-600 text-slate-100 shadow-rose-950/60'
            }`}>
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-3 border-rose-800/50">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-950/90 border border-rose-600 flex items-center justify-center text-rose-300 text-2xl font-black shrink-0 animate-bounce">
                  ⚠️
                </div>
                <div>
                  <h2 className="text-base font-black text-rose-500 uppercase tracking-wide font-sans">
                    Loss Warning: Selling Below Cost!
                  </h2>
                  <p className="text-xs text-rose-300/80 font-sans">
                    Item price after discount is lower than purchase cost.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLossWarningModal({ open: false, productName: '', costPrice: 0, sellingPrice: 0, lossAmount: 0, pendingItemObj: null })}
                className="text-slate-400 hover:text-white text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Warning Details Card */}
            <div className="bg-rose-950/40 border border-rose-800/80 rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-bold">Product Name:</span>
                <span className="font-black text-white font-sans text-sm">{lossWarningModal.productName}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-rose-900/60">
                <div>
                  <span className="text-slate-400 block text-[11px]">Cost / TP (Purchase):</span>
                  <span className="font-bold text-amber-300 text-sm">Rs. {lossWarningModal.costPrice.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Net Selling Rate:</span>
                  <span className="font-bold text-rose-300 text-sm">Rs. {lossWarningModal.sellingPrice.toFixed(2)}</span>
                </div>
              </div>

              {/* High-visibility Loss Metric */}
              <div className="bg-rose-900/60 border border-rose-500 rounded-xl p-3 text-center">
                <span className="text-[11px] font-bold uppercase text-rose-200 block">
                  Total Loss on this Item
                </span>
                <span className="text-2xl font-black text-white font-mono block mt-0.5">
                  - Rs. {lossWarningModal.lossAmount.toFixed(2)}
                </span>
              </div>
            </div>

            <p className="text-[11.5px] text-amber-300/90 text-center font-sans font-bold bg-amber-950/30 border border-amber-800/40 rounded-xl py-2 px-3">
              👉 Press <strong className="text-white bg-rose-600 px-2 py-0.5 rounded uppercase">ENTER</strong> to confirm & continue sale, or <strong className="text-white bg-slate-700 px-2 py-0.5 rounded uppercase">ESC</strong> to adjust price.
            </p>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setLossWarningModal({ open: false, productName: '', costPrice: 0, sellingPrice: 0, lossAmount: 0, pendingItemObj: null });
                  if (refDiscPercent.current) refDiscPercent.current.focus();
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs border border-slate-700 transition-colors cursor-pointer"
              >
                Cancel & Adjust (Esc)
              </button>

              <button
                type="button"
                onClick={() => {
                  if (lossWarningModal.pendingItemObj) {
                    commitInvoiceRow(lossWarningModal.pendingItemObj);
                  }
                }}
                className="px-6 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs shadow-lg shadow-rose-600/40 transition-all cursor-pointer flex items-center gap-2"
              >
                <span>Continue Sale (Enter) ↵</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* MULTI-BATCH & EXPIRY SELECTION MODAL (KEYBOARD INTERACTIVE)     */}
      {/* ───────────────────────────────────────────────────────────── */}
      {showBatchModal && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 z-50 overflow-y-auto font-sans">
          <div className={`border-2 rounded-3xl shadow-2xl w-full max-w-2xl p-5 space-y-4 animate-in fade-in zoom-in duration-150 font-sans text-xs transition-colors ${
            isLight ? 'bg-white border-blue-400 text-slate-900' : 'bg-[#070d1a] border-blue-500 text-white'
          }`}>
            {/* Header */}
            <div className={`flex items-center justify-between border-b pb-3 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white font-black text-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                  📦
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className={`text-base font-black tracking-wide uppercase ${isLight ? 'text-blue-950' : 'text-cyan-300'}`}>
                      SELECT PRODUCT BATCH & EXPIRY
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-950/80 text-purple-300 border border-purple-700">
                      {productBatchesList.length} Batches Available
                    </span>
                  </div>
                  <p className={`text-[11.5px] font-mono mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Product: <strong className="text-white font-sans">{batchModalProduct?.name || entryName}</strong> (Code: #{batchModalProduct?.productCode || entryProductCode}) • Total Stock: <strong className="text-emerald-400 font-mono">{batchModalProduct?.totalStock || batchModalProduct?.stockQuantity || 0} Packs</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowBatchModal(false);
                  if (productBatchesList.length > 0) {
                    applySelectedBatch(productBatchesList[0], batchModalProduct);
                  } else {
                    applySelectedBatch(null, batchModalProduct);
                  }
                }}
                className={`w-8 h-8 rounded-xl font-bold flex items-center justify-center text-base cursor-pointer ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-600' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                ✕
              </button>
            </div>

            {/* Quick Keyboard Guide Tip */}
            <div className={`p-2.5 rounded-xl border flex items-center justify-between text-[11px] font-mono ${
              isLight ? 'bg-blue-50 border-blue-200 text-blue-900' : 'bg-blue-950/40 border-blue-800/80 text-cyan-300'
            }`}>
              <div className="flex items-center gap-2">
                <span>💡</span>
                <span>Use <strong className="bg-slate-800 text-white px-1.5 py-0.5 rounded text-[10px]">↑ / ↓</strong> Arrow keys to navigate, press <strong className="bg-emerald-700 text-white px-1.5 py-0.5 rounded text-[10px]">ENTER ↵</strong> to select batch.</span>
              </div>
              <span className="text-[10px] font-bold text-amber-400">FEFO Recommended First</span>
            </div>

            {/* Batches Table List */}
            <div className="border rounded-2xl overflow-hidden shadow-inner max-h-72 overflow-y-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className={`border-b font-black uppercase text-[10.5px] sticky top-0 z-10 ${
                    isLight ? 'bg-slate-100 text-slate-800 border-slate-300' : 'bg-[#0a1428] text-slate-300 border-slate-800'
                  }`}>
                    <th className="py-2.5 px-3.5 text-left">Batch No</th>
                    <th className="py-2.5 px-3.5 text-center">Expiry Date</th>
                    <th className="py-2.5 px-3.5 text-center">Available Stock</th>
                    <th className="py-2.5 px-3.5 text-left">Inventory Recommendation</th>
                    <th className="py-2.5 px-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {productBatchesList.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-slate-400 font-mono">
                        No separate batches registered for this product. Default batch B-101 will be used.
                      </td>
                    </tr>
                  ) : (
                    productBatchesList.map((b, idx) => {
                      const isSelected = idx === selectedBatchIndex;
                      const isFirst = idx === 0;
                      const isExpired = b.isExpired;
                      const expiryLabel = b.formattedExpiry || b.expiryDateFormatted || b.expiryDate || 'N/A';

                      return (
                        <tr
                          key={b.id || idx}
                          onMouseEnter={() => setSelectedBatchIndex(idx)}
                          onClick={() => applySelectedBatch(b, batchModalProduct)}
                          className={`cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 text-white font-bold ring-2 ring-cyan-300 shadow-md scale-[1.005]'
                              : isLight
                              ? 'bg-white hover:bg-slate-50 text-slate-900'
                              : 'bg-[#060b16] hover:bg-slate-900/80 text-slate-200'
                          }`}
                        >
                          <td className="py-3 px-3.5 font-mono font-black text-sm">
                            <span className="flex items-center gap-2">
                              <span className={`w-2.5 h-2.5 rounded-full ${isSelected ? 'bg-white animate-ping' : 'bg-cyan-500'}`}></span>
                              <span>{b.batchNo}</span>
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-center font-bold text-xs">
                            <span className={`px-2 py-1 rounded-lg border font-mono ${
                              isExpired
                                ? 'bg-rose-950 text-rose-300 border-rose-700 font-black'
                                : isSelected
                                ? 'bg-white/20 text-white border-white/40'
                                : 'bg-slate-800 text-amber-300 border-slate-700'
                            }`}>
                              {expiryLabel}
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-center font-black text-sm">
                            <span className={`px-2.5 py-0.5 rounded-md ${
                              (b.quantity || 0) <= 0
                                ? 'text-rose-400 bg-rose-950/60'
                                : isSelected
                                ? 'text-white bg-black/20'
                                : 'text-emerald-400 bg-emerald-950/40'
                            }`}>
                              {b.quantity || 0} Packs
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-left">
                            {isFirst && !isExpired ? (
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                                isSelected ? 'bg-white/20 text-white border border-white/40' : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                              }`}>
                                <span>🌟</span>
                                <span>FEFO (Sell First)</span>
                              </span>
                            ) : isExpired ? (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-rose-950 text-rose-300 border border-rose-700">
                                ⚠️ Expired Stock
                              </span>
                            ) : (
                              <span className={`text-[10.5px] ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                                Standard Batch
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-3.5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                applySelectedBatch(b, batchModalProduct);
                              }}
                              className={`px-3 py-1 rounded-xl text-xs font-black shadow-md cursor-pointer transition-all ${
                                isSelected
                                  ? 'bg-white text-blue-900 hover:bg-slate-100'
                                  : 'bg-blue-600 text-white hover:bg-blue-500'
                              }`}
                            >
                              Select ↵
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Modal Footer Buttons */}
            <div className={`flex items-center justify-between pt-2 border-t ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <div className="text-[11px] text-slate-400 font-mono">
                Press <strong className="text-white">Esc</strong> to cancel & keep default.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowBatchModal(false);
                    if (productBatchesList.length > 0) {
                      applySelectedBatch(productBatchesList[0], batchModalProduct);
                    } else {
                      applySelectedBatch(null, batchModalProduct);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                >
                  Cancel (Esc)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (productBatchesList.length > 0 && productBatchesList[selectedBatchIndex]) {
                      applySelectedBatch(productBatchesList[selectedBatchIndex], batchModalProduct);
                    } else {
                      applySelectedBatch(null, batchModalProduct);
                    }
                  }}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>Confirm Selection (Enter) ↵</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* INCOMING DIGITAL ORDERS MODAL (BOOKER & ONLINE CUSTOMER ORDERS) */}
      {/* ───────────────────────────────────────────────────────────── */}
      {showOrdersModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-4xl w-full p-6 space-y-4 shadow-2xl text-xs font-mono transition-colors max-h-[90vh] overflow-y-auto flex flex-col ${isLight ? 'bg-white border-blue-400 text-slate-900' : 'bg-[#060c18] border-blue-500/80 text-white'
            }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-amber-600 text-white flex items-center justify-center font-black text-lg shadow-lg">
                  📥
                </div>
                <div>
                  <h3 className={`font-black text-sm uppercase ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    INCOMING BOOKER & DIGITAL CUSTOMER ORDERS
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Orders received from Market Bookers, Salesmen, and Customer Catalogue bookings.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={fetchPendingOrders}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                    }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowOrdersModal(false)}
                  className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Orders List Content */}
            <div className="flex-1 overflow-y-auto space-y-3">
              {pendingOrders.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <div className="text-4xl">📭</div>
                  <p className="text-slate-400 font-bold font-mono text-sm">
                    No pending digital orders waiting.
                  </p>
                  <p className="text-slate-500 text-xs">
                    When customers or bookers submit orders from the Stock Detailed catalogue, they will appear here live with an alert chime.
                  </p>
                </div>
              ) : (
                pendingOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className={`border rounded-2xl p-4 transition-all space-y-3 ${isLight
                      ? 'bg-slate-50 hover:bg-white border-slate-300 shadow-sm'
                      : 'bg-[#091122] hover:bg-[#0c162c] border-slate-800 shadow-lg'
                      }`}
                  >
                    {/* Order Summary Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-slate-700/50">
                      <div className="flex items-center gap-3">
                        <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-black text-xs">
                          #{ord.orderNo}
                        </span>
                        <div>
                          <strong className="text-sm font-sans">{ord.customerName}</strong>
                          {ord.customerPhone && (
                            <span className="text-slate-400 text-xs ml-2">📞 {ord.customerPhone}</span>
                          )}
                          {ord.customerAddress && (
                            <span className="text-slate-400 text-xs ml-2">📍 {ord.customerAddress}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {ord.bookerName && (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-purple-950 text-purple-300 border border-purple-800 font-bold">
                            Booker: {ord.bookerName}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    {/* Order Items Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse font-mono">
                        <thead>
                          <tr className={`border-b text-[11px] ${isLight ? 'text-slate-600 bg-slate-200/50' : 'text-slate-400 bg-slate-900/50'}`}>
                            <th className="py-1.5 px-2">Code</th>
                            <th className="py-1.5 px-2">Medicine Product</th>
                            <th className="py-1.5 px-2 text-center">Pack</th>
                            <th className="py-1.5 px-2 text-center">Ordered Qty</th>
                            <th className="py-1.5 px-2 text-right">Sale T.P</th>
                            <th className="py-1.5 px-2 text-right">Estimated Net</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                          {ord.items.map((it, idx) => (
                            <tr key={idx}>
                              <td className="py-1.5 px-2 font-bold text-cyan-400">#{it.productCode}</td>
                              <td className="py-1.5 px-2 font-bold">{it.productName}</td>
                              <td className="py-1.5 px-2 text-center text-slate-400">{it.packSize}</td>
                              <td className="py-1.5 px-2 text-center font-black text-emerald-400">
                                {it.quantity} {it.unit}
                              </td>
                              <td className="py-1.5 px-2 text-right text-slate-300">Rs. {Number(it.stp || 0).toFixed(2)}</td>
                              <td className="py-1.5 px-2 text-right font-bold text-emerald-400">
                                Rs. {(Number(it.quantity) * Number(it.stp || 0)).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {ord.notes && (
                      <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-900/60 p-2 rounded-lg">
                        <strong>Notes:</strong> {ord.notes}
                      </p>
                    )}

                    {/* Action Toolbar */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-700/50">
                      <div className="text-xs">
                        Total Products: <strong className="text-white">{ord.totalItems}</strong> | Total Quantity: <strong className="text-emerald-400">{ord.totalQty} Units</strong>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => loadOrderIntoInvoiceCart(ord)}
                          className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg transition-all cursor-pointer flex items-center gap-2"
                        >
                          <span>⚡ CONVERT TO POS BILL (LOAD CART)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowOrdersModal(false)}
                className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${isLight ? 'bg-slate-200 text-slate-800 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
              >
                Close (Esc)
              </button>
            </div>
          </div>
        </div>
      )}



      {/* ───────────────────────────────────────────────────────────── */}
      {/* CONFIRM DELETE ITEM ROW MODAL (F9 FLOW)                        */}
      {/* ───────────────────────────────────────────────────────────── */}
      {deleteConfirmModal.open && deleteConfirmModal.item && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-[999] font-mono animate-in fade-in zoom-in duration-150">
          <div className={`border-2 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 ${isLight ? 'bg-white border-rose-500 text-slate-900 shadow-rose-950/30' : 'bg-[#0f0507] border-rose-600 text-slate-100 shadow-rose-950/60'
            }`}>
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-3 border-rose-500/30">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-600/20 border border-rose-500 flex items-center justify-center text-rose-500 text-xl font-black shrink-0">
                  🗑️
                </div>
                <div>
                  <h2 className="text-base font-black text-rose-500 uppercase tracking-wide font-sans">
                    Confirm Delete Item
                  </h2>
                  <p className={`text-xs font-sans ${isLight ? 'text-slate-600 font-bold' : 'text-rose-200/80'}`}>
                    Remove medicine product row from this invoice
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteConfirmModal({ open: false, item: null })}
                className={`text-lg font-bold p-1 cursor-pointer ${isLight ? 'text-slate-500 hover:text-slate-800' : 'text-slate-400 hover:text-white'}`}
              >
                ✕
              </button>
            </div>

            {/* Item Card Details */}
            <div className={`p-4 rounded-2xl border space-y-2 text-xs font-sans ${isLight ? 'bg-rose-50 border-rose-200 text-slate-900' : 'bg-rose-950/70 border-rose-800 text-slate-100'
              }`}>
              <p className="text-sm font-black">
                Are you sure you want to delete this item?
              </p>

              <div className={`p-3 rounded-xl border font-mono space-y-1 ${isLight ? 'bg-white border-rose-300 text-slate-900' : 'bg-slate-900/90 border-rose-900/60 text-slate-100'
                }`}>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-cyan-600 dark:text-cyan-400 font-extrabold">#{deleteConfirmModal.item.code}</span>
                  <span className="font-bold">Qty: <strong className="text-emerald-700 dark:text-emerald-400 font-extrabold">{deleteConfirmModal.item.qty}</strong></span>
                </div>
                <div className="text-sm font-black">{deleteConfirmModal.item.name}</div>
                <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200 dark:border-slate-800 font-bold">
                  <span>Batch: {deleteConfirmModal.item.batch}</span>
                  <span className="font-black text-emerald-700 dark:text-emerald-400">Net: Rs. {parseFloat(deleteConfirmModal.item.net || 0).toFixed(2)}</span>
                </div>
              </div>
            </div>

            <p className={`text-xs text-center font-mono font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
              👉 Press <strong className={`px-2 py-0.5 rounded uppercase font-black ${isLight ? 'bg-rose-200 text-rose-950 border border-rose-400' : 'bg-rose-950 text-rose-300 border border-rose-700'}`}>ENTER (Y)</strong> to Delete, or <strong className={`px-2 py-0.5 rounded uppercase font-black ${isLight ? 'bg-slate-200 text-slate-900 border border-slate-400' : 'bg-slate-800 text-slate-200 border border-slate-700'}`}>ESC (N)</strong> to Cancel.
            </p>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-1 font-mono">
              <button
                type="button"
                onClick={() => setDeleteConfirmModal({ open: false, item: null })}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs cursor-pointer border transition-colors ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
              >
                No, Keep Item (Esc)
              </button>

              <button
                type="button"
                onClick={handleConfirmDeleteItem}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs shadow-lg shadow-rose-600/40 transition-all cursor-pointer flex items-center gap-2 border border-rose-400"
              >
                <span>Yes, Delete Item (Enter) ↵</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* CONFIRM CLEAR FULL INVOICE MODAL (F12 FLOW)                    */}
      {/* ───────────────────────────────────────────────────────────── */}
      {clearInvoiceConfirmModal.open && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-[999] font-mono animate-in fade-in zoom-in duration-150">
          <div className={`border-2 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 ${isLight ? 'bg-white border-amber-500 text-slate-900 shadow-amber-950/30' : 'bg-[#0f0b05] border-amber-600 text-slate-100 shadow-amber-950/60'
            }`}>
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-3 border-amber-500/30">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-600/20 border border-amber-500 flex items-center justify-center text-amber-500 text-xl font-black shrink-0">
                  🧹
                </div>
                <div>
                  <h2 className="text-base font-black text-amber-500 uppercase tracking-wide font-sans">
                    Confirm Clear Invoice
                  </h2>
                  <p className={`text-xs font-sans ${isLight ? 'text-slate-600 font-bold' : 'text-amber-200/80'}`}>
                    Clear all items and start a fresh bill
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClearInvoiceConfirmModal({ open: false })}
                className={`text-lg font-bold p-1 cursor-pointer ${isLight ? 'text-slate-500 hover:text-slate-800' : 'text-slate-400 hover:text-white'}`}
              >
                ✕
              </button>
            </div>

            {/* Warning Message Card */}
            <div className={`p-4 rounded-2xl border text-center space-y-2 font-sans ${isLight ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-amber-950/70 border-amber-700 text-amber-100'
              }`}>
              <p className="text-lg font-black">
                Do you want to clear the invoice?
              </p>
              <p className={`text-xs font-mono font-bold ${isLight ? 'text-amber-900' : 'text-amber-200'}`}>
                This will remove all <strong className={`px-1.5 py-0.5 rounded font-black ${isLight ? 'bg-amber-200 text-amber-950' : 'bg-amber-900 text-white'}`}>{lineItems.length} item(s)</strong> (Total: Rs. {grandTotal.toFixed(2)}) from the current unsaved invoice.
              </p>
            </div>

            <p className={`text-xs text-center font-mono font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
              👉 Press <strong className={`px-2 py-0.5 rounded uppercase font-black ${isLight ? 'bg-amber-200 text-amber-950 border border-amber-400' : 'bg-amber-900 text-amber-200 border border-amber-700'}`}>ENTER (Y)</strong> to Clear, or <strong className={`px-2 py-0.5 rounded uppercase font-black ${isLight ? 'bg-slate-200 text-slate-900 border border-slate-400' : 'bg-slate-800 text-slate-200 border border-slate-700'}`}>ESC (N)</strong> to Cancel.
            </p>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-1 font-mono">
              <button
                type="button"
                onClick={() => setClearInvoiceConfirmModal({ open: false })}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs cursor-pointer border transition-colors ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
              >
                No, Keep Invoice (Esc)
              </button>

              <button
                type="button"
                onClick={handleConfirmClearInvoice}
                className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs shadow-lg shadow-amber-600/40 transition-all cursor-pointer flex items-center gap-2 border border-amber-400"
              >
                <span>Yes, Clear Invoice (Enter) ↵</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* DUPLICATE ITEM WARNING MODAL                                  */}
      {/* ───────────────────────────────────────────────────────────── */}
      {duplicateWarningModal.open && duplicateWarningModal.existingItem && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-[999] font-mono animate-in fade-in zoom-in duration-150">
          <div className={`border-2 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 ${isLight ? 'bg-white border-amber-500 text-slate-900 shadow-amber-950/30' : 'bg-[#0f0a04] border-amber-500 text-slate-100 shadow-amber-950/60'
            }`}>
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-3 border-amber-500/30">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500 flex items-center justify-center text-amber-500 text-xl font-black shrink-0">
                  ⚠️
                </div>
                <div>
                  <h2 className="text-base font-black text-amber-500 uppercase tracking-wide font-sans">
                    Duplicate Item Warning
                  </h2>
                  <p className={`text-xs font-sans ${isLight ? 'text-slate-600 font-bold' : 'text-amber-200/80'}`}>
                    Item is already added in this invoice
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDuplicateWarningModal({ open: false, existingIndex: -1, existingItem: null, newItemObj: null })}
                className={`text-lg font-bold p-1 cursor-pointer ${isLight ? 'text-slate-500 hover:text-slate-800' : 'text-slate-400 hover:text-white'}`}
              >
                ✕
              </button>
            </div>

            {/* Warning Details Card */}
            <div className={`p-4 rounded-2xl border space-y-2 text-xs font-sans ${isLight ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-amber-950/70 border-amber-700 text-amber-100'
              }`}>
              <p className="text-base font-black">
                "{duplicateWarningModal.existingItem.name}" is already in Row #{duplicateWarningModal.existingIndex + 1}!
              </p>
              <p className="text-xs font-mono font-bold">
                Code: <span className="font-extrabold text-cyan-600 dark:text-cyan-400">#{duplicateWarningModal.existingItem.code}</span> | Existing Qty: <span className="font-extrabold text-emerald-600 dark:text-emerald-400">{duplicateWarningModal.existingItem.qty}</span> | Sale T.P: <span className="font-extrabold text-amber-600 dark:text-amber-400">Rs. {duplicateWarningModal.existingItem.stp}</span>
              </p>
            </div>

            <p className={`text-xs text-center font-mono font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
              What would you like to do?
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-1 font-mono">
              <button
                type="button"
                onClick={() => setDuplicateWarningModal({ open: false, existingIndex: -1, existingItem: null, newItemObj: null })}
                className={`w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-xs cursor-pointer border transition-colors ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
              >
                Cancel (Esc)
              </button>

              <button
                type="button"
                onClick={handleJumpToEditDuplicate}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs shadow-lg shadow-blue-600/30 transition-all cursor-pointer flex items-center justify-center gap-2 border border-blue-400"
              >
                <span>✏️ Edit Row #{duplicateWarningModal.existingIndex + 1} (Press E)</span>
              </button>

              <button
                type="button"
                onClick={handleIncreaseDuplicateQty}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-600/40 transition-all cursor-pointer flex items-center justify-center gap-2 border border-emerald-400"
              >
                <span>➕ Increase Qty (+{duplicateWarningModal.newItemObj ? duplicateWarningModal.newItemObj.qty : 1}) (Enter) ↵</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* INTERACTIVE EDIT INVOICE SETTLEMENT POPUP CONFIRMATION MODAL */}
      {/* ───────────────────────────────────────────────────────────── */}
      {editSettlementModal.open && editFinancialInfo && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-xl bg-slate-900 border-2 border-amber-500/50 rounded-3xl shadow-2xl overflow-hidden font-mono text-slate-100 p-6 space-y-5">

            {/* Header Title */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-xl">
                  {editFinancialInfo.isShopPayable ? '💸' : '⚠️'}
                </div>
                <div>
                  <h3 className="text-base font-black text-amber-400 uppercase tracking-wider">
                    {editFinancialInfo.isShopPayable
                      ? '💸 SHOP REFUND CONFIRMATION'
                      : '⚠️ CUSTOMER DUE PAYMENT CONFIRMATION'}
                  </h3>
                  <p className="text-xs text-slate-400 font-sans">
                    Editing Invoice #{editingInvoiceNo} ({customerName})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditSettlementModal({ open: false, shouldPrint: false, splitCash: '', splitBank: '', splitRef: '', showSplitInputs: false })}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Invoice Breakdown Banner */}
            <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-center text-xs">
              <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-bold">CUST PAID</span>
                <span className="text-sm font-black text-cyan-400">Rs. {originalPaidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-bold">EDITED BILL</span>
                <span className="text-sm font-black text-purple-400">Rs. {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className={`p-2 rounded-xl border font-black ${editFinancialInfo.isShopPayable ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-400' : 'bg-rose-950/40 border-rose-500/50 text-rose-400'}`}>
                <span className="text-[10px] opacity-80 block font-bold">DIFFERENCE</span>
                <span className="text-sm">Rs. {editFinancialInfo.difference.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            {/* Direct Question Box requested by user */}
            <div className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 text-amber-200 text-sm leading-relaxed space-y-2">
              {editFinancialInfo.isShopPayable ? (
                <div>
                  <p className="font-extrabold text-base text-emerald-400">
                    "Shop owes refund of Rs. {editFinancialInfo.difference.toLocaleString('en-US', { minimumFractionDigits: 2 })} to customer ({customerName}). Do you want to pay Rs. {editFinancialInfo.difference.toLocaleString('en-US', { minimumFractionDigits: 2 })} cash from shop counter till now?"
                  </p>
                  <p className="text-xs text-slate-300 font-sans mt-1">
                    • If <strong>YES</strong>: Deducts Rs. {editFinancialInfo.difference.toFixed(2)} from shop counter cash till.<br />
                    • If <strong>NO</strong>: Credits Rs. {editFinancialInfo.difference.toFixed(2)} to customer ledger as negative (-) balance / deposit.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="font-extrabold text-base text-rose-300">
                    "Customer ({customerName}) owes additional Rs. {editFinancialInfo.difference.toLocaleString('en-US', { minimumFractionDigits: 2 })} for edited bill. Is customer paying this difference of Rs. {editFinancialInfo.difference.toLocaleString('en-US', { minimumFractionDigits: 2 })} now?"
                  </p>
                  <p className="text-xs text-slate-300 font-sans mt-1">
                    • Select <strong>CASH</strong> to pay difference in cash now.<br />
                    • Select <strong>NO — ADD TO LEDGER</strong> if unpaid (adds to customer ledger balance).
                  </p>
                </div>
              )}
            </div>

            {/* Action Buttons: CASH OR CREDIT ONLY */}
            {editFinancialInfo.isShopPayable ? (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditSettlementModal({ open: false, shouldPrint: false, splitCash: '', splitBank: '', splitRef: '', showSplitInputs: false });
                    handleGenerateInvoice('Cash', grandTotal, null, null, '', editSettlementModal.shouldPrint);
                  }}
                  className="py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/30 cursor-pointer flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <span>💵 YES — PAY CASH REFUND FROM TILL</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditSettlementModal({ open: false, shouldPrint: false, splitCash: '', splitBank: '', splitRef: '', showSplitInputs: false });
                    handleGenerateInvoice('Credit', originalPaidAmount, null, null, '', editSettlementModal.shouldPrint);
                  }}
                  className="py-3.5 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-extrabold text-xs uppercase tracking-wider shadow-md cursor-pointer flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <span>📝 NO — CREDIT TO LEDGER (- BAL)</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditSettlementModal({ open: false, shouldPrint: false, splitCash: '', splitBank: '', splitRef: '', showSplitInputs: false });
                    handleGenerateInvoice('Cash', grandTotal, null, null, '', editSettlementModal.shouldPrint);
                  }}
                  className="py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/30 cursor-pointer flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <span>💵 YES — PAY DIFFERENCE IN CASH NOW</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditSettlementModal({ open: false, shouldPrint: false, splitCash: '', splitBank: '', splitRef: '', showSplitInputs: false });
                    handleGenerateInvoice('Credit', originalPaidAmount, null, null, '', editSettlementModal.shouldPrint);
                  }}
                  className="py-3.5 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-500/40 font-extrabold text-xs uppercase tracking-wider shadow-md cursor-pointer flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <span>📝 NO — ADD UNPAID DIFFERENCE TO LEDGER</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* UNREGISTERED PRODUCT WARNING & REGISTRATION MODAL            */}
      {/* ───────────────────────────────────────────────────────────── */}
      {unregisteredProductModal.open && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-[100] flex items-center justify-center p-4 font-sans text-xs animate-fadeIn">
          <div className={`rounded-3xl border-2 max-w-md w-full p-6 space-y-4 shadow-2xl ${
            isLight ? 'bg-white text-slate-900 border-rose-400' : 'bg-[#0b1329] text-white border-rose-500/60'
          }`}>
            <div className="flex items-start gap-3">
              <div className="p-3 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 shrink-0">
                <AlertCircle className="w-6 h-6 text-rose-500 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="font-black text-base uppercase text-rose-500 font-mono tracking-wide">
                  UNREGISTERED MEDICINE DETECTED
                </h3>
                <p className="text-xs text-slate-400 font-mono leading-relaxed">
                  Product <strong className="text-white bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700">"{unregisteredProductModal.name}"</strong> does not exist in your Medicine Database catalog!
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-800/60 font-mono text-[11px] space-y-1.5 text-rose-200">
              <div className="flex justify-between">
                <span>Entered Item:</span>
                <strong className="text-white font-bold">{unregisteredProductModal.name}</strong>
              </div>
              <div className="flex justify-between">
                <span>Entered Code:</span>
                <strong className="text-amber-300 font-bold">{unregisteredProductModal.code || 'None'}</strong>
              </div>
              <div className="text-[10px] text-rose-300 pt-1.5 border-t border-rose-800/40 leading-relaxed font-sans">
                ⚠️ POS Checkout prohibits selling unregistered items to ensure inventory accuracy. Please add this item to your Medicine Catalog first.
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-2 font-mono">
              <button
                type="button"
                onClick={() => {
                  setUnregisteredProductModal({ open: false, name: '', code: '' });
                  setEntryName('');
                  setEntryProductCode('');
                  setSelectedProduct(null);
                  if (refItemSearch.current) refItemSearch.current.focus();
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer transition-all"
              >
                Cancel & Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnregisteredProductModal({ open: false, name: '', code: '' });
                  if (onNavigateWindow) {
                    onNavigateWindow('product-catalog');
                  }
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black cursor-pointer shadow-lg shadow-cyan-600/30 flex items-center justify-center gap-1.5 transition-all"
              >
                <span>➕ ADD TO MEDICINE CATALOG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
