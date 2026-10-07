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
  Search,
  Calendar,
  Filter,
  User,
  FileText,
  Printer,
  Download,
  RefreshCw,
  X,
  Package,
  Clock,
  TrendingUp,
  Building2,
  DollarSign,
  Eye,
  Sparkles,
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function ItemSalesSearchWindow({ themeMode = 'light', isLight: propIsLight }) {
  const [localThemeMode] = useState(() => safeStorage.getItem('pos_theme') || 'light');
  const isLight = propIsLight !== undefined ? propIsLight : (themeMode === 'light' || localThemeMode === 'light');

  // Search Inputs
  const [searchQuery, setSearchQuery] = useState('');
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [productsList, setProductsList] = useState([]);
  const [customersList, setCustomersList] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

  // Filter Modes: 'ALL' | 'SPECIFIC_DATE' | 'DATE_ONWARDS' | 'DATE_RANGE' | 'MONTH_WISE'
  const [filterType, setFilterType] = useState('ALL');

  // Date states
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [specificDate, setSpecificDate] = useState(todayStr);
  const [onwardsDate, setOnwardsDate] = useState(todayStr);
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(todayStr);

  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const currentMonth = useMemo(() => new Date().getMonth() + 1, []);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);

  // Data Loading States
  const [loading, setLoading] = useState(false);
  const [summaryData, setSummaryData] = useState({
    totalRecords: 0,
    totalQty: 0,
    totalBonus: 0,
    totalSalesAmount: 0,
    uniqueCustomersCount: 0,
    totalInvoicesCount: 0,
    avgPrice: 0,
  });
  const [records, setRecords] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

  // Auto-suggest dropdown click outside listener
  const dropdownRef = useRef(null);
  const custDropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowProductDropdown(false);
      }
      if (custDropdownRef.current && !custDropdownRef.current.contains(e.target)) {
        setShowCustomerDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch product & customer catalog for auto-complete
  useEffect(() => {
    const fetchCatalogData = async () => {
      try {
        const [prodsData, custsData] = await Promise.all([
          apiClient.get('/products'),
          apiClient.get('/customers'),
        ]);
        if (Array.isArray(prodsData)) setProductsList(prodsData);
        if (Array.isArray(custsData)) setCustomersList(custsData);
      } catch (err) {
        console.warn('Failed to load products/customers for search dropdown:', err.message);
      }
    };
    fetchCatalogData();
  }, []);

  // Filtered product suggestions
  const productSuggestions = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return productsList
      .filter((p) => {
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
      })
      .sort((a, b) => {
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
      })
      .slice(0, 10);
  }, [productsList, searchQuery]);

  // Filtered customer suggestions
  const customerSuggestions = useMemo(() => {
    if (!customerSearchQuery.trim()) return [];
    const q = customerSearchQuery.toLowerCase();
    return customersList
      .filter((c) => {
        const nameMatch = c.name && c.name.toLowerCase().includes(q);
        const accMatch = c.accountNo && String(c.accountNo).includes(q);
        const phoneMatch = c.contactNo && c.contactNo.toLowerCase().includes(q);
        const accLabelMatch = `acc #${c.accountNo}`.toLowerCase().includes(q);
        return nameMatch || accMatch || phoneMatch || accLabelMatch;
      })
      .slice(0, 10);
  }, [customersList, customerSearchQuery]);

  // Primary API fetch function
  const fetchItemSalesHistory = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.append('query', searchQuery.trim());
      if (selectedProduct?.id) params.append('productId', selectedProduct.id);
      if (customerSearchQuery.trim()) params.append('customerQuery', customerSearchQuery.trim());

      params.append('filterType', filterType);

      if (filterType === 'SPECIFIC_DATE' && specificDate) {
        params.append('date', specificDate);
      } else if (filterType === 'DATE_ONWARDS' && onwardsDate) {
        params.append('date', onwardsDate);
      } else if (filterType === 'DATE_RANGE') {
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
      } else if (filterType === 'MONTH_WISE') {
        params.append('month', selectedMonth);
        params.append('year', selectedYear);
      }

      const res = await apiClient.get(`/invoices/item-sales-history?${params.toString()}`);
      if (res && res.records) {
        setSummaryData(res.summary || {});
        setRecords(res.records || []);
      } else if (Array.isArray(res)) {
        setRecords(res);
      }
    } catch (err) {
      console.error('Error fetching item sales history:', err);
    } finally {
      setLoading(false);
    }
  };

  // Trigger search on mount and when filter criteria changes
  useEffect(() => {
    fetchItemSalesHistory();
  }, [filterType, specificDate, onwardsDate, startDate, endDate, selectedMonth, selectedYear]);

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    setShowProductDropdown(false);
    fetchItemSalesHistory();
  };

  const handleSelectProduct = (product) => {
    setSelectedProduct(product);
    setSearchQuery(product.name);
    setShowProductDropdown(false);
  };

  const handleSelectCustomer = (customer) => {
    setSelectedCustomer(customer);
    setCustomerSearchQuery(customer.name);
    setShowCustomerDropdown(false);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setCustomerSearchQuery('');
    setSelectedProduct(null);
    setSelectedCustomer(null);
    setFilterType('ALL');
    setSpecificDate(todayStr);
    setOnwardsDate(todayStr);
    setSelectedMonth(currentMonth);
    setSelectedYear(currentYear);
  };

  const handleViewInvoiceDetails = async (invoiceId, invoiceNo) => {
    try {
      const res = await apiClient.get('/invoices');
      if (Array.isArray(res)) {
        const found = res.find((i) => i.id === invoiceId || i.invoiceNo === invoiceNo);
        if (found) {
          setSelectedInvoice(found);
          setShowInvoiceModal(true);
          return;
        }
      }
      setSelectedInvoice({ invoiceNo, id: invoiceId });
      setShowInvoiceModal(true);
    } catch (e) {
      alert(`Could not load full details for invoice #${invoiceNo}`);
    }
  };

  // CSV Export helper
  const exportToCSV = () => {
    if (!records.length) {
      alert('No records available to export.');
      return;
    }

    const headers = [
      'S.No',
      'Invoice No',
      'Date & Time',
      'Customer Name',
      'Account No',
      'Contact',
      'Item Name',
      'Item Code',
      'Qty Sold',
      'Bonus Qty',
      'Unit STP (Rs)',
      'Discount %',
      'Net Amount (Rs)',
      'Salesman',
    ];

    const csvRows = [headers.join(',')];

    records.forEach((r, idx) => {
      const row = [
        idx + 1,
        `"${r.invoiceNo}"`,
        `"${r.invoiceDate ? new Date(r.invoiceDate).toLocaleString() : ''}"`,
        `"${r.customer?.name || ''}"`,
        `"${r.customer?.accountNo || ''}"`,
        `"${r.customer?.contactNo || ''}"`,
        `"${r.product?.name || ''}"`,
        `"${r.product?.productCode || ''}"`,
        r.quantity || 0,
        r.bonus || 0,
        (r.stp || 0).toFixed(2),
        (r.discount || 0).toFixed(2),
        (r.netAmount || 0).toFixed(2),
        `"${r.salesman || ''}"`,
      ];
      csvRows.push(row.join(','));
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Item_Sales_History_${searchQuery || 'All'}_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  return (
    <div
      className={`min-h-full flex flex-col font-sans transition-colors duration-200 ${
        isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#070a12] text-slate-100'
      }`}
    >
      {/* 1. TOP TITLE BAR & CONTROLS */}
      <div
        className={`px-6 py-4 border-b flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 z-30 ${
          isLight ? 'bg-white border-slate-300 shadow-xs' : 'bg-[#0b101d] border-slate-800 shadow-md'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-purple-600/20 text-purple-400 border border-purple-500/40 flex items-center justify-center shadow-md">
            <Search className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-wide flex items-center gap-2">
              <span>Item Sales Search & Customer History</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-mono uppercase bg-purple-500/20 text-purple-400 border border-purple-500/30">
                Live Lookup
              </span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Search by item name to track who bought it, invoice numbers, customer names, and datewise/monthwise sales logs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchItemSalesHistory}
            disabled={loading}
            className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border flex items-center gap-1.5 cursor-pointer transition-all ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={exportToCSV}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-mono font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md transition-all"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* 2. SEARCH & FILTER SECTION */}
      <div className="p-6 space-y-6 max-w-7xl mx-auto w-full">
        <form
          onSubmit={handleSearchSubmit}
          className={`p-5 rounded-3xl border shadow-lg space-y-4 ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#0a101f] border-slate-800'
          }`}
        >
          {/* Main Search Inputs Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Item Name Search Bar with Auto-Complete */}
            <div className="md:col-span-6 relative" ref={dropdownRef}>
              <label className="block text-[11px] font-mono font-bold uppercase text-purple-400 mb-1.5 flex items-center gap-1">
                <Package className="w-3.5 h-3.5" />
                <span>Search Item Name / Product Code / Formula</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (selectedProduct) setSelectedProduct(null);
                    setShowProductDropdown(true);
                  }}
                  onFocus={() => setShowProductDropdown(true)}
                  placeholder="Type medicine / item name (e.g. Panadol, Augmentin)..."
                  autoComplete="off"
                  name="search_item_no_autofill"
                  id="search_item_no_autofill"
                  spellCheck={false}
                  className={`w-full pl-10 pr-10 py-2.5 rounded-2xl border text-sm font-semibold transition-all outline-none ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-500 focus:bg-white'
                      : 'bg-[#060913] border-slate-700 text-white focus:border-purple-400 focus:bg-[#04060e]'
                  }`}
                />
                <Search className="w-4 h-4 text-purple-400 absolute left-3.5 top-3" />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedProduct(null);
                    }}
                    className="absolute right-3 top-3 text-slate-400 hover:text-rose-400 p-0.5"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Auto-Complete Dropdown Menu */}
              {showProductDropdown && productSuggestions.length > 0 && (
                <div
                  className={`absolute left-0 right-0 mt-1.5 rounded-2xl border shadow-2xl z-50 overflow-hidden font-mono max-h-64 overflow-y-auto ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#0d1527] border-purple-900/60'
                  }`}
                >
                  <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800 flex items-center justify-between">
                    <span>Matching Items Catalog</span>
                    <span>Click to select</span>
                  </div>
                  {productSuggestions.map((prod) => (
                    <div
                      key={prod.id}
                      onClick={() => handleSelectProduct(prod)}
                      className={`p-2.5 px-3 border-b border-slate-800/40 cursor-pointer flex items-center justify-between text-xs transition-colors ${
                        isLight ? 'hover:bg-purple-50 text-slate-900' : 'hover:bg-purple-950/60 text-slate-200'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="font-bold text-purple-400">{prod.name}</span>
                        <span className="text-[10px] text-slate-400">
                          Code: {prod.productCode} | Generic: {prod.genericName || 'N/A'}
                        </span>
                      </div>
                      <div className="text-right text-[11px]">
                        <span className="font-bold text-emerald-400">Rs. {Number(prod.retailPrice || prod.tradePrice || 0).toFixed(2)}</span>
                        <div className="text-[9.5px] text-slate-400">Stock: {prod.stockQuantity || 0} {prod.unit}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Customer Filter Input with Auto-Complete */}
            <div className="md:col-span-4 relative" ref={custDropdownRef}>
              <label className="block text-[11px] font-mono font-bold uppercase text-cyan-400 mb-1.5 flex items-center gap-1">
                <User className="w-3.5 h-3.5" />
                <span>Filter Customer Name / Account #</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={customerSearchQuery}
                  onChange={(e) => {
                    setCustomerSearchQuery(e.target.value);
                    if (selectedCustomer) setSelectedCustomer(null);
                    setShowCustomerDropdown(true);
                  }}
                  onFocus={() => setShowCustomerDropdown(true)}
                  placeholder="All customers or type customer name / Acc #..."
                  autoComplete="off"
                  name="search_cust_no_autofill"
                  id="search_cust_no_autofill"
                  spellCheck={false}
                  className={`w-full pl-9 pr-8 py-2.5 rounded-2xl border text-sm font-semibold transition-all outline-none ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500'
                      : 'bg-[#060913] border-slate-700 text-white focus:border-cyan-400'
                  }`}
                />
                <User className="w-4 h-4 text-cyan-500 absolute left-3 top-3" />
                {customerSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerSearchQuery('');
                      setSelectedCustomer(null);
                    }}
                    className="absolute right-3 top-3 text-slate-400 hover:text-rose-400 p-0.5"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Auto-Complete Customer Suggestions Dropdown Menu */}
              {showCustomerDropdown && customerSuggestions.length > 0 && (
                <div
                  className={`absolute left-0 right-0 mt-1.5 rounded-2xl border shadow-2xl z-50 overflow-hidden font-mono max-h-64 overflow-y-auto ${
                    isLight ? 'bg-white border-slate-200 shadow-slate-300' : 'bg-[#0d1527] border-cyan-900/60'
                  }`}
                >
                  <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800 flex items-center justify-between">
                    <span>Matching Customers Directory</span>
                    <span>Click to select</span>
                  </div>
                  {customerSuggestions.map((cust) => (
                    <div
                      key={cust.id}
                      onClick={() => handleSelectCustomer(cust)}
                      className={`p-2.5 px-3 border-b border-slate-800/40 cursor-pointer flex items-center justify-between text-xs transition-colors ${
                        isLight ? 'hover:bg-cyan-50 text-slate-900' : 'hover:bg-cyan-950/60 text-slate-200'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className={`font-bold ${isLight ? 'text-cyan-800' : 'text-cyan-400'}`}>{cust.name}</span>
                        <span className={`text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          Acc #{cust.accountNo} | Phone: {cust.contactNo || 'N/A'}
                        </span>
                      </div>
                      <div className="text-right text-[10px] font-bold">
                        <span className={`px-2 py-0.5 rounded border ${
                          isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-slate-900 border-slate-700 text-cyan-300'
                        }`}>
                          {cust.customerType || 'Customer'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Submit & Clear Buttons */}
            <div className="md:col-span-2 flex items-end gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg shadow-purple-600/30 cursor-pointer transition-all"
              >
                <Search className="w-4 h-4" />
                <span>Search</span>
              </button>
              <button
                type="button"
                onClick={handleClearFilters}
                className={`py-2.5 px-3 rounded-2xl border font-mono font-bold text-xs cursor-pointer transition-all ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                }`}
                title="Reset all filters"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Date Filter Type Tabs */}
          <div className={`pt-3 border-t flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
            isLight ? 'border-slate-200' : 'border-slate-800/60'
          }`}>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
              <span className={`text-[11px] uppercase font-bold mr-2 flex items-center gap-1 ${
                isLight ? 'text-slate-700' : 'text-slate-400'
              }`}>
                <Calendar className={`w-3.5 h-3.5 ${isLight ? 'text-purple-600' : 'text-purple-400'}`} />
                <span>Date Filter Mode:</span>
              </span>

              {[
                { id: 'ALL', label: 'All Dates' },
                { id: 'SPECIFIC_DATE', label: 'Specific Date' },
                { id: 'DATE_ONWARDS', label: 'Specific Date Onwards' },
                { id: 'DATE_RANGE', label: 'Date Range' },
                { id: 'MONTH_WISE', label: 'Month Wise' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer border ${
                    filterType === tab.id
                      ? 'bg-purple-600 text-white border-purple-500 shadow-md shadow-purple-600/30'
                      : isLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Dynamic Controls based on selected Filter Mode */}
            <div className="flex items-center gap-3 font-mono text-xs">
              {/* SPECIFIC DATE */}
              {filterType === 'SPECIFIC_DATE' && (
                <div className="flex items-center gap-2">
                  <span className={`font-bold ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Pick Date:</span>
                  <input
                    type="date"
                    value={specificDate}
                    onChange={(e) => setSpecificDate(e.target.value)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold font-mono outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#060913] border-slate-700 text-white'
                    }`}
                  />
                </div>
              )}

              {/* DATE ONWARDS */}
              {filterType === 'DATE_ONWARDS' && (
                <div className="flex items-center gap-2">
                  <span className={`font-bold ${isLight ? 'text-purple-700' : 'text-purple-400'}`}>From Date Onwards:</span>
                  <input
                    type="date"
                    value={onwardsDate}
                    onChange={(e) => setOnwardsDate(e.target.value)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold font-mono outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#060913] border-slate-700 text-white'
                    }`}
                  />
                  <span className={`text-[11px] font-bold ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>→ Present</span>
                </div>
              )}

              {/* DATE RANGE */}
              {filterType === 'DATE_RANGE' && (
                <div className="flex items-center gap-2">
                  <span className={`font-bold ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>From:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold font-mono outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#060913] border-slate-700 text-white'
                    }`}
                  />
                  <span className={`font-bold ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>To:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold font-mono outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#060913] border-slate-700 text-white'
                    }`}
                  />
                </div>
              )}

              {/* MONTH WISE */}
              {filterType === 'MONTH_WISE' && (
                <div className="flex items-center gap-2">
                  <span className={`font-bold ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Select Month:</span>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold font-mono outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#060913] border-slate-700 text-white'
                    }`}
                  >
                    {monthNames.map((name, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold font-mono outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#060913] border-slate-700 text-white'
                    }`}
                  >
                    {[currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        </form>

        {/* 3. RESULTS DATA TABLE */}
        <div
          className={`rounded-3xl border shadow-xl overflow-hidden ${
            isLight ? 'bg-white border-slate-300 shadow-slate-200' : 'bg-[#0a101f] border-slate-800'
          }`}
        >
          <div
            className={`px-6 py-4 border-b flex items-center justify-between font-mono ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#080d1a] border-slate-800 text-slate-100'
            }`}
          >
            <div className="flex items-center gap-2">
              <FileText className={`w-4.5 h-4.5 ${isLight ? 'text-purple-600' : 'text-purple-400'}`} />
              <h2 className={`font-black text-sm uppercase ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Item Purchase & Customer Sales Breakdown
              </h2>
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                isLight ? 'bg-purple-100 text-purple-800 border border-purple-300' : 'bg-purple-950/80 text-purple-300 border border-purple-800'
              }`}>
                {records.length} records found
              </span>
            </div>

            <div className={`text-xs font-sans font-bold ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Click invoice number to preview full bill
            </div>
          </div>

          {loading ? (
            <div className="p-16 text-center space-y-3 font-mono">
              <RefreshCw className="w-8 h-8 text-purple-500 animate-spin mx-auto" />
              <p className={`text-sm font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Querying database for item sales history...
              </p>
            </div>
          ) : records.length === 0 ? (
            <div className="p-16 text-center space-y-3 font-mono">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto text-xl font-bold border ${
                  isLight ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-purple-950/60 text-purple-400 border-purple-800/60'
                }`}
              >
                🔍
              </div>
              <h3 className={`text-base font-extrabold uppercase ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                No Sales History Records Found
              </h3>
              <p className={`text-xs max-w-md mx-auto ${isLight ? 'text-slate-600 font-medium' : 'text-slate-400'}`}>
                No purchases found matching item "{searchQuery || 'All Items'}" for the selected filter criteria. Try clearing filters or searching another item.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-sans">
                <thead>
                  <tr
                    className={`font-mono text-[11px] uppercase tracking-wider border-b ${
                      isLight
                        ? 'bg-slate-100 text-slate-800 border-slate-300 font-black'
                        : 'bg-[#060913] text-purple-300 border-slate-800'
                    }`}
                  >
                    <th className="p-3.5 px-4">#</th>
                    <th className="p-3.5 px-4">Invoice #</th>
                    <th className="p-3.5 px-4">Date & Time</th>
                    <th className="p-3.5 px-4">Customer Name</th>
                    <th className="p-3.5 px-4">Account / Contact</th>
                    <th className="p-3.5 px-4">Item Name</th>
                    <th className="p-3.5 px-4 text-center">Qty Sold</th>
                    <th className="p-3.5 px-4 text-center">Bonus</th>
                    <th className="p-3.5 px-4 text-right">Unit STP</th>
                    <th className="p-3.5 px-4 text-right">Total Net (Rs)</th>
                    <th className="p-3.5 px-4 text-center">Salesman</th>
                    <th className="p-3.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800/40'}`}>
                  {records.map((r, idx) => (
                    <tr
                      key={r.id || idx}
                      className={`transition-colors ${
                        isLight
                          ? 'hover:bg-purple-50/80 text-slate-900 border-slate-200'
                          : 'hover:bg-purple-950/30 text-slate-200 border-slate-800'
                      }`}
                    >
                      <td className={`p-3.5 px-4 font-mono font-bold ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        {idx + 1}
                      </td>

                      {/* Invoice # Badge */}
                      <td className="p-3.5 px-4 font-mono">
                        <button
                          type="button"
                          onClick={() => handleViewInvoiceDetails(r.invoiceId, r.invoiceNo)}
                          className={`px-2.5 py-1 rounded-lg font-black border flex items-center gap-1 cursor-pointer transition-all ${
                            isLight
                              ? 'bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border-cyan-300'
                              : 'bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
                          }`}
                        >
                          <span>#{r.invoiceNo}</span>
                          <Eye className="w-3 h-3" />
                        </button>
                      </td>

                      {/* Date & Time */}
                      <td className={`p-3.5 px-4 font-mono font-bold whitespace-nowrap ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                        {r.invoiceDate ? new Date(r.invoiceDate).toLocaleString() : 'N/A'}
                      </td>

                      {/* Customer Name */}
                      <td className="p-3.5 px-4">
                        <div className={`font-bold flex items-center gap-1.5 ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                          <User className={`w-3.5 h-3.5 ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`} />
                          <span>{r.customer?.name || 'Walk-in Customer'}</span>
                        </div>
                      </td>

                      {/* Account & Contact */}
                      <td className={`p-3.5 px-4 font-mono text-[11px] font-medium ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>
                        <div className="font-bold">Acc #{r.customer?.accountNo || 'N/A'}</div>
                        <div className="text-[10px]">{r.customer?.contactNo || ''}</div>
                      </td>

                      {/* Item Name */}
                      <td className="p-3.5 px-4">
                        <div className={`font-black ${isLight ? 'text-purple-800' : 'text-purple-400'}`}>
                          {r.product?.name || searchQuery}
                        </div>
                        <div className={`text-[10px] font-mono font-semibold ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          Code: {r.product?.productCode || 'N/A'} {r.product?.genericName ? `| ${r.product.genericName}` : ''}
                        </div>
                      </td>

                      {/* Quantity Sold */}
                      <td className={`p-3.5 px-4 font-mono font-black text-center text-sm ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                        {r.quantity}
                      </td>

                      {/* Bonus */}
                      <td className={`p-3.5 px-4 font-mono text-center font-bold ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>
                        {r.bonus || 0}
                      </td>

                      {/* STP Price */}
                      <td className={`p-3.5 px-4 font-mono text-right font-bold ${isLight ? 'text-slate-900' : 'text-slate-300'}`}>
                        Rs. {Number(r.stp || 0).toFixed(2)}
                      </td>

                      {/* Total Net Amount */}
                      <td className={`p-3.5 px-4 font-mono text-right font-black text-sm ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                        Rs. {Number(r.netAmount || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                      </td>

                      {/* Salesman */}
                      <td className="p-3.5 px-4 font-mono text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                          {r.salesman || 'Counter'}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="p-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleViewInvoiceDetails(r.invoiceId, r.invoiceNo)}
                          className={`p-1.5 rounded-lg border cursor-pointer transition-all ${
                            isLight
                              ? 'bg-purple-100 hover:bg-purple-200 text-purple-800 border-purple-300'
                              : 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border-purple-500/40'
                          }`}
                          title="View full invoice details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* 5. INVOICE DETAILS MODAL PREVIEW */}
      {showInvoiceModal && selectedInvoice && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 font-sans text-xs">
          <div
            className={`rounded-3xl border max-w-3xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] flex flex-col justify-between ${
              isLight ? 'bg-white text-slate-900 border-slate-300' : 'bg-[#0a101d] text-white border-cyan-900/60'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2 font-mono">
                <FileText className="w-5 h-5 text-cyan-400" />
                <h3 className="font-black text-base uppercase">
                  INVOICE DETAILS #{selectedInvoice.invoiceNo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                className="text-slate-400 hover:text-white p-1 font-bold text-sm"
              >
                ✕
              </button>
            </div>

            {/* Content Body */}
            <div className="space-y-4 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs p-3 rounded-2xl bg-slate-900/60 border border-slate-800">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase">Customer Name:</span>
                  <div className="font-bold text-cyan-400">{selectedInvoice.customer?.name || 'Walk-in Customer'}</div>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase">Invoice Date:</span>
                  <div className="font-bold text-slate-200">
                    {selectedInvoice.invoiceDate ? new Date(selectedInvoice.invoiceDate).toLocaleString() : 'N/A'}
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase">Salesman / User:</span>
                  <div className="font-bold text-slate-200">{selectedInvoice.salesman || 'Counter'}</div>
                </div>
              </div>

              {/* Items List */}
              <div className="border rounded-2xl overflow-hidden border-slate-800">
                <table className="w-full text-left font-sans text-xs">
                  <thead className="bg-slate-900 font-mono text-[10px] text-slate-400 uppercase">
                    <tr>
                      <th className="p-2 px-3">Item Name</th>
                      <th className="p-2 px-3 text-center">Qty</th>
                      <th className="p-2 px-3 text-right">Price</th>
                      <th className="p-2 px-3 text-right">Net Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {(selectedInvoice.items || []).map((it, i) => (
                      <tr key={i} className="hover:bg-slate-900/40">
                        <td className="p-2 px-3 font-bold text-purple-300">
                          {it.product?.name || it.name || 'Item'}
                        </td>
                        <td className="p-2 px-3 text-center font-mono font-bold text-amber-400">
                          {it.quantity} {it.bonus > 0 ? `(+${it.bonus} Bon)` : ''}
                        </td>
                        <td className="p-2 px-3 text-right font-mono">
                          Rs. {Number(it.stp || it.price || 0).toFixed(2)}
                        </td>
                        <td className="p-2 px-3 text-right font-mono font-bold text-emerald-400">
                          Rs. {Number(it.netAmount || (it.quantity * (it.stp || 0))).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Invoice Grand Total */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-800 font-mono text-sm">
                <span className="font-bold text-emerald-300">Invoice Grand Total:</span>
                <span className="font-black text-emerald-400 text-lg">
                  Rs. {Number(selectedInvoice.totalAmount || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Footer Close */}
            <div className="border-t pt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-mono font-bold text-xs cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
