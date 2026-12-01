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


import React, { useState, useEffect, useMemo } from 'react';
import { TrendingUp, Receipt, RefreshCw, DollarSign, Calendar, Search, User, Package, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, BarChart3, Filter, ShieldCheck, ArrowUpRight, ArrowDownRight, Printer, CreditCard, Wallet, Percent, PieChart, Sparkles, Layers, SlidersHorizontal, X, RotateCcw, FileText, CheckCircle2 } from 'lucide-react';
import apiClient from '../services/apiClient';

// Helper function for safe number formatting to prevent undefined.toFixed() runtime crashes
const safeFixed = (val, digits = 2) => {
  const num = Number(val);
  if (isNaN(num) || num === undefined || num === null) {
    return (0).toFixed(digits);
  }
  return num.toFixed(digits);
};

// Interactive SVG Donut / Pie Chart Component
const DonutPieChart = ({ items, title, isLight }) => {
  const colors = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];
  const totalVal = items.reduce((sum, item) => sum + (item.revenue || 0), 0) || 1;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs font-mono ${
      isLight ? 'bg-white border-slate-300' : 'bg-[#080d1a] border-slate-800'
    }`}>
      <div className="flex items-center justify-between border-b pb-2 border-slate-200 dark:border-slate-800">
        <h4 className="text-xs font-black uppercase text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <PieChart className="w-4 h-4 text-indigo-500" />
          <span>{title}</span>
        </h4>
        <span className="text-[10px] bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-extrabold px-2 py-0.5 rounded-full border border-indigo-300 dark:border-indigo-800">
          Top 5 Share
        </span>
      </div>

      {items.length === 0 ? (
        <div className="py-8 text-center text-xs font-bold text-slate-500">No data available for pie chart.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center mt-3">
          {/* SVG Donut Chart */}
          <div className="relative flex items-center justify-center p-1">
            <svg width="130" height="130" viewBox="0 0 100 100" className="transform -rotate-90">
              <circle cx="50" cy="50" r={radius} fill="transparent" stroke={isLight ? '#e2e8f0' : '#1e293b'} strokeWidth="13" />
              {items.map((item, idx) => {
                const itemVal = item.revenue || 0;
                const strokeLength = (itemVal / totalVal) * circumference;
                const offset = cumulativeOffset;
                cumulativeOffset += strokeLength;
                const strokeColor = colors[idx % colors.length];

                return (
                  <circle
                    key={idx}
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    stroke={strokeColor}
                    strokeWidth="13"
                    strokeDasharray={`${strokeLength} ${circumference - strokeLength}`}
                    strokeDashoffset={-offset}
                    className="transition-all duration-300 hover:opacity-85 cursor-pointer"
                  >
                    <title>{`${item.name}: Rs. ${itemVal.toLocaleString()} (${item.top5SharePct}%)`}</title>
                  </circle>
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-[8px] font-black uppercase text-slate-400">Total Top 5</span>
              <span className="text-[11px] font-black font-mono text-slate-900 dark:text-white">
                Rs. {totalVal > 100000 ? `${(totalVal / 1000).toFixed(1)}k` : Math.round(totalVal).toLocaleString()}
              </span>
            </div>
          </div>

          {/* Color Legend List */}
          <div className="space-y-1.5 text-[10.5px]">
            {items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900/60 transition-colors">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: colors[idx % colors.length] }} />
                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[110px]" title={item.name}>
                    {item.name}
                  </span>
                </div>
                <div className="text-right shrink-0 font-mono">
                  <span className="font-black text-slate-900 dark:text-white text-[11px]">Rs. {Math.round(item.revenue || 0).toLocaleString()}</span>
                  <span className="text-[9px] text-indigo-600 dark:text-cyan-400 font-bold block">{item.top5SharePct}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default function SalesReportDashboard({ themeMode = 'light', isLight: propIsLight }) {
  const [localThemeMode] = useState(() => safeStorage.getItem('pos_theme') || 'light');
  const isLight = propIsLight !== undefined ? propIsLight : (themeMode === 'light' || localThemeMode === 'light');

  // Active Sub-Tab State: 'daily-sale' | 'profit-chart' | 'item-profit' | 'customer-profit'
  const [activeTab, setActiveTab] = useState('daily-sale');

  // Connectivity & Sync State
  const [isOnline, setIsOnline] = useState(true);
  const [lastSyncTime, setLastSyncTime] = useState(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  // Raw Database States
  const [invoices, setInvoices] = useState([]);
  const [productsList, setProductsList] = useState([]);
  const [expensesList, setExpensesList] = useState([]);
  const [hrPayrollsList, setHrPayrollsList] = useState([]);

  // Date & Filter States
  const getLocalDateIso = (dVal = new Date()) => {
    if (!dVal) return '';
    const d = dVal instanceof Date ? dVal : new Date(dVal);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Advanced Filter System States
  const [dateFilterPreset, setDateFilterPreset] = useState('today'); // 'today' | 'yesterday' | 'week' | 'month' | 'custom' | 'all'
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateIso(new Date()));
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('ALL'); // 'ALL' | 'Cash' | 'Bank' | 'Credit'
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'Active' | 'Returned'
  const [salesmanFilter, setSalesmanFilter] = useState('ALL');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [companyProfile, setCompanyProfile] = useState({
    name: 'HUZAIFA BROTHERS',
    tagline: 'Sub branch of Adil Medicose',
    address: 'SHOP 24 ABDUL MEDICINE MARKET PESHAWAR',
    phone: '+92 3325909293',
    ntnTaxNo: 'NTN-8923411-9',
    drugLicenseNo: 'DL-KHI-2026-99',
  });

  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  // Product-wise Profit/Loss Period Selector States
  const [itemPeriodType, setItemPeriodType] = useState('all_time'); // 'all_time' | 'financial_year' | 'yearly' | 'quarterly' | 'monthly' | 'weekly' | 'custom'
  const [itemPeriodOffset, setItemPeriodOffset] = useState(0);
  const [itemPeriodDropdownOpen, setItemPeriodDropdownOpen] = useState(false);
  const [itemCustomStartDate, setItemCustomStartDate] = useState(() => {
    const d = new Date();
    return getLocalDateIso(new Date(d.getFullYear(), d.getMonth(), 1));
  });
  const [itemCustomEndDate, setItemCustomEndDate] = useState(() => getLocalDateIso(new Date()));
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [selectedStockCategory, setSelectedStockCategory] = useState('ALL');
  const [expandedInvoiceId, setExpandedInvoiceId] = useState(null);

  // Customer-wise Profit Date Filtering States
  const [customerFilterType, setCustomerFilterType] = useState('ALL'); // 'ALL' | 'MONTH_WISE' | 'DATE_RANGE' | 'SINGLE_DATE' | 'PRESET'
  const [customerDatePreset, setCustomerDatePreset] = useState('all'); // 'all' | 'today' | 'yesterday' | 'week' | 'month' | 'last_month' | 'year'
  const [customerSingleDate, setCustomerSingleDate] = useState(() => getLocalDateIso(new Date()));
  const [customerStartDate, setCustomerStartDate] = useState(() => {
    const d = new Date();
    return getLocalDateIso(new Date(d.getFullYear(), d.getMonth(), 1));
  });
  const [customerEndDate, setCustomerEndDate] = useState(() => getLocalDateIso(new Date()));
  const [customerSelectedMonth, setCustomerSelectedMonth] = useState(() => new Date().getMonth());
  const [customerSelectedYear, setCustomerSelectedYear] = useState(() => new Date().getFullYear());

  const MONTHS_LIST = [
    { value: 0, label: 'January' },
    { value: 1, label: 'February' },
    { value: 2, label: 'March' },
    { value: 3, label: 'April' },
    { value: 4, label: 'May' },
    { value: 5, label: 'June' },
    { value: 6, label: 'July' },
    { value: 7, label: 'August' },
    { value: 8, label: 'September' },
    { value: 9, label: 'October' },
    { value: 10, label: 'November' },
    { value: 11, label: 'December' },
  ];

  const YEARS_LIST = [2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];

  // Helper for printing PDF reports via iframe
  const printViaIframe = (htmlContent) => {
    try {
      let iframe = document.getElementById('sales_pdf_print_iframe');
      if (iframe) iframe.remove();
      iframe = document.createElement('iframe');
      iframe.id = 'sales_pdf_print_iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0px';
      iframe.style.height = '0px';
      iframe.style.border = 'none';
      iframe.style.zIndex = '-9999';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow.document;
      doc.open();
      doc.write(htmlContent);
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } catch (e) {
          console.error('Iframe print focus error:', e);
        }
      }, 350);
    } catch (err) {
      console.error('Print via iframe failed:', err);
    }
  };

  // Edit & Delete Expense Voucher State
  const [editingExpense, setEditingExpense] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editPaymentMethod, setEditPaymentMethod] = useState('Cash');
  const [editDescription, setEditDescription] = useState('');

  const handleOpenEditExpense = (exp) => {
    setEditingExpense(exp);
    setEditTitle(exp.title || '');
    setEditAmount(String(exp.amount || ''));
    setEditPaymentMethod(exp.paymentMethod || 'Cash');
    setEditDescription(exp.description || '');
  };

  const handleSaveEditExpense = async (e) => {
    e.preventDefault();
    if (!editingExpense) return;
    const amt = parseFloat(editAmount);
    if (isNaN(amt) || amt <= 0) {
      alert('Please enter a valid amount.');
      return;
    }

    try {
      await apiClient.put(`/accounts/vouchers/${editingExpense.id}`, {
        partyName: editTitle,
        amount: amt,
        paymentMethod: editPaymentMethod,
        description: editDescription,
      });
      setEditingExpense(null);
      fetchDashboardData(true);
      window.dispatchEvent(new Event('customer_ledger_updated'));
    } catch (err) {
      console.error('Error updating expense:', err);
      alert('Failed to update expense voucher.');
    }
  };

  const handleDeleteExpense = async (exp) => {
    const confirmMsg = `Are you sure you want to delete expense voucher ${exp.voucherNo || ''} (${exp.title} - Rs. ${Number(exp.amount).toLocaleString()})?\n\nThis will update account balances and profit calculations immediately.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      await apiClient.delete(`/accounts/vouchers/${exp.id}`);
      fetchDashboardData(true);
      window.dispatchEvent(new Event('customer_ledger_updated'));
    } catch (err) {
      console.error('Error deleting expense:', err);
      alert('Failed to delete expense voucher.');
    }
  };

  // Fetch Dashboard Data from Backend PostgreSQL API
  const fetchDashboardData = async (showSpin = false) => {
    if (showSpin) setIsRefreshing(true);
    try {
      try {
        const health = await apiClient.get('/health');
        const isOk = health && (health.status === 'OK' || health.status === 'ok');
        setIsOnline(isOk);
      } catch {
        setIsOnline(true);
      }

      const [invoicesRes, productsRes, txRes, hrPayrollsRes, companyRes] = await Promise.all([
        apiClient.get('/invoices').catch(() => []),
        apiClient.get('/products').catch(() => []),
        apiClient.get('/accounts/transactions').catch(() => []),
        apiClient.get('/hr/payrolls').catch(() => []),
        apiClient.get('/company').catch(() => null),
      ]);

      if (Array.isArray(invoicesRes)) setInvoices(invoicesRes);
      if (Array.isArray(productsRes)) setProductsList(productsRes);
      if (companyRes && companyRes.name) setCompanyProfile(companyRes);

      if (Array.isArray(txRes)) {
        const expOnly = txRes
          .filter((tx) => {
            if (tx.transactionType !== 'Expense') return false;
            const vNo = (tx.voucherNo || '').toUpperCase();
            const desc = (tx.description || '').toLowerCase();
            const party = (tx.partyName || '').toLowerCase();
            const ref = (tx.referenceNo || '').toLowerCase();
            const isRefund =
              vNo.startsWith('REFUND') ||
              desc.includes('refund') ||
              party.includes('refund') ||
              desc.includes('sales return') ||
              ref.includes('refund') ||
              ref.includes('return inv');
            return !isRefund;
          })
          .map((tx) => ({
            id: tx.id,
            voucherNo: tx.voucherNo || `EXP-${tx.id}`,
            partyType: tx.partyType || '',
            title: tx.partyName || tx.description || 'General Expense',
            category: tx.referenceNo || tx.partyName || 'General Expense',
            amount: parseFloat(tx.amount) || 0,
            paymentMethod: tx.paymentMethod || 'Cash',
            date: tx.transactionDate || tx.createdAt,
            createdAt: tx.createdAt,
            description: tx.description || '',
          }));
        setExpensesList(expOnly);
      }

      if (Array.isArray(hrPayrollsRes)) setHrPayrollsList(hrPayrollsRes);

      setLastSyncTime(new Date());
    } catch (err) {
      console.warn('Failed to fetch real-time dashboard analytics:', err);
    } finally {
      setLoading(false);
      if (showSpin) setTimeout(() => setIsRefreshing(false), 400);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(() => fetchDashboardData(), 3000);
    const handleLedgerUpdate = () => fetchDashboardData();
    window.addEventListener('customer_ledger_updated', handleLedgerUpdate);
    return () => {
      clearInterval(interval);
      window.removeEventListener('customer_ledger_updated', handleLedgerUpdate);
    };
  }, []);


  // ─────────────────────────────────────────────────────────────
  // PROFIT & COST CALCULATION ENGINE
  // ─────────────────────────────────────────────────────────────
  const enrichedInvoices = useMemo(() => {
    return invoices.map((inv) => {
      const invRevenue = parseFloat(inv.totalAmount || inv.netAmount || 0) || 0;

      let totalInvCost = 0;
      const itemsList = Array.isArray(inv.items) ? inv.items : [];

      const enrichedItems = itemsList.map((item) => {
        const qty = parseInt(item.quantity !== undefined ? item.quantity : (item.qty !== undefined ? item.qty : 0), 10) || 0;
        const bonus = parseInt(item.bonus !== undefined ? item.bonus : (item.bon !== undefined ? item.bon : 0), 10) || 0;
        const totalUnits = qty + bonus;

        const unitPrice = parseFloat(item.unitPrice || item.stp || item.price || 0) || 0;
        const discPercent = parseFloat(item.discount || item.disc || 0) || 0;
        const staxPercent = parseFloat(item.tax || item.stax || 0) || 0;

        const gross = unitPrice * qty;
        const discAmt = gross * (discPercent / 100);
        const staxAmt = (gross - discAmt) * (staxPercent / 100);
        const itemRevenue = parseFloat(item.netAmount || item.net || (gross - discAmt + staxAmt)) || gross;

        // Resolve product cost price from item, product relation, or catalog
        const matchedProd = productsList.find(
          (p) =>
            String(p.id) === String(item.productId) ||
            (p.productCode && String(p.productCode) === String(item.code)) ||
            (p.name && item.name && p.name.toLowerCase() === item.name.toLowerCase())
        );

        const storedItemCost = (item.costPrice !== undefined && item.costPrice !== null && Number(item.costPrice) > 0) ? Number(item.costPrice) :
          (item.cost !== undefined && item.cost !== null && Number(item.cost) > 0) ? Number(item.cost) :
          (item.purchasePrice !== undefined && item.purchasePrice !== null && Number(item.purchasePrice) > 0) ? Number(item.purchasePrice) : null;

        const unitCost = storedItemCost !== null
          ? storedItemCost
          : (parseFloat(
              (item.product ? item.product.costPrice || item.product.purchasePrice || item.product.tradePrice : 0) ||
              (matchedProd ? matchedProd.costPrice || matchedProd.purchasePrice || matchedProd.tradePrice : 0) ||
              (unitPrice > 0 ? unitPrice * 0.85 : 0)
            ) || 0);

        const stpVal = unitPrice > 0 ? unitPrice : (matchedProd?.tradePrice || 0);

        let itemCostTotal = unitCost * (totalUnits > 0 ? totalUnits : 1);
        let effectiveUnitCost = unitCost;

        // Intelligent Bonus Scheme Cost Resolution:
        // If bonus items were given out, detect if unitCost is per-billed-pack vs already blended:
        if (bonus > 0 && qty > 0 && totalUnits > 0 && stpVal > 0) {
          const paidRatio = qty / totalUnits;
          if ((unitCost / stpVal) > (paidRatio * 1.15)) {
            // unitCost is per billed pack (e.g. Rs. 90 on a 100 STP item with 1+1). Total cost is unitCost * qty!
            itemCostTotal = unitCost * qty;
            effectiveUnitCost = unitCost * paidRatio;
          }
        }

        const itemProfit = itemRevenue - itemCostTotal;

        totalInvCost += itemCostTotal;

        return {
          id: item.id || Math.random(),
          code: item.code || (matchedProd ? matchedProd.productCode : 'N/A'),
          name: item.name || (item.product ? item.product.name : 'Pharmacy Product'),
          batch: item.batch || 'B-101',
          qty,
          bonus,
          totalUnits,
          unitPrice,
          unitCost: effectiveUnitCost,
          itemRevenue,
          itemCostTotal,
          itemTotalCost: itemCostTotal,
          itemProfit,
          marginPct: itemRevenue > 0 ? safeFixed((itemProfit / itemRevenue) * 100, 1) : '0.0',
        };
      });

      // Fallback cost if items missing
      if (itemsList.length === 0 && totalInvCost === 0) {
        totalInvCost = invRevenue * 0.85;
      }

      const invProfit = invRevenue - totalInvCost;
      const invMarginPct = invRevenue > 0 ? ((invProfit / invRevenue) * 100) : 0;

      const dateObj = new Date(inv.createdAt || inv.invoiceDate || Date.now());
      const dateIso = getLocalDateIso(dateObj);

      return {
        ...inv,
        invoiceNo: inv.invoiceNo || inv.id || 'INV-001',
        dateIso,
        dateObj,
        timeStr: dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        customerName: inv.customer ? inv.customer.name : (inv.customerName || 'Counter Sale'),
        paymentMethod: inv.paymentMethod || (inv.paymentType ? inv.paymentType : 'Cash'),
        totalAmount: invRevenue,
        totalCost: totalInvCost,
        profit: invProfit,
        marginPct: safeFixed(invMarginPct, 1),
        isReturned: Boolean(inv.isReturned || inv.status === 'Returned'),
        status: inv.status || (inv.isReturned ? 'Returned' : 'Active'),
        returnRefundMethod: inv.returnRefundMethod,
        returnDate: inv.returnDate,
        returnReason: inv.returnReason,
        enrichedItems,
      };
    });
  }, [invoices, productsList]);

  // ─────────────────────────────────────────────────────────────
  // TAB 1: ADVANCED MULTI-CRITERIA FILTERING & PROFIT ENGINE
  // ─────────────────────────────────────────────────────────────
  const availableSalesmen = useMemo(() => {
    const set = new Set();
    enrichedInvoices.forEach((inv) => {
      if (inv.salesman) set.add(inv.salesman);
    });
    return Array.from(set);
  }, [enrichedInvoices]);

  const dailyFilteredInvoices = useMemo(() => {
    const todayIso = getLocalDateIso(new Date());

    return enrichedInvoices.filter((inv) => {
      // 1. Date Filter preset
      if (dateFilterPreset === 'today') {
        if (inv.dateIso !== todayIso) return false;
      } else if (dateFilterPreset === 'yesterday') {
        const yest = new Date();
        yest.setDate(yest.getDate() - 1);
        const yestIso = getLocalDateIso(yest);
        if (inv.dateIso !== yestIso) return false;
      } else if (dateFilterPreset === 'week') {
        const now = new Date();
        const weekAgo = new Date();
        weekAgo.setDate(now.getDate() - 7);
        if (inv.dateObj < weekAgo) return false;
      } else if (dateFilterPreset === 'month') {
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        if (inv.dateObj < firstDay) return false;
      } else if (dateFilterPreset === 'custom') {
        if (startDate && inv.dateIso < startDate) return false;
        if (endDate && inv.dateIso > endDate) return false;
      } else if (dateFilterPreset === 'single' && selectedDate) {
        if (inv.dateIso !== selectedDate) return false;
      }

      // 2. Search query (Invoice #, Customer Name, Salesman)
      if (invoiceSearchQuery.trim()) {
        const q = invoiceSearchQuery.toLowerCase().trim();
        const invNo = String(inv.invoiceNo || '').toLowerCase();
        const custName = String(inv.customerName || '').toLowerCase();
        const salesman = String(inv.salesman || '').toLowerCase();
        if (!invNo.includes(q) && !custName.includes(q) && !salesman.includes(q)) {
          return false;
        }
      }

      // 3. Payment Method Filter
      if (paymentMethodFilter !== 'ALL') {
        const pm = (inv.paymentMethod || '').toLowerCase();
        if (paymentMethodFilter === 'Cash' && !pm.includes('cash')) return false;
        if (paymentMethodFilter === 'Bank' && (!pm.includes('bank') && !pm.includes('ibft') && !pm.includes('card') && !pm.includes('online'))) return false;
        if (paymentMethodFilter === 'Credit' && (!pm.includes('credit') && !pm.includes('account'))) return false;
      }

      // 4. Status Filter
      if (statusFilter === 'Active' && inv.isReturned) return false;
      if (statusFilter === 'Returned' && !inv.isReturned) return false;

      // 5. Salesman Filter
      if (salesmanFilter !== 'ALL' && inv.salesman !== salesmanFilter) return false;

      // 6. Min/Max Amount Range
      if (minAmount && (inv.totalAmount || 0) < parseFloat(minAmount)) return false;
      if (maxAmount && (inv.totalAmount || 0) > parseFloat(maxAmount)) return false;

      return true;
    });
  }, [enrichedInvoices, dateFilterPreset, selectedDate, startDate, endDate, invoiceSearchQuery, paymentMethodFilter, statusFilter, salesmanFilter, minAmount, maxAmount]);

  const dailyMetrics = useMemo(() => {
    let grossSales = 0;
    let grossCost = 0;
    let returnedSales = 0;
    let returnedCost = 0;
    let activeCount = 0;
    let returnedCount = 0;

    let cashCollected = 0;
    let bankCollected = 0;
    let creditSales = 0;

    dailyFilteredInvoices.forEach((inv) => {
      const isRet = Boolean(inv.isReturned || inv.status === 'Returned');
      const rev = inv.totalAmount || 0;
      const cost = inv.totalCost || 0;
      const pm = (inv.paymentMethod || '').toLowerCase();

      if (isRet) {
        returnedSales += rev;
        returnedCost += cost;
        returnedCount += 1;
      } else {
        grossSales += rev;
        grossCost += cost;
        activeCount += 1;

        if (pm.includes('cash')) {
          cashCollected += rev;
        } else if (pm.includes('bank') || pm.includes('ibft') || pm.includes('card') || pm.includes('online')) {
          bankCollected += rev;
        } else if (pm.includes('credit') || pm.includes('account')) {
          creditSales += rev;
        } else {
          cashCollected += rev;
        }
      }
    });

    const grossProfit = grossSales - grossCost;
    const returnedProfit = returnedSales - returnedCost;
    const netSales = grossSales - returnedSales;
    const netCost = grossCost - returnedCost;
    const netProfit = grossProfit - returnedProfit;
    const margin = netSales > 0 ? safeFixed((netProfit / netSales) * 100, 1) : '0.0';
    const grossMargin = grossSales > 0 ? safeFixed((grossProfit / grossSales) * 100, 1) : '0.0';
    const avgOrderValue = activeCount > 0 ? (netSales / activeCount) : 0;

    return {
      totalSales: netSales,
      totalCost: netCost,
      totalProfit: netProfit,
      margin,
      grossSales,
      grossProfit,
      grossMargin,
      returnedSales,
      returnedProfit,
      returnedCount,
      activeCount,
      netSales,
      netProfit,
      cashCollected,
      bankCollected,
      creditSales,
      avgOrderValue,
      count: dailyFilteredInvoices.length,
    };
  }, [dailyFilteredInvoices]);

  const topProfitProductsOfDay = useMemo(() => {
    const map = {};
    dailyFilteredInvoices.forEach((inv) => {
      if (inv.isReturned) return;
      (inv.enrichedItems || []).forEach((item) => {
        const key = (item.name || 'Item').toLowerCase().trim();
        if (!map[key]) {
          map[key] = {
            name: item.name,
            code: item.code,
            qty: 0,
            revenue: 0,
            cost: 0,
            profit: 0,
          };
        }
        map[key].qty += item.qty || 0;
        map[key].revenue += item.itemRevenue || 0;
        map[key].cost += item.itemTotalCost || 0;
        map[key].profit += item.itemProfit || 0;
      });
    });

    return Object.values(map)
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 5);
  }, [dailyFilteredInvoices]);

  // Calculate Daily Operational Expenses ONLY
  const dailyExpensesList = useMemo(() => {
    const todayIso = getLocalDateIso(new Date());

    return expensesList.filter((exp) => {
      const cat = (exp.category || '').toLowerCase();
      const title = (exp.title || '').toLowerCase();
      const desc = (exp.description || '').toLowerCase();
      const isSalary = cat.includes('salary') || title.includes('salary') || desc.includes('salary');
      if (isSalary) return false;

      const expDateIso = getLocalDateIso(exp.date || exp.createdAt);
      if (dateFilterPreset === 'today') {
        return expDateIso === todayIso;
      } else if (dateFilterPreset === 'yesterday') {
        const yest = new Date();
        yest.setDate(yest.getDate() - 1);
        return expDateIso === getLocalDateIso(yest);
      } else if (dateFilterPreset === 'custom') {
        if (startDate && expDateIso < startDate) return false;
        if (endDate && expDateIso > endDate) return false;
        return true;
      } else if (dateFilterPreset === 'single' && selectedDate) {
        return expDateIso === selectedDate;
      }
      return true;
    });
  }, [expensesList, dateFilterPreset, selectedDate, startDate, endDate]);

  const dailyExpensesTotal = useMemo(() => {
    return dailyExpensesList.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
  }, [dailyExpensesList]);

  const finalNetProfitAfterExpenses = useMemo(() => {
    return dailyMetrics.netProfit - dailyExpensesTotal;
  }, [dailyMetrics.netProfit, dailyExpensesTotal]);

  const handleResetFilters = () => {
    setDateFilterPreset('today');
    setSelectedDate(getLocalDateIso(new Date()));
    setStartDate('');
    setEndDate('');
    setInvoiceSearchQuery('');
    setPaymentMethodFilter('ALL');
    setStatusFilter('ALL');
    setSalesmanFilter('ALL');
    setMinAmount('');
    setMaxAmount('');
  };

  const handlePrintDailySalesReportPDF = () => {
    const dateStr = dateFilterPreset === 'today'
      ? `Today (${getLocalDateIso(new Date())})`
      : dateFilterPreset === 'yesterday'
        ? `Yesterday (${(() => { const d = new Date(); d.setDate(d.getDate() - 1); return getLocalDateIso(d); })()})`
        : (startDate || endDate)
          ? `${startDate || 'Start'} to ${endDate || 'Today'}`
          : selectedDate ? selectedDate : 'ALL DATES (Cumulative)';

    const nowStr = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

    const logoHtml = companyProfile.logoUrl
      ? `<img src="${companyProfile.logoUrl}" class="company-logo" alt="Logo" />`
      : `<div class="logo-placeholder">${(companyProfile.name || 'H').charAt(0)}</div>`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Daily Sales & Profit Report - ${dateStr}</title>
        <style>
          @page { size: A4 portrait; margin: 8mm 10mm; }
          @media print { html, body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          * { box-sizing: border-box; }
          body { font-family: 'Segoe UI', -apple-system, Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; background: #fff; line-height: 1.35; }
          .company-banner { display: flex; align-items: center; justify-content: space-between; border-bottom: 2.5px solid #0f172a; padding-bottom: 12px; margin-bottom: 12px; }
          .brand-section { display: flex; align-items: center; gap: 14px; }
          .company-logo { width: 60px; height: 60px; object-fit: contain; border-radius: 8px; border: 1px solid #cbd5e1; }
          .logo-placeholder { width: 56px; height: 56px; background: #0f172a; color: #ffffff; font-weight: 900; font-size: 26px; display: flex; align-items: center; justify-content: center; border-radius: 8px; text-transform: uppercase; }
          .company-name { font-size: 21px; font-weight: 900; color: #0f172a; letter-spacing: 0.5px; text-transform: uppercase; margin: 0; }
          .company-tagline { font-size: 11px; font-weight: 700; color: #475569; margin-top: 1px; }
          .company-details { font-size: 9.5px; color: #64748b; margin-top: 2px; font-weight: 600; }
          
          .report-title-box { text-align: right; }
          .report-badge { background: #0f172a; color: #ffffff; font-size: 11px; font-weight: 900; padding: 5px 12px; border-radius: 6px; display: inline-block; letter-spacing: 1px; text-transform: uppercase; }
          .report-meta { font-size: 9.5px; font-weight: 700; color: #475569; margin-top: 4px; }

          .summary-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 12px; }
          .stat-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 6px; text-align: center; }
          .stat-title { font-size: 8px; font-weight: 800; color: #475569; text-transform: uppercase; }
          .stat-val { font-size: 11px; font-weight: 900; font-family: 'Consolas', monospace; margin-top: 3px; }

          .pm-bar { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; margin-bottom: 14px; display: flex; justify-content: space-around; font-size: 10px; font-weight: 700; }

          table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 10px; border: 1px solid #cbd5e1; }
          th { background: #0f172a; color: #ffffff; font-weight: 800; text-transform: uppercase; padding: 7px 8px; text-align: left; font-size: 8.5px; letter-spacing: 0.5px; white-space: nowrap; border: 1px solid #0f172a; }
          th.num, td.num { text-align: right; white-space: nowrap; }
          td { padding: 6px 8px; border: 1px solid #e2e8f0; font-family: 'Consolas', monospace; font-size: 9.5px; }
          tr:nth-child(even) { background-color: #f8fafc; }
          .footer-tr { background-color: #0f172a; color: #ffffff; font-weight: bold; }
          .footer-tr td { border: 1px solid #0f172a; color: #ffffff; font-size: 10px; padding: 7px 8px; }

          .footer-signatures { margin-top: 25px; display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 700; color: #334155; page-break-inside: avoid; }
          .sig-box { text-align: center; width: 170px; }
          .sig-line { border-bottom: 1.5px solid #64748b; height: 30px; margin-bottom: 4px; }
          .footer-stamp { border-top: 1px dashed #cbd5e1; padding-top: 8px; margin-top: 16px; display: flex; justify-content: space-between; font-size: 8.5px; color: #64748b; font-weight: 600; }
        </style>
      </head>
      <body>
        <div class="company-banner">
          <div class="brand-section">
            ${logoHtml}
            <div>
              <div class="company-name">${companyProfile.name || 'HUZAIFA BROTHERS'}</div>
              <div class="company-tagline">${companyProfile.tagline || 'Sub branch of Adil Medicose'}</div>
              <div class="company-details">${companyProfile.address || 'SHOP 24 ABDUL MEDICINE MARKET PESHAWAR'} | Phone: ${companyProfile.phone || '+92 3325909293'}</div>
              <div class="company-details">NTN: ${companyProfile.ntnTaxNo || 'NTN-8923411-9'} | Drug Lic: ${companyProfile.drugLicenseNo || 'DL-KHI-2026-99'}</div>
            </div>
          </div>
          <div class="report-title-box">
            <div class="report-badge">DAILY SALES & PROFIT REPORT</div>
            <div class="report-meta">PERIOD: <strong>${dateStr}</strong></div>
            <div class="report-meta">PRINTED: <strong>${nowStr}</strong></div>
          </div>
        </div>

        <div class="summary-grid">
          <div class="stat-card">
            <div class="stat-title">GROSS SALES</div>
            <div class="stat-val" style="color: #0f172a;">Rs. ${dailyMetrics.grossSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card">
            <div class="stat-title">RETURNS (-)</div>
            <div class="stat-val" style="color: #dc2626;">-Rs. ${dailyMetrics.returnedSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card">
            <div class="stat-title">NET SALES</div>
            <div class="stat-val" style="color: #1d4ed8;">Rs. ${dailyMetrics.netSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card">
            <div class="stat-title">GROSS PROFIT</div>
            <div class="stat-val" style="color: #0d9488;">Rs. ${dailyMetrics.netProfit.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card">
            <div class="stat-title">EXPENSES (-)</div>
            <div class="stat-val" style="color: #d97706;">-Rs. ${dailyExpensesTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card" style="background: #0f172a; border-color: #0f172a;">
            <div class="stat-title" style="color: #cbd5e1;">FINAL NET PROFIT</div>
            <div class="stat-val" style="color: ${finalNetProfitAfterExpenses >= 0 ? '#4ade80' : '#f87171'};">Rs. ${finalNetProfitAfterExpenses.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
          </div>
        </div>

        <div class="pm-bar">
          <div>💵 Cash Collected: <strong>Rs. ${dailyMetrics.cashCollected.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong></div>
          <div>💳 Bank / Card: <strong>Rs. ${dailyMetrics.bankCollected.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong></div>
          <div>📋 Credit Sales: <strong>Rs. ${dailyMetrics.creditSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong></div>
          <div>📊 Avg Order Value: <strong>Rs. ${dailyMetrics.avgOrderValue.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong></div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 100px;">INVOICE #</th>
              <th style="width: 100px;">TIME</th>
              <th>CUSTOMER NAME</th>
              <th style="width: 90px;">PAYMENT</th>
              <th class="num" style="width: 90px;">TOTAL SALE</th>
              <th class="num" style="width: 90px;">TOTAL COST</th>
              <th class="num" style="width: 95px;">PROFIT (RS.)</th>
              <th class="num" style="width: 70px;">MARGIN</th>
            </tr>
          </thead>
          <tbody>
            ${
              dailyFilteredInvoices.length === 0
                ? `<tr><td colspan="8" style="text-align: center; padding: 20px; font-weight: bold; color: #64748b;">No invoices found for selected criteria.</td></tr>`
                : dailyFilteredInvoices.map((row) => `
                    <tr>
                      <td style="white-space: nowrap;"><strong>#${row.invoiceNo}</strong></td>
                      <td style="white-space: nowrap;">${row.timeStr || ''}</td>
                      <td>${row.customerName || 'Counter Sale'}</td>
                      <td style="white-space: nowrap; text-transform: uppercase; font-weight: bold;">${row.paymentMethod}</td>
                      <td class="num">Rs. ${row.totalAmount.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
                      <td class="num">Rs. ${row.totalCost.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
                      <td class="num" style="color: ${row.profit >= 0 ? '#16a34a' : '#dc2626'}; font-weight: bold;">Rs. ${row.profit.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
                      <td class="num" style="font-weight: bold;">${row.marginPct}%</td>
                    </tr>
                  `).join('')
            }
          </tbody>
          <tfoot>
            <tr class="footer-tr">
              <td colspan="4" style="text-align: right;">GRAND TOTALS (${dailyFilteredInvoices.length} INVOICES)</td>
              <td class="num">Rs. ${dailyMetrics.netSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
              <td class="num">Rs. ${dailyMetrics.netCost.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
              <td class="num">Rs. ${dailyMetrics.netProfit.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
              <td class="num">${dailyMetrics.margin}%</td>
            </tr>
          </tfoot>
        </table>

        <div class="footer-signatures">
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Prepared By (Cashier)</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Audited By (Accounts)</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Approved By (Manager)</div>
          </div>
        </div>

        <div class="footer-stamp">
          <div>System Verified Sales & Profit Audit Report • Huzaifa ERP POS System</div>
          <div>Official Record • Page 1 of 1</div>
        </div>
      </body>
      </html>
    `;

    printViaIframe(htmlContent);
  };

  // ─────────────────────────────────────────────────────────────
  // TAB 2: MONTHLY PROFIT CHART DATA (Matching Reference Screenshot 2 UI)
  // ─────────────────────────────────────────────────────────────
  const monthlyProfitData = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyGross = Array(12).fill(0);
    const monthlyGeneralExpenses = Array(12).fill(0);
    const monthlySalaries = Array(12).fill(0);
    const monthlyRent = Array(12).fill(0);
    const monthlyTotalExpenses = Array(12).fill(0);
    const monthlyNet = Array(12).fill(0);

    enrichedInvoices.forEach((inv) => {
      const invYear = inv.dateObj.getFullYear();
      if (invYear === Number(selectedYear)) {
        const m = inv.dateObj.getMonth();
        monthlyGross[m] += inv.profit || 0;
      }
    });

    // 1. General Operational Expenses & Shop Rent
    expensesList.forEach((exp) => {
      const expDate = new Date(exp.date || exp.createdAt || Date.now());
      if (expDate.getFullYear() === Number(selectedYear)) {
        const m = expDate.getMonth();
        const amt = parseFloat(exp.amount || 0) || 0;
        const cat = (exp.category || '').toLowerCase();
        const title = (exp.title || '').toLowerCase();
        const desc = (exp.description || '').toLowerCase();
        const partyType = (exp.partyType || '').toLowerCase();

        const isSal = cat.includes('salary') || title.includes('salary') || desc.includes('salary') || partyType.includes('salary');
        const isRent = cat.includes('rent') || title.includes('rent') || desc.includes('rent') || partyType.includes('shoprent') || partyType.includes('rent');

        if (isSal) {
          monthlySalaries[m] += amt;
        } else if (isRent) {
          monthlyRent[m] += amt;
        } else {
          monthlyGeneralExpenses[m] += amt;
        }
      }
    });

    // 2. Paid HR Staff Salaries
    hrPayrollsList.forEach((p) => {
      if (p.paymentStatus === 'Paid') {
        const pDate = new Date(p.paymentDate || p.createdAt || Date.now());
        if (pDate.getFullYear() === Number(selectedYear)) {
          const m = pDate.getMonth();
          const netSal = parseFloat(p.netSalary || 0) || 0;
          // Avoid double counting if already logged in expensesList with matching slipNo
          const alreadyLogged = expensesList.some(
            (e) => e.referenceNo === p.payrollNo || (e.description && e.description.includes(p.payrollNo))
          );
          if (!alreadyLogged) {
            monthlySalaries[m] += netSal;
          }
        }
      }
    });

    for (let i = 0; i < 12; i++) {
      monthlyTotalExpenses[i] = monthlyGeneralExpenses[i] + monthlySalaries[i] + monthlyRent[i];
      monthlyNet[i] = monthlyGross[i] - monthlyTotalExpenses[i];
    }

    const maxVal = Math.max(...monthlyGross, ...monthlyTotalExpenses, ...monthlyNet, 100000);

    return {
      monthNames,
      monthlyGross,
      monthlyGeneralExpenses,
      monthlySalaries,
      monthlyRent,
      monthlyExpenses: monthlyTotalExpenses,
      monthlyNet,
      maxVal,
      annualGrossTotal: monthlyGross.reduce((a, b) => a + b, 0),
      annualExpensesTotal: monthlyTotalExpenses.reduce((a, b) => a + b, 0),
      annualSalariesTotal: monthlySalaries.reduce((a, b) => a + b, 0),
      annualRentTotal: monthlyRent.reduce((a, b) => a + b, 0),
      annualGeneralExpensesTotal: monthlyGeneralExpenses.reduce((a, b) => a + b, 0),
      annualNetTotal: monthlyNet.reduce((a, b) => a + b, 0),
    };
  }, [enrichedInvoices, expensesList, hrPayrollsList, selectedYear]);

  // ─────────────────────────────────────────────────────────────
  // TAB 3: ITEM-WISE PROFIT SEARCH DATA
  // ─────────────────────────────────────────────────────────────
  const ITEM_PERIOD_OPTIONS = [
    { value: 'all_time', label: 'All Time' },
    { value: 'financial_year', label: 'Financial Year' },
    { value: 'yearly', label: 'Yearly' },
    { value: 'quarterly', label: 'Quarterly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'custom', label: 'Custom Date' },
  ];

  const itemPeriodRange = useMemo(() => {
    const now = new Date();
    const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const pad2 = (n) => String(n).padStart(2, '0');

    if (itemPeriodType === 'all_time') {
      return {
        typeLabel: 'All Time',
        periodLabel: 'All Time',
        detailText: 'Showing All Time Details',
        startDate: null,
        endDate: null,
        showArrows: false,
      };
    }

    if (itemPeriodType === 'financial_year') {
      const baseFy = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
      const targetFy = baseFy + itemPeriodOffset;
      const start = new Date(targetFy - 1, 6, 1, 0, 0, 0, 0);
      const end = new Date(targetFy, 5, 30, 23, 59, 59, 999);
      return {
        typeLabel: 'Financial Year',
        periodLabel: `FY ${targetFy}`,
        detailText: `Showing Jul ${targetFy - 1} - Jun ${targetFy} Details`,
        startDate: start,
        endDate: end,
        showArrows: true,
      };
    }

    if (itemPeriodType === 'yearly') {
      const targetYear = now.getFullYear() + itemPeriodOffset;
      const start = new Date(targetYear, 0, 1, 0, 0, 0, 0);
      const end = new Date(targetYear, 11, 31, 23, 59, 59, 999);
      return {
        typeLabel: 'Yearly',
        periodLabel: `${targetYear}`,
        detailText: `Showing Jan ${targetYear} - Dec ${targetYear} Details`,
        startDate: start,
        endDate: end,
        showArrows: true,
      };
    }

    if (itemPeriodType === 'quarterly') {
      const baseQ = Math.floor(now.getMonth() / 3);
      const totalQ = now.getFullYear() * 4 + baseQ + itemPeriodOffset;
      const targetYear = Math.floor(totalQ / 4);
      const qIdx = ((totalQ % 4) + 4) % 4;
      const startMonth = qIdx * 3;
      const endMonth = startMonth + 2;
      const start = new Date(targetYear, startMonth, 1, 0, 0, 0, 0);
      const end = new Date(targetYear, endMonth + 1, 0, 23, 59, 59, 999);
      const label = `${SHORT_MONTHS[startMonth]} ${targetYear} - ${SHORT_MONTHS[endMonth]} ${targetYear}`;
      return {
        typeLabel: 'Quarterly',
        periodLabel: label,
        detailText: `Showing Q${qIdx + 1} (${label}) Details`,
        startDate: start,
        endDate: end,
        showArrows: true,
      };
    }

    if (itemPeriodType === 'monthly') {
      const totalM = now.getFullYear() * 12 + now.getMonth() + itemPeriodOffset;
      const targetYear = Math.floor(totalM / 12);
      const mIdx = ((totalM % 12) + 12) % 12;
      const start = new Date(targetYear, mIdx, 1, 0, 0, 0, 0);
      const end = new Date(targetYear, mIdx + 1, 0, 23, 59, 59, 999);
      const label = `${SHORT_MONTHS[mIdx]} ${targetYear}`;
      return {
        typeLabel: 'Monthly',
        periodLabel: label,
        detailText: `Showing ${MONTHS_LIST[mIdx]?.label || SHORT_MONTHS[mIdx]} ${targetYear} Details`,
        startDate: start,
        endDate: end,
        showArrows: true,
      };
    }

    if (itemPeriodType === 'weekly') {
      const day = now.getDay();
      const diffToMon = day === 0 ? -6 : 1 - day;
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon + itemPeriodOffset * 7, 0, 0, 0, 0);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59, 999);
      const label = `${pad2(start.getDate())} ${SHORT_MONTHS[start.getMonth()]} - ${pad2(end.getDate())} ${SHORT_MONTHS[end.getMonth()]} ${end.getFullYear()}`;
      return {
        typeLabel: 'Weekly',
        periodLabel: label,
        detailText: `Showing ${label} Details`,
        startDate: start,
        endDate: end,
        showArrows: true,
      };
    }

    const start = itemCustomStartDate ? new Date(`${itemCustomStartDate}T00:00:00`) : null;
    const end = itemCustomEndDate ? new Date(`${itemCustomEndDate}T23:59:59.999`) : null;
    return {
      typeLabel: 'Custom Date',
      periodLabel: 'Custom Date',
      detailText: itemCustomStartDate && itemCustomEndDate
        ? `Showing ${itemCustomStartDate} to ${itemCustomEndDate} Details`
        : 'Select Custom Date Range',
      startDate: start,
      endDate: end,
      showArrows: false,
    };
  }, [itemPeriodType, itemPeriodOffset, itemCustomStartDate, itemCustomEndDate]);

  const itemPeriodFilteredInvoices = useMemo(() => {
    const { startDate: sDate, endDate: eDate } = itemPeriodRange;
    if (!sDate && !eDate) return enrichedInvoices;
    return enrichedInvoices.filter((inv) => {
      const d = inv.dateObj;
      if (!d || isNaN(d.getTime())) return false;
      if (sDate && d < sDate) return false;
      if (eDate && d > eDate) return false;
      return true;
    });
  }, [enrichedInvoices, itemPeriodRange]);

  const itemWiseProfitData = useMemo(() => {
    const map = {};

    itemPeriodFilteredInvoices.forEach((inv) => {
      inv.enrichedItems.forEach((item) => {
        const key = item.name.toLowerCase().trim();
        if (!map[key]) {
          map[key] = {
            code: item.code,
            name: item.name,
            totalQty: 0,
            totalRevenue: 0,
            totalCost: 0,
            totalProfit: 0,
            transactions: [],
          };
        }
        map[key].totalQty += item.qty || 0;
        map[key].totalRevenue += item.itemRevenue || 0;
        map[key].totalCost += item.itemTotalCost || 0;
        map[key].totalProfit += item.itemProfit || 0;
        map[key].transactions.push({
          invoiceNo: inv.invoiceNo,
          dateIso: inv.dateIso,
          timeStr: inv.timeStr,
          customerName: inv.customerName,
          qty: item.qty,
          unitPrice: item.unitPrice,
          unitCost: item.unitCost,
          itemRevenue: item.itemRevenue,
          itemProfit: item.itemProfit,
        });
      });
    });

    let itemsArr = Object.values(map);

    if (itemSearchQuery.trim()) {
      const q = itemSearchQuery.toLowerCase().trim();
      itemsArr = itemsArr.filter(
        (it) => it.name.toLowerCase().includes(q) || String(it.code).toLowerCase().includes(q)
      );
    }

    return itemsArr.sort((a, b) => b.totalProfit - a.totalProfit);
  }, [itemPeriodFilteredInvoices, itemSearchQuery]);

  const itemWiseTotals = useMemo(() => {
    const totalQty = itemWiseProfitData.reduce((s, it) => s + (it.totalQty || 0), 0);
    const totalRevenue = itemWiseProfitData.reduce((s, it) => s + (it.totalRevenue || 0), 0);
    const totalCost = itemWiseProfitData.reduce((s, it) => s + (it.totalCost || 0), 0);
    const grossProfit = totalRevenue - totalCost;

    const { startDate: sDate, endDate: eDate } = itemPeriodRange;
    const periodExpenses = expensesList
      .filter((exp) => {
        if (!sDate && !eDate) return true;
        const d = new Date(exp.date || exp.createdAt || Date.now());
        if (isNaN(d.getTime())) return false;
        if (sDate && d < sDate) return false;
        if (eDate && d > eDate) return false;
        return true;
      })
      .reduce((s, exp) => s + (Number(exp.amount) || 0), 0);

    const periodPayroll = hrPayrollsList
      .filter((p) => {
        if (!sDate && !eDate) return true;
        const d = new Date(p.paymentDate || p.createdAt || Date.now());
        if (isNaN(d.getTime())) return false;
        if (sDate && d < sDate) return false;
        if (eDate && d > eDate) return false;
        return true;
      })
      .reduce((s, p) => s + (Number(p.netSalary || p.amount) || 0), 0);

    const indirectExpense = periodExpenses + periodPayroll;
    const netProfit = grossProfit - indirectExpense;

    return {
      totalQty,
      totalRevenue,
      totalCost,
      grossProfit,
      directExpense: 0,
      otherIncome: 0,
      indirectExpense,
      netProfit,
      avgMargin: totalRevenue > 0 ? safeFixed((grossProfit / totalRevenue) * 100, 1) : '0.0',
    };
  }, [itemWiseProfitData, itemPeriodRange, expensesList, hrPayrollsList]);

  const handlePrintItemProfitReport = () => {
    const rowsHtml = itemWiseProfitData.map((it) => {
      const marginPct = it.totalRevenue > 0 ? safeFixed((it.totalProfit / it.totalRevenue) * 100, 1) : '0.0';
      return `
        <tr>
          <td>#${it.code}</td>
          <td><b>${it.name}</b></td>
          <td style="text-align:center;">${it.totalQty}</td>
          <td style="text-align:right;">Rs. ${safeFixed(it.totalRevenue, 2)}</td>
          <td style="text-align:right;">Rs. ${safeFixed(it.totalCost, 2)}</td>
          <td style="text-align:right;font-weight:bold;color:${it.totalProfit >= 0 ? '#059669' : '#dc2626'};">
            ${it.totalProfit >= 0 ? '+' : ''}Rs. ${safeFixed(it.totalProfit, 2)}
          </td>
          <td style="text-align:center;">${marginPct}%</td>
        </tr>
      `;
    }).join('');

    const html = `
      <!DOCTYPE html><html><head><title>Productwise Profit/Loss - ${itemPeriodRange.periodLabel}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; color: #111; font-size: 12px; }
        h2 { margin: 0 0 4px 0; }
        .sub { color: #555; margin-bottom: 14px; font-size: 11px; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { border: 1px solid #ddd; padding: 6px 8px; }
        th { background: #f1f5f9; text-align: left; font-size: 11px; text-transform: uppercase; }
        .total-row { background: #f8fafc; font-weight: bold; }
      </style></head><body>
      <h2>${companyProfile.name || 'Pharmacy ERP'} — Productwise Profit/Loss</h2>
      <div class="sub">${itemPeriodRange.typeLabel}: ${itemPeriodRange.periodLabel} (${itemPeriodRange.detailText})</div>
      <table>
        <thead>
          <tr>
            <th>Code</th><th>Product Name</th><th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Sales (+)</th><th style="text-align:right;">COGS (-)</th>
            <th style="text-align:right;">Net Profit/Loss</th><th style="text-align:center;">Margin</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="total-row">
            <td colspan="2">TOTAL</td>
            <td style="text-align:center;">${itemWiseTotals.totalQty}</td>
            <td style="text-align:right;">Rs. ${safeFixed(itemWiseTotals.totalRevenue, 2)}</td>
            <td style="text-align:right;">Rs. ${safeFixed(itemWiseTotals.totalCost, 2)}</td>
            <td style="text-align:right;">Rs. ${safeFixed(itemWiseTotals.grossProfit, 2)}</td>
            <td style="text-align:center;">${itemWiseTotals.avgMargin}%</td>
          </tr>
        </tbody>
      </table>
      </body></html>
    `;
    printViaIframe(html);
  };

  // ─────────────────────────────────────────────────────────────
  // TAB 4: CUSTOMER-WISE PROFIT SEARCH & DATE FILTER ENGINE
  // ─────────────────────────────────────────────────────────────
  const customerFilteredInvoices = useMemo(() => {
    const todayIso = getLocalDateIso(new Date());

    return enrichedInvoices.filter((inv) => {
      // 1. Single Specific Date filter ("only xyz date")
      if (customerFilterType === 'SINGLE_DATE') {
        if (customerSingleDate && inv.dateIso !== customerSingleDate) {
          return false;
        }
      }
      // 2. Date Range filter ("from specific date to this date")
      else if (customerFilterType === 'DATE_RANGE') {
        if (customerStartDate && inv.dateIso < customerStartDate) return false;
        if (customerEndDate && inv.dateIso > customerEndDate) return false;
      }
      // 3. Month-wise filter ("month wise")
      else if (customerFilterType === 'MONTH_WISE') {
        const invYear = inv.dateObj.getFullYear();
        const invMonth = inv.dateObj.getMonth();
        if (invYear !== Number(customerSelectedYear) || invMonth !== Number(customerSelectedMonth)) {
          return false;
        }
      }
      // 4. Quick Presets
      else if (customerFilterType === 'PRESET') {
        if (customerDatePreset === 'today') {
          if (inv.dateIso !== todayIso) return false;
        } else if (customerDatePreset === 'yesterday') {
          const yest = new Date();
          yest.setDate(yest.getDate() - 1);
          if (inv.dateIso !== getLocalDateIso(yest)) return false;
        } else if (customerDatePreset === 'week') {
          const now = new Date();
          const weekAgo = new Date();
          weekAgo.setDate(now.getDate() - 7);
          if (inv.dateObj < weekAgo) return false;
        } else if (customerDatePreset === 'month') {
          const now = new Date();
          const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
          if (inv.dateObj < firstDay) return false;
        } else if (customerDatePreset === 'last_month') {
          const now = new Date();
          const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
          if (inv.dateObj < firstDayLastMonth || inv.dateObj > lastDayLastMonth) return false;
        } else if (customerDatePreset === 'year') {
          const now = new Date();
          const firstDayYear = new Date(now.getFullYear(), 0, 1);
          if (inv.dateObj < firstDayYear) return false;
        }
        // 'all' passes everything
      }

      return true;
    });
  }, [
    enrichedInvoices,
    customerFilterType,
    customerDatePreset,
    customerSingleDate,
    customerStartDate,
    customerEndDate,
    customerSelectedMonth,
    customerSelectedYear,
  ]);

  const customerFilteredSummary = useMemo(() => {
    let totalRevenue = 0;
    let totalCost = 0;
    let totalProfit = 0;
    customerFilteredInvoices.forEach((inv) => {
      totalRevenue += inv.totalAmount || 0;
      totalCost += inv.totalCost || 0;
      totalProfit += inv.profit || 0;
    });
    const marginPct = totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : '0.0';
    return {
      totalInvoices: customerFilteredInvoices.length,
      totalRevenue,
      totalCost,
      totalProfit,
      marginPct,
    };
  }, [customerFilteredInvoices]);

  const getCustomerFilterPeriodLabel = () => {
    if (customerFilterType === 'SINGLE_DATE') {
      return `Date: ${customerSingleDate || 'Today'}`;
    }
    if (customerFilterType === 'DATE_RANGE') {
      return `Range: ${customerStartDate || 'Start'} to ${customerEndDate || 'End'}`;
    }
    if (customerFilterType === 'MONTH_WISE') {
      const mName = MONTHS_LIST.find((m) => m.value === Number(customerSelectedMonth))?.label || 'Month';
      return `Month: ${mName} ${customerSelectedYear}`;
    }
    if (customerFilterType === 'PRESET') {
      if (customerDatePreset === 'today') return 'Today';
      if (customerDatePreset === 'yesterday') return 'Yesterday';
      if (customerDatePreset === 'week') return 'This Week (Last 7 Days)';
      if (customerDatePreset === 'month') return 'This Month';
      if (customerDatePreset === 'last_month') return 'Last Month';
      if (customerDatePreset === 'year') return `Full Year ${new Date().getFullYear()}`;
      return 'All Time Record';
    }
    return 'All Time Record';
  };

  const customerWiseProfitData = useMemo(() => {
    const map = {};

    customerFilteredInvoices.forEach((inv) => {
      const key = inv.customerName.toLowerCase().trim();
      if (!map[key]) {
        map[key] = {
          name: inv.customerName,
          accNo: inv.customer ? inv.customer.accountNo || inv.customer.id : 'N/A',
          totalInvoices: 0,
          totalRevenue: 0,
          totalCost: 0,
          totalProfit: 0,
          invoicesList: [],
        };
      }
      map[key].totalInvoices += 1;
      map[key].totalRevenue += inv.totalAmount || 0;
      map[key].totalCost += inv.totalCost || 0;
      map[key].totalProfit += inv.profit || 0;
      map[key].invoicesList.push(inv);
    });

    let custArr = Object.values(map);

    if (customerSearchQuery.trim()) {
      const q = customerSearchQuery.toLowerCase().trim();
      custArr = custArr.filter(
        (c) => c.name.toLowerCase().includes(q) || String(c.accNo).toLowerCase().includes(q)
      );
    }

    return custArr.sort((a, b) => b.totalProfit - a.totalProfit);
  }, [customerFilteredInvoices, customerSearchQuery]);

  // Top 5 Customers by Revenue / Purchase Volume for selected period
  const top5CustomersData = useMemo(() => {
    const list = Object.values(
      customerFilteredInvoices.reduce((map, inv) => {
        const key = inv.customerName.toLowerCase().trim();
        if (!map[key]) {
          map[key] = {
            name: inv.customerName,
            accNo: inv.customer ? inv.customer.accountNo || inv.customer.id : 'N/A',
            invoicesCount: 0,
            revenue: 0,
            cost: 0,
            profit: 0,
          };
        }
        map[key].invoicesCount += 1;
        map[key].revenue += inv.totalAmount || 0;
        map[key].cost += inv.totalCost || 0;
        map[key].profit += inv.profit || 0;
        return map;
      }, {})
    ).sort((a, b) => b.revenue - a.revenue);

    const totalRev = list.reduce((sum, c) => sum + c.revenue, 0) || 1;
    const top5 = list.slice(0, 5);
    const top5TotalRev = top5.reduce((sum, c) => sum + c.revenue, 0) || 1;

    return top5.map((cust, idx) => ({
      ...cust,
      rank: idx + 1,
      sharePct: ((cust.revenue / totalRev) * 100).toFixed(1),
      top5SharePct: ((cust.revenue / top5TotalRev) * 100).toFixed(1),
    }));
  }, [customerFilteredInvoices]);

  // Top 5 Products by Revenue for selected period
  const top5ProductsData = useMemo(() => {
    const map = {};
    customerFilteredInvoices.forEach((inv) => {
      (inv.enrichedItems || []).forEach((item) => {
        const key = item.name.toLowerCase().trim();
        if (!map[key]) {
          map[key] = {
            name: item.name,
            code: item.code,
            units: 0,
            revenue: 0,
            cost: 0,
            profit: 0,
          };
        }
        map[key].units += item.qty || 0;
        map[key].revenue += item.itemRevenue || 0;
        map[key].cost += item.itemTotalCost || 0;
        map[key].profit += item.itemProfit || 0;
      });
    });

    const list = Object.values(map).sort((a, b) => b.revenue - a.revenue);
    const totalRev = list.reduce((sum, p) => sum + p.revenue, 0) || 1;
    const top5 = list.slice(0, 5);
    const top5TotalRev = top5.reduce((sum, p) => sum + p.revenue, 0) || 1;

    return top5.map((prod, idx) => ({
      ...prod,
      rank: idx + 1,
      sharePct: ((prod.revenue / totalRev) * 100).toFixed(1),
      top5SharePct: ((prod.revenue / top5TotalRev) * 100).toFixed(1),
    }));
  }, [customerFilteredInvoices]);

  // Helper for printing Customer-wise Profit Report
  const handlePrintCustomerProfitReport = () => {
    const periodStr = getCustomerFilterPeriodLabel();
    const nowStr = new Date().toLocaleString();

    let logoHtml = companyProfile.logo
      ? `<img src="${companyProfile.logo}" class="company-logo" alt="Logo" />`
      : `<div class="logo-placeholder">${(companyProfile.name || 'HB').substring(0, 2)}</div>`;

    const tableRows = customerWiseProfitData.map((c, idx) => {
      const marginPct = c.totalRevenue > 0 ? safeFixed((c.totalProfit / c.totalRevenue) * 100, 1) : '0.0';
      return `
        <tr>
          <td style="text-align: center; width: 35px;">${idx + 1}</td>
          <td style="font-weight: 700;">${c.name}</td>
          <td style="text-align: center; font-weight: 700;">#${c.accNo}</td>
          <td style="text-align: center;">${c.totalInvoices} bills</td>
          <td class="num">Rs. ${c.totalRevenue.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
          <td class="num">Rs. ${c.totalCost.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
          <td class="num" style="font-weight: 800; color: ${c.totalProfit >= 0 ? '#047857' : '#dc2626'};">
            ${c.totalProfit >= 0 ? '+' : ''}Rs. ${c.totalProfit.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </td>
          <td style="text-align: center; font-weight: 700;">${marginPct}%</td>
        </tr>
      `;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Customer-wise Profit Report - ${periodStr}</title>
        <style>
          @page { size: A4 portrait; margin: 8mm 10mm; }
          @media print { html, body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          * { box-sizing: border-box; }
          body { font-family: 'Segoe UI', -apple-system, Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; background: #fff; line-height: 1.35; }
          .company-banner { display: flex; align-items: center; justify-content: space-between; border-bottom: 2.5px solid #0f172a; padding-bottom: 12px; margin-bottom: 12px; }
          .brand-section { display: flex; align-items: center; gap: 14px; }
          .company-logo { width: 60px; height: 60px; object-fit: contain; border-radius: 8px; border: 1px solid #cbd5e1; }
          .logo-placeholder { width: 56px; height: 56px; background: #0f172a; color: #ffffff; font-weight: 900; font-size: 26px; display: flex; align-items: center; justify-content: center; border-radius: 8px; text-transform: uppercase; }
          .company-name { font-size: 21px; font-weight: 900; color: #0f172a; letter-spacing: 0.5px; text-transform: uppercase; margin: 0; }
          .company-tagline { font-size: 11px; font-weight: 700; color: #475569; margin-top: 1px; }
          .company-details { font-size: 9.5px; color: #64748b; margin-top: 2px; font-weight: 600; }
          
          .report-title-box { text-align: right; }
          .report-badge { background: #4338ca; color: #ffffff; font-size: 11px; font-weight: 900; padding: 5px 12px; border-radius: 6px; display: inline-block; letter-spacing: 1px; text-transform: uppercase; }
          .report-meta { font-size: 9.5px; font-weight: 700; color: #475569; margin-top: 4px; }

          .summary-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
          .stat-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 6px; text-align: center; }
          .stat-title { font-size: 8.5px; font-weight: 800; color: #475569; text-transform: uppercase; }
          .stat-val { font-size: 12px; font-weight: 900; font-family: 'Consolas', monospace; margin-top: 3px; }

          table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 10px; border: 1px solid #cbd5e1; }
          th { background: #1e1b4b; color: #ffffff; font-weight: 800; text-transform: uppercase; padding: 7px 8px; text-align: left; font-size: 8.5px; letter-spacing: 0.5px; white-space: nowrap; border: 1px solid #1e1b4b; }
          th.num, td.num { text-align: right; white-space: nowrap; }
          td { padding: 6px 8px; border: 1px solid #e2e8f0; font-family: 'Consolas', monospace; font-size: 9.5px; }
          tr:nth-child(even) { background-color: #f8fafc; }
          .footer-tr { background-color: #1e1b4b; color: #ffffff; font-weight: bold; }
          .footer-tr td { border: 1px solid #1e1b4b; color: #ffffff; font-size: 10px; padding: 7px 8px; }

          .footer-signatures { margin-top: 25px; display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 700; color: #334155; page-break-inside: avoid; }
          .sig-box { text-align: center; width: 170px; }
          .sig-line { border-bottom: 1.5px solid #64748b; height: 30px; margin-bottom: 4px; }
          .footer-stamp { border-top: 1px dashed #cbd5e1; padding-top: 8px; margin-top: 16px; display: flex; justify-content: space-between; font-size: 8.5px; color: #64748b; font-weight: 600; }
        </style>
      </head>
      <body>
        <div class="company-banner">
          <div class="brand-section">
            ${logoHtml}
            <div>
              <div class="company-name">${companyProfile.name || 'HUZAIFA BROTHERS'}</div>
              <div class="company-tagline">${companyProfile.tagline || 'Sub branch of Adil Medicose'}</div>
              <div class="company-details">${companyProfile.address || 'SHOP 24 ABDUL MEDICINE MARKET PESHAWAR'} | Phone: ${companyProfile.phone || '+92 3325909293'}</div>
              <div class="company-details">NTN: ${companyProfile.ntnTaxNo || 'NTN-8923411-9'} | Drug Lic: ${companyProfile.drugLicenseNo || 'DL-KHI-2026-99'}</div>
            </div>
          </div>
          <div class="report-title-box">
            <div class="report-badge">CUSTOMER-WISE PROFIT REPORT</div>
            <div class="report-meta">PERIOD: <strong>${periodStr}</strong></div>
            <div class="report-meta">PRINTED: <strong>${nowStr}</strong></div>
          </div>
        </div>

        <div class="summary-grid">
          <div class="stat-card">
            <div class="stat-title">CUSTOMERS</div>
            <div class="stat-val" style="color: #4338ca;">${customerWiseProfitData.length}</div>
          </div>
          <div class="stat-card">
            <div class="stat-title">TOTAL BILLS</div>
            <div class="stat-val" style="color: #0f172a;">${customerFilteredSummary.totalInvoices}</div>
          </div>
          <div class="stat-card">
            <div class="stat-title">TOTAL SALES</div>
            <div class="stat-val" style="color: #1d4ed8;">Rs. ${customerFilteredSummary.totalRevenue.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card">
            <div class="stat-title">TOTAL COST</div>
            <div class="stat-val" style="color: #475569;">Rs. ${customerFilteredSummary.totalCost.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card" style="background: #1e1b4b; border-color: #1e1b4b;">
            <div class="stat-title" style="color: #cbd5e1;">TOTAL PROFIT</div>
            <div class="stat-val" style="color: ${customerFilteredSummary.totalProfit >= 0 ? '#4ade80' : '#f87171'};">
              Rs. ${customerFilteredSummary.totalProfit.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="text-align: center;">SR #</th>
              <th>CUSTOMER NAME</th>
              <th style="text-align: center;">ACC NO</th>
              <th style="text-align: center;">BILLS</th>
              <th class="num">TOTAL SALES (RS.)</th>
              <th class="num">TOTAL COST (RS.)</th>
              <th class="num">TOTAL PROFIT (RS.)</th>
              <th style="text-align: center;">PROFIT MARGIN</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows || '<tr><td colspan="8" style="text-align:center; padding: 20px;">No customer records found for this period.</td></tr>'}
          </tbody>
          <tfoot>
            <tr class="footer-tr">
              <td colspan="4" style="text-align: right;">GRAND TOTALS (${customerWiseProfitData.length} CUSTOMERS)</td>
              <td class="num">Rs. ${customerFilteredSummary.totalRevenue.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
              <td class="num">Rs. ${customerFilteredSummary.totalCost.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
              <td class="num">Rs. ${customerFilteredSummary.totalProfit.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: center;">${customerFilteredSummary.marginPct}%</td>
            </tr>
          </tfoot>
        </table>

        <div class="footer-signatures">
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Prepared By (Cashier)</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Audited By (Accounts)</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Approved By (Manager)</div>
          </div>
        </div>

        <div class="footer-stamp">
          <div>Customer-wise Sales & Profit Analytics • Huzaifa ERP POS System</div>
          <div>Official Record • Page 1 of 1</div>
        </div>
      </body>
      </html>
    `;

    printViaIframe(htmlContent);
  };

  // ─────────────────────────────────────────────────────────────
  // TAB 5: PRESENT STOCK COST VALUATION ENGINE
  // ─────────────────────────────────────────────────────────────
  const stockValuationData = useMemo(() => {
    let totalItemsCount = 0;
    let totalUnitsCount = 0;
    let totalStockCostAmount = 0;
    let totalStockSaleAmount = 0;

    const items = productsList.map((p, idx) => {
      const qty = Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.stock !== undefined ? p.stock : 0)) || 0;
      const unitCost = Number(p.costPrice !== undefined && p.costPrice > 0 ? p.costPrice : (p.purchasePrice !== undefined && p.purchasePrice > 0 ? p.purchasePrice : (p.tradePrice || 0))) || 0;
      const unitSale = Number(p.retailPrice !== undefined && p.retailPrice > 0 ? p.retailPrice : (p.tradePrice || 0)) || 0;

      const totalCostAmt = qty * unitCost;
      const totalSaleAmt = qty * unitSale;
      const expectedProfit = totalSaleAmt - totalCostAmt;

      if (qty > 0) {
        totalItemsCount += 1;
        totalUnitsCount += qty;
        totalStockCostAmount += totalCostAmt;
        totalStockSaleAmount += totalSaleAmt;
      }

      return {
        id: p.id || idx,
        code: p.productCode || String(idx + 1),
        name: p.name || 'Unnamed Product',
        category: p.category || 'General',
        batchNo: p.batchNo || 'B-101',
        qty,
        unitCost,
        unitSale,
        totalCostAmt,
        totalSaleAmt,
        expectedProfit,
      };
    });

    let filteredItems = items;
    if (stockSearchQuery.trim()) {
      const q = stockSearchQuery.toLowerCase().trim();
      filteredItems = filteredItems.filter(
        (it) =>
          it.name.toLowerCase().includes(q) ||
          String(it.code).toLowerCase().includes(q) ||
          it.category.toLowerCase().includes(q) ||
          it.batchNo.toLowerCase().includes(q)
      );
    }

    if (selectedStockCategory !== 'ALL') {
      filteredItems = filteredItems.filter((it) => it.category === selectedStockCategory);
    }

    const filteredCostTotal = filteredItems.reduce((sum, i) => sum + i.totalCostAmt, 0);
    const filteredSaleTotal = filteredItems.reduce((sum, i) => sum + i.totalSaleAmt, 0);
    const filteredUnitsTotal = filteredItems.reduce((sum, i) => sum + i.qty, 0);

    const categories = ['ALL', ...Array.from(new Set(items.map((i) => i.category).filter(Boolean)))];

    return {
      allItems: items,
      filteredItems,
      totalItemsCount,
      totalUnitsCount,
      totalStockCostAmount,
      totalStockSaleAmount,
      totalExpectedProfit: totalStockSaleAmount - totalStockCostAmount,
      filteredCostTotal,
      filteredSaleTotal,
      filteredUnitsTotal,
      categories,
    };
  }, [productsList, stockSearchQuery, selectedStockCategory]);

  if (loading) {
    return (
      <div className={`p-8 text-center font-mono flex items-center justify-center gap-3 ${isLight ? 'text-blue-800 bg-slate-50' : 'text-blue-300 bg-[#04060c]'}`}>
        <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
        <span>Loading Real-Time Profit Analytics & Invoices...</span>
      </div>
    );
  }

  return (
    <div className={`p-4 md:p-6 max-w-7xl mx-auto space-y-5 select-none font-sans min-h-screen transition-colors duration-200 ${
      isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#04060c] text-slate-100'
    }`}>
      {/* HEADER SECTION & REAL-TIME SYNC BADGE */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4 border-slate-300/60 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-1">
            <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>Pharmacy ERP</span>
            <span className={isLight ? 'text-slate-400' : 'text-slate-600'}>/</span>
            <span className="text-emerald-600 font-bold">Real-Time Profit Analytics</span>
          </div>
          <h2 className={`text-2xl font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
            Daily Sales & Profit Report Dashboard
          </h2>
        </div>

        {/* Global Connectivity & Manual Refresh & Stock Valuation Button */}
        <div className="flex items-center gap-3 font-mono flex-wrap">
          <button
            onClick={() => setActiveTab('stock-amount')}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-700 hover:to-indigo-700 text-white font-extrabold text-xs shadow-md shadow-purple-600/30 transition-all flex items-center gap-2 cursor-pointer border border-purple-400/40"
            title="Click to view item-wise present stock cost valuation and total amount"
          >
            <Package className="w-4 h-4 text-purple-200" />
            <span>📦 DETAILED STOCK AMOUNT</span>
          </button>

          <button
            onClick={() => fetchDashboardData(true)}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-xs border transition-all cursor-pointer ${
              isOnline
                ? isLight
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                  : 'bg-emerald-950/80 text-emerald-300 border-emerald-700 hover:bg-emerald-900'
                : isLight
                  ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                  : 'bg-rose-950/80 text-rose-300 border-rose-700 hover:bg-rose-900'
            }`}
            title="PostgreSQL Real-Time Data Feed (Auto 3s Sync)"
          >
            <span className={`w-2.5 h-2.5 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></span>
            <span>{isOnline ? '🟢 Live PostgreSQL Feed' : '🔴 Connection Offline'}</span>
            <RefreshCw className={`w-3.5 h-3.5 ml-1 ${isRefreshing ? 'animate-spin text-blue-600' : 'text-slate-400'}`} />
          </button>
          <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            Sync: {lastSyncTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>
      </div>

      {/* TOP NAVIGATION TABS (MATCHING REFERENCE UI DESIGN) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-300 dark:border-slate-800 font-mono text-xs">
        <button
          onClick={() => setActiveTab('daily-sale')}
          className={`px-4 py-2 rounded-xl font-extrabold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'daily-sale'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
              : isLight
                ? 'bg-white hover:bg-slate-200 text-slate-700 border border-slate-300'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Invoice-wise Report (Daily Sale & Profit)</span>
        </button>

        <button
          onClick={() => setActiveTab('profit-chart')}
          className={`px-4 py-2 rounded-xl font-extrabold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'profit-chart'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : isLight
                ? 'bg-white hover:bg-slate-200 text-slate-700 border border-slate-300'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Profit Chart (Monthly & Annual)</span>
        </button>

        <button
          onClick={() => setActiveTab('item-profit')}
          className={`px-4 py-2 rounded-xl font-extrabold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'item-profit'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
              : isLight
                ? 'bg-white hover:bg-slate-200 text-slate-700 border border-slate-300'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Product-wise Profit/Loss</span>
        </button>

        <button
          onClick={() => setActiveTab('customer-profit')}
          className={`px-4 py-2 rounded-xl font-extrabold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'customer-profit'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : isLight
                ? 'bg-white hover:bg-slate-200 text-slate-700 border border-slate-300'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Customer-wise Profit/Loss</span>
        </button>

        <button
          onClick={() => setActiveTab('stock-amount')}
          className={`px-4 py-2 rounded-xl font-extrabold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'stock-amount'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
              : isLight
                ? 'bg-white hover:bg-slate-200 text-slate-700 border border-slate-300'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>📦 Detailed Stock Valuation Report</span>
        </button>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* TAB 1: DAILY SALE & INVOICE PROFIT BREAKDOWN                 */}
      {/* ───────────────────────────────────────────────────────────── */}
      {activeTab === 'daily-sale' && (
        <div className="space-y-5">
          {/* Advanced Multi-Criteria Filter Controls Panel */}
          <div className={`p-4 rounded-2xl border space-y-3 font-mono shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#080d1a] border-slate-800'
          }`}>
            {/* Row 1: Quick Presets, Search & Print Action */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              {/* Quick Presets */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-black text-slate-500 uppercase mr-1 flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-emerald-500" />
                  <span>PRESETS:</span>
                </span>
                <button
                  onClick={() => { setDateFilterPreset('today'); setSelectedDate(getLocalDateIso(new Date())); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    dateFilterPreset === 'today'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/30'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  Today
                </button>
                <button
                  onClick={() => {
                    setDateFilterPreset('yesterday');
                    const d = new Date();
                    d.setDate(d.getDate() - 1);
                    setSelectedDate(getLocalDateIso(d));
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    dateFilterPreset === 'yesterday'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/30'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  Yesterday
                </button>
                <button
                  onClick={() => setDateFilterPreset('week')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    dateFilterPreset === 'week'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-600/30'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  This Week
                </button>
                <button
                  onClick={() => setDateFilterPreset('month')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    dateFilterPreset === 'month'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/30'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  This Month
                </button>
                <button
                  onClick={() => setDateFilterPreset('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    dateFilterPreset === 'all'
                      ? 'bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-600/30'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  All Dates
                </button>
                <button
                  onClick={() => setDateFilterPreset('custom')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    dateFilterPreset === 'custom'
                      ? 'bg-amber-600 text-white border-amber-600 shadow-md shadow-amber-600/30'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  Custom Range
                </button>
              </div>

              {/* Fast Search & PDF Print Button */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={invoiceSearchQuery}
                    onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                    placeholder="Search Inv #, Customer, Salesman..."
                    className={`w-full pl-9 pr-7 py-1.5 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                  {invoiceSearchQuery && (
                    <button
                      onClick={() => setInvoiceSearchQuery('')}
                      className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 font-bold text-xs cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <button
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs border flex items-center gap-1.5 transition-all cursor-pointer ${
                    showAdvancedFilters || paymentMethodFilter !== 'ALL' || statusFilter !== 'ALL' || minAmount || maxAmount
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{showAdvancedFilters ? 'Hide Filters' : 'Filters'}</span>
                </button>

                <button
                  onClick={handlePrintDailySalesReportPDF}
                  className="px-3.5 py-1.5 rounded-xl font-black text-xs bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-md shadow-purple-600/30 flex items-center gap-1.5 cursor-pointer transition-all border border-purple-400/40"
                  title="Print / Export Daily Sales & Profit Audit Report PDF"
                >
                  <Printer className="w-3.5 h-3.5 text-white" />
                  <span>📄 PRINT REPORT PDF</span>
                </button>
              </div>
            </div>

            {/* Row 2: Date Picker / Custom Range & Dropdown Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3 flex-wrap">
                {dateFilterPreset === 'custom' ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500 uppercase">FROM:</span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className={`px-2.5 py-1 rounded-xl border text-xs font-bold ${
                        isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                      }`}
                    />
                    <span className="text-[11px] font-bold text-slate-500 uppercase">TO:</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className={`px-2.5 py-1 rounded-xl border text-xs font-bold ${
                        isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                      }`}
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500 uppercase">TARGET DATE:</span>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => {
                        setSelectedDate(e.target.value);
                        setDateFilterPreset('single');
                      }}
                      className={`px-2.5 py-1 rounded-xl border text-xs font-bold ${
                        isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-emerald-300'
                      }`}
                    />
                  </div>
                )}

                {/* Payment Method Filter */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">PAYMENT:</span>
                  <select
                    value={paymentMethodFilter}
                    onChange={(e) => setPaymentMethodFilter(e.target.value)}
                    className={`px-2.5 py-1 rounded-xl border font-bold text-xs ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    <option value="ALL">All Methods</option>
                    <option value="Cash">💵 Cash Only</option>
                    <option value="Bank">💳 Bank / Card / IBFT</option>
                    <option value="Credit">📋 Credit / On Account</option>
                  </select>
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">STATUS:</span>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className={`px-2.5 py-1 rounded-xl border font-bold text-xs ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    <option value="ALL">All Invoices</option>
                    <option value="Active">✅ Active Bills</option>
                    <option value="Returned">🔄 Returned Bills</option>
                  </select>
                </div>
              </div>

              <div className="text-xs font-bold text-slate-500 flex items-center gap-2">
                <span>Showing <span className="text-emerald-500 font-black">{dailyMetrics.count}</span> Bills</span>
                {(paymentMethodFilter !== 'ALL' || statusFilter !== 'ALL' || invoiceSearchQuery || minAmount || maxAmount) && (
                  <button
                    onClick={handleResetFilters}
                    className="text-[11px] font-bold text-rose-500 hover:text-rose-600 underline cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>

            {/* Expandable Advanced Filters Drawer */}
            {showAdvancedFilters && (
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-300 dark:border-slate-800 flex flex-wrap items-center gap-4 text-xs font-bold">
                {availableSalesmen.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 uppercase">SALESMAN:</span>
                    <select
                      value={salesmanFilter}
                      onChange={(e) => setSalesmanFilter(e.target.value)}
                      className={`px-2.5 py-1 rounded-xl border ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                      }`}
                    >
                      <option value="ALL">All Salesmen</option>
                      {availableSalesmen.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <span className="text-slate-500 uppercase">MIN AMOUNT:</span>
                  <input
                    type="number"
                    value={minAmount}
                    onChange={(e) => setMinAmount(e.target.value)}
                    placeholder="Min Rs."
                    className={`w-24 px-2 py-1 rounded-xl border ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-slate-500 uppercase">MAX AMOUNT:</span>
                  <input
                    type="number"
                    value={maxAmount}
                    onChange={(e) => setMaxAmount(e.target.value)}
                    placeholder="Max Rs."
                    className={`w-24 px-2 py-1 rounded-xl border ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Payment Collection Summary Strip */}
          <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-around gap-4 font-mono text-xs shadow-xs ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#070c18] border-slate-800'
          }`}>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 font-bold">💵 Cash Collected:</span>
              <span className="font-black text-sm text-emerald-600 dark:text-emerald-400">Rs. {dailyMetrics.cashCollected.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 font-bold">💳 Bank / IBFT:</span>
              <span className="font-black text-sm text-blue-600 dark:text-blue-400">Rs. {dailyMetrics.bankCollected.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600 font-bold">📋 Credit Sales:</span>
              <span className="font-black text-sm text-purple-600 dark:text-purple-400">Rs. {dailyMetrics.creditSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 font-bold">📊 Avg Order Value (AOV):</span>
              <span className="font-black text-sm text-indigo-600 dark:text-indigo-400">Rs. {dailyMetrics.avgOrderValue.toLocaleString('en-PK', { minimumFractionDigits: 2 })} / bill</span>
            </div>
          </div>

          {/* Top 5 Profit Products Widget */}
          {topProfitProductsOfDay.length > 0 && (
            <div className={`p-4 rounded-2xl border font-mono text-xs shadow-xs ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#070c18] border-slate-800'
            }`}>
              <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="font-black uppercase text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  Top Profit-Generating Products for Selected Period
                </span>
                <span className="text-[10px] text-slate-400 font-bold uppercase">Top 5 Items</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {topProfitProductsOfDay.map((prod, idx) => (
                  <div
                    key={prod.name + idx}
                    className={`p-2.5 rounded-xl border flex flex-col justify-between ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-black text-xs truncate" title={prod.name}>{prod.name}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{prod.qty} Units Sold</div>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center">
                      <span className="text-[10px] text-slate-500">Profit:</span>
                      <span className="font-black text-emerald-600 dark:text-emerald-400 text-xs">
                        +Rs. {prod.profit.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Daily Financial Summary Metric Cards: 6-Card Grid including Expenses & Final Net Profit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 font-mono">
            {/* 1. Gross Sales (Without Returns) */}
            <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#070c18] border-slate-800'
            }`}>
              <span className="text-[10px] font-bold text-slate-500 uppercase">Gross Sales (No Return)</span>
              <p className={`text-xl font-black mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Rs. {dailyMetrics.grossSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[10px] text-blue-500 font-semibold mt-2">
                Active Bills: {dailyMetrics.activeCount}
              </span>
            </div>

            {/* 2. Sales Returns (Deducted) */}
            <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs ${
              dailyMetrics.returnedSales > 0
                ? isLight ? 'bg-rose-50 border-rose-300' : 'bg-rose-950/40 border-rose-800'
                : isLight ? 'bg-white border-slate-200' : 'bg-[#070c18] border-slate-800'
            }`}>
              <span className="text-[10px] font-bold text-rose-500 uppercase">Sales Returns (Minus)</span>
              <p className="text-xl font-black mt-1 text-rose-600 dark:text-rose-400">
                -Rs. {dailyMetrics.returnedSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[10px] text-rose-500 font-semibold mt-2">
                {dailyMetrics.returnedCount} Returned Invoices
              </span>
            </div>

            {/* 3. Net Sales (With Returns Deducted) */}
            <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#070c18] border-slate-800'
            }`}>
              <span className="text-[10px] font-bold text-slate-500 uppercase">Net Sales (With Return)</span>
              <p className={`text-xl font-black mt-1 ${isLight ? 'text-indigo-900' : 'text-indigo-300'}`}>
                Rs. {dailyMetrics.netSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[10px] text-indigo-500 font-semibold mt-2">Net Revenue Total</span>
            </div>

            {/* 4. Invoice Gross Profit */}
            <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#070c18] border-slate-800'
            }`}>
              <span className="text-[10px] font-bold text-slate-500 uppercase">Invoice Gross Profit</span>
              <p className="text-xl font-black mt-1 text-teal-600 dark:text-teal-300">
                Rs. {dailyMetrics.netProfit.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[10px] text-teal-500 font-semibold mt-2">
                Margin: {dailyMetrics.margin}%
              </span>
            </div>

            {/* 5. Expenses, Rent & Salaries (Minus) */}
            <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs ${
              dailyExpensesTotal > 0
                ? isLight ? 'bg-amber-50 border-amber-300' : 'bg-amber-950/40 border-amber-800'
                : isLight ? 'bg-white border-slate-200' : 'bg-[#070c18] border-slate-800'
            }`}>
              <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase">
                Expenses & Shop Rent (Minus)
              </span>
              <p className="text-xl font-black mt-1 text-amber-700 dark:text-amber-300">
                -Rs. {dailyExpensesTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold mt-2">
                {dailyExpensesList.length} Vouchers / Slips
              </span>
            </div>

            {/* 6. Final Shop Net Profit (After Expenses, Rent & Salaries) */}
            <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-md ${
              finalNetProfitAfterExpenses >= 0
                ? isLight ? 'bg-emerald-100 border-emerald-400 text-emerald-950' : 'bg-emerald-950/80 border-emerald-600 text-emerald-200'
                : isLight ? 'bg-rose-100 border-rose-400 text-rose-950' : 'bg-rose-950/80 border-rose-600 text-rose-200'
            }`}>
              <span className={`text-[10px] font-black uppercase tracking-wider ${
                finalNetProfitAfterExpenses >= 0 ? 'text-emerald-800 dark:text-emerald-300' : 'text-rose-800 dark:text-rose-300'
              }`}>
                FINAL NET PROFIT (AFTER EXPENSES & RENT)
              </span>
              <p className={`text-2xl font-black mt-1 ${
                finalNetProfitAfterExpenses >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
              }`}>
                Rs. {finalNetProfitAfterExpenses.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </p>
              <div className="text-[10px] font-bold mt-2 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  {finalNetProfitAfterExpenses >= 0 ? <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <ArrowDownRight className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
                  <span>After Salaries, Rent & Expenses</span>
                </span>
              </div>
            </div>
          </div>

          {/* Date-wise Invoice Datagrid Table (Every Invoice showing Profit!) */}
          <div className={`border rounded-2xl overflow-hidden shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#060b17] border-slate-800'
          }`}>
            <div className="px-4 py-3 border-b flex items-center justify-between bg-slate-50 dark:bg-slate-900/80 border-slate-300 dark:border-slate-800 font-mono text-xs">
              <span className="font-extrabold uppercase text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-500" />
                Invoices & Profit Breakdown ({selectedDate || 'All Dates'})
              </span>
              <span className="text-[11px] text-slate-500 font-bold">
                Click any invoice row to expand itemized cost & profit
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className={`border-b font-black uppercase text-[11px] ${
                    isLight ? 'bg-slate-200 text-slate-900 border-slate-300' : 'bg-[#0a1224] text-blue-300 border-slate-800'
                  }`}>
                    <th className="py-2.5 px-3 text-center w-28">Invoice No</th>
                    <th className="py-2.5 px-3 text-left">Time</th>
                    <th className="py-2.5 px-4 text-left">Customer Name</th>
                    <th className="py-2.5 px-3 text-center">Payment</th>
                    <th className="py-2.5 px-3 text-right">Total Sale</th>
                    <th className="py-2.5 px-3 text-right">Total Cost</th>
                    <th className="py-2.5 px-4 text-right">Profit (Rs.)</th>
                    <th className="py-2.5 px-3 text-center">Margin</th>
                    <th className="py-2.5 px-3 text-center w-24">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {dailyFilteredInvoices.length > 0 ? (
                    dailyFilteredInvoices.map((inv) => {
                      const isExpanded = expandedInvoiceId === inv.id;
                      const isReturned = Boolean(inv.isReturned || inv.status === 'Returned');
                      const isProfitPositive = (inv.profit || 0) >= 0;

                      return (
                        <React.Fragment key={inv.id || inv.invoiceNo}>
                          <tr
                            onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                            className={`transition-colors cursor-pointer ${
                              isExpanded
                                ? isLight ? 'bg-emerald-50/70 font-bold' : 'bg-emerald-950/40 font-bold'
                                : isReturned
                                  ? isLight ? 'bg-rose-50/70 hover:bg-rose-100/70' : 'bg-rose-950/20 hover:bg-rose-950/40'
                                  : isLight ? 'hover:bg-slate-100' : 'hover:bg-[#0c162d]'
                            }`}
                          >
                            <td className="py-2.5 px-3 text-center font-extrabold text-blue-600 dark:text-cyan-400">
                              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                <span>#{inv.invoiceNo}</span>
                                {isReturned && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-rose-600 text-white uppercase tracking-wider animate-pulse">
                                    RETURNED
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-500 font-semibold text-[11px]">
                              {inv.dateIso} {inv.timeStr}
                            </td>
                            <td className={`py-2.5 px-4 font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                              <div>{inv.customerName}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                                  Salesman: {inv.salesman || 'Counter'}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {isReturned ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-rose-200 dark:bg-rose-900/80 text-rose-800 dark:text-rose-200">
                                  {inv.returnRefundMethod ? `Ret: ${inv.returnRefundMethod}` : 'Returned'}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  {inv.paymentMethod}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-black text-slate-900 dark:text-slate-100">
                              <span className={isReturned ? 'line-through text-rose-500 opacity-80' : ''}>
                                Rs. {safeFixed(inv.totalAmount, 2)}
                              </span>
                              {isReturned && (
                                <span className="block text-[9px] text-rose-600 dark:text-rose-400 font-extrabold">
                                  (Returned)
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-slate-500 dark:text-slate-400">
                              Rs. {safeFixed(inv.totalCost, 2)}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              {isReturned ? (
                                <span className="px-2 py-1 rounded-lg font-black text-xs inline-block bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
                                  -Rs. {safeFixed(inv.profit, 2)} (Ret)
                                </span>
                              ) : (
                                <span className={`px-2 py-1 rounded-lg font-black text-xs inline-block ${
                                  isProfitPositive
                                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                                    : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-700'
                                }`}>
                                  {isProfitPositive ? '+' : ''}Rs. {safeFixed(inv.profit, 2)}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-teal-600 dark:text-teal-400">
                              {isReturned ? '0%' : `${inv.marginPct}%`}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedInvoiceId(isExpanded ? null : inv.id);
                                }}
                                className="px-2 py-1 rounded text-[10px] font-bold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer transition-all flex items-center gap-1 mx-auto"
                              >
                                <span>{isExpanded ? 'Hide' : 'Items'}</span>
                                {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>
                            </td>
                          </tr>

                          {/* Nested Itemized Profit Breakdown */}
                          {isExpanded && (
                            <tr>
                              <td colSpan={9} className="p-3 bg-slate-900 text-slate-100 border-y-2 border-emerald-500 font-mono text-xs">
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400 border-b border-slate-700 pb-1 uppercase flex-wrap gap-2">
                                    <span>📦 Item-by-Item Profit Breakdown for Invoice #{inv.invoiceNo}</span>
                                    <div className="flex items-center gap-3">
                                      <span className="text-amber-300 font-mono">Salesman: {inv.salesman || 'Counter'}</span>
                                      <span>Items: {(inv.enrichedItems || []).length}</span>
                                    </div>
                                  </div>

                                  <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-[11px]">
                                      <thead>
                                        <tr className="bg-slate-800 text-slate-300 uppercase font-black">
                                          <th className="py-1.5 px-2">Code</th>
                                          <th className="py-1.5 px-3">Item Name</th>
                                          <th className="py-1.5 px-2 text-center">Qty</th>
                                          <th className="py-1.5 px-2 text-center">Bonus</th>
                                          <th className="py-1.5 px-2 text-right">Sale T.P</th>
                                          <th className="py-1.5 px-2 text-right">Unit Cost</th>
                                          <th className="py-1.5 px-2 text-right">Total Net</th>
                                          <th className="py-1.5 px-2 text-right">Total Cost</th>
                                          <th className="py-1.5 px-3 text-right">Item Profit</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-800">
                                        {(inv.enrichedItems || []).map((it, idx) => (
                                          <tr key={idx} className="hover:bg-slate-800/60">
                                            <td className="py-1 px-2 text-cyan-400 font-bold">#{it.code || 'N/A'}</td>
                                            <td className="py-1 px-3 text-white font-bold">{it.name || 'Product'}</td>
                                            <td className="py-1 px-2 text-center font-extrabold text-amber-300">{it.qty}</td>
                                            <td className="py-1 px-2 text-center font-extrabold text-purple-300">
                                              {it.bonus > 0 ? `+${it.bonus}` : '0'}
                                            </td>
                                            <td className="py-1 px-2 text-right">Rs. {safeFixed(it.unitPrice, 2)}</td>
                                            <td className="py-1 px-2 text-right text-slate-400">Rs. {safeFixed(it.unitCost, 2)}</td>
                                            <td className="py-1 px-2 text-right text-white font-bold">Rs. {safeFixed(it.itemRevenue, 2)}</td>
                                            <td className="py-1 px-2 text-right text-slate-300 font-semibold">
                                              <span>Rs. {safeFixed(it.itemCostTotal, 2)}</span>
                                              {it.bonus > 0 && (
                                                <span className="block text-[8.5px] text-purple-300 font-normal">
                                                  ({it.totalUnits} units cost)
                                                </span>
                                              )}
                                            </td>
                                            <td className="py-1 px-3 text-right font-black">
                                              <span className={(it.itemProfit || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                                {(it.itemProfit || 0) >= 0 ? '+' : ''}Rs. {safeFixed(it.itemProfit, 2)} ({it.marginPct || '0.0'}%)
                                              </span>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500 font-bold">
                        No sales recorded for selected date ({selectedDate}). Try picking another date.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Daily Operational Expenses & Salary Disbursements Table */}
          <div className={`border rounded-2xl overflow-hidden shadow-xs font-mono text-xs ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800'
          }`}>
            <div className={`px-4 py-3 border-b flex items-center justify-between font-bold uppercase ${
              isLight ? 'bg-amber-50 text-amber-900 border-amber-200' : 'bg-amber-950/60 text-amber-300 border-amber-900'
            }`}>
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-amber-500" />
                <span>💸 Operational Expenses & Salary Disbursements ({selectedDate || 'All Dates'})</span>
              </div>
              <div className="text-xs font-black">
                Total Expenses: <span className="text-rose-600 dark:text-rose-400">Rs. {dailyExpensesTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className={`border-b font-extrabold uppercase text-[11px] ${
                    isLight ? 'bg-slate-100 text-slate-700 border-slate-300' : 'bg-slate-900 text-slate-300 border-slate-800'
                  }`}>
                    <th className="py-2.5 px-3">Voucher #</th>
                    <th className="py-2.5 px-3">Expense / Salary Title</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-center">Payment Method</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-right">Amount (PKR)</th>
                    <th className="py-2.5 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                  {dailyExpensesList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500 font-semibold">
                        No operational expenses or salary payouts logged on this date.
                      </td>
                    </tr>
                  ) : (
                    dailyExpensesList.map((exp) => (
                      <tr key={exp.id} className={`transition-colors hover:${isLight ? 'bg-amber-50/50' : 'bg-slate-900/60'}`}>
                        <td className={`py-2.5 px-3 font-bold ${isLight ? 'text-indigo-900' : 'text-indigo-300'}`}>
                          {exp.voucherNo || 'EV-EXP'}
                        </td>
                        <td className={`py-2.5 px-3 font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                          {exp.title || exp.category}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            exp.category && exp.category.toLowerCase().includes('salary')
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                              : 'bg-amber-950 text-amber-300 border-amber-700'
                          }`}>
                            {exp.category || 'Expense'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            exp.paymentMethod && exp.paymentMethod.toLowerCase().includes('cash')
                              ? 'bg-blue-950 text-blue-300 border-blue-700'
                              : 'bg-indigo-950 text-indigo-300 border-indigo-700'
                          }`}>
                            {exp.paymentMethod || 'Cash'}
                          </span>
                        </td>
                        <td className={`py-2.5 px-3 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          {exp.description || 'General Shop Expense'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-rose-600 dark:text-rose-400">
                          -Rs. {Number(exp.amount || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditExpense(exp)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                                isLight
                                  ? 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                                  : 'bg-blue-950/80 border-blue-700 text-blue-300 hover:bg-blue-900'
                              }`}
                              title="Edit Expense"
                            >
                              ✏️ Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(exp)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                                isLight
                                  ? 'bg-rose-50 border-rose-300 text-rose-900 hover:bg-rose-100'
                                  : 'bg-rose-950/80 border-rose-700 text-rose-300 hover:bg-rose-900'
                              }`}
                              title="Delete Expense"
                            >
                              🗑️ Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* TAB 2: PROFIT CHART (MONTHLY & ANNUAL - MATCHING SCREENSHOT 2) */}
      {/* ───────────────────────────────────────────────────────────── */}
      {activeTab === 'profit-chart' && (
        <div className="space-y-6">
          {/* Header Controls */}
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 font-mono ${
            isLight ? 'bg-white border-slate-300 shadow-xs' : 'bg-[#080d1a] border-slate-800'
          }`}>
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-slate-500 uppercase">Select Year:</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-black font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040812] border-slate-700 text-blue-200'
                }`}
              >
                <option value={2026}>2026</option>
                <option value={2025}>2025</option>
                <option value={2024}>2024</option>
              </select>
            </div>

            <div className="flex items-center gap-4 text-xs font-bold flex-wrap">
              <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <span className="w-3 h-3 rounded-xs bg-emerald-500 inline-block"></span>
                <span>Gross Profit: Rs. {monthlyProfitData.annualGrossTotal.toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <span className="w-3 h-3 rounded-xs bg-amber-500 inline-block"></span>
                <span>Shop Expenses: Rs. {monthlyProfitData.annualGeneralExpensesTotal.toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                <span className="w-3 h-3 rounded-xs bg-purple-500 inline-block"></span>
                <span>HR Staff Salaries: Rs. {monthlyProfitData.annualSalariesTotal.toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                <span className="w-3 h-3 rounded-xs bg-rose-500 inline-block"></span>
                <span>Shop Rent: Rs. {monthlyProfitData.annualRentTotal.toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-black">
                <span className="w-3 h-3 rounded-xs bg-blue-500 inline-block"></span>
                <span>Net Monthly Profit: Rs. {monthlyProfitData.annualNetTotal.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Reference UI Data Grid (12 Months Table - Jan to Dec) */}
          <div className={`border rounded-2xl overflow-hidden shadow-md font-mono text-xs ${
            isLight ? 'bg-white border-slate-400' : 'bg-[#060b17] border-slate-800'
          }`}>
            <div className="bg-slate-200 dark:bg-slate-900 px-4 py-2 text-center font-black text-base text-blue-600 dark:text-blue-400 border-b border-slate-300 dark:border-slate-800">
              Monthly & Annual Profit Chart Comparison — Year {selectedYear}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className={`border-b font-black text-[11px] uppercase ${
                    isLight ? 'bg-slate-100 text-slate-800 border-slate-300' : 'bg-slate-900 text-blue-300 border-slate-800'
                  }`}>
                    <th className="py-2 px-3 text-left w-48 border-r border-slate-300 dark:border-slate-800">Metric</th>
                    {monthlyProfitData.monthNames.map((m) => (
                      <th key={m} className="py-2 px-2 border-r border-slate-300 dark:border-slate-800">{m}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {/* Row 1: Gross Invoice Profit */}
                  <tr className="bg-emerald-500/10 font-bold">
                    <td className="py-2 px-3 text-left font-black text-emerald-700 dark:text-emerald-400 border-r border-slate-300 dark:border-slate-800">
                      1. Gross Sales Profit
                    </td>
                    {monthlyProfitData.monthlyGross.map((v, i) => (
                      <td key={i} className="py-2 px-2 text-emerald-700 dark:text-emerald-300 border-r border-slate-300 dark:border-slate-800">
                        {v > 0 ? Math.round(v).toLocaleString() : '0'}
                      </td>
                    ))}
                  </tr>

                  {/* Row 2: General Shop Expenses */}
                  <tr className="bg-amber-500/10 font-bold">
                    <td className="py-2 px-3 text-left font-black text-amber-700 dark:text-amber-400 border-r border-slate-300 dark:border-slate-800">
                      2. Shop Expenses (Minus)
                    </td>
                    {monthlyProfitData.monthlyGeneralExpenses.map((v, i) => (
                      <td key={i} className="py-2 px-2 text-amber-700 dark:text-amber-300 border-r border-slate-300 dark:border-slate-800">
                        {v > 0 ? `-${Math.round(v).toLocaleString()}` : '0'}
                      </td>
                    ))}
                  </tr>

                  {/* Row 3: Staff Salaries (HR Payroll) */}
                  <tr className="bg-purple-500/10 font-bold">
                    <td className="py-2 px-3 text-left font-black text-purple-700 dark:text-purple-400 border-r border-slate-300 dark:border-slate-800">
                      3. HR Staff Salaries (Minus)
                    </td>
                    {monthlyProfitData.monthlySalaries.map((v, i) => (
                      <td key={i} className="py-2 px-2 text-purple-700 dark:text-purple-300 border-r border-slate-300 dark:border-slate-800">
                        {v > 0 ? `-${Math.round(v).toLocaleString()}` : '0'}
                      </td>
                    ))}
                  </tr>

                  {/* Row 4: Shop Rent */}
                  <tr className="bg-rose-500/10 font-bold">
                    <td className="py-2 px-3 text-left font-black text-rose-700 dark:text-rose-400 border-r border-slate-300 dark:border-slate-800">
                      4. Shop Rent (Minus)
                    </td>
                    {monthlyProfitData.monthlyRent.map((v, i) => (
                      <td key={i} className="py-2 px-2 text-rose-700 dark:text-rose-300 border-r border-slate-300 dark:border-slate-800">
                        {v > 0 ? `-${Math.round(v).toLocaleString()}` : '0'}
                      </td>
                    ))}
                  </tr>

                  {/* Row 5: Total Expenses */}
                  <tr className="bg-rose-500/20 font-bold">
                    <td className="py-2 px-3 text-left font-black text-rose-800 dark:text-rose-300 border-r border-slate-300 dark:border-slate-800">
                      5. Total Expenses (Sum)
                    </td>
                    {monthlyProfitData.monthlyExpenses.map((v, i) => (
                      <td key={i} className="py-2 px-2 text-rose-800 dark:text-rose-300 border-r border-slate-300 dark:border-slate-800">
                        {v > 0 ? `-${Math.round(v).toLocaleString()}` : '0'}
                      </td>
                    ))}
                  </tr>

                  {/* Row 6: Net Profit */}
                  <tr className="bg-blue-500/20 font-black">
                    <td className="py-2 px-3 text-left font-black text-blue-900 dark:text-blue-300 border-r border-slate-300 dark:border-slate-800">
                      6. Net Profit (After Salaries & Rent)
                    </td>
                    {monthlyProfitData.monthlyNet.map((v, i) => (
                      <td key={i} className={`py-2 px-2 border-r border-slate-300 dark:border-slate-800 ${v >= 0 ? 'text-blue-700 dark:text-cyan-300' : 'text-rose-600 dark:text-rose-400'}`}>
                        {Math.round(v).toLocaleString()}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Reference UI Visual Monthly Bar Chart (Green, Red, Blue Bars - Exact Match) */}
          <div className={`p-6 rounded-2xl border shadow-lg font-mono space-y-4 ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#060b17] border-slate-800'
          }`}>
            <h3 className="text-sm font-black uppercase text-slate-700 dark:text-slate-300 border-b pb-2 border-slate-200 dark:border-slate-800">
              Monthly Profit & Expense Visual Performance Chart (Year {selectedYear})
            </h3>

            {/* Chart Area */}
            <div className="h-64 flex items-end justify-between gap-2 pt-6 pb-2 px-4 border-b border-l border-slate-400 dark:border-slate-700">
              {monthlyProfitData.monthNames.map((month, idx) => {
                const grossVal = monthlyProfitData.monthlyGross[idx];
                const expVal = monthlyProfitData.monthlyExpenses[idx];
                const netVal = monthlyProfitData.monthlyNet[idx];

                const max = monthlyProfitData.maxVal || 100000;
                const grossPct = Math.min(100, Math.max(0, (grossVal / max) * 100));
                const expPct = Math.min(100, Math.max(0, (expVal / max) * 100));
                const netPct = Math.min(100, Math.max(0, (netVal / max) * 100));

                return (
                  <div key={month} className="flex-1 flex flex-col items-center h-full justify-end group">
                    <div className="w-full flex items-end justify-center gap-1 h-full">
                      {/* Gross Profit Bar (Green) */}
                      <div
                        style={{ height: `${grossPct}%` }}
                        className="w-3 bg-emerald-600 hover:bg-emerald-500 rounded-t-xs transition-all relative group/bar cursor-pointer"
                        title={`${month} Profit: Rs. ${grossVal.toLocaleString()}`}
                      />
                      {/* Expenses Bar (Red) */}
                      <div
                        style={{ height: `${expPct}%` }}
                        className="w-3 bg-rose-600 hover:bg-rose-500 rounded-t-xs transition-all relative group/bar cursor-pointer"
                        title={`${month} Expenses: Rs. ${expVal.toLocaleString()}`}
                      />
                      {/* Net Profit Bar (Blue) */}
                      <div
                        style={{ height: `${netPct}%` }}
                        className="w-3 bg-blue-600 hover:bg-blue-500 rounded-t-xs transition-all relative group/bar cursor-pointer"
                        title={`${month} Net Profit: Rs. ${netVal.toLocaleString()}`}
                      />
                    </div>
                    <span className="text-[11px] font-black text-slate-700 dark:text-slate-300 mt-2">{month}</span>
                  </div>
                );
              })}
            </div>

            {/* Chart Legend */}
            <div className="flex items-center justify-center gap-6 pt-2 font-bold text-xs">
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-xs bg-emerald-600 inline-block"></span>
                <span>Profit (Gross)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-xs bg-rose-600 inline-block"></span>
                <span>Expenses</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-xs bg-blue-600 inline-block"></span>
                <span>Net Profit</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* TAB 3: ITEM-WISE PROFIT SEARCH                                 */}
      {/* ───────────────────────────────────────────────────────────── */}
      {activeTab === 'item-profit' && (
        <div className="space-y-5 font-mono">
          {/* Productwise Profit/Loss Period Selector & Search Toolbar */}
          <div className={`p-4 rounded-2xl border space-y-3 shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#080d1a] border-slate-800'
          }`}>
            {/* Row 1: Two-Button Period Selector (Mode Dropdown + Period Value with Left/Right Arrows) */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Button 1: Period Type Dropdown (All Time, Financial Year, Yearly, Quarterly, Monthly, Weekly, Custom Date) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setItemPeriodDropdownOpen((o) => !o)}
                    className={`min-w-[155px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      isLight
                        ? 'bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-300 shadow-xs'
                        : 'bg-sky-950/60 hover:bg-sky-900/60 text-sky-300 border-sky-700/80'
                    }`}
                  >
                    <span>{itemPeriodRange.typeLabel}</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${itemPeriodDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {itemPeriodDropdownOpen && (
                    <div
                      className={`absolute left-0 mt-1.5 w-52 rounded-xl border shadow-xl z-50 overflow-hidden ${
                        isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#0d1426] border-slate-700 text-slate-100'
                      }`}
                    >
                      {ITEM_PERIOD_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setItemPeriodType(opt.value);
                            setItemPeriodOffset(0);
                            setItemPeriodDropdownOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-xs font-semibold border-b last:border-b-0 transition-colors cursor-pointer flex items-center justify-between ${
                            isLight ? 'border-slate-100 hover:bg-sky-50' : 'border-slate-800 hover:bg-sky-950/50'
                          } ${
                            itemPeriodType === opt.value
                              ? isLight
                                ? 'bg-sky-50 text-sky-700 font-extrabold'
                                : 'bg-sky-950/70 text-sky-300 font-extrabold'
                              : ''
                          }`}
                        >
                          <span>{opt.label}</span>
                          {itemPeriodType === opt.value && <CheckCircle2 className="w-3.5 h-3.5 text-sky-500" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Button 2: Related Period Value with Left/Right Arrows (or Showing All Time Details / Custom Date Inputs) */}
                {itemPeriodRange.showArrows ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setItemPeriodOffset((o) => o - 1)}
                      className={`p-2 rounded-xl border transition-all cursor-pointer ${
                        isLight
                          ? 'bg-white hover:bg-sky-50 text-sky-600 border-slate-300'
                          : 'bg-slate-900 hover:bg-sky-950 text-sky-400 border-slate-700'
                      }`}
                      title="Previous Period"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setItemPeriodOffset(0)}
                      className={`min-w-[180px] px-4 py-2 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                        isLight
                          ? 'bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-300 shadow-xs'
                          : 'bg-sky-950/60 hover:bg-sky-900/60 text-sky-300 border-sky-700/80'
                      }`}
                      title="Click to jump back to current period"
                    >
                      {itemPeriodRange.periodLabel}
                    </button>

                    <button
                      type="button"
                      onClick={() => setItemPeriodOffset((o) => o + 1)}
                      className={`p-2 rounded-xl border transition-all cursor-pointer ${
                        isLight
                          ? 'bg-white hover:bg-sky-50 text-sky-600 border-slate-300'
                          : 'bg-slate-900 hover:bg-sky-950 text-sky-400 border-slate-700'
                      }`}
                      title="Next Period"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                ) : itemPeriodType === 'custom' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-500">From:</span>
                      <input
                        type="date"
                        value={itemCustomStartDate}
                        onChange={(e) => setItemCustomStartDate(e.target.value)}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                          isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040812] border-slate-700 text-sky-200'
                        }`}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-500">To:</span>
                      <input
                        type="date"
                        value={itemCustomEndDate}
                        onChange={(e) => setItemCustomEndDate(e.target.value)}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                          isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040812] border-slate-700 text-sky-200'
                        }`}
                      />
                    </div>
                  </div>
                ) : (
                  <span className="text-xs font-bold text-sky-600 dark:text-sky-400 px-2">
                    {itemPeriodRange.detailText}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {itemPeriodRange.showArrows && (
                  <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hidden sm:inline">
                    {itemPeriodRange.detailText}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handlePrintItemProfitReport}
                  className="px-3 py-1.5 rounded-xl text-xs font-black bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print P&L</span>
                </button>
              </div>
            </div>

            {/* Row 2: Search Input Bar */}
            <div className="flex items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-teal-500 shrink-0" />
              <input
                type="text"
                value={itemSearchQuery}
                onChange={(e) => setItemSearchQuery(e.target.value)}
                placeholder="Search product profit by item name or product code..."
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                  isLight ? 'bg-slate-50 border border-slate-300 text-slate-900' : 'bg-[#040812] border border-slate-700 text-teal-200'
                }`}
              />
            </div>
          </div>

          {/* Productwise Profit/Loss Datagrid Table */}
          <div className={`border rounded-2xl overflow-hidden shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#060b17] border-slate-800'
          }`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b font-black uppercase text-[11px] ${
                    isLight ? 'bg-slate-200 text-slate-900 border-slate-300' : 'bg-[#0a1224] text-teal-300 border-slate-800'
                  }`}>
                    <th className="py-2.5 px-3 text-center w-24">Code</th>
                    <th className="py-2.5 px-4 text-left">Product Name</th>
                    <th className="py-2.5 px-3 text-center">Qty Sold</th>
                    <th className="py-2.5 px-3 text-right">Sales (PKR) (+)</th>
                    <th className="py-2.5 px-3 text-right">Cost of Goods Sold (PKR) (-)</th>
                    <th className="py-2.5 px-4 text-right">Net Profit/Loss (PKR)</th>
                    <th className="py-2.5 px-3 text-center">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {itemWiseProfitData.length > 0 ? (
                    itemWiseProfitData.map((item, idx) => {
                      const marginPct = item.totalRevenue > 0 ? safeFixed((item.totalProfit / item.totalRevenue) * 100, 1) : '0.0';
                      return (
                        <tr key={idx} className={isLight ? 'hover:bg-slate-100' : 'hover:bg-[#0c162d]'}>
                          <td className="py-2.5 px-3 text-center font-bold text-cyan-600 dark:text-cyan-400">
                            #{item.code}
                          </td>
                          <td className={`py-2.5 px-4 font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                            {item.name}
                          </td>
                          <td className="py-2.5 px-3 text-center font-black text-amber-600 dark:text-amber-300">
                            {item.totalQty} units
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                            Rs. {safeFixed(item.totalRevenue, 2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-500">
                            Rs. {safeFixed(item.totalCost, 2)}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span className={`px-2 py-1 rounded-lg font-black text-xs inline-block ${
                              item.totalProfit >= 0
                                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                                : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-700'
                            }`}>
                              {item.totalProfit >= 0 ? '+' : ''}Rs. {safeFixed(item.totalProfit, 2)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-teal-600 dark:text-teal-400">
                            {marginPct}%
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 font-bold">
                        No product items found for {itemPeriodRange.periodLabel}.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className={`border-t-2 font-black text-xs ${
                    isLight ? 'bg-slate-100 text-slate-900 border-slate-300' : 'bg-[#0a1224] text-slate-100 border-slate-700'
                  }`}>
                    <td colSpan={2} className="py-3 px-4 uppercase">Total</td>
                    <td className="py-3 px-3 text-center text-amber-600 dark:text-amber-300">
                      {itemWiseTotals.totalQty} units
                    </td>
                    <td className="py-3 px-3 text-right">
                      Rs. {safeFixed(itemWiseTotals.totalRevenue, 2)}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-500">
                      Rs. {safeFixed(itemWiseTotals.totalCost, 2)}
                    </td>
                    <td className={`py-3 px-4 text-right ${itemWiseTotals.grossProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {itemWiseTotals.grossProfit >= 0 ? '+' : ''}Rs. {safeFixed(itemWiseTotals.grossProfit, 2)}
                    </td>
                    <td className="py-3 px-3 text-center text-teal-600 dark:text-teal-400">
                      {itemWiseTotals.avgMargin}%
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* P&L Summary Breakdown */}
          <div className={`p-4 rounded-2xl border grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#080d1a] border-slate-800'
          }`}>
            <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 font-bold">Direct Expense</div>
              <div className="text-sm font-black mt-0.5">Rs. {safeFixed(itemWiseTotals.directExpense, 2)}</div>
            </div>
            <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 font-bold">Gross Profit/Loss</div>
              <div className={`text-sm font-black mt-0.5 ${itemWiseTotals.grossProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                Rs. {safeFixed(itemWiseTotals.grossProfit, 2)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 font-bold">Other Income</div>
              <div className="text-sm font-black mt-0.5">Rs. {safeFixed(itemWiseTotals.otherIncome, 2)}</div>
            </div>
            <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 font-bold">Indirect Expense</div>
              <div className="text-sm font-black mt-0.5 text-amber-600 dark:text-amber-400">Rs. {safeFixed(itemWiseTotals.indirectExpense, 2)}</div>
            </div>
            <div className="p-2.5 rounded-xl border border-teal-500/40 bg-teal-500/5">
              <div className="text-[11px] text-teal-600 dark:text-teal-400 font-bold">Net Profit/Loss</div>
              <div className={`text-sm font-black mt-0.5 ${itemWiseTotals.netProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                Rs. {safeFixed(itemWiseTotals.netProfit, 2)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* TAB 4: CUSTOMER-WISE PROFIT SEARCH                             */}
      {/* ───────────────────────────────────────────────────────────── */}
      {activeTab === 'customer-profit' && (
        <div className="space-y-6 font-mono">
          {/* Customer-wise Date & Period Filter Toolbar */}
          <div className={`p-4 rounded-2xl border space-y-3 font-mono shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#080d1a] border-slate-800'
          }`}>
            {/* Top Bar: Mode Selectors & Quick Actions */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-black text-slate-500 uppercase mr-1 flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-indigo-500" />
                  <span>FILTER MODE:</span>
                </span>

                {/* Mode: Month Wise */}
                <button
                  onClick={() => setCustomerFilterType('MONTH_WISE')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 transition-all cursor-pointer ${
                    customerFilterType === 'MONTH_WISE'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/30'
                      : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Month Wise</span>
                </button>

                {/* Mode: Date Range (From - To) */}
                <button
                  onClick={() => setCustomerFilterType('DATE_RANGE')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 transition-all cursor-pointer ${
                    customerFilterType === 'DATE_RANGE'
                      ? 'bg-cyan-600 text-white border-cyan-600 shadow-md shadow-cyan-600/30'
                      : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Date Range (From - To)</span>
                </button>

                {/* Mode: Specific Date */}
                <button
                  onClick={() => setCustomerFilterType('SINGLE_DATE')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 transition-all cursor-pointer ${
                    customerFilterType === 'SINGLE_DATE'
                      ? 'bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-600/30'
                      : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Specific Date (XYZ)</span>
                </button>

                {/* Mode: Quick Presets */}
                <button
                  onClick={() => setCustomerFilterType('PRESET')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 transition-all cursor-pointer ${
                    customerFilterType === 'PRESET'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/30'
                      : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Quick Presets</span>
                </button>
              </div>

              {/* Print Action & Quick Reset */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrintCustomerProfitReport}
                  className="px-3 py-1.5 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
                  title="Print Customer-wise Profit Report"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Profit Report</span>
                </button>

                {(customerFilterType !== 'ALL' && (customerFilterType !== 'PRESET' || customerDatePreset !== 'all')) && (
                  <button
                    onClick={() => {
                      setCustomerFilterType('ALL');
                      setCustomerDatePreset('all');
                    }}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-rose-400 text-rose-500 hover:bg-rose-500/10 flex items-center gap-1 cursor-pointer transition-all"
                    title="Reset All Filters to All Time"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Context-Specific Filter Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {/* 1. Month-wise Pickers */}
              {customerFilterType === 'MONTH_WISE' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-500">Select Month:</span>
                  <select
                    value={customerSelectedMonth}
                    onChange={(e) => setCustomerSelectedMonth(Number(e.target.value))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040814] border-slate-700 text-slate-200'
                    }`}
                  >
                    {MONTHS_LIST.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  <span className="text-xs font-bold text-slate-500">Year:</span>
                  <select
                    value={customerSelectedYear}
                    onChange={(e) => setCustomerSelectedYear(Number(e.target.value))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040814] border-slate-700 text-slate-200'
                    }`}
                  >
                    {YEARS_LIST.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => {
                      const now = new Date();
                      setCustomerSelectedMonth(now.getMonth());
                      setCustomerSelectedYear(now.getFullYear());
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                    }`}
                  >
                    Current Month
                  </button>
                </div>
              )}

              {/* 2. Date Range Pickers (From Specific Date to This Date) */}
              {customerFilterType === 'DATE_RANGE' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-500">From:</span>
                  <input
                    type="date"
                    value={customerStartDate}
                    onChange={(e) => setCustomerStartDate(e.target.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-cyan-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040814] border-slate-700 text-slate-200'
                    }`}
                  />

                  <span className="text-xs font-bold text-slate-500">To:</span>
                  <input
                    type="date"
                    value={customerEndDate}
                    onChange={(e) => setCustomerEndDate(e.target.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-cyan-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040814] border-slate-700 text-slate-200'
                    }`}
                  />

                  <button
                    onClick={() => {
                      const now = new Date();
                      setCustomerStartDate(getLocalDateIso(new Date(now.getFullYear(), now.getMonth(), 1)));
                      setCustomerEndDate(getLocalDateIso(now));
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                    }`}
                  >
                    This Month
                  </button>

                  <button
                    onClick={() => {
                      const now = new Date();
                      const d30 = new Date();
                      d30.setDate(now.getDate() - 30);
                      setCustomerStartDate(getLocalDateIso(d30));
                      setCustomerEndDate(getLocalDateIso(now));
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                    }`}
                  >
                    Last 30 Days
                  </button>
                </div>
              )}

              {/* 3. Specific Date Picker (Only XYZ Date) */}
              {customerFilterType === 'SINGLE_DATE' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-500">Select Date:</span>
                  <input
                    type="date"
                    value={customerSingleDate}
                    onChange={(e) => setCustomerSingleDate(e.target.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-purple-500 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040814] border-slate-700 text-slate-200'
                    }`}
                  />

                  <button
                    onClick={() => setCustomerSingleDate(getLocalDateIso(new Date()))}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                      customerSingleDate === getLocalDateIso(new Date())
                        ? 'bg-purple-600 text-white border-purple-600'
                        : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                    }`}
                  >
                    Today
                  </button>

                  <button
                    onClick={() => {
                      const y = new Date();
                      y.setDate(y.getDate() - 1);
                      setCustomerSingleDate(getLocalDateIso(y));
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                    }`}
                  >
                    Yesterday
                  </button>
                </div>
              )}

              {/* 4. Quick Presets Buttons */}
              {(customerFilterType === 'PRESET' || customerFilterType === 'ALL') && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={() => { setCustomerFilterType('PRESET'); setCustomerDatePreset('all'); }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      customerDatePreset === 'all'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                    }`}
                  >
                    All Time
                  </button>
                  <button
                    onClick={() => { setCustomerFilterType('PRESET'); setCustomerDatePreset('today'); }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      customerDatePreset === 'today'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    onClick={() => { setCustomerFilterType('PRESET'); setCustomerDatePreset('yesterday'); }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      customerDatePreset === 'yesterday'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                    }`}
                  >
                    Yesterday
                  </button>
                  <button
                    onClick={() => { setCustomerFilterType('PRESET'); setCustomerDatePreset('week'); }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      customerDatePreset === 'week'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                    }`}
                  >
                    This Week
                  </button>
                  <button
                    onClick={() => { setCustomerFilterType('PRESET'); setCustomerDatePreset('month'); }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      customerDatePreset === 'month'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                    }`}
                  >
                    This Month
                  </button>
                  <button
                    onClick={() => { setCustomerFilterType('PRESET'); setCustomerDatePreset('last_month'); }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      customerDatePreset === 'last_month'
                        ? 'bg-purple-600 text-white border-purple-600'
                        : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                    }`}
                  >
                    Last Month
                  </button>
                </div>
              )}

              {/* Active Filter KPI Strip Badge */}
              <div className="flex items-center gap-2 text-xs flex-wrap">
                <div className={`px-2.5 py-1 rounded-lg border font-bold flex items-center gap-1.5 ${
                  isLight ? 'bg-indigo-50 border-indigo-200 text-indigo-800' : 'bg-indigo-950/60 border-indigo-800 text-indigo-300'
                }`}>
                  <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{getCustomerFilterPeriodLabel()}</span>
                </div>

                <div className={`px-2.5 py-1 rounded-lg border font-extrabold ${
                  isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                }`}>
                  {customerFilteredInvoices.length} Bills
                </div>

                <div className={`px-2.5 py-1 rounded-lg border font-extrabold ${
                  isLight ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                }`}>
                  Sales: Rs. {Math.round(customerFilteredSummary.totalRevenue).toLocaleString()}
                </div>

                <div className={`px-2.5 py-1 rounded-lg border font-black ${
                  customerFilteredSummary.totalProfit >= 0
                    ? isLight ? 'bg-emerald-100 border-emerald-300 text-emerald-900' : 'bg-emerald-950 border-emerald-700 text-emerald-300'
                    : isLight ? 'bg-rose-100 border-rose-300 text-rose-900' : 'bg-rose-950 border-rose-700 text-rose-300'
                }`}>
                  Profit: {customerFilteredSummary.totalProfit >= 0 ? '+' : ''}Rs. {Math.round(customerFilteredSummary.totalProfit).toLocaleString()} ({customerFilteredSummary.marginPct}%)
                </div>
              </div>
            </div>
          </div>
          {/* Top 5 Pie Charts & Leaderboard Summary Widgets */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. Top 5 Purchasing Customers Pie Chart */}
            <DonutPieChart
              items={top5CustomersData}
              title="Top 5 Customers Revenue Share"
              isLight={isLight}
            />

            {/* 2. Top 5 Products Revenue Share Pie Chart */}
            <DonutPieChart
              items={top5ProductsData}
              title="Top 5 Products Sales Share"
              isLight={isLight}
            />
          </div>

          {/* Top 5 High-Value Customer Leaderboard Cards */}
          <div className={`p-5 rounded-2xl border ${
            isLight ? 'bg-white border-slate-300 shadow-xs' : 'bg-[#080d1a] border-slate-800'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <User className="w-4 h-4 text-indigo-500" />
                <span>Top 5 High-Value Customers (Purchased Most Revenue)</span>
              </h3>
              <span className="text-[10px] text-slate-500 font-bold">Ranked by Total Purchase Amount</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {top5CustomersData.map((cust, idx) => {
                const rankBadges = [
                  { bg: 'bg-amber-400 text-amber-950 border-amber-500', label: '🥇 #1' },
                  { bg: 'bg-slate-300 text-slate-900 border-slate-400', label: '🥈 #2' },
                  { bg: 'bg-amber-700 text-amber-100 border-amber-800', label: '🥉 #3' },
                  { bg: 'bg-indigo-100 text-indigo-900 border-indigo-300 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-700', label: '#4' },
                  { bg: 'bg-indigo-100 text-indigo-900 border-indigo-300 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-700', label: '#5' },
                ];
                const badge = rankBadges[idx] || rankBadges[4];

                return (
                  <div key={idx} className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                    isLight ? 'bg-slate-50/80 border-slate-200 hover:bg-white hover:shadow-md' : 'bg-[#040812] border-slate-800 hover:bg-[#060b17]'
                  } transition-all`}>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className={`px-2 py-0.5 rounded-md font-black text-[10px] border ${badge.bg}`}>
                          {badge.label}
                        </span>
                        <span className="text-[10px] font-bold text-indigo-600 dark:text-cyan-400">
                          Acc #{cust.accNo}
                        </span>
                      </div>
                      <h4 className="font-black text-xs text-slate-900 dark:text-white truncate" title={cust.name}>
                        {cust.name}
                      </h4>
                      <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
                        {cust.invoicesCount} Invoices Total
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[10px] font-bold text-slate-500">Spent:</span>
                        <span className="font-black text-slate-900 dark:text-emerald-300">
                          Rs. {Math.round(cust.revenue).toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-bold mt-1">
                        <span className="text-slate-500">Profit:</span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          +Rs. {Math.round(cust.profit).toLocaleString()}
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1.5 mt-2 overflow-hidden">
                        <div
                          className="bg-indigo-500 h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(5, cust.top5SharePct))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Search Input Bar */}
          <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#080d1a] border-slate-800'
          }`}>
            <Search className="w-5 h-5 text-indigo-500 shrink-0" />
            <input
              type="text"
              value={customerSearchQuery}
              onChange={(e) => setCustomerSearchQuery(e.target.value)}
              placeholder="Search customer profit by customer name or account number..."
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040812] border-slate-700 text-indigo-200'
              }`}
            />
          </div>

          {/* Customer Profit Datagrid Table */}
          <div className={`border rounded-2xl overflow-hidden shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#060b17] border-slate-800'
          }`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b font-black uppercase text-[11px] ${
                    isLight ? 'bg-slate-200 text-slate-900 border-slate-300' : 'bg-[#0a1224] text-indigo-300 border-slate-800'
                  }`}>
                    <th className="py-2.5 px-4 text-left">Customer Name</th>
                    <th className="py-2.5 px-3 text-center">Acc No</th>
                    <th className="py-2.5 px-3 text-center">Total Invoices</th>
                    <th className="py-2.5 px-3 text-right">Total Revenue</th>
                    <th className="py-2.5 px-3 text-right">Total Cost</th>
                    <th className="py-2.5 px-4 text-right">Total Profit (Rs.)</th>
                    <th className="py-2.5 px-3 text-center">Avg Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {customerWiseProfitData.length > 0 ? (
                    customerWiseProfitData.map((cust, idx) => {
                      const marginPct = cust.totalRevenue > 0 ? safeFixed((cust.totalProfit / cust.totalRevenue) * 100, 1) : '0.0';
                      return (
                        <tr key={idx} className={isLight ? 'hover:bg-slate-100' : 'hover:bg-[#0c162d]'}>
                          <td className={`py-2.5 px-4 font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                            {cust.name}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-indigo-600 dark:text-indigo-400">
                            #{cust.accNo}
                          </td>
                          <td className="py-2.5 px-3 text-center font-extrabold text-slate-700 dark:text-slate-300">
                            {cust.totalInvoices} bills
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                            Rs. {safeFixed(cust.totalRevenue, 2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-500">
                            Rs. {safeFixed(cust.totalCost, 2)}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span className={`px-2 py-1 rounded-lg font-black text-xs inline-block ${
                              cust.totalProfit >= 0
                                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                                : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-700'
                            }`}>
                              {cust.totalProfit >= 0 ? '+' : ''}Rs. {safeFixed(cust.totalProfit, 2)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-teal-600 dark:text-teal-400">
                            {marginPct}%
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 font-bold">
                        No customers matched your search query.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* TAB 5: DETAILED PRESENT STOCK COST VALUATION & TOTAL AMOUNT   */}
      {/* ───────────────────────────────────────────────────────────── */}
      {activeTab === 'stock-amount' && (
        <div className="space-y-5">
          {/* Top 3 Summary KPI Cards for Stock Valuation */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className={`p-4 rounded-2xl border space-y-1 ${
              isLight ? 'bg-white border-slate-300 shadow-xs' : 'bg-[#080d1a] border-slate-800'
            }`}>
              <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">
                📦 TOTAL PRESENT STOCK (COST PRICE)
              </span>
              <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                Rs. {stockValuationData.totalStockCostAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-slate-500 font-medium block">
                Total Inventory Purchase Valuation
              </span>
            </div>

            <div className={`p-4 rounded-2xl border space-y-1 ${
              isLight ? 'bg-white border-slate-300 shadow-xs' : 'bg-[#080d1a] border-slate-800'
            }`}>
              <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">
                🏷️ TOTAL PRESENT STOCK (RETAIL / SALE)
              </span>
              <div className="text-xl font-black text-blue-600 dark:text-blue-400">
                Rs. {stockValuationData.totalStockSaleAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-slate-500 font-medium block">
                Total Gross Sale Value at Retail Price
              </span>
            </div>

            <div className={`p-4 rounded-2xl border space-y-1 ${
              isLight ? 'bg-white border-slate-300 shadow-xs' : 'bg-[#080d1a] border-slate-800'
            }`}>
              <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">
                💵 EXPECTED INVENTORY PROFIT
              </span>
              <div className="text-xl font-black text-purple-600 dark:text-purple-400">
                Rs. {stockValuationData.totalExpectedProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-slate-500 font-medium block">
                Unrealized Gross Margin in Present Stock
              </span>
            </div>
          </div>

          {/* Search & Category Filter Controls Bar */}
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 font-mono ${
            isLight ? 'bg-white border-slate-300 shadow-xs' : 'bg-[#080d1a] border-slate-800'
          }`}>
            <div className="flex items-center gap-3 flex-1 min-w-[280px]">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={stockSearchQuery}
                  onChange={(e) => setStockSearchQuery(e.target.value)}
                  placeholder="Search item name, code, batch or category..."
                  className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-purple-500' : 'bg-[#040814] border-slate-700 text-slate-200 focus:ring-purple-400'
                  }`}
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>

              {/* Category Filter */}
              <select
                value={selectedStockCategory}
                onChange={(e) => setSelectedStockCategory(e.target.value)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#040814] border-slate-700 text-slate-200'
                }`}
              >
                {stockValuationData.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'ALL' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs font-bold text-slate-500">
              Showing {stockValuationData.filteredItems.length} of {stockValuationData.allItems.length} Stock Products
            </div>
          </div>

          {/* Item-Wise Stock Valuation Data Table */}
          <div className={`border rounded-2xl overflow-hidden shadow-xs ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#080d1a] border-slate-800'
          }`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-sans text-xs">
                <thead>
                  <tr className={`border-b font-black uppercase text-[11px] select-none ${
                    isLight ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-[#091122] border-slate-800 text-slate-300'
                  }`}>
                    <th className="py-3 px-3 text-center w-12 border-r border-slate-300 dark:border-slate-800">SR #</th>
                    <th className="py-3 px-3 text-center w-16 border-r border-slate-300 dark:border-slate-800">CODE</th>
                    <th className="py-3 px-4 text-left border-r border-slate-300 dark:border-slate-800">MEDICINE / ITEM NAME</th>
                    <th className="py-3 px-3 text-center border-r border-slate-300 dark:border-slate-800">CATEGORY</th>
                    <th className="py-3 px-3 text-center border-r border-slate-300 dark:border-slate-800">BATCH</th>
                    <th className="py-3 px-3 text-center font-bold text-cyan-600 dark:text-cyan-400 border-r border-slate-300 dark:border-slate-800">PRESENT STOCK QTY</th>
                    <th className="py-3 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 border-r border-slate-300 dark:border-slate-800">COST PRICE</th>
                    <th className="py-3 px-4 text-right font-black text-emerald-700 dark:text-emerald-300 border-r border-slate-300 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/20">TOTAL COST AMOUNT</th>
                    <th className="py-3 px-3 text-right font-bold text-blue-600 dark:text-blue-400 border-r border-slate-300 dark:border-slate-800">SALE PRICE</th>
                    <th className="py-3 px-4 text-right font-black text-blue-700 dark:text-blue-300 border-r border-slate-300 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20">TOTAL SALE AMOUNT</th>
                    <th className="py-3 px-4 text-right font-black text-purple-700 dark:text-purple-300">EXPECTED PROFIT</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-mono text-xs ${isLight ? 'divide-slate-200' : 'divide-slate-800/60'}`}>
                  {stockValuationData.filteredItems.length > 0 ? (
                    stockValuationData.filteredItems.map((item, idx) => {
                      const isEven = idx % 2 === 0;
                      return (
                        <tr
                          key={item.id}
                          className={`transition-colors ${
                            isLight
                              ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                              : isEven ? 'bg-[#080d1a] hover:bg-[#101930]' : 'bg-[#0c1426] hover:bg-[#101930]'
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center font-bold text-slate-500">
                            #{idx + 1}
                          </td>
                          <td className="py-2.5 px-3 text-center font-black text-purple-600 dark:text-purple-400">
                            #{item.code}
                          </td>
                          <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">
                            {item.name}
                          </td>
                          <td className="py-2.5 px-3 text-center font-semibold text-slate-500">
                            {item.category}
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-400 font-medium">
                            {item.batchNo}
                          </td>
                          <td className="py-2.5 px-3 text-center font-black text-cyan-600 dark:text-cyan-400 text-sm">
                            {item.qty}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                            Rs. {safeFixed(item.unitCost, 2)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-black text-emerald-800 dark:text-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/20 text-sm">
                            Rs. {safeFixed(item.totalCostAmt, 2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-blue-600 dark:text-blue-400">
                            Rs. {safeFixed(item.unitSale, 2)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-black text-blue-800 dark:text-blue-300 bg-blue-50/40 dark:bg-blue-950/20 text-sm">
                            Rs. {safeFixed(item.totalSaleAmt, 2)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-black text-purple-700 dark:text-purple-300">
                            Rs. {safeFixed(item.expectedProfit, 2)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={11} className="py-10 text-center text-slate-500 font-bold">
                        No products found matching your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* IN THE END / FOOTER TOTAL STRIP */}
            <div className={`p-4 border-t font-mono text-xs flex flex-wrap items-center justify-between gap-4 ${
              isLight ? 'bg-slate-900 text-white border-slate-800' : 'bg-[#091122] text-white border-cyan-500/50'
            }`}>
              <div className="flex items-center gap-3">
                <span className="font-extrabold text-cyan-300 text-sm">
                  TOTAL : {stockValuationData.totalItemsCount} PRODUCTS IN STOCK ({stockValuationData.totalUnitsCount.toLocaleString()} TOTAL UNITS)
                </span>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <div className="px-3.5 py-1.5 rounded-xl bg-emerald-950/90 border border-emerald-600 text-right">
                  <span className="text-[9px] uppercase font-black text-emerald-400 block">TOTAL PRESENT STOCK AMOUNT (COST)</span>
                  <span className="text-base font-black text-emerald-300">
                    Rs. {stockValuationData.totalStockCostAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="px-3.5 py-1.5 rounded-xl bg-blue-950/90 border border-blue-600 text-right">
                  <span className="text-[9px] uppercase font-black text-blue-400 block">TOTAL PRESENT STOCK AMOUNT (SALE)</span>
                  <span className="text-base font-black text-blue-300">
                    Rs. {stockValuationData.totalStockSaleAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="px-3.5 py-1.5 rounded-xl bg-purple-950/90 border border-purple-600 text-right">
                  <span className="text-[9px] uppercase font-black text-purple-400 block">TOTAL EXPECTED PROFIT</span>
                  <span className="text-base font-black text-purple-300">
                    Rs. {stockValuationData.totalExpectedProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Modal: Edit Expense Voucher */}
      {editingExpense && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl font-mono text-xs ${
            isLight ? 'bg-white border-blue-300 text-slate-900 shadow-slate-400' : 'bg-[#070c18] border-blue-500/80 text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${
              isLight ? 'border-slate-200' : 'border-slate-800'
            }`}>
              <h3 className={`font-black text-sm uppercase ${isLight ? 'text-blue-950' : 'text-blue-300'}`}>
                EDIT EXPENSE VOUCHER #{editingExpense.voucherNo}
              </h3>
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                className={`font-bold text-lg cursor-pointer ${isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditExpense} className="space-y-3">
              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Expense Title *</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Amount (PKR) *</label>
                  <input
                    type="number"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border font-black text-rose-600 dark:text-rose-400 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Payment Channel *</label>
                  <select
                    value={editPaymentMethod}
                    onChange={(e) => setEditPaymentMethod(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    <option value="Cash">💵 Cash</option>
                    <option value="BankTransfer">🏦 Bank / IBFT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Description / Notes</label>
                <input
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div className={`flex items-center justify-end gap-3 border-t pt-3 ${
                isLight ? 'border-slate-200' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  className={`px-4 py-2 rounded-xl font-bold cursor-pointer border ${
                    isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer border border-blue-400/40"
                >
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>SAVE CHANGES</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
