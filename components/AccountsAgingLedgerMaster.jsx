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


import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Landmark,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Clock,
  UserCheck,
  Building2,
  FileText,
  PlusCircle,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  Printer,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Wallet,
  BookOpen,
  ShieldCheck,
  Crown,
  ExternalLink,
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function AccountsAgingLedgerMaster({ themeMode = 'light', isLight: propIsLight }) {
  const [localThemeMode] = useState(() => {
    return safeStorage.getItem('pos_theme') || 'light';
  });
  const isLight = propIsLight !== undefined ? propIsLight : (themeMode === 'light' || localThemeMode === 'light');

  // Active Tab State: 'summary' | 'customerAging' | 'supplierAging' | 'statement' | 'vouchers'
  const [activeTab, setActiveTab] = useState('customerAging');
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Navigate directly to HR Store Owner Profit Dashboard
  const navigateToHROwnerProfit = (openTakeProfitModal = false) => {
    safeStorage.setItem('hr_target_tab', 'owner-profit');
    if (openTakeProfitModal) {
      safeStorage.setItem('hr_open_take_profit', 'true');
    }
    window.dispatchEvent(new CustomEvent('open_active_window', { detail: 'hr-payroll' }));
    window.dispatchEvent(new CustomEvent('open_hr_tab', {
      detail: { tab: 'owner-profit', openTakeProfit: openTakeProfitModal }
    }));
  };

  // Financial Summary State
  const [summary, setSummary] = useState({
    totalSalesRevenue: 0,
    totalPurchasesExpense: 0,
    totalCustomerReceipts: 0,
    totalSupplierPayments: 0,
    totalGeneralExpenses: 0,
    totalReceivables: 0,
    totalPayables: 0,
    cashInHand: 0,
    netProfit: 0,
  });

  // Company Profile State (loaded from POS Settings / localStorage)
  const [companyProfile, setCompanyProfile] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_company_info');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {}
    return {
      name: 'HUZAIFA BROTHERS',
      tagline: 'SUB BRANCH OF ADIL MEDICOSE',
      address: 'Shop 24, Abdul Medicine Market, Peshawar',
      phone: '+92 332 5909293',
      email: 'info@pharmacareerp.com',
      logoUrl: '',
      drugLicenseNo: 'DL-KHI-2026-99',
      ntnTaxNo: 'NTN-8923411-9'
    };
  });

  useEffect(() => {
    const handleStorage = () => {
      try {
        const saved = safeStorage.getItem('pos_company_info');
        if (saved) {
          setCompanyProfile(JSON.parse(saved));
        }
      } catch (e) {}
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Aging Data States
  const [customerAging, setCustomerAging] = useState([]);
  const [supplierAging, setSupplierAging] = useState([]);
  const [vouchers, setVouchers] = useState([]);

  // Detailed Statement State
  const [statementPartyType, setStatementPartyType] = useState('Customer');
  const [statementPartyId, setStatementPartyId] = useState('');
  const [statementSearchQuery, setStatementSearchQuery] = useState(null);
  const [statementStartDate, setStatementStartDate] = useState('');
  const [statementEndDate, setStatementEndDate] = useState('');
  const [statementData, setStatementData] = useState([]);
  const [statementLoading, setStatementLoading] = useState(false);
  const [showPartyDropdown, setShowPartyDropdown] = useState(false);
  const [statementSuggestionFilter, setStatementSuggestionFilter] = useState('all'); // 'all' | 'due' | 'clear'
  const [statementHighlightedIndex, setStatementHighlightedIndex] = useState(0);
  const statementSearchInputRef = useRef(null);
  const suggestionItemRefs = useRef([]);

  // Auto-focus statement search input whenever switching to statement tab
  useEffect(() => {
    if (activeTab === 'statement') {
      const timer = setTimeout(() => {
        statementSearchInputRef.current?.focus();
        statementSearchInputRef.current?.select();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [activeTab]);

  // Auto-scroll highlighted suggestion item smoothly into view
  useEffect(() => {
    if (showPartyDropdown && suggestionItemRefs.current[statementHighlightedIndex]) {
      suggestionItemRefs.current[statementHighlightedIndex]?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth'
      });
    }
  }, [statementHighlightedIndex, showPartyDropdown]);



  // Helper: Highlight matching search tokens in suggestion text
  const renderHighlightedText = (text, tokens) => {
    if (!text) return text;
    if (!tokens || tokens.length === 0) return text;
    const str = String(text);
    const escapedTokens = tokens
      .map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .filter(Boolean);
    if (escapedTokens.length === 0) return str;
    const regex = new RegExp(`(${escapedTokens.join('|')})`, 'gi');
    const parts = str.split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-amber-300 dark:bg-amber-400 text-black font-black px-0.5 rounded-xs">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  // Helper: Format Date in Local Timezone (YYYY-MM-DD) avoiding UTC off-by-one shifts
  const formatLocalDate = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const getMonthRange = (d) => {
    const y = d.getFullYear();
    const m = d.getMonth();
    const firstDay = `${y}-${String(m + 1).padStart(2, '0')}-01`;
    const lastDate = new Date(y, m + 1, 0).getDate();
    const lastDay = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDate).padStart(2, '0')}`;
    return { firstDay, lastDay };
  };

  // Search & Filter Queries
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState('all'); // 'all' | 'unpaid' | 'paid'
  const [supplierStatusFilter, setSupplierStatusFilter] = useState('all'); // 'all' | 'unpaid' | 'paid'
  const [timelineMode, setTimelineMode] = useState('day'); // 'day' | 'month' | 'all'
  const [activeDate, setActiveDate] = useState(() => new Date());
  const [startDate, setStartDate] = useState(() => formatLocalDate(new Date()));
  const [endDate, setEndDate] = useState(() => formatLocalDate(new Date()));
  const [supplierSearch, setSupplierSearch] = useState('');
  const [cashSearch, setCashSearch] = useState('');
  const [bankSearch, setBankSearch] = useState('');

  // Voucher Tab Filter States
  const [voucherFilterDate, setVoucherFilterDate] = useState('');
  const [voucherTypeFilter, setVoucherTypeFilter] = useState('all');
  const [voucherSearchQuery, setVoucherSearchQuery] = useState('');

  // Voucher Posting Modal State
  const [showVoucherModal, setShowVoucherModal] = useState(false);

  // Linked Bank Accounts State ("Link with bank")
  const [linkedBanks, setLinkedBanks] = useState([]);
  const [showLinkBankModal, setShowLinkBankModal] = useState(false);
  const [bankNameInput, setBankNameInput] = useState('');
  const [bankAccountTitle, setBankAccountTitle] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIban, setBankIban] = useState('');
  const [bankBranchCode, setBankBranchCode] = useState('');
  const [bankAccountType, setBankAccountType] = useState('Bank');
  const [bankOpeningBalance, setBankOpeningBalance] = useState('');
  const [bankIsDefault, setBankIsDefault] = useState(true);
  const [savingBank, setSavingBank] = useState(false);

  const fetchLinkedBanks = async () => {
    try {
      const res = await apiClient.get('/accounts/banks');
      if (Array.isArray(res)) setLinkedBanks(res);
    } catch (e) {}
  };

  useEffect(() => {
    fetchLinkedBanks();
  }, []);

  const handleLinkBankSubmit = async (e) => {
    e.preventDefault();
    if (!bankNameInput.trim() || !bankAccountTitle.trim() || !bankAccountNumber.trim()) {
      showToast('Bank Name, Account Title, and Account Number are required.');
      return;
    }
    setSavingBank(true);
    try {
      await apiClient.post('/accounts/banks', {
        bankName: bankNameInput.trim(),
        accountTitle: bankAccountTitle.trim(),
        accountNumber: bankAccountNumber.trim(),
        iban: bankIban.trim(),
        branchCode: bankBranchCode.trim(),
        accountType: bankAccountType,
        openingBalance: parseFloat(bankOpeningBalance || 0) || 0,
        isDefault: bankIsDefault,
      });
      setBankNameInput('');
      setBankAccountTitle('');
      setBankAccountNumber('');
      setBankIban('');
      setBankBranchCode('');
      setBankOpeningBalance('');
      setShowLinkBankModal(false);
      await fetchLinkedBanks();
      if (typeof fetchAccountsData === 'function') fetchAccountsData();
      showToast('Bank account linked successfully!');
    } catch (err) {
      showToast(err.data?.error || err.message || 'Failed to link bank account.');
    } finally {
      setSavingBank(false);
    }
  };

  const handleDeleteLinkedBank = async (id) => {
    try {
      await apiClient.delete(`/accounts/banks/${id}`);
      await fetchLinkedBanks();
      if (typeof fetchAccountsData === 'function') fetchAccountsData();
      showToast('Linked bank account removed.');
    } catch (err) {
      showToast('Failed to remove linked bank account.');
    }
  };
  const [voucherType, setVoucherType] = useState('CustomerReceipt');
  const [voucherPartyType, setVoucherPartyType] = useState('Customer');
  const [voucherPartyId, setVoucherPartyId] = useState('');
  const [voucherPartyName, setVoucherPartyName] = useState('');
  const [voucherPartySearchQuery, setVoucherPartySearchQuery] = useState('');
  const [showVoucherPartyDropdown, setShowVoucherPartyDropdown] = useState(false);
  const [voucherPartyHighlightedIndex, setVoucherPartyHighlightedIndex] = useState(0);
  const [voucherAmount, setVoucherAmount] = useState('');
  const [voucherPaymentMethod, setVoucherPaymentMethod] = useState('Cash');
  const [voucherReference, setVoucherReference] = useState('');
  const [voucherDescription, setVoucherDescription] = useState('');

  const voucherPartyInputRef = useRef(null);
  const voucherPartyDropdownRef = useRef(null);
  const voucherPartyItemRefs = useRef([]);
  const voucherAmountInputRef = useRef(null);

  // Filtered Parties for Voucher Modal Search
  const filteredVoucherParties = useMemo(() => {
    const q = (voucherPartySearchQuery || '').trim().toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);

    if (voucherPartyType === 'Customer') {
      if (tokens.length === 0) return customerAging;
      return customerAging.filter((c) => {
        const name = (c.name || '').toLowerCase();
        const acc = String(c.accountNo || c.customerNo || '');
        const phone = (c.phone || '').toLowerCase();
        const area = (c.area || '').toLowerCase();
        return tokens.every((t) => name.includes(t) || acc.includes(t) || phone.includes(t) || area.includes(t));
      });
    }

    if (voucherPartyType === 'Vendor') {
      if (tokens.length === 0) return supplierAging;
      return supplierAging.filter((s) => {
        const name = (s.name || '').toLowerCase();
        const vNo = String(s.vendorNo || '');
        const phone = (s.phone || '').toLowerCase();
        const area = (s.area || '').toLowerCase();
        return tokens.every((t) => name.includes(t) || vNo.includes(t) || phone.includes(t) || area.includes(t));
      });
    }

    return [];
  }, [customerAging, supplierAging, voucherPartyType, voucherPartySearchQuery]);

  // Selected party's current due/payable balance
  const selectedPartyDue = useMemo(() => {
    if (voucherPartyType === 'Customer') {
      const found = customerAging.find(c => c.id === voucherPartyId || (c.name && c.name.toLowerCase() === (voucherPartyName || '').toLowerCase()));
      if (found) {
        return Number(found.currentBalance !== undefined ? found.currentBalance : found.netOutstanding || 0);
      }
    } else if (voucherPartyType === 'Vendor') {
      const found = supplierAging.find(s => s.id === voucherPartyId || (s.name && s.name.toLowerCase() === (voucherPartyName || '').toLowerCase()));
      if (found) {
        return Number(found.netPayable !== undefined ? found.netPayable : found.currentBalance || 0);
      }
    }
    return 0;
  }, [customerAging, supplierAging, voucherPartyType, voucherPartyId, voucherPartyName]);

  // Auto-scroll highlighted voucher party into view
  useEffect(() => {
    if (showVoucherPartyDropdown && voucherPartyItemRefs.current[voucherPartyHighlightedIndex]) {
      voucherPartyItemRefs.current[voucherPartyHighlightedIndex]?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth'
      });
    }
  }, [voucherPartyHighlightedIndex, showVoucherPartyDropdown]);

  // Close voucher party dropdown on outside click
  useEffect(() => {
    const handleVoucherPartyClickOutside = (e) => {
      if (
        voucherPartyDropdownRef.current &&
        !voucherPartyDropdownRef.current.contains(e.target) &&
        voucherPartyInputRef.current &&
        !voucherPartyInputRef.current.contains(e.target)
      ) {
        setShowVoucherPartyDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleVoucherPartyClickOutside);
    return () => document.removeEventListener('mousedown', handleVoucherPartyClickOutside);
  }, []);

  // Daily Expense Modal State (Lunch, Office, Tea, Utilities, Freight, Marketing, Custom Heads)
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseCategory, setExpenseCategory] = useState('Staff Lunch & Refreshments');
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expensePaymentMethod, setExpensePaymentMethod] = useState('Cash');
  const [expenseNotes, setExpenseNotes] = useState('');

  // Shop Rent Modal State (Monthly Property / Store Rent)
  const [showShopRentModal, setShowShopRentModal] = useState(false);
  const [rentMonth, setRentMonth] = useState(() => {
    const d = new Date();
    return d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  });
  const [rentLandlord, setRentLandlord] = useState('Shop Landlord');
  const [rentAmount, setRentAmount] = useState('');
  const [rentPaymentMethod, setRentPaymentMethod] = useState('Cash');
  const [rentShopNo, setRentShopNo] = useState('Shop 24, Abdul Medicine Market');
  const [rentNotes, setRentNotes] = useState('');

  // Dynamic Saved Expense Heads & Combobox Suggestion State
  const [savedExpenseHeads, setSavedExpenseHeads] = useState(() => {
    try {
      const cached = safeStorage.getItem('pos_saved_expense_heads');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return [
      'Staff Lunch & Refreshments',
      'Tea & Pantry Expenses',
      'Office Supplies & Stationery',
      'Electricity & Utility Bills',
      'Freight & Transport Charges',
      'Shop Maintenance & Repairs',
      'Marketing & Advertising Expenses',
      'Generator Fuel & Diesel',
      'Cleaning & Janitorial',
      'Salary Advance & Commission',
      'Software & IT Subscriptions',
      'Miscellaneous Expense',
    ];
  });
  const [showCategorySuggestions, setShowCategorySuggestions] = useState(false);
  const [categoryHighlightedIndex, setCategoryHighlightedIndex] = useState(0);
  const categoryInputRef = useRef(null);
  const categoryDropdownRef = useRef(null);
  const categoryItemRefs = useRef([]);

  const fetchExpenseHeads = async () => {
    try {
      const res = await apiClient.get('/accounts/expense-heads');
      if (Array.isArray(res) && res.length > 0) {
        setSavedExpenseHeads(res);
        try {
          safeStorage.setItem('pos_saved_expense_heads', JSON.stringify(res));
        } catch (_) {}
      }
    } catch (err) {
      console.error('Error fetching expense heads:', err);
    }
  };

  // Filtered expense heads for combobox auto-suggest (multi-token search)
  const filteredExpenseHeads = useMemo(() => {
    const q = (expenseCategory || '').trim().toLowerCase();
    if (!q) return savedExpenseHeads;
    const tokens = q.split(/\s+/).filter(Boolean);
    return savedExpenseHeads.filter((head) => {
      const hLower = head.toLowerCase();
      return tokens.every((token) => hLower.includes(token));
    });
  }, [savedExpenseHeads, expenseCategory]);

  // Auto-scroll highlighted category suggestion smoothly into view
  useEffect(() => {
    if (showCategorySuggestions && categoryItemRefs.current[categoryHighlightedIndex]) {
      categoryItemRefs.current[categoryHighlightedIndex]?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth'
      });
    }
  }, [categoryHighlightedIndex, showCategorySuggestions]);

  // Close category suggestion dropdown on outside click
  useEffect(() => {
    const handleCategoryClickOutside = (e) => {
      if (
        categoryDropdownRef.current &&
        !categoryDropdownRef.current.contains(e.target) &&
        categoryInputRef.current &&
        !categoryInputRef.current.contains(e.target)
      ) {
        setShowCategorySuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleCategoryClickOutside);
    return () => document.removeEventListener('mousedown', handleCategoryClickOutside);
  }, []);

  // Fetch expense heads on component mount
  useEffect(() => {
    fetchExpenseHeads();
  }, []);

  // PDF Report Modals State
  const [showCreditsReportModal, setShowCreditsReportModal] = useState(false);
  const [showPayablesReportModal, setShowPayablesReportModal] = useState(false);
  const [rechecking, setRechecking] = useState(false);

  const handleRecheckLedgers = async () => {
    setRechecking(true);
    try {
      const res = await apiClient.post('/accounts/recheck-ledgers');
      if (res && res.success) {
        showToast(res.message || '✅ Ledger audit completed! All calculations verified 100% accurate.');
        fetchAccountsData();
        if (statementPartyId) {
          fetchPartyStatement(statementPartyType, statementPartyId);
        }
      } else {
        showToast('⚠️ Ledger recheck completed.');
      }
    } catch (err) {
      console.error('Recheck error:', err);
      showToast('❌ Failed to complete ledger audit.');
    } finally {
      setRechecking(false);
    }
  };

  const handleSubmitDailyExpense = async (e) => {
    e.preventDefault();
    const amt = parseFloat(expenseAmount);
    if (isNaN(amt) || amt <= 0) {
      showToast('Please enter a valid expense amount.');
      return;
    }

    try {
      const finalCategory = (expenseCategory || 'Miscellaneous Expense').trim();
      const finalTitle = expenseTitle.trim() || finalCategory;
      const count = vouchers.length + 1000;
      const payload = {
        voucherNo: `EXP-${String(count + 1)}`,
        transactionType: 'Expense',
        partyType: 'GeneralExpense',
        partyName: finalTitle,
        amount: amt,
        paymentMethod: expensePaymentMethod,
        referenceNo: finalCategory,
        description: `${finalCategory}: ${expenseNotes.trim() || finalTitle}`,
      };

      const res = await apiClient.post('/accounts/voucher', payload);
      if (res && res.voucherNo) {
        showToast(`✅ Daily Expense of Rs. ${amt.toLocaleString()} logged (${expensePaymentMethod})!`);

        // Automatically persist and save new expense head into local cache
        if (finalCategory && !savedExpenseHeads.some(h => h.toLowerCase() === finalCategory.toLowerCase())) {
          const updated = [finalCategory, ...savedExpenseHeads].sort((a, b) => a.localeCompare(b));
          setSavedExpenseHeads(updated);
          try {
            safeStorage.setItem('pos_saved_expense_heads', JSON.stringify(updated));
          } catch (_) {}
        }

        setShowExpenseModal(false);
        setExpenseTitle('');
        setExpenseAmount('');
        setExpenseNotes('');
        setShowCategorySuggestions(false);
        fetchAccountsData();
        fetchExpenseHeads();
        window.dispatchEvent(new Event('customer_ledger_updated'));
      }
    } catch (err) {
      console.error('Daily expense logging error:', err);
      showToast('Failed to log daily expense.');
    }
  };

  const handleOpenShopRentModal = () => {
    const d = new Date();
    setRentMonth(d.toLocaleString('en-US', { month: 'long', year: 'numeric' }));
    setRentLandlord(companyProfile?.landlordName || 'Shop Landlord');
    setRentShopNo(companyProfile?.address ? companyProfile.address.split(',')[0] : 'Shop 24, Abdul Medicine Market');
    setRentAmount('');
    setRentNotes('');
    setRentPaymentMethod('Cash');
    setShowShopRentModal(true);
  };

  const handleSubmitShopRent = async (e) => {
    e.preventDefault();
    const amt = parseFloat(rentAmount);
    if (isNaN(amt) || amt <= 0) {
      showToast('Please enter a valid shop rent amount.');
      return;
    }

    try {
      const landlord = rentLandlord.trim() || 'Shop Landlord';
      const ref = `Shop Rent (${rentMonth})`;
      const desc = `Monthly Shop Rent for ${rentMonth} (${rentShopNo || 'Main Shop'}). ${rentNotes.trim()}`.trim();
      const count = vouchers.length + 1000;

      const payload = {
        voucherNo: `RENT-${String(count + 1)}`,
        transactionType: 'Expense',
        partyType: 'ShopRent',
        partyName: landlord,
        amount: amt,
        paymentMethod: rentPaymentMethod,
        referenceNo: ref,
        description: desc,
      };

      const res = await apiClient.post('/accounts/voucher', payload);
      if (res && res.voucherNo) {
        showToast(`✅ Shop Rent of Rs. ${amt.toLocaleString()} paid successfully for ${rentMonth} (${rentPaymentMethod})!`);
        setShowShopRentModal(false);
        setRentAmount('');
        setRentNotes('');
        fetchAccountsData();
        fetchExpenseHeads();
        window.dispatchEvent(new Event('customer_ledger_updated'));
        window.dispatchEvent(new Event('invoice_created'));
      }
    } catch (err) {
      console.error('Shop rent payment error:', err);
      const errMsg = err?.response?.data?.error || err?.message || 'Failed to post shop rent voucher.';
      showToast(`❌ ${errMsg}`);
    }
  };

  // Edit Voucher Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState(null);
  const [editPartyName, setEditPartyName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editPaymentMethod, setEditPaymentMethod] = useState('Cash');
  const [editReference, setEditReference] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const handleOpenEditModal = (tx) => {
    setEditingVoucher(tx);
    setEditPartyName(tx.partyName || '');
    setEditAmount(String(tx.amount || ''));
    setEditPaymentMethod(tx.paymentMethod || 'Cash');
    setEditReference(tx.referenceNo || '');
    setEditDescription(tx.description || '');
    setShowEditModal(true);
  };

  const handleSaveEditVoucher = async (e) => {
    e.preventDefault();
    if (!editingVoucher) return;
    const amt = parseFloat(editAmount);
    if (isNaN(amt) || amt <= 0) {
      showToast('Please enter a valid amount.');
      return;
    }

    try {
      const payload = {
        partyName: editPartyName,
        amount: amt,
        paymentMethod: editPaymentMethod,
        referenceNo: editReference,
        description: editDescription,
      };

      const res = await apiClient.put(`/accounts/vouchers/${editingVoucher.id}`, payload);
      if (res) {
        showToast(`✅ Voucher ${editingVoucher.voucherNo || ''} updated successfully!`);
        setShowEditModal(false);
        setEditingVoucher(null);
        fetchAccountsData();
        window.dispatchEvent(new Event('customer_ledger_updated'));
      }
    } catch (err) {
      console.error('Error updating voucher:', err);
      showToast('Failed to update voucher.');
    }
  };

  const handleDeleteVoucher = async (tx) => {
    const confirmMsg = `Are you sure you want to delete Voucher ${tx.voucherNo || ''} (${tx.partyName || tx.transactionType} - Rs. ${Number(tx.amount || 0).toLocaleString()})?\n\nThis will update account balances and reports immediately.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      await apiClient.delete(`/accounts/vouchers/${tx.id}`);
      showToast(`🗑️ Voucher ${tx.voucherNo || ''} deleted successfully!`);
      fetchAccountsData();
      window.dispatchEvent(new Event('customer_ledger_updated'));
    } catch (err) {
      console.error('Error deleting voucher:', err);
      showToast('Failed to delete voucher.');
    }
  };

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3800);
  };

  const printViaIframe = (htmlContent) => {
    try {
      let iframe = document.getElementById('pos_pdf_print_iframe');
      if (iframe) {
        iframe.remove();
      }
      iframe = document.createElement('iframe');
      iframe.id = 'pos_pdf_print_iframe';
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
      console.error('Print via iframe failed, trying popup window:', err);
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(htmlContent);
        win.document.close();
        setTimeout(() => {
          try {
            win.focus();
            win.print();
          } catch (e) {}
        }, 400);
      }
    }
  };

  const handlePrintCustomerCreditsPDF = () => {
    const creditCustomers = customerAging.filter((c) => (c.netDue || c.netOutstanding || 0) > 0);

    let sumOld = 0;
    let sumNewBill = 0;
    let sumTotalAmount = 0;
    let sumRecd = 0;
    let sumNetDue = 0;

    creditCustomers.forEach((c) => {
      const oldBal = Number(c.oldBalance || c.openingBalance || 0);
      const newB = Number(c.newBill || c.totalSales || 0);
      const totalAmt = oldBal + newB;
      const recd = Number(c.totalReceived || 0);
      const due = Number(c.netDue || c.netOutstanding || (totalAmt - recd));

      sumOld += oldBal;
      sumNewBill += newB;
      sumTotalAmount += totalAmt;
      sumRecd += recd;
      sumNetDue += due;
    });

    const nowStr = new Date().toLocaleString();
    const dateLabel = getDateDisplayLabel();

    const logoHtml = companyProfile.logoUrl
      ? `<img src="${companyProfile.logoUrl}" class="company-logo" alt="Logo" />`
      : `<div class="logo-placeholder">${(companyProfile.name || 'H').charAt(0)}</div>`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Market Credits / Customer Receivables Report</title>
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; background: #fff; }
          .company-banner { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
          .brand-section { display: flex; align-items: center; gap: 14px; }
          .company-logo { width: 55px; height: 55px; object-fit: contain; border-radius: 8px; border: 1px solid #cbd5e1; }
          .logo-placeholder { width: 52px; height: 52px; background: #0f172a; color: #ffffff; font-weight: 900; font-size: 24px; display: flex; align-items: center; justify-content: center; border-radius: 10px; text-transform: uppercase; }
          .company-name { font-size: 20px; font-weight: 900; color: #0f172a; letter-spacing: 0.5px; text-transform: uppercase; margin: 0; }
          .company-tagline { font-size: 11px; font-weight: 700; color: #475569; margin-top: 2px; }
          .company-details { font-size: 10px; color: #64748b; margin-top: 3px; font-weight: 600; }
          .report-title-box { text-align: right; }
          .report-badge { background: #0f172a; color: #fff; font-size: 11px; font-weight: 900; padding: 5px 12px; border-radius: 6px; display: inline-block; letter-spacing: 1px; text-transform: uppercase; }
          .report-meta { font-size: 10px; font-weight: 700; color: #475569; margin-top: 5px; }

          table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 11px; }
          th { background: #0f172a; color: #ffffff; font-weight: 800; text-transform: uppercase; padding: 9px 10px; text-align: left; font-size: 10px; letter-spacing: 0.5px; }
          th.num, td.num { text-align: right; }
          td { padding: 8px 10px; border-bottom: 1px solid #cbd5e1; font-family: 'Courier New', monospace; font-size: 11px; }
          tr:nth-child(even) { background-color: #f8fafc; }
          .due-text { color: #dc2626; font-weight: 900; }

          .grand-total-banner { background: #0f172a; color: #ffffff; padding: 10px 16px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; margin-top: 14px; }
          .grand-title { font-size: 12px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; }
          .grand-amount { font-size: 18px; font-weight: 900; color: #f87171; font-family: 'Courier New', monospace; }

          @media print {
            body { margin: 0; }
            .no-print { display: none; }
          }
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
            </div>
          </div>
          <div class="report-title-box">
            <div class="report-badge">MARKET CREDITS REPORT</div>
            <div class="report-meta">TIMELINE: <strong>${dateLabel}</strong></div>
            <div class="report-meta">GENERATED: <strong>${nowStr}</strong></div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 55px;">ACC #</th>
              <th>CUSTOMER NAME & PHONE</th>
              <th class="num">PREVIOUS BAL</th>
              <th class="num">NEW BILL</th>
              <th class="num">TOTAL AMT</th>
              <th class="num">TOTAL RECD</th>
              <th class="num">CURRENT DUE (PKR)</th>
            </tr>
          </thead>
          <tbody>
            ${
              creditCustomers.length === 0
                ? `<tr><td colspan="7" style="text-align: center; padding: 25px; font-weight: bold; color: #64748b;">No pending market credit accounts found.</td></tr>`
                : creditCustomers.map(c => {
                    const oldBal = Number(c.oldBalance || c.openingBalance || 0);
                    const newB = Number(c.newBill || c.totalSales || 0);
                    const totalAmt = oldBal + newB;
                    const recd = Number(c.totalReceived || 0);
                    const due = Number(c.netDue || c.netOutstanding || (totalAmt - recd));
                    return `
                      <tr>
                        <td><strong>#${c.customerNo || c.accountNo || c.id.slice(-4)}</strong></td>
                        <td><strong>${c.name || 'Walk-in Customer'}</strong><br/><span style="font-size: 10px; color: #64748b; font-family: sans-serif;">${c.phone || 'N/A'}</span></td>
                        <td class="num">Rs. ${oldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td class="num" style="color: ${newB > 0 ? '#1d4ed8' : '#64748b'}; font-weight: ${newB > 0 ? 'bold' : 'normal'};">Rs. ${newB.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td class="num" style="font-weight: bold;">Rs. ${totalAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td class="num" style="color: #16a34a; font-weight: bold;">Rs. ${recd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td class="num due-text">Rs. ${due.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                      </tr>
                    `;
                  }).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background: #f1f5f9; font-weight: bold;">
              <td colspan="2">TOTALS (${creditCustomers.length} ACCOUNTS)</td>
              <td class="num">Rs. ${sumOld.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num" style="color: #1d4ed8;">Rs. ${sumNewBill.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num">Rs. ${sumTotalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num" style="color: #16a34a;">Rs. ${sumRecd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num due-text">Rs. ${sumNetDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
          </tfoot>
        </table>

        <div class="grand-total-banner">
          <div class="grand-title">TOTAL OUTSTANDING MARKET CREDITS (RECEIVABLE)</div>
          <div class="grand-amount">Rs. ${sumNetDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
        </div>
      </body>
      </html>
    `;

    printViaIframe(htmlContent);
  };

  const handlePrintVendorPayablesPDF = () => {
    const payableVendors = supplierAging.filter((s) => (s.netPayable || 0) > 0);

    let sumOld = 0;
    let sumNewPurchases = 0;
    let sumTotalAmount = 0;
    let sumPaid = 0;
    let sumNetPayable = 0;

    payableVendors.forEach((s) => {
      const oldBal = Number(s.oldBalance || s.openingBalance || 0);
      const newP = Number(s.newPurchases || s.totalPurchases || 0);
      const totalAmt = oldBal + newP;
      const paid = Number(s.totalPaid || 0);
      const net = Number(s.netPayable || (totalAmt - paid));

      sumOld += oldBal;
      sumNewPurchases += newP;
      sumTotalAmount += totalAmt;
      sumPaid += paid;
      sumNetPayable += net;
    });

    const nowStr = new Date().toLocaleString();

    const logoHtml = companyProfile.logoUrl
      ? `<img src="${companyProfile.logoUrl}" class="company-logo" alt="Logo" />`
      : `<div class="logo-placeholder">${(companyProfile.name || 'H').charAt(0)}</div>`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Vendor Payables Aging Report</title>
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; background: #fff; }
          .company-banner { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
          .brand-section { display: flex; align-items: center; gap: 14px; }
          .company-logo { width: 55px; height: 55px; object-fit: contain; border-radius: 8px; border: 1px solid #cbd5e1; }
          .logo-placeholder { width: 52px; height: 52px; background: #0f172a; color: #ffffff; font-weight: 900; font-size: 24px; display: flex; align-items: center; justify-content: center; border-radius: 10px; text-transform: uppercase; }
          .company-name { font-size: 20px; font-weight: 900; color: #0f172a; letter-spacing: 0.5px; text-transform: uppercase; margin: 0; }
          .company-tagline { font-size: 11px; font-weight: 700; color: #475569; margin-top: 2px; }
          .company-details { font-size: 10px; color: #64748b; margin-top: 3px; font-weight: 600; }
          .report-title-box { text-align: right; }
          .report-badge { background: #0f172a; color: #fff; font-size: 11px; font-weight: 900; padding: 5px 12px; border-radius: 6px; display: inline-block; letter-spacing: 1px; text-transform: uppercase; }
          .report-meta { font-size: 10px; font-weight: 700; color: #475569; margin-top: 5px; }

          table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 11px; }
          th { background: #0f172a; color: #ffffff; font-weight: 800; text-transform: uppercase; padding: 9px 10px; text-align: left; font-size: 10px; letter-spacing: 0.5px; }
          th.num, td.num { text-align: right; }
          td { padding: 8px 10px; border-bottom: 1px solid #cbd5e1; font-family: 'Courier New', monospace; font-size: 11px; }
          tr:nth-child(even) { background-color: #f8fafc; }
          .due-text { color: #dc2626; font-weight: 900; }

          .grand-total-banner { background: #0f172a; color: #ffffff; padding: 10px 16px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; margin-top: 14px; }
          .grand-title { font-size: 12px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; }
          .grand-amount { font-size: 18px; font-weight: 900; color: #f87171; font-family: 'Courier New', monospace; }

          @media print {
            body { margin: 0; }
            .no-print { display: none; }
          }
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
            </div>
          </div>
          <div class="report-title-box">
            <div class="report-badge">VENDOR PAYABLES REPORT</div>
            <div class="report-meta">VENDOR ACCOUNTS</div>
            <div class="report-meta">GENERATED: <strong>${nowStr}</strong></div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 60px;">VENDOR #</th>
              <th>VENDOR / COMPANY NAME</th>
              <th class="num">PREVIOUS BAL</th>
              <th class="num">NEW PURCHASES</th>
              <th class="num">TOTAL AMT</th>
              <th class="num">TOTAL PAID</th>
              <th class="num">NET PAYABLE (PKR)</th>
            </tr>
          </thead>
          <tbody>
            ${
              payableVendors.length === 0
                ? `<tr><td colspan="7" style="text-align: center; padding: 25px; font-weight: bold; color: #64748b;">No outstanding vendor payable accounts found.</td></tr>`
                : payableVendors.map(s => {
                    const oldBal = Number(s.oldBalance || s.openingBalance || 0);
                    const newP = Number(s.newPurchases || s.totalPurchases || 0);
                    const totalAmt = oldBal + newP;
                    const paid = Number(s.totalPaid || 0);
                    const net = Number(s.netPayable || (totalAmt - paid));
                    return `
                      <tr>
                        <td><strong>#${s.vendorNo || s.id.slice(-4)}</strong></td>
                        <td><strong>${s.name}</strong><br/><span style="font-size: 10px; color: #64748b; font-family: sans-serif;">${s.phone || 'N/A'}</span></td>
                        <td class="num">Rs. ${oldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td class="num" style="color: ${newP > 0 ? '#1d4ed8' : '#64748b'}; font-weight: ${newP > 0 ? 'bold' : 'normal'};">Rs. ${newP.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td class="num" style="font-weight: bold;">Rs. ${totalAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td class="num" style="color: #16a34a; font-weight: bold;">Rs. ${paid.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td class="num due-text">Rs. ${net.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                      </tr>
                    `;
                  }).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background: #f1f5f9; font-weight: bold;">
              <td colspan="2">TOTALS (${payableVendors.length} ACCOUNTS)</td>
              <td class="num">Rs. ${sumOld.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num" style="color: #1d4ed8;">Rs. ${sumNewPurchases.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num">Rs. ${sumTotalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num" style="color: #16a34a;">Rs. ${sumPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num due-text">Rs. ${sumNetPayable.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
          </tfoot>
        </table>

        <div class="grand-total-banner">
          <div class="grand-title">TOTAL OUTSTANDING VENDOR PAYABLES DUE</div>
          <div class="grand-amount">Rs. ${sumNetPayable.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
        </div>
      </body>
      </html>
    `;

    printViaIframe(htmlContent);
  };

  const fetchAccountsData = async (customStart = startDate, customEnd = endDate) => {
    setLoading(true);
    try {
      let custAgingUrl = '/accounts/customer-aging';
      let suppAgingUrl = '/accounts/supplier-aging';
      const params = [];
      if (customStart) params.push(`startDate=${customStart}`);
      if (customEnd) params.push(`endDate=${customEnd}`);
      if (params.length > 0) {
        custAgingUrl += `?${params.join('&')}`;
        suppAgingUrl += `?${params.join('&')}`;
      }

      const [sumRes, custRes, suppRes, txRes] = await Promise.all([
        apiClient.get('/accounts/summary'),
        apiClient.get(custAgingUrl),
        apiClient.get(suppAgingUrl),
        apiClient.get('/accounts/transactions'),
      ]);

      if (sumRes) setSummary(sumRes);
      if (Array.isArray(custRes)) {
        setCustomerAging(custRes);
        if (custRes.length > 0 && !statementPartyId && statementPartyType === 'Customer') {
          setStatementPartyId(custRes[0].id);
        }
      }
      if (Array.isArray(suppRes)) {
        setSupplierAging(suppRes);
      }
      if (Array.isArray(txRes)) setVouchers(txRes);
      fetchExpenseHeads();
    } catch (err) {
      console.warn('Error loading accounts data:', err);
      showToast('Loaded Financial Accounts Data.');
    } finally {
      setLoading(false);
    }
  };

  // Switch Timeline Navigation Mode
  const handleTimelineModeChange = (mode) => {
    setTimelineMode(mode);
    const d = new Date(activeDate);

    if (mode === 'all') {
      setStartDate('');
      setEndDate('');
      fetchAccountsData('', '');
    } else if (mode === 'day') {
      const dStr = formatLocalDate(d);
      setStartDate(dStr);
      setEndDate(dStr);
      fetchAccountsData(dStr, dStr);
    } else if (mode === 'month') {
      const { firstDay, lastDay } = getMonthRange(d);
      setStartDate(firstDay);
      setEndDate(lastDay);
      fetchAccountsData(firstDay, lastDay);
    }
  };

  // Navigate Back (Yesterday / Previous Month)
  const handlePrevDate = () => {
    const d = new Date(activeDate);
    if (timelineMode === 'day') {
      d.setDate(d.getDate() - 1);
      setActiveDate(d);
      const dStr = formatLocalDate(d);
      setStartDate(dStr);
      setEndDate(dStr);
      fetchAccountsData(dStr, dStr);
    } else if (timelineMode === 'month') {
      d.setMonth(d.getMonth() - 1);
      setActiveDate(d);
      const { firstDay, lastDay } = getMonthRange(d);
      setStartDate(firstDay);
      setEndDate(lastDay);
      fetchAccountsData(firstDay, lastDay);
    }
  };

  // Navigate Forward (Next Day / Next Month)
  const handleNextDate = () => {
    const d = new Date(activeDate);
    if (timelineMode === 'day') {
      d.setDate(d.getDate() + 1);
      setActiveDate(d);
      const dStr = formatLocalDate(d);
      setStartDate(dStr);
      setEndDate(dStr);
      fetchAccountsData(dStr, dStr);
    } else if (timelineMode === 'month') {
      d.setMonth(d.getMonth() + 1);
      setActiveDate(d);
      const { firstDay, lastDay } = getMonthRange(d);
      setStartDate(firstDay);
      setEndDate(lastDay);
      fetchAccountsData(firstDay, lastDay);
    }
  };

  // Jump to Today
  const handleJumpToToday = () => {
    const today = new Date();
    setActiveDate(today);
    setTimelineMode('day');
    const todayStr = formatLocalDate(today);
    setStartDate(todayStr);
    setEndDate(todayStr);
    fetchAccountsData(todayStr, todayStr);
  };

  // Handle Direct Manual Date Picker Selection
  const handleManualDateSelect = (dateStr) => {
    if (!dateStr) return;
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const selected = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      setActiveDate(selected);
      setTimelineMode('day');
      setStartDate(dateStr);
      setEndDate(dateStr);
      fetchAccountsData(dateStr, dateStr);
    }
  };

  // Helper to extract clean YYYY-MM-DD local date string from voucher/transaction
  const getTxLocalDateStr = (tx) => {
    const raw = tx.transactionDate || tx.date || tx.createdAt;
    if (!raw) return '';
    const d = new Date(raw);
    return isNaN(d.getTime()) ? '' : formatLocalDate(d);
  };

  // Compute Readable Active Date Label
  const getDateDisplayLabel = () => {
    if (timelineMode === 'all') return '🌐 ALL TIME (Total Cumulative)';
    const today = new Date();
    const isToday = formatLocalDate(activeDate) === formatLocalDate(today);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = formatLocalDate(activeDate) === formatLocalDate(yesterday);

    if (timelineMode === 'day') {
      if (isToday) return `📅 TODAY (${activeDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })})`;
      if (isYesterday) return `📅 YESTERDAY (${activeDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })})`;
      return `📅 ${activeDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}`;
    }

    if (timelineMode === 'month') {
      const isCurrentMonth = activeDate.getMonth() === today.getMonth() && activeDate.getFullYear() === today.getFullYear();
      if (isCurrentMonth) return `🗓️ THIS MONTH (${activeDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })})`;
      return `🗓️ ${activeDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`;
    }

    return activeDate.toLocaleDateString('en-GB');
  };

  useEffect(() => {
    fetchAccountsData();

    const handleUpdate = () => {
      fetchAccountsData();
      if (statementPartyId) fetchPartyStatement(statementPartyType, statementPartyId);
    };

    window.addEventListener('customer_ledger_updated', handleUpdate);
    window.addEventListener('invoice_created', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      window.removeEventListener('customer_ledger_updated', handleUpdate);
      window.removeEventListener('invoice_created', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [statementPartyType, statementPartyId]);

  // Fetch Party Statement
  const fetchPartyStatement = async (type = statementPartyType, id = statementPartyId, sDate = statementStartDate, eDate = statementEndDate) => {
    if (!id) return;
    setStatementLoading(true);
    try {
      let url = `/accounts/statement/${type}/${id}`;
      const params = [];
      if (sDate) params.push(`startDate=${sDate}`);
      if (eDate) params.push(`endDate=${eDate}`);
      if (params.length > 0) url += `?${params.join('&')}`;

      const res = await apiClient.get(url);
      if (res) {
        setStatementData(res);
      }
    } catch (err) {
      console.warn('Error fetching party statement:', err);
    } finally {
      setStatementLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'statement' && statementPartyId) {
      fetchPartyStatement(statementPartyType, statementPartyId, statementStartDate, statementEndDate);
    }
  }, [activeTab, statementPartyType, statementPartyId, statementStartDate, statementEndDate]);

  // Generate and Print Enterprise Branded PDF Ledger Statement via iframe
  const handlePrintCustomerStatementPDF = () => {
    const partyDetails = statementData?.partyDetails || (statementPartyType === 'Customer'
      ? customerAging.find(c => c.id === statementPartyId)
      : supplierAging.find(s => s.id === statementPartyId));

    const openingBal = Number(statementData?.openingBalance || 0);
    const periodDebits = Number(statementData?.periodDebits || 0);
    const periodCredits = Number(statementData?.periodCredits || 0);
    const closingBal = Number(statementData?.closingBalance || 0);
    const entries = Array.isArray(statementData) ? statementData : (statementData?.entries || []);

    const partyName = partyDetails?.name || (statementPartyType === 'Customer' ? 'Customer' : 'Vendor');
    const accountNo = partyDetails?.accountNo || partyDetails?.vendorNo || partyDetails?.id?.slice(-4) || 'N/A';
    const contactNo = partyDetails?.contactNo || partyDetails?.phone || 'N/A';
    const address = partyDetails?.address || partyDetails?.area || 'N/A';

    const datePeriodStr = (statementStartDate || statementEndDate)
      ? `${statementStartDate || 'Start'} to ${statementEndDate || 'Today'}`
      : 'ALL TIME (Cumulative Statement)';

    const nowStr = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

    const logoHtml = companyProfile.logoUrl
      ? `<img src="${companyProfile.logoUrl}" class="company-logo" alt="Logo" />`
      : `<div class="logo-placeholder">${(companyProfile.name || 'H').charAt(0)}</div>`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${statementPartyType} Ledger Statement - ${partyName}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 8mm 10mm 10mm 10mm;
          }
          @media print {
            html, body {
              margin: 0;
              padding: 0;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
          }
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

          .party-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
          .party-name { font-size: 15px; font-weight: 900; color: #0f172a; text-transform: uppercase; letter-spacing: 0.3px; }
          .party-sub { font-size: 10.5px; color: #475569; font-weight: 600; margin-top: 3px; }

          .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
          .stat-card { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 12px; text-align: center; }
          .stat-title { font-size: 8.5px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; }
          .stat-val { font-size: 13.5px; font-weight: 900; font-family: 'Consolas', 'Courier New', monospace; margin-top: 3px; }

          table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 10.5px; border: 1px solid #cbd5e1; }
          th { background: #0f172a; color: #ffffff; font-weight: 800; text-transform: uppercase; padding: 8px 8px; text-align: left; font-size: 9px; letter-spacing: 0.5px; white-space: nowrap; border: 1px solid #0f172a; }
          th.num, td.num { text-align: right; white-space: nowrap; }
          td { padding: 6.5px 8px; border: 1px solid #e2e8f0; font-family: 'Consolas', 'Courier New', monospace; font-size: 10px; vertical-align: middle; }
          tr:nth-child(even) { background-color: #f8fafc; }
          .opening-tr { background-color: #f1f5f9; font-weight: bold; }
          .footer-tr { background-color: #0f172a; color: #ffffff; font-weight: bold; }
          .footer-tr td { border: 1px solid #0f172a; color: #ffffff; font-size: 11px; padding: 8px; }

          .footer-signatures { margin-top: 30px; display: flex; justify-content: space-between; font-size: 10px; font-weight: 700; color: #334155; page-break-inside: avoid; }
          .sig-box { text-align: center; width: 180px; }
          .sig-line { border-bottom: 1.5px solid #64748b; height: 32px; margin-bottom: 5px; }

          .footer-stamp { border-top: 1px dashed #cbd5e1; padding-top: 8px; margin-top: 20px; display: flex; justify-content: space-between; font-size: 9px; color: #64748b; font-weight: 600; page-break-inside: avoid; }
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
            <div class="report-badge">${statementPartyType.toUpperCase()} LEDGER STATEMENT</div>
            <div class="report-meta">PERIOD: <strong>${datePeriodStr}</strong></div>
            <div class="report-meta">PRINTED: <strong>${nowStr}</strong></div>
          </div>
        </div>

        <div class="party-card">
          <div>
            <div class="party-name">ACCOUNT #${accountNo} — ${partyName}</div>
            <div class="party-sub">Contact: ${contactNo} | Address/Area: ${address}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 9px; font-weight: 800; color: #64748b; text-transform: uppercase;">STATEMENT STATUS</div>
            <div style="font-size: 13px; font-weight: 900; color: ${closingBal > 0 ? '#dc2626' : closingBal < 0 ? '#0284c7' : '#16a34a'};">
              ${closingBal > 0 ? (statementPartyType === 'Customer' ? 'RECEIVABLE DUE' : 'PAYABLE DUE') : closingBal < 0 ? 'ADVANCE / CREDIT' : 'CLEAR / ALL PAID'}
            </div>
          </div>
        </div>

        <div class="summary-grid">
          <div class="stat-card">
            <div class="stat-title">OPENING BALANCE</div>
            <div class="stat-val" style="color: #475569;">Rs. ${openingBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card">
            <div class="stat-title">TOTAL CHARGES / INVOICED (+)</div>
            <div class="stat-val" style="color: #1d4ed8;">Rs. ${periodDebits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card">
            <div class="stat-title">TOTAL RECEIVED / PAID (-)</div>
            <div class="stat-val" style="color: #16a34a;">Rs. ${periodCredits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-card" style="background: #0f172a; border-color: #0f172a;">
            <div class="stat-title" style="color: #cbd5e1;">NET CLOSING BALANCE</div>
            <div class="stat-val" style="color: ${closingBal > 0 ? '#f87171' : closingBal < 0 ? '#38bdf8' : '#4ade80'};">Rs. ${closingBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 120px; white-space: nowrap;">DATE & TIME</th>
              <th style="width: 110px; white-space: nowrap;">VOUCHER / INV #</th>
              <th style="width: 110px; white-space: nowrap;">TYPE</th>
              <th>PARTICULARS / DESCRIPTION</th>
              <th class="num" style="width: 95px; white-space: nowrap;">DEBIT (+)</th>
              <th class="num" style="width: 95px; white-space: nowrap;">CREDIT (-)</th>
              <th class="num" style="width: 115px; white-space: nowrap;">BALANCE (PKR)</th>
            </tr>
          </thead>
          <tbody>
            <tr class="opening-tr">
              <td style="white-space: nowrap;">${statementStartDate || 'PRIOR'}</td>
              <td style="white-space: nowrap;"><strong>OPENING</strong></td>
              <td style="white-space: nowrap;">Initial Bal</td>
              <td>Opening Balance prior to selected statement period</td>
              <td class="num">-</td>
              <td class="num">-</td>
              <td class="num" style="font-weight: bold;">Rs. ${openingBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
            ${
              entries.length === 0
                ? `<tr><td colspan="7" style="text-align: center; padding: 20px; font-weight: bold; color: #64748b;">No transactions recorded during selected date range.</td></tr>`
                : entries.map(row => `
                    <tr>
                      <td style="white-space: nowrap;">${new Date(row.date).toLocaleDateString('en-GB')} ${new Date(row.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                      <td style="white-space: nowrap;"><strong>${row.voucherNo}</strong></td>
                      <td style="white-space: nowrap; font-weight: bold;">${row.type}</td>
                      <td style="font-family: 'Segoe UI', sans-serif;">${row.description}</td>
                      <td class="num" style="color: ${row.debit > 0 ? '#dc2626' : '#94a3b8'}; font-weight: ${row.debit > 0 ? 'bold' : 'normal'};">${row.debit > 0 ? 'Rs. ' + row.debit.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '-'}</td>
                      <td class="num" style="color: ${row.credit > 0 ? '#16a34a' : '#94a3b8'}; font-weight: ${row.credit > 0 ? 'bold' : 'normal'};">${row.credit > 0 ? 'Rs. ' + row.credit.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '-'}</td>
                      <td class="num" style="font-weight: bold; color: ${row.runningBalance > 0 ? '#0f172a' : row.runningBalance < 0 ? '#0284c7' : '#16a34a'};">Rs. ${row.runningBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  `).join('')
            }
          </tbody>
          <tfoot>
            <tr class="footer-tr">
              <td colspan="4" style="text-align: right; letter-spacing: 0.5px;">PERIOD TOTALS & CLOSING RUNNING BALANCE</td>
              <td class="num">Rs. ${periodDebits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num">Rs. ${periodCredits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td class="num">Rs. ${closingBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
          </tfoot>
        </table>

        <div class="footer-signatures">
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Prepared By (Accounts)</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Audited & Verified By</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>${statementPartyType === 'Customer' ? 'Customer Signature' : 'Supplier Stamp & Sign'}</div>
          </div>
        </div>

        <div class="footer-stamp">
          <div>System Verified Account Ledger Statement • Huzaifa ERP POS System</div>
          <div>Official Record • Page 1 of 1</div>
        </div>
      </body>
      </html>
    `;

    printViaIframe(htmlContent);
  };

  // Dedicated Ctrl+P listener for Detailed Statement Tab
  useEffect(() => {
    const handlePrintKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        if (activeTab === 'statement') {
          e.preventDefault();
          handlePrintCustomerStatementPDF();
        }
      }
    };
    window.addEventListener('keydown', handlePrintKeyDown);
    return () => window.removeEventListener('keydown', handlePrintKeyDown);
  }, [activeTab, statementData, statementPartyType, statementPartyId, statementStartDate, statementEndDate]);

  // Handle Voucher Submission (Fixes partyId and Bank Voucher recording)
  const handlePostVoucher = async (e) => {
    e.preventDefault();
    if (!voucherAmount || parseFloat(voucherAmount) <= 0) {
      showToast('Please enter a valid voucher amount.');
      return;
    }

    let finalPartyId = voucherPartyId;
    let finalPartyName = voucherPartyName;

    if (voucherPartyType === 'Customer') {
      if (!finalPartyId && customerAging.length > 0) {
        const firstCust = customerAging.find(c => c.accountNo !== 1) || customerAging[0];
        if (firstCust) {
          finalPartyId = firstCust.id;
          finalPartyName = firstCust.name;
        }
      }
    } else if (voucherPartyType === 'Vendor') {
      if (!finalPartyId && supplierAging.length > 0) {
        finalPartyId = supplierAging[0].id;
        finalPartyName = supplierAging[0].name;
      }
    } else if (voucherPartyType === 'Owner') {
      finalPartyId = null;
      finalPartyName = voucherPartyName || 'Store Owner';
    }

    const parsedAmt = parseFloat(voucherAmount);
    const method = (voucherPaymentMethod || 'Cash').toLowerCase();
    const isBank = method.includes('bank') || method.includes('card') || method.includes('online') || method.includes('ibft') || method.includes('cheque');

    const availableBank = Number(summary.bankBalance !== undefined ? summary.bankBalance : summary.totalBankReceived || 0);
    const availableCash = Number(summary.cashInHand || 0);

    // Overdraft Protection: Prevent paying/withdrawing more than available balance
    if (voucherType === 'SupplierPayment' || voucherType === 'Expense' || voucherType === 'OwnerDrawing' || voucherType === 'ProfitWithdrawal' || voucherType === 'CapitalWithdrawal') {
      if (isBank && parsedAmt > availableBank) {
        showToast(`❌ Insufficient Bank Funds! Available: Rs. ${availableBank.toLocaleString('en-US', { minimumFractionDigits: 2 })}, cannot pay/withdraw Rs. ${parsedAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`);
        return;
      }
      if (!isBank && parsedAmt > availableCash) {
        showToast(`❌ Insufficient Cash in Hand! Available: Rs. ${availableCash.toLocaleString('en-US', { minimumFractionDigits: 2 })}, cannot pay/withdraw Rs. ${parsedAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`);
        return;
      }
    }

    try {
      const defaultDesc = voucherType === 'OwnerInvestment'
        ? `Owner Capital / Investment into Store via ${voucherPaymentMethod}`
        : voucherType === 'ProfitWithdrawal'
        ? `Owner Profit Payout (Take Profit Out) via ${voucherPaymentMethod}`
        : voucherType === 'CapitalWithdrawal'
        ? `Owner Capital Withdrawal via ${voucherPaymentMethod}`
        : voucherType === 'OwnerDrawing'
        ? `Owner Withdrawal via ${voucherPaymentMethod}`
        : `${voucherType} via ${voucherPaymentMethod}`;

      const payload = {
        transactionType: voucherType,
        partyType: voucherPartyType,
        partyId: finalPartyId || null,
        partyName: finalPartyName || (voucherPartyType === 'Customer' ? 'Counter Customer' : voucherPartyType === 'Owner' ? 'Store Owner' : 'Distributor'),
        amount: parsedAmt,
        paymentMethod: voucherPaymentMethod || 'Cash',
        referenceNo: voucherReference || (isBank ? 'IBFT Bank Deposit' : 'Cash Ref'),
        description: voucherDescription || defaultDesc,
      };

      const res = await apiClient.post('/accounts/voucher', payload);
      if (res && res.voucherNo) {
        showToast(`✅ ${voucherPaymentMethod} Voucher ${res.voucherNo} posted successfully!`);
        setShowVoucherModal(false);
        setVoucherAmount('');
        setVoucherDescription('');
        setVoucherReference('');
        fetchAccountsData();
        if (statementPartyId) fetchPartyStatement(statementPartyType, statementPartyId);

        // Broadcast real-time ledger update event across all windows & components
        window.dispatchEvent(new Event('customer_ledger_updated'));

        if (voucherType === 'ProfitWithdrawal') {
          showToast(`✅ Profit withdrawal voucher posted! Opening HR Owner Profit Dashboard...`);
          setTimeout(() => {
            navigateToHROwnerProfit(false);
          }, 600);
        }
      }
    } catch (err) {
      console.error('Voucher posting error:', err);
      const errMsg = err?.response?.data?.error || err?.message || 'Failed to post financial voucher.';
      showToast(`❌ ${errMsg}`);
    }
  };

  // Open Voucher modal with custom prefilled options and keyboard auto-focus
  const openPostVoucherModal = (initialType = 'CustomerReceipt', party = null, pType = null) => {
    const vType = initialType;
    setVoucherType(vType);
    const resolvedPartyType = pType || (vType === 'CustomerReceipt' ? 'Customer' : vType === 'SupplierPayment' ? 'Vendor' : vType === 'Expense' ? 'GeneralExpense' : 'Owner');
    setVoucherPartyType(resolvedPartyType);

    if (party) {
      setVoucherPartyId(party.id);
      setVoucherPartyName(party.name);
      setVoucherPartySearchQuery(party.name);
      const due = vType === 'CustomerReceipt'
        ? Number(party.netOutstanding !== undefined ? party.netOutstanding : party.currentBalance || 0)
        : Number(party.netPayable !== undefined ? party.netPayable : party.currentBalance || 0);
      setVoucherAmount(due > 0 ? String(due) : '');
    } else {
      if (resolvedPartyType === 'Customer') {
        const dueCust = customerAging.find(c => c.accountNo !== 1 && Number(c.netOutstanding || c.currentBalance || 0) > 0) || customerAging[0];
        if (dueCust) {
          setVoucherPartyId(dueCust.id);
          setVoucherPartyName(dueCust.name);
          setVoucherPartySearchQuery(dueCust.name);
          const due = Number(dueCust.netOutstanding !== undefined ? dueCust.netOutstanding : dueCust.currentBalance || 0);
          setVoucherAmount(due > 0 ? String(due) : '');
        } else {
          setVoucherPartyId('');
          setVoucherPartyName('');
          setVoucherPartySearchQuery('');
          setVoucherAmount('');
        }
      } else if (resolvedPartyType === 'Vendor') {
        const dueSupp = supplierAging.find(s => Number(s.netPayable || 0) > 0) || supplierAging[0];
        if (dueSupp) {
          setVoucherPartyId(dueSupp.id);
          setVoucherPartyName(dueSupp.name);
          setVoucherPartySearchQuery(dueSupp.name);
          const due = Number(dueSupp.netPayable || 0);
          setVoucherAmount(due > 0 ? String(due) : '');
        } else {
          setVoucherPartyId('');
          setVoucherPartyName('');
          setVoucherPartySearchQuery('');
          setVoucherAmount('');
        }
      } else if (resolvedPartyType === 'Owner') {
        setVoucherPartyId('');
        setVoucherPartyName('Store Owner');
        setVoucherPartySearchQuery('Store Owner');
        setVoucherAmount('');
      } else {
        setVoucherPartyId('');
        setVoucherPartyName('');
        setVoucherPartySearchQuery('');
        setVoucherAmount('');
      }
    }

    setVoucherPaymentMethod('Cash');
    setVoucherReference('');
    setVoucherDescription('');
    setShowVoucherPartyDropdown(false);
    setVoucherPartyHighlightedIndex(0);
    setShowVoucherModal(true);

    setTimeout(() => {
      if (!party) {
        voucherPartyInputRef.current?.focus();
        voucherPartyInputRef.current?.select();
      } else {
        voucherAmountInputRef.current?.focus();
        voucherAmountInputRef.current?.select();
      }
    }, 80);
  };

  // Open Voucher modal prefilled for specific customer / vendor
  const openVoucherForParty = (type, party, pType) => {
    openPostVoucherModal(type, party, pType);
  };

  // Global Keyboard Shortcuts (F2 search, F3 toggle, F4/Alt+V post voucher, Alt+E expense, Alt+1..6 tabs, Esc, Ctrl+P)
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      // F2 or Ctrl+F: Focus Customer/Vendor Search
      if (e.key === 'F2' || (e.ctrlKey && (e.key === 'f' || e.key === 'k'))) {
        e.preventDefault();
        if (activeTab !== 'statement') {
          setActiveTab('statement');
        }
        setShowPartyDropdown(true);
        setTimeout(() => {
          statementSearchInputRef.current?.focus();
          statementSearchInputRef.current?.select();
        }, 50);
      } else if (e.key === 'F3' || (e.altKey && e.key.toLowerCase() === 'c')) {
        // F3 or Alt+C: Toggle between Customer and Vendor Accounts
        if (activeTab === 'statement') {
          e.preventDefault();
          setStatementPartyType(prev => {
            const next = prev === 'Customer' ? 'Vendor' : 'Customer';
            setStatementSearchQuery(null);
            setShowPartyDropdown(true);
            setStatementHighlightedIndex(0);
            if (next === 'Customer' && customerAging.length > 0) setStatementPartyId(customerAging[0].id);
            if (next === 'Vendor' && supplierAging.length > 0) setStatementPartyId(supplierAging[0].id);
            setTimeout(() => {
              statementSearchInputRef.current?.focus();
              statementSearchInputRef.current?.select();
            }, 50);
            return next;
          });
        }
      } else if (e.key === 'F4' || (e.altKey && e.key.toLowerCase() === 'v')) {
        // F4 or Alt+V: Open Post Voucher Modal
        e.preventDefault();
        openPostVoucherModal('CustomerReceipt');
      } else if (e.altKey && e.key.toLowerCase() === 'e') {
        // Alt+E: Open Log Daily Expense Modal
        e.preventDefault();
        setShowExpenseModal(true);
      } else if (e.altKey && e.key >= '1' && e.key <= '6') {
        // Alt + 1..6 Tab navigation
        e.preventDefault();
        const tabMap = {
          '1': 'customerAging',
          '2': 'cashInHand',
          '3': 'bankOnline',
          '4': 'supplierAging',
          '5': 'statement',
          '6': 'vouchers'
        };
        if (tabMap[e.key]) setActiveTab(tabMap[e.key]);
      } else if (e.key === 'Escape') {
        if (showVoucherPartyDropdown) {
          setShowVoucherPartyDropdown(false);
        } else if (showCategorySuggestions) {
          setShowCategorySuggestions(false);
        } else if (showPartyDropdown) {
          setShowPartyDropdown(false);
        } else if (showVoucherModal) {
          setShowVoucherModal(false);
        } else if (showExpenseModal) {
          setShowExpenseModal(false);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [activeTab, customerAging, supplierAging, showVoucherModal, showExpenseModal, showVoucherPartyDropdown, showCategorySuggestions, showPartyDropdown]);

  // Filtered Customer Aging List (Excludes counter sale from credit ledger list unless searched)
  const filteredCustomerAging = customerAging.filter((c) => {
    const isCounter = c.accountNo === 1 || (c.name && c.name.toLowerCase().includes('counter'));
    const q = customerSearch.toLowerCase();

    // If searching, show match
    if (customerSearch) {
      return c.name.toLowerCase().includes(q) || String(c.accountNo).includes(q);
    }

    // Otherwise exclude counter sale from credit ledger
    if (isCounter) return false;

    // Filter by Status
    const netDue = Number(c.netOutstanding || c.currentBalance || 0);
    if (customerStatusFilter === 'unpaid') return netDue > 0;
    if (customerStatusFilter === 'paid') return netDue === 0;

    return true;
  });

  // Filtered Supplier Aging List
  const filteredSupplierAging = supplierAging.filter((s) => {
    const q = supplierSearch.toLowerCase();
    if (supplierSearch && !s.name.toLowerCase().includes(q) && !String(s.vendorNo).includes(q) && !(s.area && s.area.toLowerCase().includes(q))) {
      return false;
    }
    const netDue = Number(s.netPayable !== undefined ? s.netPayable : s.currentBalance || 0);
    if (supplierStatusFilter === 'unpaid') return netDue > 0;
    if (supplierStatusFilter === 'paid') return netDue <= 0;
    return true;
  });

  // Filtered Cash In Hand Register Transactions (Defaults to today's vouchers in day mode)
  const cashVouchersList = vouchers.filter((tx) => {
    if (tx.referenceNo === 'CANCELLED' || (tx.description && tx.description.includes('[DELETED'))) return false;
    const method = (tx.paymentMethod || 'Cash').toLowerCase();
    const isCash = !method.includes('bank') && !method.includes('card') && !method.includes('online') && !method.includes('ibft') && !method.includes('cheque');
    if (!isCash) return false;

    // Date filtering based on timelineMode (Day-wise defaults to today)
    if (timelineMode === 'day' && startDate) {
      const txDateStr = getTxLocalDateStr(tx);
      return txDateStr === startDate;
    } else if (timelineMode === 'month' && startDate && endDate) {
      const txDateStr = getTxLocalDateStr(tx);
      return txDateStr >= startDate && txDateStr <= endDate;
    }
    return true; // 'all' mode
  });

  const filteredCashVouchers = cashVouchersList.filter((tx) => {
    const q = cashSearch.toLowerCase();
    return !cashSearch || (tx.partyName && tx.partyName.toLowerCase().includes(q)) || (tx.voucherNo && tx.voucherNo.toLowerCase().includes(q)) || (tx.description && tx.description.toLowerCase().includes(q));
  });

  // Filtered Bank / Online Transactions (Defaults to today's vouchers in day mode)
  const bankVouchersList = vouchers.filter((tx) => {
    if (tx.referenceNo === 'CANCELLED' || (tx.description && tx.description.includes('[DELETED'))) return false;
    const method = (tx.paymentMethod || 'Cash').toLowerCase();
    const isBank = method.includes('bank') || method.includes('card') || method.includes('online') || method.includes('ibft') || method.includes('cheque');
    if (!isBank) return false;

    // Date filtering based on timelineMode (Day-wise defaults to today)
    if (timelineMode === 'day' && startDate) {
      const txDateStr = getTxLocalDateStr(tx);
      return txDateStr === startDate;
    } else if (timelineMode === 'month' && startDate && endDate) {
      const txDateStr = getTxLocalDateStr(tx);
      return txDateStr >= startDate && txDateStr <= endDate;
    }
    return true; // 'all' mode
  });

  const filteredBankVouchers = bankVouchersList.filter((tx) => {
    const q = bankSearch.toLowerCase();
    return !bankSearch || (tx.partyName && tx.partyName.toLowerCase().includes(q)) || (tx.voucherNo && tx.voucherNo.toLowerCase().includes(q)) || (tx.referenceNo && tx.referenceNo.toLowerCase().includes(q)) || (tx.description && tx.description.toLowerCase().includes(q));
  });

  if (loading) {
    return (
      <div className={`p-8 text-center font-sans flex items-center justify-center gap-3 ${isLight ? 'text-blue-800 bg-slate-50' : 'text-blue-300 bg-[#04060c]'}`}>
        <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
        <span>Loading Financial Accounts & Aging Ledgers...</span>
      </div>
    );
  }

  return (
    <div className={`max-w-7xl mx-auto p-4 md:p-6 space-y-6 font-sans select-none min-h-screen transition-colors duration-300 ${isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#04060c] text-slate-100'
      }`}>
      {/* Toast Notification */}
      {notification && (
        <div className={`fixed top-12 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce border ${isLight ? 'bg-blue-600 text-white border-blue-400' : 'bg-blue-800 text-white border-blue-500'
          }`}>
          <Landmark className="w-4 h-4 text-blue-200" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className={`border rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 transition-colors ${isLight
          ? 'bg-white border-blue-300 text-slate-900 shadow-slate-200'
          : 'bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border-blue-500/40 text-white shadow-xl'
        }`}>
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl border shadow-inner ${isLight ? 'bg-blue-50 border-blue-300' : 'bg-blue-950/80 border-blue-500/50'
            }`}>
            <Landmark className={`w-8 h-8 ${isLight ? 'text-blue-700' : 'text-blue-400'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-sans font-bold px-2 py-0.5 rounded border uppercase ${isLight ? 'bg-blue-100 text-blue-900 border-blue-300' : 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                }`}>
                PHASE 9: FINANCIAL ACCOUNTS & LEDGERS
              </span>
              <span className={`text-xs font-sans ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>• Receivables, Payables & Aging Statements</span>
            </div>
            <h1 className={`text-xl md:text-2xl font-black tracking-wide font-sans mt-0.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Financial Accounts & Aging Ledger System
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={handleRecheckLedgers}
            disabled={rechecking}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-xs shadow-lg shadow-blue-500/20 flex items-center gap-2 transition-all cursor-pointer border border-blue-400/40 disabled:opacity-50"
            title="Scan database for over-credited receipts, floating point drift, or unmapped vouchers and auto-correct ledgers"
          >
            <RefreshCw className={`w-4 h-4 ${rechecking ? 'animate-spin' : ''}`} />
            <span>{rechecking ? 'AUDITING LEDGERS...' : '🔄 RE-AUDIT & RECALCULATE LEDGERS (100% ACCURACY)'}</span>
          </button>

          <button
            onClick={() => {
              setExpenseCategory('Staff Lunch & Refreshments');
              setExpenseTitle('');
              setExpenseAmount('');
              setExpenseNotes('');
              setExpensePaymentMethod('Cash');
              setShowExpenseModal(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white font-black text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 transition-all cursor-pointer border border-amber-400/40"
          >
            <DollarSign className="w-4 h-4" />
            <span>💸 LOG DAILY EXPENSE (LUNCH / OFFICE / TEA)</span>
          </button>

          <button
            onClick={handleOpenShopRentModal}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white font-black text-xs shadow-lg shadow-rose-500/20 flex items-center gap-2 transition-all cursor-pointer border border-rose-400/40 active:scale-98"
            title="Pay Monthly Shop Rent and post expense voucher"
          >
            <Building2 className="w-4 h-4 text-white" />
            <span>🏪 PAY SHOP RENT (VOUCHER)</span>
          </button>

          <button
            onClick={() => navigateToHROwnerProfit(true)}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 transition-all cursor-pointer border border-amber-400/60 active:scale-98"
            title="Open HR Store Owner Profit Dashboard and withdraw store profit"
          >
            <ShieldCheck className="w-4 h-4 text-slate-950" />
            <span>👑 TAKE STORE PROFIT (HR PROFIT DASHBOARD)</span>
          </button>

          <button
            onClick={() => {
              window.dispatchEvent(new CustomEvent('open_active_window', { detail: 'fixed-assets' }));
            }}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-black text-xs shadow-lg shadow-cyan-500/20 flex items-center gap-2 transition-all cursor-pointer border border-cyan-400/40 active:scale-98"
            title="Open Store Fixed Assets Register & Net Worth Valuation Dashboard"
          >
            <Building2 className="w-4 h-4 text-cyan-200" />
            <span>🏛️ ASSETS & NET WORTH</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('bankOnline');
              setShowLinkBankModal(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs shadow-lg shadow-blue-500/20 flex items-center gap-2 transition-all cursor-pointer border border-blue-400/40"
            title="Connect Business Bank Account, IBAN, JazzCash or Easypaisa"
          >
            <Landmark className="w-4 h-4" />
            <span>LINK WITH BANK ({linkedBanks.length})</span>
          </button>

          <button
            onClick={() => openPostVoucherModal('CustomerReceipt')}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs shadow-lg shadow-emerald-500/20 flex items-center gap-2 transition-all cursor-pointer border border-emerald-400/40"
            title="Post Financial Voucher (Receipt / Payment / Inflow / Outflow) - Shortcut: F4 or Alt+V"
          >
            <PlusCircle className="w-4 h-4" />
            <span>POST VOUCHER (RECEIPT/PAYMENT)</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/20 font-mono font-bold">F4</span>
          </button>
        </div>
      </div>

      {/* 5 Core Financial KPI Summary Cards (Clickable for Instant Drill-Down) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 font-sans text-xs">
        {/* Card 1: Total Customer Credit (Receivables) */}
        <div
          onClick={() => setActiveTab('customerAging')}
          className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${activeTab === 'customerAging'
              ? isLight
                ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-400 shadow-md'
                : 'bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/50 shadow-xl'
              : isLight
                ? 'bg-white border-amber-300 hover:border-amber-500 hover:bg-amber-50/40'
                : 'bg-[#070c18] border-amber-900/80 hover:border-amber-500 shadow-lg'
            }`}
          title="Click to view all unpaid customer balances"
        >
          <div className="flex items-center justify-between">
            <span className={`font-black text-[11px] ${isLight ? 'text-amber-900' : 'text-amber-400'}`}>
              💳 CUSTOMER CREDIT
            </span>
            <ArrowDownLeft className="w-4 h-4 text-amber-500" />
          </div>
          <div className={`text-lg font-black ${isLight ? 'text-amber-800' : 'text-amber-300'}`}>
            Rs. {Number(summary.totalCustomerCredit !== undefined ? summary.totalCustomerCredit : summary.totalReceivables || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div className={`text-[9.5px] font-bold flex items-center justify-between ${isLight ? 'text-amber-700' : 'text-amber-400/80'}`}>
            <span>{customerAging.filter(c => Number(c.netOutstanding) > 0).length} Customers Credit</span>
            <span className="text-[9px] underline font-black">View →</span>
          </div>
        </div>

        {/* Card 2: Cash in Hand */}
        <div
          onClick={() => setActiveTab('cashInHand')}
          className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${activeTab === 'cashInHand'
              ? isLight
                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400 shadow-md'
                : 'bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/50 shadow-xl'
              : isLight
                ? 'bg-white border-emerald-300 hover:border-emerald-500 hover:bg-emerald-50/40'
                : 'bg-[#070c18] border-emerald-900/80 hover:border-emerald-500 shadow-lg'
            }`}
          title="Click to view itemized Cash Register & Inflows"
        >
          <div className="flex items-center justify-between">
            <span className={`font-black text-[11px] ${isLight ? 'text-emerald-900' : 'text-emerald-400'}`}>
              💵 CASH IN HAND
            </span>
            <Wallet className={`w-4 h-4 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
          </div>
          <div className={`text-lg font-black ${isLight ? 'text-emerald-900' : 'text-emerald-300'}`}>
            Rs. {Number(summary.cashInHand || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div className={`text-[9.5px] font-bold flex items-center justify-between ${isLight ? 'text-emerald-700' : 'text-emerald-400/80'}`}>
            <span>Till & Register</span>
            <span className="text-[9px] underline font-black">View Receipts →</span>
          </div>
        </div>

        {/* Card 3: Bank / Online Receipts & Balance */}
        <div
          onClick={() => setActiveTab('bankOnline')}
          className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${activeTab === 'bankOnline'
              ? isLight
                ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-400 shadow-md'
                : 'bg-blue-950/40 border-blue-500 ring-2 ring-blue-500/50 shadow-xl'
              : isLight
                ? 'bg-white border-blue-300 hover:border-blue-500 hover:bg-blue-50/40'
                : 'bg-[#070c18] border-blue-900/80 hover:border-blue-500 shadow-lg'
            }`}
          title="Click to view Card, IBFT & Online Bank Transfers"
        >
          <div className="flex items-center justify-between">
            <span className={`font-black text-[11px] ${isLight ? 'text-blue-900' : 'text-blue-400'}`}>
              🏦 BANK / ONLINE
            </span>
            <Landmark className={`w-4 h-4 ${isLight ? 'text-blue-600' : 'text-blue-400'}`} />
          </div>
          <div className={`text-lg font-black ${isLight ? 'text-blue-900' : 'text-blue-300'}`}>
            Rs. {Number(summary.bankBalance !== undefined ? summary.bankBalance : summary.totalBankReceived || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div className={`text-[9.5px] font-bold flex items-center justify-between ${isLight ? 'text-blue-700' : 'text-blue-400/80'}`}>
            <span>Bank Liquidity</span>
            <span className="text-[9px] underline font-black">View Bank →</span>
          </div>
        </div>

        {/* Card 4: Payables (Supplier Outstanding) */}
        <div
          onClick={() => setActiveTab('supplierAging')}
          className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${activeTab === 'supplierAging'
              ? isLight
                ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-400 shadow-md'
                : 'bg-rose-950/40 border-rose-500 ring-2 ring-rose-500/50 shadow-xl'
              : isLight
                ? 'bg-white border-rose-200 hover:border-rose-400 hover:bg-rose-50/40'
                : 'bg-[#070c18] border-rose-900/80 hover:border-rose-500 shadow-lg'
            }`}
          title="Click to view all supplier payables"
        >
          <div className="flex items-center justify-between">
            <span className={`font-black text-[11px] ${isLight ? 'text-rose-900' : 'text-rose-400'}`}>
              🏭 VENDOR PAYABLES
            </span>
            <ArrowUpRight className="w-4 h-4 text-rose-500" />
          </div>
          <div className={`text-lg font-black ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
            Rs. {Number(summary.totalPayables || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div className={`text-[9.5px] font-bold flex items-center justify-between ${isLight ? 'text-rose-600' : 'text-rose-400/80'}`}>
            <span>{summary.vendorCount} Distributors</span>
            <span className="text-[9px] underline font-black">View Vendors →</span>
          </div>
        </div>

        {/* Card 5: Owner's Capital & Profit */}
        <div
          onClick={() => navigateToHROwnerProfit(false)}
          className={`border rounded-2xl p-4 space-y-2 cursor-pointer transition-all shadow-xs ${
            isLight
              ? 'bg-white border-purple-300 hover:border-purple-500 hover:bg-purple-50/40'
              : 'bg-[#070c18] border-purple-900/80 hover:border-purple-500 shadow-lg'
          }`}
          title="Click to view HR Store Owner Profit & Equity Dashboard"
        >
          <div className="flex items-center justify-between">
            <span className={`font-black text-[11px] ${isLight ? 'text-purple-900' : 'text-purple-400'}`}>
              👑 OWNER CAPITAL & PROFIT
            </span>
            <span className="text-xs font-black text-purple-500">💰</span>
          </div>
          <div className={`text-lg font-black ${isLight ? 'text-purple-900' : 'text-purple-300'}`}>
            Rs. {Number(summary.netOwnerCapital !== undefined ? summary.netOwnerCapital : summary.netOwnerEquity || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div className={`text-[9.5px] font-bold flex items-center justify-between flex-wrap gap-1 ${isLight ? 'text-purple-700' : 'text-purple-400/80'}`}>
            <span>+Cap: Rs. {Number(summary.totalOwnerInvestment || 0).toLocaleString()}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigateToHROwnerProfit(true);
              }}
              className="text-amber-600 dark:text-amber-400 font-extrabold hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              <span>💵 Profit Out: Rs. {Number(summary.totalProfitWithdrawals || 0).toLocaleString()}</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs Header */}
      <div className={`flex items-center justify-between border-b pb-2 ${isLight ? 'border-slate-300' : 'border-slate-800'}`}>
        <div className="flex items-center gap-2 font-sans text-xs overflow-x-auto">
          <button
            onClick={() => setActiveTab('customerAging')}
            title="Press Alt+1"
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${activeTab === 'customerAging'
                ? isLight ? 'bg-amber-600 text-white border-amber-700 shadow-md' : 'bg-amber-950 text-amber-300 border-amber-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>1. 💳 CUSTOMER CREDIT</span>
            <span className="text-[9px] opacity-70 font-mono font-normal">Alt+1</span>
          </button>

          <button
            onClick={() => setActiveTab('cashInHand')}
            title="Press Alt+2"
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${activeTab === 'cashInHand'
                ? isLight ? 'bg-emerald-600 text-white border-emerald-700 shadow-md' : 'bg-emerald-950 text-emerald-300 border-emerald-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>2. 💵 CASH IN HAND REGISTER</span>
            <span className="text-[9px] opacity-70 font-mono font-normal">Alt+2</span>
          </button>

          <button
            onClick={() => setActiveTab('bankOnline')}
            title="Press Alt+3"
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${activeTab === 'bankOnline'
                ? isLight ? 'bg-blue-600 text-white border-blue-700 shadow-md' : 'bg-blue-950 text-blue-300 border-blue-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>3. 🏦 BANK / ONLINE</span>
            <span className="text-[9px] opacity-70 font-mono font-normal">Alt+3</span>
          </button>

          <button
            onClick={() => setActiveTab('supplierAging')}
            title="Press Alt+4"
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${activeTab === 'supplierAging'
                ? isLight ? 'bg-rose-600 text-white border-rose-700 shadow-md' : 'bg-rose-950 text-rose-300 border-rose-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>4. 🏭 SUPPLIER PAYABLES</span>
            <span className="text-[9px] opacity-70 font-mono font-normal">Alt+4</span>
          </button>

          <button
            onClick={() => setActiveTab('statement')}
            title="Press Alt+5 or F2"
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${activeTab === 'statement'
                ? isLight ? 'bg-purple-600 text-white border-purple-700 shadow-md' : 'bg-purple-950 text-purple-300 border-purple-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>5. 📜 DETAILED STATEMENT</span>
            <span className="text-[9px] px-1 py-0.2 rounded bg-purple-200/50 dark:bg-purple-900/60 text-purple-900 dark:text-purple-200 font-mono font-bold">F2</span>
          </button>

          <button
            onClick={() => setActiveTab('vouchers')}
            title="Press Alt+6"
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${activeTab === 'vouchers'
                ? isLight ? 'bg-slate-800 text-white border-slate-900 shadow-md' : 'bg-slate-900 text-slate-200 border-slate-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>6. 📑 ALL VOUCHERS</span>
            <span className="text-[9px] opacity-70 font-mono font-normal">Alt+6</span>
          </button>

          <button
            onClick={() => {
              window.dispatchEvent(new CustomEvent('open_active_window', { detail: 'fixed-assets' }));
            }}
            title="Store Fixed Assets & Net Worth Valuation"
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer border flex items-center gap-1.5 ${
              isLight ? 'bg-white text-cyan-800 border-cyan-300 hover:bg-cyan-50' : 'bg-slate-900 text-cyan-300 border-cyan-800 hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-cyan-500" />
            <span>7. 🏛️ ASSETS & NET WORTH</span>
          </button>
        </div>

        {activeTab === 'customerAging' && (
          <div className="w-72 relative font-sans text-xs hidden sm:block">
            <Search className={`w-4 h-4 absolute left-3 top-2.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
            <input
              type="text"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Search customer account or name..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl border focus:outline-none ${isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#040812] border-slate-700 text-white'
                }`}
            />
          </div>
        )}

        {activeTab === 'supplierAging' && (
          <div className="w-72 relative font-sans text-xs hidden sm:block">
            <Search className={`w-4 h-4 absolute left-3 top-2.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
            <input
              type="text"
              value={supplierSearch}
              onChange={(e) => setSupplierSearch(e.target.value)}
              placeholder="Search vendor or distributor..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl border focus:outline-none ${isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#040812] border-slate-700 text-white'
                }`}
            />
          </div>
        )}

        {activeTab === 'cashInHand' && (
          <div className="w-72 relative font-sans text-xs hidden sm:block">
            <Search className={`w-4 h-4 absolute left-3 top-2.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
            <input
              type="text"
              value={cashSearch}
              onChange={(e) => setCashSearch(e.target.value)}
              placeholder="Search cash customer / voucher..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl border focus:outline-none ${isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#040812] border-slate-700 text-white'
                }`}
            />
          </div>
        )}

        {activeTab === 'bankOnline' && (
          <div className="w-72 relative font-sans text-xs hidden sm:block">
            <Search className={`w-4 h-4 absolute left-3 top-2.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
            <input
              type="text"
              value={bankSearch}
              onChange={(e) => setBankSearch(e.target.value)}
              placeholder="Search bank ref / party name..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl border focus:outline-none ${isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#040812] border-slate-700 text-white'
                }`}
            />
          </div>
        )}
      </div>

      {/* TAB 1: CUSTOMER AGING & CREDIT LEDGER */}
      {activeTab === 'customerAging' && (
        <div className="space-y-3 font-sans text-xs">
          {/* Row 1: Status Filter Control Strip & Report Trigger */}
          <div className={`p-2.5 sm:p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 shadow-xs ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-md'
          }`}>
            {/* Status Filter Badges */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>STATUS:</span>
              <button
                type="button"
                onClick={() => setCustomerStatusFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                  customerStatusFilter === 'all'
                    ? isLight ? 'bg-slate-900 text-white border-slate-900 shadow-xs' : 'bg-slate-100 text-slate-950 border-white shadow-xs'
                    : isLight ? 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                ALL ACCOUNTS ({customerAging.filter(c => c.accountNo !== 1).length})
              </button>

              <button
                type="button"
                onClick={() => setCustomerStatusFilter('unpaid')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                  customerStatusFilter === 'unpaid'
                    ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                    : isLight ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' : 'bg-rose-950/50 text-rose-300 border-rose-900 hover:text-white'
                }`}
              >
                <span>🔴 UNPAID / CREDIT ONLY</span>
                <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] tabular-nums">
                  {customerAging.filter(c => c.accountNo !== 1 && Number(c.netOutstanding) > 0).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCustomerStatusFilter('paid')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                  customerStatusFilter === 'paid'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                    : isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' : 'bg-emerald-950/50 text-emerald-300 border-emerald-900 hover:text-white'
                }`}
              >
                <span>🟢 FULLY PAID</span>
                <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] tabular-nums">
                  {customerAging.filter(c => c.accountNo !== 1 && Number(c.netOutstanding) === 0).length}
                </span>
              </button>
            </div>

            {/* MARKET CREDITS PDF REPORT BUTTON */}
            <button
              type="button"
              onClick={() => setShowCreditsReportModal(true)}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20 flex items-center gap-1.5 cursor-pointer transition-all border border-indigo-400/40 ml-auto"
              title="Print Market Credits PDF Report with Total Amount"
            >
              <Printer className="w-3.5 h-3.5 text-white" />
              <span>📄 MARKET CREDITS PDF REPORT</span>
            </button>
          </div>

          {/* Row 2: Interactive Date & Period Navigator */}
          <div className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col md:flex-row items-center justify-between gap-2.5 shadow-xs ${
            isLight
              ? 'bg-gradient-to-r from-blue-50/70 via-slate-50 to-blue-50/70 border-blue-200/80 text-slate-900'
              : 'bg-gradient-to-r from-[#040c1e] via-[#07132a] to-[#040c1e] border-blue-500/30 text-white'
          }`}>
            {/* Left: View Mode Switcher */}
            <div className="flex items-center gap-1 flex-wrap">
              <span className={`text-[10px] font-bold mr-1 uppercase tracking-wider ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>PERIOD:</span>
              <button
                type="button"
                onClick={() => handleTimelineModeChange('day')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                  timelineMode === 'day'
                    ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                    : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                📅 DAY-WISE
              </button>
              <button
                type="button"
                onClick={() => handleTimelineModeChange('month')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                  timelineMode === 'month'
                    ? 'bg-purple-600 text-white border-purple-700 shadow-sm'
                    : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                🗓️ MONTH-WISE
              </button>
              <button
                type="button"
                onClick={() => handleTimelineModeChange('all')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                  timelineMode === 'all'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                    : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                🌐 ALL TIME
              </button>
            </div>

            {/* Right: Date navigation buttons */}
            <div className="flex items-center gap-1.5 flex-wrap justify-center sm:justify-end">
              <button
                type="button"
                onClick={handlePrevDate}
                disabled={timelineMode === 'all'}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition-all cursor-pointer ${
                  timelineMode === 'all'
                    ? 'opacity-40 cursor-not-allowed'
                    : isLight ? 'bg-white hover:bg-blue-50 text-blue-900 border-blue-300 shadow-xs' : 'bg-slate-900 hover:bg-slate-800 text-blue-300 border-slate-700 shadow-xs'
                }`}
                title={timelineMode === 'month' ? "Previous Month" : "Yesterday (Back 1 Day)"}
              >
                <span>⬅️</span>
                <span>{timelineMode === 'month' ? 'Prev' : 'Yesterday'}</span>
              </button>

              <div className={`px-3 py-1 rounded-lg border text-center font-bold text-xs shadow-inner min-w-[190px] ${
                isLight ? 'bg-white border-blue-200 text-blue-950' : 'bg-[#030712] border-blue-500/40 text-blue-300'
              }`}>
                {getDateDisplayLabel()}
              </div>

              <button
                type="button"
                onClick={handleNextDate}
                disabled={timelineMode === 'all'}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition-all cursor-pointer ${
                  timelineMode === 'all'
                    ? 'opacity-40 cursor-not-allowed'
                    : isLight ? 'bg-white hover:bg-blue-50 text-blue-900 border-blue-300 shadow-xs' : 'bg-slate-900 hover:bg-slate-800 text-blue-300 border-slate-700 shadow-xs'
                }`}
                title={timelineMode === 'month' ? "Next Month" : "Next Day / Latest"}
              >
                <span>{timelineMode === 'month' ? 'Next' : 'Next Day'}</span>
                <span>➡️</span>
              </button>

              {/* Manual Date Selector Picker */}
              <div className="flex items-center gap-1" title="Select custom date manually">
                <input
                  type="date"
                  value={startDate || formatLocalDate(activeDate)}
                  onChange={(e) => handleManualDateSelect(e.target.value)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer focus:outline-none ${
                    isLight
                      ? 'bg-white text-slate-800 border-blue-300 focus:ring-1 focus:ring-blue-500'
                      : 'bg-[#050b18] text-blue-200 border-blue-500/50 focus:ring-1 focus:ring-blue-400'
                  }`}
                />
              </div>

              <button
                type="button"
                onClick={handleJumpToToday}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition-all cursor-pointer ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
                title="Jump to Today"
              >
                Today ⚡
              </button>
            </div>
          </div>

          {/* Customer Date-wise Ledger Table */}
          <div className={`border rounded-2xl overflow-hidden shadow-sm ${isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
            }`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-sans text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase text-[11px] ${isLight ? 'bg-amber-100/70 border-slate-300 text-amber-950' : 'bg-[#091122] border-slate-800 text-amber-300'
                    }`}>
                    <th className="py-3 px-3">ACC #</th>
                    <th className="py-3 px-3">CUSTOMER NAME & CONTACT</th>
                    <th className="py-3 px-2 text-center">LEDGER STATUS</th>
                    <th className="py-3 px-3 text-right text-slate-700">OLD BALANCE</th>
                    <th className="py-3 px-3 text-right text-blue-700">NEW BILL</th>
                    <th className="py-3 px-3 text-right text-emerald-700">TOTAL RECEIVED</th>
                    <th className="py-3 px-3 text-right text-rose-700">CURRENT BALANCE</th>
                    <th className="py-3 px-3 text-center">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                  {filteredCustomerAging.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-slate-500 font-sans">
                        No customer ledger accounts match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredCustomerAging.map((c, idx) => {
                      const isEven = idx % 2 === 0;
                      const netDue = Number(c.currentBalance !== undefined ? c.currentBalance : c.netOutstanding || 0);
                      const oldBal = Number(c.oldBalance || 0);
                      const newBill = Number(c.newBill !== undefined ? c.newBill : c.totalInvoiced || 0);
                      const totalRec = Number(c.totalReceipts || 0);

                      // Compute beginner ledger status
                      let statusLabel = '🟢 PAID / CLEAR';
                      let statusClass = isLight ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-emerald-950 text-emerald-300 border-emerald-700';

                      if (netDue > 0) {
                        if (totalRec > 0) {
                          statusLabel = '🟡 PARTIAL BALANCE';
                          statusClass = isLight ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-amber-950 text-amber-300 border-amber-700';
                        } else {
                          statusLabel = '🔴 UNPAID / FULL DUE';
                          statusClass = isLight ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-rose-950 text-rose-300 border-rose-700';
                        }
                      } else if (netDue < 0) {
                        statusLabel = '🔵 ADVANCE / OVERPAID';
                        statusClass = isLight ? 'bg-blue-100 text-blue-900 border-blue-300' : 'bg-blue-950 text-blue-300 border-blue-700';
                      }

                      return (
                        <tr key={c.id} className={`transition-colors ${isLight
                            ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                            : 'hover:bg-slate-900/60'
                          }`}>
                          <td className={`py-3 px-3 font-extrabold tabular-nums ${isLight ? 'text-amber-800' : 'text-white'}`}>#{c.accountNo}</td>
                          <td className="py-3 px-3">
                            <div className={`font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>{c.name}</div>
                            <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{c.contactNo}</div>
                          </td>

                          <td className="py-3 px-2 text-center">
                            <span className={`px-2 py-0.5 rounded-full font-black text-[9px] border inline-block ${statusClass}`}>
                              {statusLabel}
                            </span>
                          </td>

                          {/* 1. Old Balance */}
                          <td className={`py-3 px-3 text-right font-bold tabular-nums ${oldBal < 0
                              ? (isLight ? 'text-blue-700' : 'text-cyan-400')
                              : (isLight ? 'text-slate-700' : 'text-slate-300')
                            }`}>
                            {oldBal < 0
                              ? `- Rs. ${Math.abs(oldBal).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                              : `Rs. ${oldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                            }
                          </td>

                          {/* 2. New Bill */}
                          <td className={`py-3 px-3 text-right font-bold tabular-nums ${isLight ? 'text-blue-800' : 'text-blue-300'}`}>
                            Rs. {newBill.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>

                          {/* 3. Total Received */}
                          <td className={`py-3 px-3 text-right font-bold tabular-nums ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>
                            Rs. {totalRec.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>

                          {/* 4. Current Balance (Net Outstanding / Advance Minus) */}
                          <td className={`py-3 px-3 text-right font-black tabular-nums text-sm ${netDue > 0
                              ? (isLight ? 'text-rose-700 font-extrabold' : 'text-rose-400 font-extrabold')
                              : netDue < 0
                                ? (isLight ? 'text-blue-700 font-extrabold' : 'text-cyan-400 font-extrabold')
                                : (isLight ? 'text-slate-400' : 'text-slate-500')
                            }`}>
                            {netDue < 0
                              ? `- Rs. ${Math.abs(netDue).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                              : `Rs. ${netDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                            }
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-3 text-center space-x-1.5">
                            <button
                              onClick={() => {
                                setStatementPartyType('Customer');
                                setStatementPartyId(c.id);
                                setActiveTab('statement');
                              }}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer border ${isLight ? 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100' : 'bg-blue-950 text-blue-300 border-blue-800 hover:bg-blue-900'
                                }`}
                            >
                              Statement
                            </button>

                            {netDue > 0 && (
                              <button
                                onClick={() => openVoucherForParty('CustomerReceipt', c, 'Customer')}
                                className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 cursor-pointer shadow-xs inline-flex items-center gap-1"
                              >
                                <span>💵 Collect Payment</span>
                              </button>
                            )}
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

      {/* TAB 2: SUPPLIER AGING LEDGER */}
      {activeTab === 'supplierAging' && (
        <div className="space-y-3 font-sans text-xs">
          {/* Row 1: Status Filter Control Strip & Report Trigger */}
          <div className={`p-2.5 sm:p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 shadow-xs ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-md'
          }`}>
            {/* Status Filter Badges */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>STATUS:</span>
              <button
                type="button"
                onClick={() => setSupplierStatusFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                  supplierStatusFilter === 'all'
                    ? isLight ? 'bg-slate-900 text-white border-slate-900 shadow-xs' : 'bg-slate-100 text-slate-950 border-white shadow-xs'
                    : isLight ? 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                ALL VENDORS ({supplierAging.length})
              </button>

              <button
                type="button"
                onClick={() => setSupplierStatusFilter('unpaid')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                  supplierStatusFilter === 'unpaid'
                    ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                    : isLight ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' : 'bg-rose-950/50 text-rose-300 border-rose-900 hover:text-white'
                }`}
              >
                <span>🔴 UNPAID / BALANCE DUE</span>
                <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] tabular-nums">
                  {supplierAging.filter(s => (s.netPayable || s.currentBalance || 0) > 0).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSupplierStatusFilter('paid')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                  supplierStatusFilter === 'paid'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                    : isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' : 'bg-emerald-950/50 text-emerald-300 border-emerald-900 hover:text-white'
                }`}
              >
                <span>🟢 FULLY PAID / CLEAR</span>
                <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] tabular-nums">
                  {supplierAging.filter(s => (s.netPayable || s.currentBalance || 0) <= 0).length}
                </span>
              </button>
            </div>

            {/* VENDOR PAYABLES PDF REPORT BUTTON */}
            <button
              type="button"
              onClick={() => setShowPayablesReportModal(true)}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-600/20 flex items-center gap-1.5 cursor-pointer transition-all border border-rose-400/40 ml-auto"
              title="Print Vendor Payables PDF Report with Total Amount"
            >
              <Printer className="w-3.5 h-3.5 text-white" />
              <span>📄 VENDOR PAYABLES PDF REPORT</span>
            </button>
          </div>

          {/* Row 2: Interactive Date & Period Navigator */}
          <div className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col md:flex-row items-center justify-between gap-2.5 shadow-xs ${
            isLight
              ? 'bg-gradient-to-r from-blue-50/70 via-slate-50 to-blue-50/70 border-blue-200/80 text-slate-900'
              : 'bg-gradient-to-r from-[#040c1e] via-[#07132a] to-[#040c1e] border-blue-500/30 text-white'
          }`}>
            {/* Left: View Mode Switcher */}
            <div className="flex items-center gap-1 flex-wrap">
              <span className={`text-[10px] font-bold mr-1 uppercase tracking-wider ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>PERIOD:</span>
              <button
                type="button"
                onClick={() => handleTimelineModeChange('day')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                  timelineMode === 'day'
                    ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                    : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                📅 DAY-WISE
              </button>
              <button
                type="button"
                onClick={() => handleTimelineModeChange('month')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                  timelineMode === 'month'
                    ? 'bg-purple-600 text-white border-purple-700 shadow-sm'
                    : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                🗓️ MONTH-WISE
              </button>
              <button
                type="button"
                onClick={() => handleTimelineModeChange('all')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                  timelineMode === 'all'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                    : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                🌐 ALL TIME
              </button>
            </div>

            {/* Right: Date navigation buttons */}
            <div className="flex items-center gap-1.5 flex-wrap justify-center sm:justify-end">
              <button
                type="button"
                onClick={handlePrevDate}
                disabled={timelineMode === 'all'}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition-all cursor-pointer ${
                  timelineMode === 'all'
                    ? 'opacity-40 cursor-not-allowed'
                    : isLight ? 'bg-white hover:bg-blue-50 text-blue-900 border-blue-300 shadow-xs' : 'bg-slate-900 hover:bg-slate-800 text-blue-300 border-slate-700 shadow-xs'
                }`}
                title={timelineMode === 'month' ? "Previous Month" : "Yesterday (Back 1 Day)"}
              >
                <span>⬅️</span>
                <span>{timelineMode === 'month' ? 'Prev' : 'Yesterday'}</span>
              </button>

              <div className={`px-3 py-1 rounded-lg border text-center font-bold text-xs shadow-inner min-w-[190px] ${
                isLight ? 'bg-white border-blue-200 text-blue-950' : 'bg-[#030712] border-blue-500/40 text-blue-300'
              }`}>
                {getDateDisplayLabel()}
              </div>

              <button
                type="button"
                onClick={handleNextDate}
                disabled={timelineMode === 'all'}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition-all cursor-pointer ${
                  timelineMode === 'all'
                    ? 'opacity-40 cursor-not-allowed'
                    : isLight ? 'bg-white hover:bg-blue-50 text-blue-900 border-blue-300 shadow-xs' : 'bg-slate-900 hover:bg-slate-800 text-blue-300 border-slate-700 shadow-xs'
                }`}
                title={timelineMode === 'month' ? "Next Month" : "Next Day / Latest"}
              >
                <span>{timelineMode === 'month' ? 'Next' : 'Next Day'}</span>
                <span>➡️</span>
              </button>

              {/* Manual Date Selector Picker */}
              <div className="flex items-center gap-1" title="Select custom date manually">
                <input
                  type="date"
                  value={startDate || formatLocalDate(activeDate)}
                  onChange={(e) => handleManualDateSelect(e.target.value)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer focus:outline-none ${
                    isLight
                      ? 'bg-white text-slate-800 border-blue-300 focus:ring-1 focus:ring-blue-500'
                      : 'bg-[#050b18] text-blue-200 border-blue-500/50 focus:ring-1 focus:ring-blue-400'
                  }`}
                />
              </div>

              <button
                type="button"
                onClick={handleJumpToToday}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition-all cursor-pointer ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
                title="Jump to Today"
              >
                Today ⚡
              </button>
            </div>
          </div>

          <div className={`border rounded-2xl overflow-hidden shadow-sm ${isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
            }`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-sans text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase ${isLight ? 'bg-rose-100/70 border-slate-300 text-rose-950' : 'bg-[#091122] border-slate-800 text-rose-300'
                    }`}>
                    <th className="py-3 px-3">VENDOR #</th>
                    <th className="py-3 px-3">DISTRIBUTOR NAME & AREA</th>
                    <th className="py-3 px-2 text-center">LEDGER STATUS</th>
                    <th className="py-3 px-2 text-right">OLD BALANCE</th>
                    <th className="py-3 px-2 text-right text-blue-700">NEW BILL</th>
                    <th className="py-3 px-2 text-right text-emerald-700">TOTAL PAID</th>
                    <th className="py-3 px-2 text-right text-rose-700">CURRENT BALANCE</th>
                    <th className="py-3 px-3 text-center">COMMANDS</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                  {filteredSupplierAging.map((s, idx) => {
                    const isEven = idx % 2 === 0;
                    const netDue = Number(s.netPayable !== undefined ? s.netPayable : 0);
                    const oldBal = Number(s.oldBalance || 0);
                    const newBill = Number(s.newBill !== undefined ? s.newBill : s.totalPurchased || 0);
                    const totalPaid = Number(s.totalPayments || 0);

                    let statusLabel = '🟢 PAID / CLEAR';
                    let statusClass = isLight ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-emerald-950 text-emerald-300 border-emerald-700';

                    if (netDue > 0) {
                      if (totalPaid > 0) {
                        statusLabel = '🟡 PARTIAL BALANCE';
                        statusClass = isLight ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-amber-950 text-amber-300 border-amber-700';
                      } else {
                        statusLabel = '🔴 UNPAID / FULL DUE';
                        statusClass = isLight ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-rose-950 text-rose-300 border-rose-700';
                      }
                    } else if (netDue < 0) {
                      statusLabel = '🔵 ADVANCE PAID / CREDIT';
                      statusClass = isLight ? 'bg-blue-100 text-blue-900 border-blue-300' : 'bg-blue-950 text-blue-300 border-blue-700';
                    }

                    return (
                      <tr key={s.id} className={`transition-colors ${isLight
                          ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                          : 'hover:bg-slate-900/60'
                        }`}>
                        <td className={`py-3 px-3 font-extrabold tabular-nums ${isLight ? 'text-rose-800' : 'text-white'}`}>#{s.vendorNo}</td>
                        <td className="py-3 px-3">
                          <div className={`font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>{s.name}</div>
                          <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{s.area} | {s.contactNo}</div>
                        </td>

                        <td className="py-3 px-2 text-center">
                          <span className={`px-2 py-0.5 rounded-full font-black text-[9px] border inline-block ${statusClass}`}>
                            {statusLabel}
                          </span>
                        </td>

                        {/* 1. Old Balance */}
                        <td className={`py-3 px-2 text-right font-bold ${oldBal < 0
                            ? (isLight ? 'text-blue-700' : 'text-cyan-400')
                            : (isLight ? 'text-slate-700' : 'text-slate-300')
                          }`}>
                          {oldBal < 0
                            ? `- Rs. ${Math.abs(oldBal).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                            : `Rs. ${oldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          }
                        </td>

                        {/* 2. New Bill */}
                        <td className={`py-3 px-2 text-right font-bold ${isLight ? 'text-blue-800' : 'text-blue-300'}`}>
                          Rs. {newBill.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>

                        {/* 3. Total Paid */}
                        <td className={`py-3 px-2 text-right font-bold ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>
                          Rs. {totalPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>

                        {/* 4. Current Balance / Net Payable */}
                        <td className={`py-3 px-2 text-right font-black text-sm ${netDue > 0
                            ? (isLight ? 'text-rose-700 font-extrabold' : 'text-rose-400 font-extrabold')
                            : netDue < 0
                              ? (isLight ? 'text-blue-700 font-extrabold' : 'text-cyan-400 font-extrabold')
                              : (isLight ? 'text-slate-400' : 'text-slate-500')
                          }`}>
                          {netDue < 0
                            ? `- Rs. ${Math.abs(netDue).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                            : `Rs. ${netDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          }
                        </td>

                        <td className="py-3 px-3 text-center space-x-2">
                          <button
                            onClick={() => {
                              setStatementPartyType('Vendor');
                              setStatementPartyId(s.id);
                              setActiveTab('statement');
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer border ${isLight ? 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100' : 'bg-blue-950 text-blue-300 border-blue-800 hover:bg-blue-900'
                              }`}
                          >
                            Statement
                          </button>

                          <button
                            onClick={() => openVoucherForParty('SupplierPayment', s, 'Vendor')}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold bg-rose-600 hover:bg-rose-500 text-white border border-rose-400 cursor-pointer shadow-xs"
                          >
                            Pay Vendor
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: DETAILED LEDGER STATEMENT */}
      {activeTab === 'statement' && (() => {
        const partyDetails = statementData?.partyDetails || (statementPartyType === 'Customer'
          ? customerAging.find(c => c.id === statementPartyId)
          : supplierAging.find(s => s.id === statementPartyId));

        const openingBal = Number(statementData?.openingBalance || 0);
        const periodDebits = Number(statementData?.periodDebits || 0);
        const periodCredits = Number(statementData?.periodCredits || 0);
        const closingBal = Number(statementData?.closingBalance || 0);
        const entries = Array.isArray(statementData) ? statementData : (statementData?.entries || []);

        const currentInputVal = statementSearchQuery !== null ? statementSearchQuery : (partyDetails?.name || '');
        const searchQ = (statementSearchQuery !== null ? statementSearchQuery : '').toLowerCase().trim();
        const partyList = statementPartyType === 'Customer' ? customerAging : supplierAging;

        // 1. Calculate overall counts for quick filter chips
        const totalPartyCount = partyList.length;
        const duePartyCount = partyList.filter(p => {
          const due = Number(statementPartyType === 'Customer' ? (p.currentBalance !== undefined ? p.currentBalance : p.netOutstanding || 0) : (p.netPayable || 0));
          return due > 0;
        }).length;
        const clearPartyCount = partyList.filter(p => {
          const due = Number(statementPartyType === 'Customer' ? (p.currentBalance !== undefined ? p.currentBalance : p.netOutstanding || 0) : (p.netPayable || 0));
          return Math.abs(due) < 0.01;
        }).length;

        // 2. Parse multi-token search terms
        const searchTokens = searchQ ? searchQ.split(/\s+/).filter(Boolean) : [];

        // 3. Multi-token scoring and filtering algorithm (Optimized for 1,000+ customer accounts)
        const scoredParties = partyList.map(p => {
          const due = Number(statementPartyType === 'Customer' ? (p.currentBalance !== undefined ? p.currentBalance : p.netOutstanding || 0) : (p.netPayable || 0));

          // Quick status pill filter check
          if (statementSuggestionFilter === 'due' && due <= 0) return null;
          if (statementSuggestionFilter === 'clear' && Math.abs(due) >= 0.01) return null;

          const accNoStr = String(p.accountNo || p.vendorNo || p.id?.slice(-4) || '').toLowerCase();
          const nameStr = (p.name || '').toLowerCase();
          const phoneStr = (p.contactNo || p.phone || '').toLowerCase();
          const areaStr = (p.area || '').toLowerCase();
          const cityStr = (p.city || '').toLowerCase();
          const addressStr = (p.address || '').toLowerCase();

          // Every token must match somewhere in the party's searchable attributes
          if (searchTokens.length > 0) {
            const matchesAll = searchTokens.every(tok =>
              accNoStr.includes(tok) ||
              nameStr.includes(tok) ||
              phoneStr.includes(tok) ||
              areaStr.includes(tok) ||
              cityStr.includes(tok) ||
              addressStr.includes(tok)
            );
            if (!matchesAll) return null;
          }

          // Compute relevance score for smart ordering
          let score = 0;
          if (searchTokens.length > 0) {
            searchTokens.forEach(tok => {
              // Account # matching priority
              if (accNoStr === tok) score += 1000;
              else if (accNoStr.startsWith(tok)) score += 600;
              else if (accNoStr.includes(tok)) score += 300;

              // Name matching priority
              if (nameStr === tok) score += 800;
              else if (nameStr.startsWith(tok)) score += 500;
              else if (nameStr.includes(` ${tok}`)) score += 400; // Word start
              else if (nameStr.includes(tok)) score += 200;

              // Contact & Location matching
              if (phoneStr.includes(tok)) score += 180;
              if (areaStr.includes(tok)) score += 120;
              if (cityStr.includes(tok)) score += 80;
            });
          }

          // Active balance slight bump so active accounts are easily discoverable
          if (due > 0) score += 25;

          return {
            party: p,
            due,
            score,
            accNo: p.accountNo || p.vendorNo || p.id?.slice(-4) || 'N/A'
          };
        }).filter(Boolean);

        // Sort by highest relevance score first, then name
        scoredParties.sort((a, b) => {
          if (searchTokens.length > 0) {
            if (b.score !== a.score) return b.score - a.score;
          }
          return a.party.name.localeCompare(b.party.name);
        });

        // Cap to top 50 matches for instant DOM rendering performance
        const displayedParties = scoredParties.slice(0, 50);

        return (
          <div className="space-y-4 font-sans text-xs">
            {/* Top Control Bar: Customer/Vendor Search, Dropdown & Date Filters */}
            <div className={`p-4 rounded-2xl border space-y-3.5 shadow-sm ${isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800'
              }`}>
              {/* Row 1: Account Type Selector & Unified Combobox Input */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                {/* Left: Party Type & Single Searchable Combobox Input */}
                <div className="flex items-center gap-2.5 flex-1 flex-wrap">
                  <span className={`font-black uppercase text-[11px] flex items-center gap-1 ${isLight ? 'text-blue-900' : 'text-blue-300'}`}>
                    <span>1. ACCOUNT TYPE:</span>
                    <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-300/60 dark:border-blue-700" title="Press Alt+C or F3 to toggle">
                      Alt+C
                    </span>
                  </span>
                  <select
                    value={statementPartyType}
                    onChange={(e) => {
                      const newType = e.target.value;
                      setStatementPartyType(newType);
                      setStatementSearchQuery(null);
                      setShowPartyDropdown(false);
                      setStatementHighlightedIndex(0);
                      if (newType === 'Customer' && customerAging.length > 0) setStatementPartyId(customerAging[0].id);
                      if (newType === 'Vendor' && supplierAging.length > 0) setStatementPartyId(supplierAging[0].id);
                    }}
                    title="Press Alt+C or F3 to toggle between Customer Accounts and Supplier Vendors"
                    className={`px-2.5 py-1.5 rounded-lg border font-black ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                      }`}
                  >
                    <option value="Customer">👨‍⚕️ Customer Accounts</option>
                    <option value="Vendor">🏭 Supplier / Vendors</option>
                  </select>

                  {/* High-Performance 1,000+ Account Smart Combobox Component */}
                  <div className="relative flex-1 min-w-[320px]">
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3.5 top-3 text-purple-500 pointer-events-none" />
                      <input
                        ref={statementSearchInputRef}
                        type="text"
                        value={currentInputVal}
                        onFocus={(e) => {
                          setShowPartyDropdown(true);
                          e.target.select();
                        }}
                        onChange={(e) => {
                          setStatementSearchQuery(e.target.value);
                          setStatementHighlightedIndex(0);
                          setShowPartyDropdown(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            if (!showPartyDropdown) {
                              setShowPartyDropdown(true);
                              setStatementHighlightedIndex(0);
                            } else {
                              setStatementHighlightedIndex(prev => Math.min(prev + 1, displayedParties.length - 1));
                            }
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setStatementHighlightedIndex(prev => Math.max(prev - 1, 0));
                          } else if (e.key === 'Enter') {
                            e.preventDefault();
                            if (showPartyDropdown && displayedParties.length > 0) {
                              const target = displayedParties[statementHighlightedIndex] || displayedParties[0];
                              if (target) {
                                setStatementPartyId(target.party.id);
                                setStatementSearchQuery(target.party.name);
                                setShowPartyDropdown(false);
                              }
                            } else if (!showPartyDropdown) {
                              setShowPartyDropdown(true);
                            }
                          } else if (e.key === 'Tab') {
                            if (showPartyDropdown && displayedParties.length > 0) {
                              const target = displayedParties[statementHighlightedIndex] || displayedParties[0];
                              if (target) {
                                setStatementPartyId(target.party.id);
                                setStatementSearchQuery(target.party.name);
                                setShowPartyDropdown(false);
                              }
                            }
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setShowPartyDropdown(false);
                          }
                        }}
                        placeholder={`Search ${statementPartyType === 'Customer' ? 'Customer by Name, Phone, Area (Press F2)' : 'Supplier by Name, Phone'}...`}
                        className={`w-full pl-10 pr-32 py-2.5 rounded-xl border font-black text-xs focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all ${
                          isLight ? 'bg-slate-50 border-slate-300 text-slate-900 shadow-inner' : 'bg-slate-950 border-slate-700 text-white shadow-inner'
                        }`}
                      />
                      <div className="absolute right-2 top-1.5 flex items-center gap-1">
                        <span className="hidden sm:inline-block px-1.5 py-0.5 text-[9px] font-black rounded bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-300/60 dark:border-purple-700">
                          [F2]
                        </span>
                        {(currentInputVal || statementPartyId) && (
                          <button
                            type="button"
                            onClick={() => {
                              setStatementSearchQuery('');
                              setStatementHighlightedIndex(0);
                              setShowPartyDropdown(true);
                              statementSearchInputRef.current?.focus();
                            }}
                            className="px-2 py-1 text-[10px] font-bold rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 cursor-pointer"
                            title="Clear search to write manually"
                          >
                            ✕ Clear
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setShowPartyDropdown(!showPartyDropdown);
                            if (!showPartyDropdown) statementSearchInputRef.current?.focus();
                          }}
                          className="px-2 py-1 text-[10px] font-extrabold rounded-lg bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                          title="Toggle Account Suggestion Dropdown (or press Down Arrow)"
                        >
                          {showPartyDropdown ? '▲' : '▼'}
                        </button>
                      </div>
                    </div>

                    {/* Floating Autocomplete Suggestions Dropdown Overlay (Engineered for 1,000+ Accounts) */}
                    {showPartyDropdown && (
                      <div className={`absolute left-0 right-0 top-12 z-50 rounded-2xl border shadow-2xl max-h-80 overflow-y-auto font-sans text-xs ${
                        isLight ? 'bg-white border-purple-300 text-slate-900 shadow-slate-400' : 'bg-[#070c1e] border-purple-500/80 text-white shadow-black'
                      }`}>
                        {/* Dropdown Header with Quick Filter Chips & Count Indicator */}
                        <div className="p-2.5 border-b bg-purple-500/10 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-10 backdrop-blur-md">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-black text-purple-700 dark:text-purple-300 uppercase tracking-wide">
                              Filter:
                            </span>
                            <button
                              type="button"
                              onClick={() => { setStatementSuggestionFilter('all'); setStatementHighlightedIndex(0); statementSearchInputRef.current?.focus(); }}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer border ${
                                statementSuggestionFilter === 'all'
                                  ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                                  : isLight ? 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200' : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                              }`}
                            >
                              All ({totalPartyCount})
                            </button>
                            <button
                              type="button"
                              onClick={() => { setStatementSuggestionFilter('due'); setStatementHighlightedIndex(0); statementSearchInputRef.current?.focus(); }}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer border ${
                                statementSuggestionFilter === 'due'
                                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                                  : isLight ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' : 'bg-rose-950/60 text-rose-300 border-rose-800 hover:bg-rose-900/60'
                              }`}
                            >
                              🔴 With Due ({duePartyCount})
                            </button>
                            <button
                              type="button"
                              onClick={() => { setStatementSuggestionFilter('clear'); setStatementHighlightedIndex(0); statementSearchInputRef.current?.focus(); }}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer border ${
                                statementSuggestionFilter === 'clear'
                                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                  : isLight ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' : 'bg-emerald-950/60 text-emerald-300 border-emerald-800 hover:bg-emerald-900/60'
                              }`}
                            >
                              🟢 Zero / Clear ({clearPartyCount})
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[9px] font-black text-slate-500 dark:text-slate-400">
                              {scoredParties.length > 50
                                ? `Showing 50 of ${scoredParties.length} matches`
                                : `${scoredParties.length} matches`}
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowPartyDropdown(false)}
                              className="text-slate-400 hover:text-rose-500 px-1.5 py-0.5 font-bold cursor-pointer text-xs"
                              title="Close suggestion dropdown (Esc)"
                            >
                              ✕
                            </button>
                          </div>
                        </div>

                        {/* Dropdown Items List */}
                        {displayedParties.length === 0 ? (
                          <div className="p-6 text-center text-slate-400 font-bold space-y-1">
                            <div>🔍 No matching {statementPartyType.toLowerCase()} accounts found.</div>
                            <div className="text-[10px] opacity-75">Type partial name, Account #, or Phone digits. Press Esc to dismiss.</div>
                          </div>
                        ) : (
                          displayedParties.map((item, idx) => {
                            const p = item.party;
                            const isSelected = p.id === statementPartyId;
                            const isHighlighted = idx === statementHighlightedIndex;
                            const due = item.due;
                            const accNo = item.accNo;

                            return (
                              <div
                                key={p.id}
                                ref={el => (suggestionItemRefs.current[idx] = el)}
                                onMouseEnter={() => setStatementHighlightedIndex(idx)}
                                onClick={() => {
                                  setStatementPartyId(p.id);
                                  setStatementSearchQuery(p.name);
                                  setShowPartyDropdown(false);
                                  statementSearchInputRef.current?.focus();
                                }}
                                className={`p-2.5 border-b cursor-pointer flex items-center justify-between transition-all ${
                                  isHighlighted
                                    ? isLight ? 'bg-purple-100 text-purple-950 border-purple-300 ring-1 ring-purple-400' : 'bg-purple-950 text-purple-100 border-purple-700 ring-1 ring-purple-500'
                                    : isSelected
                                      ? isLight ? 'bg-purple-50 text-purple-900' : 'bg-purple-950/40 text-purple-200'
                                      : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-slate-900/80 text-slate-200'
                                }`}
                              >
                                <div className="flex-1 min-w-0 pr-2">
                                  <div className="font-extrabold flex items-center gap-2 text-xs truncate">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono shrink-0 ${
                                      isSelected
                                        ? 'bg-purple-600 text-white font-black'
                                        : isLight ? 'bg-slate-200 text-slate-800 font-bold' : 'bg-slate-800 text-slate-200 font-bold'
                                    }`}>
                                      Acc #{renderHighlightedText(accNo, searchTokens)}
                                    </span>
                                    <span className="truncate">{renderHighlightedText(p.name, searchTokens)}</span>
                                    {isHighlighted && (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-600 text-white font-bold shrink-0">
                                        ↵ Press Enter
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] opacity-75 mt-0.5 truncate flex items-center gap-1.5">
                                    <span>{renderHighlightedText(p.area || 'Main Market', searchTokens)}</span>
                                    {p.contactNo && (
                                      <>
                                        <span>•</span>
                                        <span>📞 {renderHighlightedText(p.contactNo, searchTokens)}</span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <div className={`font-black text-xs font-mono ${
                                    due > 0 ? 'text-rose-500' : due < 0 ? 'text-cyan-400' : 'text-emerald-500'
                                  }`}>
                                    Rs. {due.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                  </div>
                                  <div className="text-[9px] font-semibold opacity-70">
                                    {due > 0 ? (statementPartyType === 'Customer' ? 'Due Receivable' : 'Payable Due') : due < 0 ? 'Credit Advance' : 'Paid Clear'}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}

                        {/* Dropdown Footer with Keyboard Shortcut Guidance */}
                        <div className="p-1.5 bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-[9.5px] font-bold text-center border-t sticky bottom-0 flex justify-center items-center gap-3">
                          <span>⌨️ <kbd className="px-1 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700">↑</kbd> <kbd className="px-1 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700">↓</kbd> Navigate</span>
                          <span>•</span>
                          <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700">↵ Enter</kbd> Select</span>
                          <span>•</span>
                          <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700">Tab</kbd> Confirm</span>
                          <span>•</span>
                          <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700">Esc</kbd> Close</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Print PDF & Re-Audit Actions */}
                <div className="flex items-center gap-2 self-end lg:self-center">
                  <button
                    onClick={handleRecheckLedgers}
                    disabled={rechecking}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black text-xs border transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 ${isLight ? 'bg-blue-50 hover:bg-blue-100 text-blue-900 border-blue-300 shadow-xs' : 'bg-blue-950/80 hover:bg-blue-900 text-blue-200 border-blue-700 shadow-md'
                      }`}
                    title="Click to re-verify ledger entries and fix any calculations"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${rechecking ? 'animate-spin' : ''}`} />
                    <span>{rechecking ? 'Auditing...' : '🔄 RE-AUDIT'}</span>
                  </button>

                  <button
                    onClick={handlePrintCustomerStatementPDF}
                    className="px-4 py-2 rounded-xl font-black text-xs bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-lg shadow-purple-600/30 flex items-center gap-2 cursor-pointer transition-all border border-purple-400/40"
                    title="Export Branded Customer Ledger Statement in PDF with Shop Logo (Press Ctrl+P)"
                  >
                    <Printer className="w-4 h-4 text-white" />
                    <span>📄 PRINT / EXPORT PDF STATEMENT</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-900/60 text-purple-200 border border-purple-400/30 font-mono">
                      Ctrl+P
                    </span>
                  </button>
                </div>
              </div>

              {/* Row 2: Date Range Filters & Quick Presets */}
              <div className={`pt-3 border-t flex flex-col md:flex-row items-start md:items-center justify-between gap-3 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
                {/* Date Inputs: From Date to To Date */}
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-purple-500" />
                    <span className={`font-bold text-[11px] uppercase ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>FROM:</span>
                    <input
                      type="date"
                      value={statementStartDate}
                      onChange={(e) => setStatementStartDate(e.target.value)}
                      className={`px-3 py-1.5 rounded-xl border font-bold text-xs focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                        }`}
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className={`font-bold text-[11px] uppercase ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>TO:</span>
                    <input
                      type="date"
                      value={statementEndDate}
                      onChange={(e) => setStatementEndDate(e.target.value)}
                      className={`px-3 py-1.5 rounded-xl border font-bold text-xs focus:outline-none ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                        }`}
                    />
                  </div>

                  <button
                    onClick={() => fetchPartyStatement(statementPartyType, statementPartyId, statementStartDate, statementEndDate)}
                    className="px-3 py-1.5 rounded-xl font-black text-xs bg-purple-600 hover:bg-purple-700 text-white border border-purple-500 shadow-xs cursor-pointer"
                  >
                    Apply Filter
                  </button>
                </div>

                {/* Date Presets */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`text-[10px] font-bold mr-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>PRESETS:</span>
                  <button
                    type="button"
                    onClick={() => {
                      const t = formatLocalDate(new Date());
                      setStatementStartDate(t);
                      setStatementEndDate(t);
                      fetchPartyStatement(statementPartyType, statementPartyId, t, t);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                      statementStartDate === formatLocalDate(new Date()) && statementEndDate === formatLocalDate(new Date())
                        ? 'bg-purple-600 text-white border-purple-500 shadow-xs'
                        : isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border-slate-700'
                    }`}
                  >
                    Today
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const { firstDay, lastDay } = getMonthRange(new Date());
                      setStatementStartDate(firstDay);
                      setStatementEndDate(lastDay);
                      fetchPartyStatement(statementPartyType, statementPartyId, firstDay, lastDay);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                      statementStartDate && statementEndDate && statementStartDate.endsWith('-01')
                        ? 'bg-purple-600 text-white border-purple-500 shadow-xs'
                        : isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border-slate-700'
                    }`}
                  >
                    This Month
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStatementStartDate('');
                      setStatementEndDate('');
                      fetchPartyStatement(statementPartyType, statementPartyId, '', '');
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                      !statementStartDate && !statementEndDate
                        ? 'bg-purple-600 text-white border-purple-500 shadow-xs'
                        : isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border-slate-700'
                    }`}
                  >
                    All Time
                  </button>
                </div>
              </div>
            </div>

            {/* Statement Summary Banner Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 font-sans">
              {/* Card 1: Opening Balance */}
              <div className={`p-4 rounded-2xl border space-y-1.5 shadow-xs ${
                isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#070c18] border-slate-800 text-white'
              }`}>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  🪙 OPENING BALANCE
                </div>
                <div className={`text-lg font-black ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                  Rs. {openingBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-[9.5px] text-slate-400">
                  Balance prior to {statementStartDate || 'start date'}
                </div>
              </div>

              {/* Card 2: Period Debits / Billed */}
              <div className={`p-4 rounded-2xl border space-y-1.5 shadow-xs ${
                isLight ? 'bg-blue-50 border-blue-300 text-blue-950' : 'bg-[#060e22] border-blue-900 text-blue-200'
              }`}>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  📈 TOTAL CHARGES / BILLED (+)
                </div>
                <div className="text-lg font-black text-blue-700 dark:text-blue-300">
                  Rs. {periodDebits.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-[9.5px] opacity-80">
                  Invoices & Debit Charges in Period
                </div>
              </div>

              {/* Card 3: Period Credits / Paid */}
              <div className={`p-4 rounded-2xl border space-y-1.5 shadow-xs ${
                isLight ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-[#041410] border-emerald-900 text-emerald-200'
              }`}>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  📉 TOTAL RECEIVED / PAID (-)
                </div>
                <div className="text-lg font-black text-emerald-700 dark:text-emerald-300">
                  Rs. {periodCredits.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-[9.5px] opacity-80">
                  Receipts & Credits in Period
                </div>
              </div>

              {/* Card 4: Net Closing Balance */}
              <div className={`p-4 rounded-2xl border space-y-1.5 shadow-md ${
                closingBal > 0
                  ? isLight ? 'bg-rose-50 border-rose-400 text-rose-950' : 'bg-[#1e080b] border-rose-800 text-rose-200'
                  : closingBal < 0
                  ? isLight ? 'bg-cyan-50 border-cyan-400 text-cyan-950' : 'bg-[#041624] border-cyan-800 text-cyan-200'
                  : isLight ? 'bg-emerald-50 border-emerald-400 text-emerald-950' : 'bg-[#041410] border-emerald-800 text-emerald-200'
              }`}>
                <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-90">
                  🏁 NET CLOSING BALANCE
                </div>
                <div className={`text-xl font-black ${
                  closingBal > 0 ? 'text-rose-600 dark:text-rose-400' : closingBal < 0 ? 'text-cyan-600 dark:text-cyan-400' : 'text-emerald-600 dark:text-emerald-400'
                }`}>
                  Rs. {closingBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-[9.5px] font-bold">
                  {closingBal > 0 ? '🔴 Pending Balance Due' : closingBal < 0 ? '🔵 Advance Paid / Credit' : '🟢 Fully Paid & Clear'}
                </div>
              </div>
            </div>

            {/* Detailed Ledger Table View */}
            <div className={`border rounded-2xl overflow-hidden shadow-sm ${isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
              }`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-sans text-xs">
                  <thead>
                    <tr className={`border-b font-bold uppercase ${isLight ? 'bg-purple-100/70 border-slate-300 text-purple-950' : 'bg-[#0c0922] border-slate-800 text-purple-300'
                      }`}>
                      <th className="py-3 px-3">DATE & TIME</th>
                      <th className="py-3 px-3">VOUCHER / INVOICE #</th>
                      <th className="py-3 px-3">ENTRY TYPE</th>
                      <th className="py-3 px-3">DESCRIPTION / PARTICULAR</th>
                      <th className="py-3 px-2 text-right text-rose-500">DEBIT (+)</th>
                      <th className="py-3 px-2 text-right text-emerald-500">CREDIT (-)</th>
                      <th className="py-3 px-3 text-right">RUNNING BALANCE</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                    {/* Opening Balance Row */}
                    <tr className={`font-bold ${isLight ? 'bg-slate-100/80 text-slate-800' : 'bg-slate-900/80 text-slate-200'}`}>
                      <td className="py-3 px-3">{statementStartDate || 'PRIOR'}</td>
                      <td className="py-3 px-3 font-extrabold">OPENING</td>
                      <td className="py-3 px-3">Initial Bal</td>
                      <td className="py-3 px-3">Opening Balance prior to selected statement period</td>
                      <td className="py-3 px-2 text-right text-slate-400">-</td>
                      <td className="py-3 px-2 text-right text-slate-400">-</td>
                      <td className="py-3 px-3 text-right font-black">Rs. {openingBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    </tr>

                    {statementLoading ? (
                      <tr>
                        <td colSpan="7" className="py-8 text-center text-purple-500 font-sans font-bold">
                          Generating running ledger statement...
                        </td>
                      </tr>
                    ) : entries.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-8 text-center text-slate-500 font-sans">
                          No additional transactions recorded during selected date range.
                        </td>
                      </tr>
                    ) : (
                      entries.map((row, idx) => {
                        const isEven = idx % 2 === 0;
                        return (
                          <tr key={row.id + idx} className={`transition-colors ${isLight
                              ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                              : 'hover:bg-slate-900/60'
                            }`}>
                            <td className={`py-3 px-3 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>{new Date(row.date).toLocaleString()}</td>
                            <td className={`py-3 px-3 font-extrabold tabular-nums ${isLight ? 'text-blue-900' : 'text-blue-300'}`}>{row.voucherNo}</td>
                            <td className="py-3 px-3 font-bold">{row.type}</td>
                            <td className={`py-3 px-3 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{row.description}</td>
                            <td className={`py-3 px-2 text-right font-bold ${row.debit > 0 ? (isLight ? 'text-rose-800' : 'text-rose-300') : (isLight ? 'text-slate-400' : 'text-slate-500')}`}>
                              {row.debit > 0 ? `Rs. ${Number(row.debit).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '-'}
                            </td>
                            <td className={`py-3 px-2 text-right font-bold ${row.credit > 0 ? (isLight ? 'text-emerald-800' : 'text-emerald-300') : (isLight ? 'text-slate-400' : 'text-slate-500')}`}>
                              {row.credit > 0 ? `Rs. ${Number(row.credit).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '-'}
                            </td>
                            <td className={`py-3 px-3 text-right font-black tabular-nums ${row.runningBalance > 0 ? (isLight ? 'text-slate-900' : 'text-white') : (isLight ? 'text-emerald-700' : 'text-emerald-300')}`}>
                              Rs. {Number(row.runningBalance).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className={`border-t font-extrabold ${isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#091122] text-white'}`}>
                      <td colSpan="4" className="py-3 px-3 uppercase text-[11px]">
                        STATEMENT PERIOD TOTALS & CLOSING RUNNING BALANCE
                      </td>
                      <td className="py-3 px-2 text-right text-rose-600 dark:text-rose-400">
                        Rs. {periodDebits.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-2 text-right text-emerald-600 dark:text-emerald-400">
                        Rs. {periodCredits.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-3 text-right text-sm text-purple-600 dark:text-purple-300">
                        Rs. {closingBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 3: CASH IN HAND REGISTER & ITEMIZATION */}
      {activeTab === 'cashInHand' && (() => {
        const periodCashIn = filteredCashVouchers.reduce((acc, tx) => {
          const isOwnerInv = tx.transactionType === 'OwnerInvestment';
          const isReceipt = tx.transactionType === 'CustomerReceipt' || isOwnerInv;
          return isReceipt ? acc + Number(tx.amount || 0) : acc;
        }, 0);

        const periodCashOut = filteredCashVouchers.reduce((acc, tx) => {
          const isOwnerInv = tx.transactionType === 'OwnerInvestment';
          const isReceipt = tx.transactionType === 'CustomerReceipt' || isOwnerInv;
          return !isReceipt ? acc + Number(tx.amount || 0) : acc;
        }, 0);

        const periodCashNet = periodCashIn - periodCashOut;

        return (
          <div className="space-y-3 font-sans text-xs">
            {/* Top Cash Analytics Banner */}
            <div className={`p-4 rounded-2xl border font-sans text-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${isLight
                ? 'bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border-emerald-300 text-slate-900 shadow-sm'
                : 'bg-gradient-to-r from-[#041410] via-[#092b23] to-[#041410] border-emerald-500/40 text-emerald-100 shadow-xl'
              }`}>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white font-black text-xl flex items-center justify-center shadow-md shrink-0">
                  💵
                </div>
                <div>
                  <h4 className="font-black text-sm uppercase tracking-wide text-emerald-600">
                    PHYSICAL CASH IN HAND & REGISTER LEDGER
                  </h4>
                  <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                    Shows itemized cash collected from each customer, counter cash sales, cash expenses, and cash supplier payments.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 w-full md:w-auto">
                <div className={`px-4 py-2 rounded-xl border font-sans ${isLight ? 'bg-white border-emerald-300' : 'bg-[#05110d] border-emerald-700'}`}>
                  <span className={`text-[10px] block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>TOTAL CASH IN HAND:</span>
                  <span className={`text-base font-black ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
                    Rs. {Number(summary.cashInHand || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setVoucherType('CustomerReceipt');
                    setVoucherPartyType('Customer');
                    setVoucherPaymentMethod('Cash');
                    setShowVoucherModal(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>+ ADD CASH RECEIPT</span>
                </button>
              </div>
            </div>

            {/* Row 2: Interactive Date & Period Navigator with Manual Date Picker */}
            <div className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col md:flex-row items-center justify-between gap-2.5 shadow-xs ${
              isLight
                ? 'bg-gradient-to-r from-emerald-50/70 via-slate-50 to-emerald-50/70 border-emerald-200/80 text-slate-900'
                : 'bg-gradient-to-r from-[#041410] via-[#071f18] to-[#041410] border-emerald-500/30 text-white'
            }`}>
              {/* Left: View Mode Switcher */}
              <div className="flex items-center gap-1 flex-wrap">
                <span className={`text-[10px] font-bold mr-1 uppercase tracking-wider ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>PERIOD:</span>
                <button
                  type="button"
                  onClick={() => handleTimelineModeChange('day')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                    timelineMode === 'day'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                      : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                >
                  📅 DAY-WISE
                </button>
                <button
                  type="button"
                  onClick={() => handleTimelineModeChange('month')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                    timelineMode === 'month'
                      ? 'bg-purple-600 text-white border-purple-700 shadow-sm'
                      : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                >
                  🗓️ MONTH-WISE
                </button>
                <button
                  type="button"
                  onClick={() => handleTimelineModeChange('all')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                    timelineMode === 'all'
                      ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                      : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                >
                  🌐 ALL TIME
                </button>
              </div>

              {/* Right: Date navigation buttons & Manual Date Picker */}
              <div className="flex items-center gap-1.5 flex-wrap justify-center sm:justify-end">
                <button
                  type="button"
                  onClick={handlePrevDate}
                  disabled={timelineMode === 'all'}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition-all cursor-pointer ${
                    timelineMode === 'all'
                      ? 'opacity-40 cursor-not-allowed'
                      : isLight ? 'bg-white hover:bg-emerald-50 text-emerald-900 border-emerald-300 shadow-xs' : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-slate-700 shadow-xs'
                  }`}
                  title={timelineMode === 'month' ? "Previous Month" : "Yesterday (Back 1 Day)"}
                >
                  <span>⬅️</span>
                  <span>{timelineMode === 'month' ? 'Prev' : 'Yesterday'}</span>
                </button>

                <div className={`px-3 py-1 rounded-lg border text-center font-bold text-xs shadow-inner min-w-[190px] ${
                  isLight ? 'bg-white border-emerald-200 text-emerald-950' : 'bg-[#030712] border-emerald-500/40 text-emerald-300'
                }`}>
                  {getDateDisplayLabel()}
                </div>

                <button
                  type="button"
                  onClick={handleNextDate}
                  disabled={timelineMode === 'all'}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition-all cursor-pointer ${
                    timelineMode === 'all'
                      ? 'opacity-40 cursor-not-allowed'
                      : isLight ? 'bg-white hover:bg-emerald-50 text-emerald-900 border-emerald-300 shadow-xs' : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-slate-700 shadow-xs'
                  }`}
                  title={timelineMode === 'month' ? "Next Month" : "Next Day / Latest"}
                >
                  <span>{timelineMode === 'month' ? 'Next' : 'Next Day'}</span>
                  <span>➡️</span>
                </button>

                {/* Manual Date Selector Picker */}
                <div className="flex items-center gap-1" title="Select custom date manually">
                  <input
                    type="date"
                    value={startDate || formatLocalDate(activeDate)}
                    onChange={(e) => handleManualDateSelect(e.target.value)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer focus:outline-none ${
                      isLight
                        ? 'bg-white text-slate-800 border-emerald-300 focus:ring-1 focus:ring-emerald-500'
                        : 'bg-[#050b18] text-emerald-200 border-emerald-500/50 focus:ring-1 focus:ring-emerald-400'
                    }`}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleJumpToToday}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition-all cursor-pointer ${
                    isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                  }`}
                  title="Jump to Today"
                >
                  Today ⚡
                </button>
              </div>
            </div>

            {/* Quick Period KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${isLight ? 'bg-emerald-50/60 border-emerald-200' : 'bg-[#041410] border-emerald-900'}`}>
                <span className={`text-[10px] font-bold uppercase ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>📈 PERIOD CASH INFLOW:</span>
                <span className={`text-xs font-black tabular-nums ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
                  Rs. {periodCashIn.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${isLight ? 'bg-rose-50/60 border-rose-200' : 'bg-[#18080a] border-rose-900'}`}>
                <span className={`text-[10px] font-bold uppercase ${isLight ? 'text-rose-800' : 'text-rose-400'}`}>📉 PERIOD CASH OUTFLOW:</span>
                <span className={`text-xs font-black tabular-nums ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>
                  Rs. {periodCashOut.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'}`}>
                <span className={`text-[10px] font-bold uppercase ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>🏁 NET CASH CHANGE:</span>
                <span className={`text-xs font-black tabular-nums ${periodCashNet >= 0 ? (isLight ? 'text-emerald-700' : 'text-emerald-300') : (isLight ? 'text-rose-700' : 'text-rose-400')}`}>
                  Rs. {periodCashNet.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className={`border rounded-2xl overflow-hidden shadow-sm ${isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
              }`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-sans text-xs">
                  <thead>
                    <tr className={`border-b font-bold uppercase ${isLight ? 'bg-emerald-100/70 border-slate-300 text-emerald-950' : 'bg-[#091122] border-slate-800 text-emerald-300'
                      }`}>
                      <th className="py-3 px-3">VOUCHER #</th>
                      <th className="py-3 px-3">CUSTOMER / PARTY NAME</th>
                      <th className="py-3 px-2 text-center">ENTRY TYPE</th>
                      <th className="py-3 px-2 text-right text-emerald-700">CASH IN (+)</th>
                      <th className="py-3 px-2 text-right text-rose-600">CASH OUT (-)</th>
                      <th className="py-3 px-3">PARTICULARS / INVOICE REF</th>
                      <th className="py-3 px-3">DATE & TIME</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                    {filteredCashVouchers.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-8 text-center text-slate-500 font-sans">
                          No cash transactions recorded for this period ({getDateDisplayLabel()}). Any cash invoice or receipt will appear here automatically.
                        </td>
                      </tr>
                    ) : (
                      filteredCashVouchers.map((tx, idx) => {
                        const isEven = idx % 2 === 0;
                        const isOwnerInv = tx.transactionType === 'OwnerInvestment';
                        const isReceipt = tx.transactionType === 'CustomerReceipt' || isOwnerInv;
                        const isExpense = tx.transactionType === 'Expense';
                        const isSupplier = tx.transactionType === 'SupplierPayment';
                        const isProfitOut = tx.transactionType === 'ProfitWithdrawal';
                        const isCapitalOut = tx.transactionType === 'CapitalWithdrawal';
                        const isOwnerDraw = tx.transactionType === 'OwnerDrawing' || isProfitOut || isCapitalOut;

                        return (
                          <tr key={tx.id || idx} className={`transition-colors ${isLight
                              ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                              : 'hover:bg-slate-900/60'
                            }`}>
                            <td className={`py-3 px-3 font-extrabold tabular-nums ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>
                              {tx.voucherNo || `CASH-${idx + 1}`}
                            </td>
                            <td className={`py-3 px-3 font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {tx.partyName || 'Counter Cash Sale'}
                            </td>
                            <td className="py-3 px-2 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border inline-block ${
                                isOwnerInv
                                  ? 'bg-purple-950 text-purple-300 border-purple-700'
                                  : isProfitOut
                                  ? 'bg-amber-950 text-amber-300 border-amber-700'
                                  : isCapitalOut
                                  ? 'bg-indigo-950 text-indigo-300 border-indigo-700'
                                  : isOwnerDraw
                                  ? 'bg-amber-950 text-amber-300 border-amber-700'
                                  : isReceipt
                                  ? isLight ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-emerald-950 text-emerald-300 border-emerald-700'
                                  : isExpense
                                  ? isLight ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-amber-950 text-amber-300 border-amber-700'
                                  : isLight ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-rose-950 text-rose-300 border-rose-700'
                                }`}>
                                {isOwnerInv ? '👑 OWNER CAPITAL' : isProfitOut ? '💵 PROFIT PAYOUT' : isCapitalOut ? '🏦 CAPITAL RETURN' : isOwnerDraw ? '💸 OWNER DRAWING' : isReceipt ? '📥 CUSTOMER CASH' : isExpense ? '💸 CASH EXPENSE' : '📤 SUPPLIER CASH'}
                              </span>
                            </td>
                            <td className={`py-3 px-2 text-right font-black ${isReceipt ? (isLight ? 'text-emerald-700 font-extrabold' : 'text-emerald-300 font-extrabold') : (isLight ? 'text-slate-400' : 'text-slate-500')}`}>
                              {isReceipt ? `Rs. ${Number(tx.amount || 0).toFixed(2)}` : '-'}
                            </td>
                            <td className={`py-3 px-2 text-right font-black ${!isReceipt ? (isLight ? 'text-rose-700 font-extrabold' : 'text-rose-400 font-extrabold') : (isLight ? 'text-slate-400' : 'text-slate-500')}`}>
                              {!isReceipt ? `Rs. ${Number(tx.amount || 0).toFixed(2)}` : '-'}
                            </td>
                            <td className={`py-3 px-3 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                              {tx.description || tx.referenceNo || 'Cash Transaction'}
                            </td>
                            <td className={`py-3 px-3 text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                              {tx.createdAt ? new Date(tx.createdAt).toLocaleString() : 'Recent'}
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
        );
      })()}

      {/* TAB 4: BANK / ONLINE RECEIPTS & DISBURSEMENTS */}
      {activeTab === 'bankOnline' && (() => {
        const periodBankIn = filteredBankVouchers.reduce((acc, tx) => {
          const isOwnerInv = tx.transactionType === 'OwnerInvestment';
          const isInflow = tx.transactionType === 'CustomerReceipt' || isOwnerInv;
          return isInflow ? acc + Number(tx.amount || 0) : acc;
        }, 0);

        const periodBankOut = filteredBankVouchers.reduce((acc, tx) => {
          const isOwnerInv = tx.transactionType === 'OwnerInvestment';
          const isInflow = tx.transactionType === 'CustomerReceipt' || isOwnerInv;
          return !isInflow ? acc + Number(tx.amount || 0) : acc;
        }, 0);

        const periodBankNet = periodBankIn - periodBankOut;

        return (
          <div className="space-y-3 font-sans text-xs">
            {/* Top Bank Analytics Banner */}
            <div className={`p-4 rounded-2xl border font-sans text-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${isLight
                ? 'bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-50 border-blue-300 text-slate-900 shadow-sm'
                : 'bg-gradient-to-r from-[#040e24] via-[#081a3d] to-[#040e24] border-blue-500/40 text-blue-100 shadow-xl'
              }`}>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white font-black text-xl flex items-center justify-center shadow-md shrink-0">
                  🏦
                </div>
                <div>
                  <h4 className="font-black text-sm uppercase tracking-wide text-blue-600">
                    BANK & DIGITAL ACCOUNT TRANSACTIONS
                  </h4>
                  <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                    Card swipes, online IBFT bank receipts, cheques, and vendor bank disbursements.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
                <div className={`px-4 py-2 rounded-xl border font-sans ${isLight ? 'bg-white border-blue-300' : 'bg-[#050e20] border-blue-700'}`}>
                  <span className={`text-[10px] block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>AVAILABLE BANK BALANCE:</span>
                  <span className={`text-base font-black ${isLight ? 'text-blue-700' : 'text-blue-300'}`}>
                    Rs. {Number(summary.bankBalance !== undefined ? summary.bankBalance : summary.totalBankReceived || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setVoucherType('CustomerReceipt');
                    setVoucherPartyType('Customer');
                    setVoucherPaymentMethod('BankTransfer');
                    setShowVoucherModal(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>+ ADD BANK RECEIPT</span>
                </button>
                <button
                  onClick={() => setShowLinkBankModal(true)}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Landmark className="w-4 h-4" />
                  <span>LINK WITH BANK</span>
                </button>
              </div>
            </div>

            {/* Linked Bank Accounts Strip */}
            <div className={`p-3 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#071022] border-slate-800'}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="font-black text-[11px] uppercase tracking-wider text-blue-500 flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5" />
                  <span>Linked Bank &amp; Digital Accounts ({linkedBanks.length})</span>
                </span>
                <button type="button" onClick={() => setShowLinkBankModal(true)} className="text-[11px] font-bold text-emerald-500 hover:underline cursor-pointer">+ Link New Bank</button>
              </div>
              {linkedBanks.length === 0 ? (
                <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>No bank accounts linked yet. Click &ldquo;LINK WITH BANK&rdquo; to connect your business bank, IBAN, JazzCash, or Easypaisa account.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {linkedBanks.map((b) => (
                    <div key={b.id} className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/70 border-slate-700'}`}>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-xs truncate">{b.bankName}</span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-500/15 text-blue-400">{b.accountType}</span>
                          {b.isDefault && <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-400">Primary</span>}
                        </div>
                        <div className={`text-[11px] font-semibold truncate ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{b.accountTitle}</div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">A/C: {b.accountNumber}{b.iban ? ` • IBAN: ${b.iban}` : ''}</div>
                      </div>
                      <button type="button" onClick={() => handleDeleteLinkedBank(b.id)} className="text-rose-400 hover:text-rose-500 text-[10px] font-bold px-1.5 py-0.5 rounded hover:bg-rose-500/10 cursor-pointer shrink-0" title="Unlink Bank Account">✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Row 2: Interactive Date & Period Navigator with Manual Date Picker */}
            <div className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col md:flex-row items-center justify-between gap-2.5 shadow-xs ${
              isLight
                ? 'bg-gradient-to-r from-blue-50/70 via-slate-50 to-blue-50/70 border-blue-200/80 text-slate-900'
                : 'bg-gradient-to-r from-[#040e24] via-[#081836] to-[#040e24] border-blue-500/30 text-white'
            }`}>
              {/* Left: View Mode Switcher */}
              <div className="flex items-center gap-1 flex-wrap">
                <span className={`text-[10px] font-bold mr-1 uppercase tracking-wider ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>PERIOD:</span>
                <button
                  type="button"
                  onClick={() => handleTimelineModeChange('day')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                    timelineMode === 'day'
                      ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                      : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                >
                  📅 DAY-WISE
                </button>
                <button
                  type="button"
                  onClick={() => handleTimelineModeChange('month')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                    timelineMode === 'month'
                      ? 'bg-purple-600 text-white border-purple-700 shadow-sm'
                      : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                >
                  🗓️ MONTH-WISE
                </button>
                <button
                  type="button"
                  onClick={() => handleTimelineModeChange('all')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer transition-all ${
                    timelineMode === 'all'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                      : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                >
                  🌐 ALL TIME
                </button>
              </div>

              {/* Right: Date navigation buttons & Manual Date Picker */}
              <div className="flex items-center gap-1.5 flex-wrap justify-center sm:justify-end">
                <button
                  type="button"
                  onClick={handlePrevDate}
                  disabled={timelineMode === 'all'}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition-all cursor-pointer ${
                    timelineMode === 'all'
                      ? 'opacity-40 cursor-not-allowed'
                      : isLight ? 'bg-white hover:bg-blue-50 text-blue-900 border-blue-300 shadow-xs' : 'bg-slate-900 hover:bg-slate-800 text-blue-300 border-slate-700 shadow-xs'
                  }`}
                  title={timelineMode === 'month' ? "Previous Month" : "Yesterday (Back 1 Day)"}
                >
                  <span>⬅️</span>
                  <span>{timelineMode === 'month' ? 'Prev' : 'Yesterday'}</span>
                </button>

                <div className={`px-3 py-1 rounded-lg border text-center font-bold text-xs shadow-inner min-w-[190px] ${
                  isLight ? 'bg-white border-blue-200 text-blue-950' : 'bg-[#030712] border-blue-500/40 text-blue-300'
                }`}>
                  {getDateDisplayLabel()}
                </div>

                <button
                  type="button"
                  onClick={handleNextDate}
                  disabled={timelineMode === 'all'}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition-all cursor-pointer ${
                    timelineMode === 'all'
                      ? 'opacity-40 cursor-not-allowed'
                      : isLight ? 'bg-white hover:bg-blue-50 text-blue-900 border-blue-300 shadow-xs' : 'bg-slate-900 hover:bg-slate-800 text-blue-300 border-slate-700 shadow-xs'
                  }`}
                  title={timelineMode === 'month' ? "Next Month" : "Next Day / Latest"}
                >
                  <span>{timelineMode === 'month' ? 'Next' : 'Next Day'}</span>
                  <span>➡️</span>
                </button>

                {/* Manual Date Selector Picker */}
                <div className="flex items-center gap-1" title="Select custom date manually">
                  <input
                    type="date"
                    value={startDate || formatLocalDate(activeDate)}
                    onChange={(e) => handleManualDateSelect(e.target.value)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer focus:outline-none ${
                      isLight
                        ? 'bg-white text-slate-800 border-blue-300 focus:ring-1 focus:ring-blue-500'
                        : 'bg-[#050b18] text-blue-200 border-blue-500/50 focus:ring-1 focus:ring-blue-400'
                    }`}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleJumpToToday}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition-all cursor-pointer ${
                    isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                  }`}
                  title="Jump to Today"
                >
                  Today ⚡
                </button>
              </div>
            </div>

            {/* Quick Period KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${isLight ? 'bg-blue-50/60 border-blue-200' : 'bg-[#040e24] border-blue-900'}`}>
                <span className={`text-[10px] font-bold uppercase ${isLight ? 'text-blue-800' : 'text-blue-400'}`}>📈 PERIOD BANK INFLOW:</span>
                <span className={`text-xs font-black tabular-nums ${isLight ? 'text-blue-700' : 'text-blue-300'}`}>
                  Rs. {periodBankIn.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${isLight ? 'bg-rose-50/60 border-rose-200' : 'bg-[#18080a] border-rose-900'}`}>
                <span className={`text-[10px] font-bold uppercase ${isLight ? 'text-rose-800' : 'text-rose-400'}`}>📉 PERIOD BANK OUTFLOW:</span>
                <span className={`text-xs font-black tabular-nums ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>
                  Rs. {periodBankOut.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'}`}>
                <span className={`text-[10px] font-bold uppercase ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>🏁 NET BANK CHANGE:</span>
                <span className={`text-xs font-black tabular-nums ${periodBankNet >= 0 ? (isLight ? 'text-blue-700' : 'text-blue-300') : (isLight ? 'text-rose-700' : 'text-rose-400')}`}>
                  Rs. {periodBankNet.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className={`border rounded-2xl overflow-hidden shadow-sm ${isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
              }`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-sans text-xs">
                  <thead>
                    <tr className={`border-b font-bold uppercase ${isLight ? 'bg-blue-100/70 border-slate-300 text-blue-950' : 'bg-[#091122] border-slate-800 text-blue-300'
                      }`}>
                      <th className="py-3 px-3">VOUCHER #</th>
                      <th className="py-3 px-3">PARTY NAME / ACCOUNT</th>
                      <th className="py-3 px-2 text-center">TYPE</th>
                      <th className="py-3 px-2 text-center">CHANNEL</th>
                      <th className="py-3 px-2 text-right text-emerald-600">INFLOW (+)</th>
                      <th className="py-3 px-2 text-right text-rose-600">OUTFLOW (-)</th>
                      <th className="py-3 px-3">BANK REF / IBFT DETAILS</th>
                      <th className="py-3 px-3">DESCRIPTION</th>
                      <th className="py-3 px-3">DATE & TIME</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                    {filteredBankVouchers.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="py-8 text-center text-slate-500 font-sans">
                          No bank or card transactions recorded for this period ({getDateDisplayLabel()}). Any bank transfer invoice or receipt will appear here automatically.
                        </td>
                      </tr>
                    ) : (
                      filteredBankVouchers.map((tx, idx) => {
                        const isEven = idx % 2 === 0;
                        const isInflow = tx.transactionType === 'CustomerReceipt' || tx.transactionType === 'OwnerInvestment';
                        const isOwnerInv = tx.transactionType === 'OwnerInvestment';
                        const isProfitOut = tx.transactionType === 'ProfitWithdrawal';
                        const isCapitalOut = tx.transactionType === 'CapitalWithdrawal';
                        const isOwnerDraw = tx.transactionType === 'OwnerDrawing' || isProfitOut || isCapitalOut;
                        return (
                          <tr key={tx.id || idx} className={`transition-colors ${isLight
                              ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                              : 'hover:bg-slate-900/60'
                            }`}>
                            <td className={`py-3 px-3 font-extrabold tabular-nums ${isLight ? 'text-blue-800' : 'text-blue-300'}`}>
                              {tx.voucherNo || `BNK-${idx + 1}`}
                            </td>
                            <td className={`py-3 px-3 font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {tx.partyName || 'Customer Online Payment'}
                            </td>
                            <td className="py-3 px-2 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border inline-block ${
                                isOwnerInv
                                  ? 'bg-purple-950 text-purple-300 border-purple-700'
                                  : isProfitOut
                                  ? 'bg-amber-950 text-amber-300 border-amber-700'
                                  : isCapitalOut
                                  ? 'bg-indigo-950 text-indigo-300 border-indigo-700'
                                  : isOwnerDraw
                                  ? 'bg-amber-950 text-amber-300 border-amber-700'
                                  : isInflow
                                  ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                                  : 'bg-rose-950 text-rose-300 border-rose-700'
                                }`}>
                                {isOwnerInv ? '👑 OWNER CAPITAL' : isProfitOut ? '💵 PROFIT PAYOUT' : isCapitalOut ? '🏦 CAPITAL RETURN' : isOwnerDraw ? '💸 OWNER DRAWING' : isInflow ? 'INFLOW' : 'OUTFLOW'}
                              </span>
                            </td>
                            <td className="py-3 px-2 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border inline-block ${isLight ? 'bg-blue-100 text-blue-800 border-blue-300' : 'bg-blue-950 text-blue-300 border-blue-700'
                                }`}>
                                {tx.paymentMethod || 'BankTransfer'}
                              </span>
                            </td>
                            <td className="py-3 px-2 text-right font-black text-emerald-600">
                              {isInflow ? `Rs. ${Number(tx.amount || 0).toFixed(2)}` : '-'}
                            </td>
                            <td className="py-3 px-2 text-right font-black text-rose-600">
                              {!isInflow ? `Rs. ${Number(tx.amount || 0).toFixed(2)}` : '-'}
                            </td>
                            <td className={`py-3 px-3 font-sans font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                              {tx.referenceNo || 'Direct Deposit'}
                            </td>
                            <td className={`py-3 px-3 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                              {tx.description || 'Online Bank Receipt'}
                            </td>
                            <td className={`py-3 px-3 text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                              {tx.createdAt ? new Date(tx.createdAt).toLocaleString() : 'Recent'}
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
        );
      })()}

      {/* TAB 6: ALL VOUCHERS REGISTRATION LOG */}
      {activeTab === 'vouchers' && (() => {
        const filteredVouchersList = vouchers.filter((tx) => {
          // 1. Date Filter
          if (voucherFilterDate) {
            const txDate = tx.transactionDate || tx.createdAt;
            const txDateStr = txDate ? new Date(txDate).toISOString().split('T')[0] : '';
            const localDateStr = txDate ? formatLocalDate(new Date(txDate)) : '';
            if (txDateStr !== voucherFilterDate && localDateStr !== voucherFilterDate) {
              return false;
            }
          }

          // 2. Type Filter
          const vNo = (tx.voucherNo || '').toUpperCase();
          const desc = (tx.description || '').toLowerCase();
          const party = (tx.partyName || '').toLowerCase();
          const ref = (tx.referenceNo || '').toLowerCase();
          const isRefund = vNo.startsWith('REFUND') || desc.includes('refund') || party.includes('refund') || desc.includes('sales return') || ref.includes('refund') || ref.includes('return inv');
          const isSalary = party.includes('salary') || desc.includes('salary') || ref.includes('slip-');

          if (voucherTypeFilter === 'refund') {
            if (!isRefund) return false;
          } else if (voucherTypeFilter === 'expense') {
            if (tx.transactionType !== 'Expense' || isRefund || isSalary) return false;
          } else if (voucherTypeFilter === 'salary') {
            if (!isSalary) return false;
          } else if (voucherTypeFilter === 'receipt') {
            if (tx.transactionType !== 'CustomerReceipt') return false;
          } else if (voucherTypeFilter === 'payment') {
            if (tx.transactionType !== 'SupplierPayment') return false;
          }

          // 3. Search Query
          if (voucherSearchQuery) {
            const q = voucherSearchQuery.toLowerCase();
            const matchV = vNo.toLowerCase().includes(q);
            const matchP = party.includes(q);
            const matchD = desc.includes(q);
            const matchR = ref.includes(q);
            if (!matchV && !matchP && !matchD && !matchR) return false;
          }

          return true;
        });

        return (
          <div className="space-y-4">
            {/* Filter Control Bar: Datewise, Type Filter & Search */}
            <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 font-sans text-xs ${
              isLight ? 'bg-white border-slate-300 shadow-xs' : 'bg-[#070c18] border-slate-800'
            }`}>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-blue-500" />
                  <label className="font-bold text-slate-500 uppercase">Filter Date:</label>
                  <input
                    type="date"
                    value={voucherFilterDate}
                    onChange={(e) => setVoucherFilterDate(e.target.value)}
                    className={`px-3 py-1.5 rounded-xl border font-bold focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>

                {/* Quick Date Presets */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setVoucherFilterDate(formatLocalDate(new Date()))}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                      voucherFilterDate === formatLocalDate(new Date())
                        ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                        : isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border-slate-700'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() - 1);
                      setVoucherFilterDate(formatLocalDate(d));
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                      voucherFilterDate === (() => { const d = new Date(); d.setDate(d.getDate() - 1); return formatLocalDate(d); })()
                        ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                        : isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border-slate-700'
                    }`}
                  >
                    Yesterday
                  </button>
                  {voucherFilterDate && (
                    <button
                      type="button"
                      onClick={() => setVoucherFilterDate('')}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer border border-rose-400"
                    >
                      All Dates
                    </button>
                  )}
                </div>

                {/* Type Filter */}
                <div className="flex items-center gap-1.5 ml-2">
                  <Filter className="w-4 h-4 text-purple-500" />
                  <select
                    value={voucherTypeFilter}
                    onChange={(e) => setVoucherTypeFilter(e.target.value)}
                    className={`px-3 py-1.5 rounded-xl border font-bold focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    <option value="all">All Transaction Types</option>
                    <option value="refund">↩️ Customer Sales Return Refunds</option>
                    <option value="expense">💸 Operational Expenses</option>
                    <option value="salary">💵 Staff Salary Payouts</option>
                    <option value="receipt">Customer Receipts</option>
                    <option value="payment">Supplier Payments</option>
                  </select>
                </div>
              </div>

              {/* Live Search Input */}
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={voucherSearchQuery}
                  onChange={(e) => setVoucherSearchQuery(e.target.value)}
                  placeholder="Search Voucher #, Party..."
                  className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-xs font-bold focus:outline-none ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>
            </div>

            {/* Voucher Data Table */}
            <div className={`border rounded-2xl overflow-hidden shadow-sm ${
              isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
            }`}>
          <table className="w-full text-left border-collapse font-sans text-xs">
            <thead>
              <tr className={`border-b font-bold uppercase ${isLight ? 'bg-slate-100/80 border-slate-300 text-slate-900' : 'bg-[#091122] border-slate-800 text-slate-300'
                }`}>
                <th className="py-3 px-3">VOUCHER #</th>
                <th className="py-3 px-3">TRANSACTION TYPE</th>
                <th className="py-3 px-3">PARTY NAME / ACCOUNT</th>
                <th className="py-3 px-2 text-right">AMOUNT (PKR)</th>
                <th className="py-3 px-3 text-center">PAYMENT METHOD</th>
                <th className="py-3 px-3">REF # / NOTES</th>
                <th className="py-3 px-3">DATE & TIME</th>
                <th className="py-3 px-3 text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
              {filteredVouchersList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 font-bold">
                    No vouchers found for selected date and filter criteria.
                  </td>
                </tr>
              ) : (
                filteredVouchersList.map((tx, idx) => {
                  const isEven = idx % 2 === 0;
                  const isCancelled = tx.referenceNo === 'CANCELLED' || (tx.description && tx.description.includes('[DELETED'));

                  const vNo = (tx.voucherNo || '').toUpperCase();
                  const desc = (tx.description || '').toLowerCase();
                  const party = (tx.partyName || '').toLowerCase();
                  const ref = (tx.referenceNo || '').toLowerCase();
                  const isRefund = vNo.startsWith('REFUND') || desc.includes('refund') || party.includes('refund') || desc.includes('sales return') || ref.includes('refund') || ref.includes('return inv');
                  const isSalary = party.includes('salary') || desc.includes('salary') || ref.includes('slip-');

                  return (
                    <tr key={tx.id} className={`transition-colors ${
                      isCancelled
                        ? isLight ? 'bg-rose-50/80 text-slate-400 font-sans' : 'bg-rose-950/30 text-slate-500 font-sans'
                        : isLight
                        ? isEven ? 'bg-white hover:bg-slate-50' : 'bg-[#f8fafc] hover:bg-slate-50'
                        : 'hover:bg-slate-900/60'
                    }`}>
                      <td className={`py-3 px-3 font-extrabold tabular-nums ${isCancelled ? 'line-through text-slate-400 opacity-60' : isLight ? 'text-blue-900' : 'text-blue-300'}`}>
                        {tx.voucherNo}
                      </td>
                      <td className="py-3 px-3">
                        {isCancelled ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-rose-600 text-white border border-rose-400 shadow-xs">
                            🔴 CANCELLED / DELETED
                          </span>
                        ) : isRefund ? (
                          <span className="px-2.5 py-0.5 rounded text-[10px] font-black bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/50 shadow-xs">
                            ↩️ Customer Sales Return
                          </span>
                        ) : isSalary ? (
                          <span className="px-2.5 py-0.5 rounded text-[10px] font-black bg-emerald-950 text-emerald-300 border border-emerald-700 shadow-xs">
                            💵 Staff Salary Payout
                          </span>
                        ) : (
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              tx.transactionType === 'CustomerReceipt'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                                : tx.transactionType === 'SupplierPayment'
                                ? 'bg-rose-950 text-rose-300 border border-rose-700'
                                : tx.transactionType === 'OwnerInvestment'
                                ? 'bg-purple-950 text-purple-300 border border-purple-700'
                                : tx.transactionType === 'ProfitWithdrawal'
                                ? 'bg-amber-950 text-amber-300 border border-amber-700'
                                : tx.transactionType === 'CapitalWithdrawal'
                                ? 'bg-indigo-950 text-indigo-300 border border-indigo-700'
                                : tx.transactionType === 'OwnerDrawing'
                                ? 'bg-amber-950 text-amber-300 border border-amber-700'
                                : 'bg-cyan-950 text-cyan-300 border border-cyan-700'
                            }`}>
                            {tx.transactionType === 'OwnerInvestment'
                              ? '👑 Owner Investment'
                              : tx.transactionType === 'ProfitWithdrawal'
                              ? '💵 Profit Payout'
                              : tx.transactionType === 'CapitalWithdrawal'
                              ? '🏦 Capital Return'
                              : tx.transactionType === 'OwnerDrawing'
                              ? '💸 Owner Drawing'
                              : tx.transactionType === 'Expense'
                              ? '💸 Operational Expense'
                              : tx.transactionType}
                          </span>
                        )}
                      </td>
                      <td className={`py-3 px-3 font-bold ${isCancelled ? 'line-through text-slate-400 opacity-70' : isLight ? 'text-slate-900' : 'text-white'}`}>
                        {tx.partyName || 'Counter Party'}
                      </td>
                      <td className={`py-3 px-2 text-right font-black text-sm ${isCancelled ? 'line-through text-rose-500 opacity-60' : isLight ? 'text-slate-900' : 'text-white'}`}>
                        {isCancelled ? 'Rs. 0.00 (Cancelled)' : `Rs. ${Number(tx.amount).toFixed(2)}`}
                      </td>
                      <td className="py-3 px-3 text-center font-bold">{tx.paymentMethod}</td>
                      <td className={`py-3 px-3 ${isCancelled ? 'italic text-slate-400' : isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                        {tx.description || tx.referenceNo || 'N/A'}
                      </td>
                      <td className={`py-3 px-3 text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        {new Date(tx.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {!isCancelled ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(tx)}
                              className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                                isLight
                                  ? 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                                  : 'bg-blue-950/80 border-blue-700 text-blue-300 hover:bg-blue-900'
                              }`}
                              title="Edit Voucher"
                            >
                              ✏️ <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteVoucher(tx)}
                              className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                                isLight
                                  ? 'bg-rose-50 border-rose-300 text-rose-900 hover:bg-rose-100'
                                  : 'bg-rose-950/80 border-rose-700 text-rose-300 hover:bg-rose-900'
                              }`}
                              title="Delete Voucher"
                            >
                              🗑️ <span>Delete</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                            Cancelled
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  })()}

      {/* Modal Dialog: Professional & Keyboard Friendly Post Financial Voucher */}
      {showVoucherModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className={`border rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 shadow-2xl text-xs font-sans transition-all max-h-[94vh] flex flex-col justify-between ${
            isLight ? 'bg-white border-blue-300 text-slate-900 shadow-slate-400' : 'bg-[#070c18] border-blue-500/60 text-white shadow-blue-950/50'
          }`}>
            {/* Header */}
            <div className={`flex items-center justify-between border-b pb-3 shrink-0 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl ${
                  voucherType === 'CustomerReceipt'
                    ? 'bg-emerald-500/20 text-emerald-500'
                    : voucherType === 'SupplierPayment'
                    ? 'bg-rose-500/20 text-rose-500'
                    : voucherType === 'OwnerInvestment' || voucherType === 'ProfitWithdrawal'
                    ? 'bg-amber-500/20 text-amber-500'
                    : 'bg-blue-500/20 text-blue-500'
                }`}>
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-black text-sm uppercase tracking-wide ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    POST FINANCIAL VOUCHER
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold flex items-center gap-1.5">
                    <span>⚡ Quick Ledger Posting</span>
                    <span>•</span>
                    <span className="font-mono font-normal">Esc to cancel • Enter to post</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowVoucherModal(false)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-base cursor-pointer transition-colors ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900' : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Close (Esc)"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePostVoucher} className="space-y-4 overflow-y-auto pr-1">
              {/* 1. Transaction Type Selector Tabs */}
              <div>
                <label className={`block font-extrabold uppercase text-[10px] mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  1. TRANSACTION TYPE *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {/* Customer Receipt */}
                  <button
                    type="button"
                    onClick={() => {
                      setVoucherType('CustomerReceipt');
                      setVoucherPartyType('Customer');
                      const dueCust = customerAging.find(c => c.accountNo !== 1 && Number(c.netOutstanding || c.currentBalance || 0) > 0) || customerAging[0];
                      if (dueCust) {
                        setVoucherPartyId(dueCust.id);
                        setVoucherPartyName(dueCust.name);
                        setVoucherPartySearchQuery(dueCust.name);
                        const due = Number(dueCust.netOutstanding !== undefined ? dueCust.netOutstanding : dueCust.currentBalance || 0);
                        if (due > 0) setVoucherAmount(String(due));
                      }
                      setShowVoucherPartyDropdown(false);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                      voucherType === 'CustomerReceipt'
                        ? isLight
                          ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400 text-emerald-950 font-black shadow-xs'
                          : 'bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-500/50 text-emerald-200 font-black shadow-lg'
                        : isLight
                          ? 'bg-slate-50 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 text-slate-700'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[11px]">💳 Customer Receipt</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">+ Inflow</span>
                    </div>
                    <span className="text-[9.5px] opacity-75 font-normal">Customer cash/bank payment</span>
                  </button>

                  {/* Supplier Payment */}
                  <button
                    type="button"
                    onClick={() => {
                      setVoucherType('SupplierPayment');
                      setVoucherPartyType('Vendor');
                      const dueSupp = supplierAging.find(s => Number(s.netPayable || 0) > 0) || supplierAging[0];
                      if (dueSupp) {
                        setVoucherPartyId(dueSupp.id);
                        setVoucherPartyName(dueSupp.name);
                        setVoucherPartySearchQuery(dueSupp.name);
                        const due = Number(dueSupp.netPayable || 0);
                        if (due > 0) setVoucherAmount(String(due));
                      }
                      setShowVoucherPartyDropdown(false);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                      voucherType === 'SupplierPayment'
                        ? isLight
                          ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-400 text-rose-950 font-black shadow-xs'
                          : 'bg-rose-950/60 border-rose-500 ring-2 ring-rose-500/50 text-rose-200 font-black shadow-lg'
                        : isLight
                          ? 'bg-slate-50 border-slate-200 hover:border-rose-300 hover:bg-rose-50/40 text-slate-700'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[11px]">🚚 Supplier Payment</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-rose-500/20 text-rose-600 dark:text-rose-400">- Outflow</span>
                    </div>
                    <span className="text-[9.5px] opacity-75 font-normal">Vendor bill clearing</span>
                  </button>



                  {/* Owner Capital */}
                  <button
                    type="button"
                    onClick={() => {
                      setVoucherType('OwnerInvestment');
                      setVoucherPartyType('Owner');
                      setVoucherPartyId('');
                      setVoucherPartyName('Store Owner');
                      setVoucherPartySearchQuery('Store Owner');
                      setVoucherAmount('');
                      setShowVoucherPartyDropdown(false);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                      voucherType === 'OwnerInvestment'
                        ? isLight
                          ? 'bg-purple-50 border-purple-500 ring-2 ring-purple-400 text-purple-950 font-black shadow-xs'
                          : 'bg-purple-950/60 border-purple-500 ring-2 ring-purple-500/50 text-purple-200 font-black shadow-lg'
                        : isLight
                          ? 'bg-slate-50 border-slate-200 hover:border-purple-300 hover:bg-purple-50/40 text-slate-700'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[11px]">👑 Owner Capital</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-purple-500/20 text-purple-600 dark:text-purple-400">+ Inflow</span>
                    </div>
                    <span className="text-[9.5px] opacity-75 font-normal">Inject cash into business</span>
                  </button>

                  {/* Take Store Profit */}
                  <button
                    type="button"
                    onClick={() => {
                      setVoucherType('ProfitWithdrawal');
                      setVoucherPartyType('Owner');
                      setVoucherPartyId('');
                      setVoucherPartyName('Store Owner');
                      setVoucherPartySearchQuery('Store Owner');
                      setVoucherAmount('');
                      setShowVoucherPartyDropdown(false);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                      voucherType === 'ProfitWithdrawal'
                        ? isLight
                          ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-400 text-amber-950 font-black shadow-xs'
                          : 'bg-amber-950/60 border-amber-500 ring-2 ring-amber-500/50 text-amber-200 font-black shadow-lg'
                        : isLight
                          ? 'bg-slate-50 border-slate-200 hover:border-amber-300 hover:bg-amber-50/40 text-slate-700'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[11px]">💵 Take Profit</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-amber-500/20 text-amber-600 dark:text-amber-400">Profit Out</span>
                    </div>
                    <span className="text-[9.5px] opacity-75 font-normal">Withdraw store profit</span>
                  </button>

                  {/* Capital Withdrawal */}
                  <button
                    type="button"
                    onClick={() => {
                      setVoucherType('CapitalWithdrawal');
                      setVoucherPartyType('Owner');
                      setVoucherPartyId('');
                      setVoucherPartyName('Store Owner');
                      setVoucherPartySearchQuery('Store Owner');
                      setVoucherAmount('');
                      setShowVoucherPartyDropdown(false);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                      voucherType === 'CapitalWithdrawal'
                        ? isLight
                          ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-400 text-rose-950 font-black shadow-xs'
                          : 'bg-rose-950/60 border-rose-500 ring-2 ring-rose-500/50 text-rose-200 font-black shadow-lg'
                        : isLight
                          ? 'bg-slate-50 border-slate-200 hover:border-rose-300 hover:bg-rose-50/40 text-slate-700'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[11px]">🏦 Capital Draw</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-rose-500/20 text-rose-600 dark:text-rose-400">- Capital</span>
                    </div>
                    <span className="text-[9.5px] opacity-75 font-normal">Reduce shop equity</span>
                  </button>
                </div>
              </div>

              {/* Profit Withdrawal Info Card */}
              {voucherType === 'ProfitWithdrawal' && (
                <div className={`p-3 rounded-xl border text-[11px] font-sans space-y-2 ${
                  isLight ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-amber-950/50 border-amber-600/80 text-amber-200'
                }`}>
                  <div className="flex items-center justify-between font-bold">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="font-black uppercase tracking-wide">Owner Profit Hub</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowVoucherModal(false);
                        navigateToHROwnerProfit(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] cursor-pointer"
                    >
                      👑 Open HR Profit Dashboard →
                    </button>
                  </div>
                </div>
              )}

              {/* 2. Account / Party Selection (Searchable Multi-Token Combobox) */}
              {(voucherPartyType === 'Customer' || voucherPartyType === 'Vendor') && (
                <div className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label className={`block font-extrabold uppercase text-[10px] ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                      2. SELECT {voucherPartyType === 'Customer' ? 'CUSTOMER ACCOUNT' : 'SUPPLIER / VENDOR'} *
                    </label>
                    {selectedPartyDue > 0 && (
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        voucherPartyType === 'Customer'
                          ? isLight ? 'bg-amber-100 text-amber-900' : 'bg-amber-950 text-amber-300'
                          : isLight ? 'bg-rose-100 text-rose-900' : 'bg-rose-950 text-rose-300'
                      }`}>
                        Current Due: Rs. {selectedPartyDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      ref={voucherPartyInputRef}
                      type="text"
                      value={voucherPartySearchQuery}
                      onChange={(e) => {
                        setVoucherPartySearchQuery(e.target.value);
                        setShowVoucherPartyDropdown(true);
                        setVoucherPartyHighlightedIndex(0);
                      }}
                      onFocus={() => setShowVoucherPartyDropdown(true)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setShowVoucherPartyDropdown(true);
                          setVoucherPartyHighlightedIndex((prev) => Math.min(prev + 1, filteredVoucherParties.length - 1));
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setShowVoucherPartyDropdown(true);
                          setVoucherPartyHighlightedIndex((prev) => Math.max(prev - 1, 0));
                        } else if (e.key === 'Enter') {
                          if (showVoucherPartyDropdown && filteredVoucherParties[voucherPartyHighlightedIndex]) {
                            e.preventDefault();
                            const p = filteredVoucherParties[voucherPartyHighlightedIndex];
                            setVoucherPartyId(p.id);
                            setVoucherPartyName(p.name);
                            setVoucherPartySearchQuery(p.name);
                            const due = voucherPartyType === 'Customer'
                              ? Number(p.currentBalance !== undefined ? p.currentBalance : p.netOutstanding || 0)
                              : Number(p.netPayable !== undefined ? p.netPayable : p.currentBalance || 0);
                            if (due > 0) setVoucherAmount(String(due));
                            setShowVoucherPartyDropdown(false);
                            voucherAmountInputRef.current?.focus();
                            voucherAmountInputRef.current?.select();
                          }
                        } else if (e.key === 'Escape') {
                          setShowVoucherPartyDropdown(false);
                        }
                      }}
                      placeholder={voucherPartyType === 'Customer' ? 'Type customer name, phone, or account #...' : 'Type supplier name or vendor #...'}
                      className={`w-full pl-9 pr-8 py-2.5 rounded-xl border font-bold text-xs focus:outline-none ${
                        isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-blue-500' : 'bg-slate-950 border-slate-700 text-white focus:border-blue-500'
                      }`}
                      required
                    />
                    <div className="absolute left-3 top-3 text-slate-400 pointer-events-none">
                      <Search className="w-4 h-4" />
                    </div>
                    {voucherPartySearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setVoucherPartySearchQuery('');
                          setVoucherPartyId('');
                          setVoucherPartyName('');
                          setShowVoucherPartyDropdown(true);
                          voucherPartyInputRef.current?.focus();
                        }}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-white p-0.5 rounded cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Party Search Dropdown */}
                  {showVoucherPartyDropdown && (
                    <div
                      ref={voucherPartyDropdownRef}
                      className={`absolute z-50 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-xl border shadow-2xl backdrop-blur-md font-sans text-xs ${
                        isLight ? 'bg-white/98 border-blue-300 text-slate-900' : 'bg-[#0b1222]/98 border-blue-900/80 text-white'
                      }`}
                    >
                      <div className={`px-3 py-1.5 border-b font-extrabold text-[10px] flex items-center justify-between uppercase tracking-wider ${
                        isLight ? 'bg-blue-50 border-blue-200 text-blue-900' : 'bg-blue-950/40 border-blue-900/40 text-blue-400'
                      }`}>
                        <span>MATCHING {voucherPartyType === 'Customer' ? 'CUSTOMERS' : 'SUPPLIERS'} ({filteredVoucherParties.length})</span>
                        <span className="opacity-75 font-normal">↑↓ to browse • Enter to select</span>
                      </div>

                      <div className="py-1">
                        {filteredVoucherParties.length > 0 ? (
                          filteredVoucherParties.map((p, idx) => {
                            const isHighlighted = idx === voucherPartyHighlightedIndex;
                            const isSelected = p.id === voucherPartyId;
                            const due = voucherPartyType === 'Customer'
                              ? Number(p.currentBalance !== undefined ? p.currentBalance : p.netOutstanding || 0)
                              : Number(p.netPayable !== undefined ? p.netPayable : p.currentBalance || 0);
                            const tokens = (voucherPartySearchQuery || '').trim().split(/\s+/).filter(Boolean);

                            return (
                              <div
                                key={p.id}
                                ref={(el) => (voucherPartyItemRefs.current[idx] = el)}
                                onClick={() => {
                                  setVoucherPartyId(p.id);
                                  setVoucherPartyName(p.name);
                                  setVoucherPartySearchQuery(p.name);
                                  if (due > 0) setVoucherAmount(String(due));
                                  setShowVoucherPartyDropdown(false);
                                  voucherAmountInputRef.current?.focus();
                                  voucherAmountInputRef.current?.select();
                                }}
                                className={`px-3 py-2 cursor-pointer flex items-center justify-between transition-colors ${
                                  isHighlighted
                                    ? isLight ? 'bg-blue-100 text-blue-950 font-bold' : 'bg-blue-950/80 text-blue-200 font-bold'
                                    : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-slate-800/60 text-slate-200'
                                } ${isSelected ? 'font-black' : ''}`}
                              >
                                <div>
                                  <div className="flex items-center gap-1.5 font-bold">
                                    <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                      #{voucherPartyType === 'Customer' ? p.accountNo || p.customerNo || p.id.slice(-4) : p.vendorNo || p.id.slice(-4)}
                                    </span>
                                    <span>{renderHighlightedText(p.name, tokens)}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 font-normal pl-7">
                                    {p.phone && <span>📞 {p.phone} </span>}
                                    {p.area && <span>• {p.area}</span>}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className={`font-mono font-black text-xs ${
                                    due > 0
                                      ? voucherPartyType === 'Customer' ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                  }`}>
                                    Rs. {due.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                  </div>
                                  <div className="text-[9px] uppercase font-bold text-slate-400">
                                    {due > 0 ? (voucherPartyType === 'Customer' ? 'Due Credit' : 'Payable') : 'Clear'}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="px-3 py-3 text-center text-slate-500 italic">
                            No matching {voucherPartyType.toLowerCase()}s found.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Owner Input if Owner Type */}
              {voucherPartyType === 'Owner' && (
                <div>
                  <label className={`block font-extrabold uppercase text-[10px] mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    2. OWNER / PARTNER NAME *
                  </label>
                  <input
                    type="text"
                    value={voucherPartyName}
                    onChange={(e) => setVoucherPartyName(e.target.value)}
                    placeholder="e.g. Store Owner / Managing Partner"
                    className={`w-full px-3 py-2.5 rounded-xl border font-bold text-xs focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-blue-500' : 'bg-slate-950 border-slate-700 text-white focus:border-blue-500'
                    }`}
                    required
                  />
                </div>
              )}

              {/* 3. Voucher Amount & Quick Presets */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className={`block font-extrabold uppercase text-[10px] ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    3. VOUCHER AMOUNT (PKR) *
                  </label>
                  {selectedPartyDue > 0 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setVoucherAmount(String(selectedPartyDue))}
                        className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer transition-colors ${
                          isLight ? 'bg-blue-100 hover:bg-blue-200 text-blue-900' : 'bg-blue-950/80 hover:bg-blue-900 text-blue-300 border border-blue-800'
                        }`}
                      >
                        ⚡ Full (Rs. {selectedPartyDue.toLocaleString()})
                      </button>
                      <button
                        type="button"
                        onClick={() => setVoucherAmount(String(Math.round(selectedPartyDue / 2)))}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                          isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        }`}
                      >
                        50%
                      </button>
                    </div>
                  )}
                </div>

                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-xs font-black text-slate-400 pointer-events-none">
                    Rs.
                  </span>
                  <input
                    ref={voucherAmountInputRef}
                    type="number"
                    step="0.01"
                    min="1"
                    value={voucherAmount}
                    onChange={(e) => setVoucherAmount(e.target.value)}
                    placeholder="0.00"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border font-mono font-black text-base focus:outline-none transition-colors ${
                      (voucherType === 'SupplierPayment' || voucherType === 'Expense' || voucherType === 'OwnerDrawing' || voucherType === 'ProfitWithdrawal' || voucherType === 'CapitalWithdrawal') &&
                      parseFloat(voucherAmount) > Number(voucherPaymentMethod === 'Cash' ? summary.cashInHand || 0 : summary.bankBalance !== undefined ? summary.bankBalance : summary.totalBankReceived || 0)
                        ? 'border-rose-500 bg-rose-50 text-rose-900'
                        : isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-blue-500' : 'bg-slate-950 border-slate-700 text-white focus:border-blue-500'
                    }`}
                    required
                  />
                </div>

                {/* Overdraft Warning Banner */}
                {(voucherType === 'SupplierPayment' || voucherType === 'Expense' || voucherType === 'OwnerDrawing' || voucherType === 'ProfitWithdrawal' || voucherType === 'CapitalWithdrawal') &&
                  parseFloat(voucherAmount) > Number(voucherPaymentMethod === 'Cash' ? summary.cashInHand || 0 : summary.bankBalance !== undefined ? summary.bankBalance : summary.totalBankReceived || 0) && (
                    <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-400 text-[11px] font-bold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        Insufficient funds! Available {voucherPaymentMethod === 'Cash' ? 'Cash in Hand' : 'Bank Balance'} is Rs. {Number(voucherPaymentMethod === 'Cash' ? summary.cashInHand || 0 : summary.bankBalance !== undefined ? summary.bankBalance : summary.totalBankReceived || 0).toLocaleString()}.
                      </span>
                    </div>
                )}

                {/* Real-time Balance Calculation Strip */}
                {selectedPartyDue > 0 && parseFloat(voucherAmount) > 0 && (
                  <div className={`p-2 rounded-xl border text-[11px] flex items-center justify-between font-mono ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-900/60 border-slate-800 text-slate-300'
                  }`}>
                    <span>Initial Due: Rs. {selectedPartyDue.toLocaleString()}</span>
                    <span>→</span>
                    <span>Voucher: Rs. {Number(voucherAmount).toLocaleString()}</span>
                    <span>→</span>
                    <span className={`font-black ${
                      (selectedPartyDue - parseFloat(voucherAmount)) <= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}>
                      New Bal: Rs. {Math.max(0, selectedPartyDue - parseFloat(voucherAmount)).toLocaleString()} {(selectedPartyDue - parseFloat(voucherAmount)) <= 0 ? '✓ (CLEAR)' : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* 4. Payment Method Selector */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={`block font-extrabold uppercase text-[10px] ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    4. PAYMENT METHOD & LIQUIDITY *
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setVoucherPaymentMethod('Cash')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      voucherPaymentMethod === 'Cash'
                        ? isLight
                          ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400 text-emerald-950 font-black shadow-xs'
                          : 'bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-500/50 text-emerald-200 font-black shadow-lg'
                        : isLight
                          ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                          : 'bg-slate-900/60 border-slate-800 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-extrabold text-[11px]">💵 Cash Register</div>
                    <div className="text-[10px] opacity-75 font-mono">
                      Rs. {Number(summary.cashInHand || 0).toLocaleString()}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVoucherPaymentMethod('BankTransfer')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      voucherPaymentMethod === 'BankTransfer'
                        ? isLight
                          ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-400 text-blue-950 font-black shadow-xs'
                          : 'bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/50 text-blue-200 font-black shadow-lg'
                        : isLight
                          ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                          : 'bg-slate-900/60 border-slate-800 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-extrabold text-[11px]">🏦 Online Bank / IBFT</div>
                    <div className="text-[10px] opacity-75 font-mono">
                      Rs. {Number(summary.bankBalance !== undefined ? summary.bankBalance : summary.totalBankReceived || 0).toLocaleString()}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVoucherPaymentMethod('Cheque')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      voucherPaymentMethod === 'Cheque'
                        ? isLight
                          ? 'bg-purple-50 border-purple-500 ring-2 ring-purple-400 text-purple-950 font-black shadow-xs'
                          : 'bg-purple-950/60 border-purple-500 ring-2 ring-purple-500/50 text-purple-200 font-black shadow-lg'
                        : isLight
                          ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                          : 'bg-slate-900/60 border-slate-800 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-extrabold text-[11px]">📝 Bank Cheque</div>
                    <div className="text-[10px] opacity-75 font-mono">Clearing / Deposit</div>
                  </button>
                </div>
              </div>

              {(voucherPaymentMethod === 'BankTransfer' || voucherPaymentMethod === 'Cheque') && linkedBanks.length > 0 && (
                <div>
                  <label className={`block font-bold mb-1 text-[11px] ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Linked Bank / Wallet Account
                  </label>
                  <select
                    value={voucherReference}
                    onChange={(e) => setVoucherReference(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-slate-200'
                    }`}
                  >
                    <option value="">-- Select Linked Bank Account --</option>
                    {linkedBanks.map((b) => (
                      <option key={b.id} value={`${b.bankName} (${b.accountNumber})`}>
                        {b.bankName} — {b.accountTitle} ({b.accountNumber})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* 5. Reference & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 text-[11px] ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Reference / Cheque # (Optional)
                  </label>
                  <input
                    type="text"
                    value={voucherReference}
                    onChange={(e) => setVoucherReference(e.target.value)}
                    placeholder="e.g. IBFT-9921 / CHQ-10293"
                    className={`w-full px-3 py-2 rounded-xl border font-mono text-xs focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-blue-500' : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-blue-500'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 text-[11px] ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Description / Notes
                  </label>
                  <input
                    type="text"
                    value={voucherDescription}
                    onChange={(e) => setVoucherDescription(e.target.value)}
                    placeholder="e.g. Partial clearing of monthly ledger"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-blue-500' : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-blue-500'
                    }`}
                  />
                </div>
              </div>

              {/* Footer Actions */}
              <div className={`pt-3 border-t flex items-center justify-between gap-3 shrink-0 ${
                isLight ? 'border-slate-200' : 'border-slate-800'
              }`}>
                <div className="text-[10px] text-slate-500 font-bold hidden sm:block">
                  💡 Press <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">Ctrl+Enter</kbd> to Post
                </div>
                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => setShowVoucherModal(false)}
                    className={`px-4 py-2 rounded-xl font-bold cursor-pointer transition-colors ${
                      isLight ? 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                    }`}
                  >
                    Cancel (Esc)
                  </button>
                  <button
                    type="submit"
                    disabled={
                      (voucherType === 'SupplierPayment' || voucherType === 'Expense') &&
                      parseFloat(voucherAmount) > Number(voucherPaymentMethod === 'Cash' ? summary.cashInHand || 0 : summary.bankBalance !== undefined ? summary.bankBalance : summary.totalBankReceived || 0)
                    }
                    className={`px-6 py-2.5 rounded-xl font-black text-xs shadow-lg transition-all flex items-center gap-2 cursor-pointer ${
                      (voucherType === 'SupplierPayment' || voucherType === 'Expense') &&
                      parseFloat(voucherAmount) > Number(voucherPaymentMethod === 'Cash' ? summary.cashInHand || 0 : summary.bankBalance !== undefined ? summary.bankBalance : summary.totalBankReceived || 0)
                        ? 'bg-slate-400 text-slate-200 cursor-not-allowed'
                        : voucherType === 'CustomerReceipt'
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-500/20'
                        : voucherType === 'SupplierPayment'
                        ? 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white shadow-rose-500/20'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-500/20'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 text-white" />
                    <span>POST VOUCHER</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Daily Shop Expense (Lunch, Tea, Office, Freight, etc.) */}
      {showExpenseModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-amber-300 text-slate-900 shadow-slate-400' : 'bg-[#070c18] border-amber-500/80 text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${
              isLight ? 'border-amber-200' : 'border-amber-900/50'
            }`}>
              <div className="flex items-center gap-2">
                <DollarSign className={`w-5 h-5 ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
                <h3 className={`font-black text-sm uppercase ${isLight ? 'text-amber-950' : 'text-amber-300'}`}>
                  RECORD DAILY SHOP EXPENSE
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className={`font-bold text-lg cursor-pointer ${isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
              >
                ✕
              </button>
            </div>

            {/* Quick Expense Category Presets */}
            <div className="space-y-1.5">
              <label className={`block font-extrabold uppercase text-[10px] ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                1. QUICK EXPENSE PRESETS
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10.5px]">
                <button
                  type="button"
                  onClick={() => { setExpenseCategory('Staff Lunch & Refreshments'); setExpenseTitle('Staff Lunch'); setShowCategorySuggestions(false); }}
                  className={`p-2 rounded-xl border font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    expenseCategory === 'Staff Lunch & Refreshments'
                      ? isLight ? 'bg-amber-100 border-amber-500 text-amber-950 font-black' : 'bg-amber-950 border-amber-500 text-amber-300 font-black'
                      : isLight ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <span>🍱 Lunch</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setExpenseCategory('Tea & Pantry Expenses'); setExpenseTitle('Tea & Refreshments'); setShowCategorySuggestions(false); }}
                  className={`p-2 rounded-xl border font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    expenseCategory === 'Tea & Pantry Expenses'
                      ? isLight ? 'bg-amber-100 border-amber-500 text-amber-950 font-black' : 'bg-amber-950 border-amber-500 text-amber-300 font-black'
                      : isLight ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <span>☕ Tea</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setExpenseCategory('Office Supplies & Stationery'); setExpenseTitle('Office Supplies'); setShowCategorySuggestions(false); }}
                  className={`p-2 rounded-xl border font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    expenseCategory === 'Office Supplies & Stationery'
                      ? isLight ? 'bg-amber-100 border-amber-500 text-amber-950 font-black' : 'bg-amber-950 border-amber-500 text-amber-300 font-black'
                      : isLight ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <span>🏢 Office</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setExpenseCategory('Freight & Transport Charges'); setExpenseTitle('Bilty / Transport Charges'); setShowCategorySuggestions(false); }}
                  className={`p-2 rounded-xl border font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    expenseCategory === 'Freight & Transport Charges'
                      ? isLight ? 'bg-amber-100 border-amber-500 text-amber-950 font-black' : 'bg-amber-950 border-amber-500 text-amber-300 font-black'
                      : isLight ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <span>🚚 Freight</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setExpenseCategory('Marketing & Advertising Expenses'); setExpenseTitle('Marketing / Promotion'); setShowCategorySuggestions(false); }}
                  className={`p-2 rounded-xl border font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    expenseCategory === 'Marketing & Advertising Expenses'
                      ? isLight ? 'bg-amber-100 border-amber-500 text-amber-950 font-black' : 'bg-amber-950 border-amber-500 text-amber-300 font-black'
                      : isLight ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <span>📢 Marketing</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setExpenseCategory('Electricity & Utility Bills'); setExpenseTitle('Utility Bills'); setShowCategorySuggestions(false); }}
                  className={`p-2 rounded-xl border font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    expenseCategory === 'Electricity & Utility Bills'
                      ? isLight ? 'bg-amber-100 border-amber-500 text-amber-950 font-black' : 'bg-amber-950 border-amber-500 text-amber-300 font-black'
                      : isLight ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <span>💡 Utilities</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmitDailyExpense} className="space-y-3">
              {/* Searchable / Auto-suggest Expense Category / Head Combobox */}
              <div className="relative">
                <div className="flex items-center justify-between mb-1">
                  <label className={`block font-bold text-xs ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                    Expense Head / Category * <span className="text-[10px] font-normal opacity-70">(Type to search or write custom)</span>
                  </label>
                  <span className={`text-[10px] font-bold ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                    💡 Auto-saves new heads
                  </span>
                </div>

                <div className="relative">
                  <input
                    ref={categoryInputRef}
                    type="text"
                    value={expenseCategory}
                    onChange={(e) => {
                      setExpenseCategory(e.target.value);
                      setShowCategorySuggestions(true);
                      setCategoryHighlightedIndex(0);
                    }}
                    onFocus={() => setShowCategorySuggestions(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setShowCategorySuggestions(true);
                        setCategoryHighlightedIndex((prev) => Math.min(prev + 1, filteredExpenseHeads.length - 1));
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setShowCategorySuggestions(true);
                        setCategoryHighlightedIndex((prev) => Math.max(prev - 1, 0));
                      } else if (e.key === 'Enter') {
                        if (showCategorySuggestions && filteredExpenseHeads[categoryHighlightedIndex]) {
                          e.preventDefault();
                          setExpenseCategory(filteredExpenseHeads[categoryHighlightedIndex]);
                          setShowCategorySuggestions(false);
                        }
                      } else if (e.key === 'Escape') {
                        setShowCategorySuggestions(false);
                      }
                    }}
                    placeholder="e.g. Marketing Expense, Generator Fuel, Tea, Lunch..."
                    className={`w-full pl-9 pr-16 py-2 rounded-xl border font-bold text-sm ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-amber-500' : 'bg-slate-950 border-slate-700 text-white focus:border-amber-500'
                    }`}
                    required
                  />
                  <div className="absolute left-3 top-2.5 text-slate-400 pointer-events-none">
                    <Search className="w-4 h-4" />
                  </div>
                  <div className="absolute right-2.5 top-2 flex items-center gap-1">
                    {expenseCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          setExpenseCategory('');
                          setShowCategorySuggestions(true);
                          categoryInputRef.current?.focus();
                        }}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-0.5 rounded cursor-pointer"
                        title="Clear"
                      >
                        ✕
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowCategorySuggestions((prev) => !prev)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-0.5 rounded cursor-pointer"
                      title="Toggle suggestion list"
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform ${showCategorySuggestions ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Auto-suggest Suggestions Dropdown */}
                {showCategorySuggestions && (
                  <div
                    ref={categoryDropdownRef}
                    className={`absolute z-50 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-xl border shadow-2xl backdrop-blur-md font-sans text-xs ${
                      isLight ? 'bg-white/98 border-amber-300 text-slate-900' : 'bg-[#0b1222]/98 border-amber-900/80 text-white'
                    }`}
                  >
                    <div className={`px-3 py-1.5 border-b font-extrabold text-[10px] flex items-center justify-between uppercase tracking-wider ${
                      isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-950/40 border-amber-900/40 text-amber-400'
                    }`}>
                      <span>SAVED EXPENSE HEADS ({filteredExpenseHeads.length})</span>
                      <span className="opacity-75 font-normal">↑↓ to navigate • Enter to select</span>
                    </div>

                    <div className="py-1">
                      {filteredExpenseHeads.length > 0 ? (
                        filteredExpenseHeads.map((head, idx) => {
                          const isHighlighted = idx === categoryHighlightedIndex;
                          const isSelected = head.toLowerCase() === (expenseCategory || '').toLowerCase().trim();
                          const tokens = (expenseCategory || '').trim().split(/\s+/).filter(Boolean);
                          return (
                            <div
                              key={head}
                              ref={(el) => (categoryItemRefs.current[idx] = el)}
                              onClick={() => {
                                setExpenseCategory(head);
                                setShowCategorySuggestions(false);
                              }}
                              className={`px-3 py-2 cursor-pointer flex items-center justify-between transition-colors ${
                                isHighlighted
                                  ? isLight ? 'bg-amber-100 text-amber-950 font-black' : 'bg-amber-950/80 text-amber-200 font-black'
                                  : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-slate-800/60 text-slate-200'
                              } ${isSelected ? 'font-black' : ''}`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-amber-500">🏷️</span>
                                <span>{renderHighlightedText(head, tokens)}</span>
                              </div>
                              {isSelected && (
                                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                                  isLight ? 'bg-amber-200 text-amber-900' : 'bg-amber-900/80 text-amber-300'
                                }`}>
                                  SELECTED
                                </span>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="px-3 py-2.5 text-center text-slate-500 italic">
                          No matching saved expense heads found.
                        </div>
                      )}

                      {/* Prompt to save new custom head if user typed something not in saved list */}
                      {expenseCategory && !savedExpenseHeads.some((h) => h.toLowerCase() === expenseCategory.toLowerCase().trim()) && (
                        <div
                          onClick={() => setShowCategorySuggestions(false)}
                          className={`px-3 py-2 border-t cursor-pointer flex items-center justify-between font-bold text-xs ${
                            isLight ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100' : 'bg-emerald-950/40 text-emerald-300 border-emerald-900/50 hover:bg-emerald-900/60'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span>✨</span>
                            <span>Add new head: <strong>"{expenseCategory.trim()}"</strong></span>
                          </div>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600 text-white font-black">
                            Will Save
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Expense Title / Description *</label>
                <input
                  type="text"
                  value={expenseTitle}
                  onChange={(e) => setExpenseTitle(e.target.value)}
                  placeholder="e.g. Staff Lunch for 4 Employees / Biryani"
                  className={`w-full px-3 py-2 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Expense Amount (PKR) *</label>
                  <input
                    type="number"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    placeholder="1200"
                    className={`w-full px-3 py-2 rounded-xl border font-black text-rose-600 dark:text-rose-400 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Payment Method *</label>
                  <select
                    value={expensePaymentMethod}
                    onChange={(e) => setExpensePaymentMethod(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    <option value="Cash">💵 Cash (Till: Rs. {Number(summary.cashInHand || 0).toLocaleString()})</option>
                    <option value="BankTransfer">🏦 Bank / IBFT (Liquidity: Rs. {Number(summary.bankBalance || 0).toLocaleString()})</option>
                  </select>
                </div>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Notes / Remarks</label>
                <input
                  type="text"
                  value={expenseNotes}
                  onChange={(e) => setExpenseNotes(e.target.value)}
                  placeholder="e.g. Cash paid for staff lunch"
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
                  onClick={() => setShowExpenseModal(false)}
                  className={`px-4 py-2 rounded-xl font-bold cursor-pointer border ${
                    isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-black text-xs shadow-lg shadow-amber-600/30 flex items-center gap-2 cursor-pointer border border-amber-400/40"
                >
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>POST EXPENSE VOUCHER</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record & Pay Monthly Shop Rent */}
      {showShopRentModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-rose-300 text-slate-900 shadow-slate-400' : 'bg-[#070c18] border-rose-500/80 text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${
              isLight ? 'border-rose-200' : 'border-rose-900/50'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-500/20 text-rose-500 border border-rose-500/40">
                  <Building2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                </div>
                <div>
                  <h3 className={`font-black text-sm uppercase ${isLight ? 'text-rose-950' : 'text-rose-300'}`}>
                    RECORD & PAY MONTHLY SHOP RENT
                  </h3>
                  <p className={`text-[10.5px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    Posts voucher to accounts & automatically subtracts from Daily / Monthly Profit
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShopRentModal(false)}
                className={`font-bold text-lg cursor-pointer ${isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitShopRent} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                    Rent For Month & Year *
                  </label>
                  <input
                    type="text"
                    value={rentMonth}
                    onChange={(e) => setRentMonth(e.target.value)}
                    placeholder="e.g. September 2026"
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-rose-500' : 'bg-slate-950 border-slate-700 text-white focus:border-rose-500'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                    Landlord / Property Owner *
                  </label>
                  <input
                    type="text"
                    value={rentLandlord}
                    onChange={(e) => setRentLandlord(e.target.value)}
                    placeholder="e.g. Haji Abdul Qayyum (Landlord)"
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-rose-500' : 'bg-slate-950 border-slate-700 text-white focus:border-rose-500'
                    }`}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                    Shop / Unit / Branch *
                  </label>
                  <input
                    type="text"
                    value={rentShopNo}
                    onChange={(e) => setRentShopNo(e.target.value)}
                    placeholder="e.g. Shop 24, Abdul Medicine Market"
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-rose-500' : 'bg-slate-950 border-slate-700 text-white focus:border-rose-500'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                    Rent Amount (PKR) *
                  </label>
                  <input
                    type="number"
                    value={rentAmount}
                    onChange={(e) => setRentAmount(e.target.value)}
                    placeholder="e.g. 50000"
                    className={`w-full px-3 py-2 rounded-xl border font-black text-rose-600 dark:text-rose-400 text-sm ${
                      isLight ? 'bg-slate-50 border-slate-300 focus:bg-white focus:border-rose-500' : 'bg-slate-950 border-slate-700 focus:border-rose-500'
                    }`}
                    required
                    min="1"
                    step="any"
                  />
                </div>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                  Payment Channel / Account *
                </label>
                <select
                  value={rentPaymentMethod}
                  onChange={(e) => setRentPaymentMethod(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-rose-500' : 'bg-slate-950 border-slate-700 text-white focus:border-rose-500'
                  }`}
                >
                  <option value="Cash">💵 Cash in Hand (Register: Rs. {Number(summary.cashInHand || 0).toLocaleString()})</option>
                  <option value="BankTransfer">🏦 Bank / IBFT (Available: Rs. {Number(summary.bankBalance || 0).toLocaleString()})</option>
                </select>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                  Voucher Remarks / Receipt Reference
                </label>
                <input
                  type="text"
                  value={rentNotes}
                  onChange={(e) => setRentNotes(e.target.value)}
                  placeholder="e.g. Paid via cash receipt #4492 to shop manager"
                  className={`w-full px-3 py-2 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-rose-500' : 'bg-slate-950 border-slate-700 text-white focus:border-rose-500'
                  }`}
                />
              </div>

              <div className={`p-3 rounded-xl border flex items-center justify-between ${
                isLight ? 'bg-rose-50/70 border-rose-200 text-rose-950' : 'bg-rose-950/30 border-rose-900/50 text-rose-200'
              }`}>
                <div className="flex items-center gap-2">
                  <span className="text-base">ℹ️</span>
                  <span className="text-[11px] font-bold">
                    This will log a <strong>Shop Rent Voucher</strong> and immediately reduce profit in the Daily & Monthly Reports.
                  </span>
                </div>
              </div>

              <div className={`flex items-center justify-end gap-3 border-t pt-3 ${
                isLight ? 'border-slate-200' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setShowShopRentModal(false)}
                  className={`px-4 py-2 rounded-xl font-bold cursor-pointer border ${
                    isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-black text-xs shadow-lg shadow-rose-600/30 flex items-center gap-2 cursor-pointer border border-rose-400/40 active:scale-98"
                >
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>POST SHOP RENT VOUCHER</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal: Edit Voucher / Expense Entry */}
      {showEditModal && editingVoucher && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-blue-300 text-slate-900 shadow-slate-400' : 'bg-[#070c18] border-blue-500/80 text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${
              isLight ? 'border-slate-200' : 'border-slate-800'
            }`}>
              <h3 className={`font-black text-sm uppercase ${isLight ? 'text-blue-950' : 'text-blue-300'}`}>
                EDIT VOUCHER #{editingVoucher.voucherNo}
              </h3>
              <button
                type="button"
                onClick={() => { setShowEditModal(false); setEditingVoucher(null); }}
                className={`font-bold text-lg cursor-pointer ${isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditVoucher} className="space-y-3">
              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Voucher Title / Account Name *</label>
                <input
                  type="text"
                  value={editPartyName}
                  onChange={(e) => setEditPartyName(e.target.value)}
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
                    className={`w-full px-3 py-2 rounded-xl border font-black ${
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
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Reference No / Category</label>
                <input
                  type="text"
                  value={editReference}
                  onChange={(e) => setEditReference(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Description / Remarks</label>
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
                  onClick={() => { setShowEditModal(false); setEditingVoucher(null); }}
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

      {/* MODAL: MARKET CREDITS PDF REPORT PREVIEW */}
      {showCreditsReportModal && (() => {
        const creditCustomers = customerAging.filter((c) => (c.netDue || c.netOutstanding || 0) > 0);
        let sumOld = 0, sumNewB = 0, sumTotalAmt = 0, sumRecd = 0, sumDue = 0;
        creditCustomers.forEach((c) => {
          const oldBal = Number(c.oldBalance || c.openingBalance || 0);
          const newB = Number(c.newBill || c.totalSales || 0);
          const totalAmt = oldBal + newB;
          const recd = Number(c.totalReceived || 0);
          const due = Number(c.netDue || c.netOutstanding || (totalAmt - recd));

          sumOld += oldBal;
          sumNewB += newB;
          sumTotalAmt += totalAmt;
          sumRecd += recd;
          sumDue += due;
        });

        return (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto font-sans text-xs">
            <div className="bg-white text-slate-900 border-2 border-slate-800 rounded-2xl max-w-5xl w-full p-6 space-y-4 shadow-2xl my-auto">
              <div className="flex items-center justify-between border-b pb-3 no-print">
                <div className="flex items-center gap-2">
                  <Printer className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-black text-sm uppercase text-slate-900">
                    MARKET CREDITS PDF REPORT PREVIEW
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4 text-white" />
                    <span>PRINT REPORT / SAVE AS PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreditsReportModal(false)}
                    className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold cursor-pointer"
                  >
                    ✕ CLOSE
                  </button>
                </div>
              </div>

              <div id="printable-pdf-modal" className="p-4 bg-white text-slate-900 font-sans space-y-4">
                <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
                  <div className="flex items-center gap-3">
                    {companyProfile.logoUrl ? (
                      <img src={companyProfile.logoUrl} className="w-14 h-14 object-contain rounded-lg border border-slate-300" alt="Logo" />
                    ) : (
                      <div className="w-12 h-12 bg-slate-900 text-white font-black text-xl rounded-xl flex items-center justify-center uppercase">
                        {(companyProfile.name || 'H').charAt(0)}
                      </div>
                    )}
                    <div>
                      <h1 className="text-xl font-black uppercase text-slate-900 tracking-wider">
                        {companyProfile.name || 'HUZAIFA BROTHERS'}
                      </h1>
                      <p className="text-xs font-bold text-slate-600">
                        {companyProfile.tagline || 'Sub branch of Adil Medicose'}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500">
                        {companyProfile.address || 'SHOP 24 ABDUL MEDICINE MARKET PESHAWAR'} | Phone: {companyProfile.phone || '+92 3325909293'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-sans">
                    <span className="px-3 py-1 bg-slate-900 text-white font-black text-xs rounded-lg uppercase tracking-wider inline-block">
                      MARKET CREDITS REPORT
                    </span>
                    <p className="text-[10px] font-bold text-slate-600 mt-1">
                      TIMELINE: <strong>{getDateDisplayLabel()}</strong>
                    </p>
                    <p className="text-[10px] font-bold text-slate-500">
                      GENERATED: <strong>{new Date().toLocaleString()}</strong>
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse font-sans text-xs">
                    <thead>
                      <tr className="bg-slate-900 text-white font-extrabold uppercase text-[10px]">
                        <th className="py-2.5 px-3">ACC #</th>
                        <th className="py-2.5 px-3">CUSTOMER NAME & PHONE</th>
                        <th className="py-2.5 px-3 text-right">PREVIOUS BAL</th>
                        <th className="py-2.5 px-3 text-right">NEW BILL</th>
                        <th className="py-2.5 px-3 text-right">TOTAL AMT</th>
                        <th className="py-2.5 px-3 text-right">TOTAL RECD</th>
                        <th className="py-2.5 px-3 text-right">CURRENT DUE (PKR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {creditCustomers.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-500 font-bold">
                            No pending customer market credit accounts found.
                          </td>
                        </tr>
                      ) : (
                        creditCustomers.map((c) => {
                          const oldBal = Number(c.oldBalance || c.openingBalance || 0);
                          const newB = Number(c.newBill || c.totalSales || 0);
                          const totalAmt = oldBal + newB;
                          const recd = Number(c.totalReceived || 0);
                          const due = Number(c.netDue || c.netOutstanding || (totalAmt - recd));

                          return (
                            <tr key={c.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-3 font-extrabold text-blue-900">
                                #{c.customerNo || c.accountNo || c.id.slice(-4)}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900">{c.name || 'Walk-in Customer'}</div>
                                <div className="text-[10px] text-slate-500">{c.phone || 'N/A'}</div>
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                Rs. {oldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                              <td className={`py-2.5 px-3 text-right ${newB > 0 ? 'font-bold text-blue-700' : 'text-slate-500'}`}>
                                Rs. {newB.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold">
                                Rs. {totalAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                                Rs. {recd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right font-black text-rose-700">
                                Rs. {due.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 font-extrabold border-t-2 border-slate-800 text-xs">
                        <td colSpan={2} className="py-3 px-3 uppercase">TOTALS ({creditCustomers.length} ACCOUNTS)</td>
                        <td className="py-3 px-3 text-right">Rs. {sumOld.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-right text-blue-700">Rs. {sumNewB.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-right">Rs. {sumTotalAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-right text-emerald-700">Rs. {sumRecd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-right text-rose-700">Rs. {sumDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="bg-slate-900 text-white p-3.5 rounded-xl flex items-center justify-between font-sans">
                  <span className="font-extrabold uppercase text-xs tracking-wider">
                    TOTAL OUTSTANDING MARKET CREDITS (RECEIVABLE)
                  </span>
                  <span className="font-black text-lg text-rose-400">
                    Rs. {sumDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: VENDOR PAYABLES PDF REPORT PREVIEW */}
      {showPayablesReportModal && (() => {
        const payableVendors = supplierAging.filter((s) => (s.netPayable || 0) > 0);
        let sumOld = 0, sumNewP = 0, sumTotalAmt = 0, sumPaid = 0, sumNetPayable = 0;
        payableVendors.forEach((s) => {
          const oldBal = Number(s.oldBalance || s.openingBalance || 0);
          const newP = Number(s.newPurchases || s.totalPurchases || 0);
          const totalAmt = oldBal + newP;
          const paid = Number(s.totalPaid || 0);
          const net = Number(s.netPayable || (totalAmt - paid));

          sumOld += oldBal;
          sumNewP += newP;
          sumTotalAmt += totalAmt;
          sumPaid += paid;
          sumNetPayable += net;
        });

        return (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto font-sans text-xs">
            <div className="bg-white text-slate-900 border-2 border-slate-800 rounded-2xl max-w-5xl w-full p-6 space-y-4 shadow-2xl my-auto">
              <div className="flex items-center justify-between border-b pb-3 no-print">
                <div className="flex items-center gap-2">
                  <Printer className="w-5 h-5 text-rose-600" />
                  <h3 className="font-black text-sm uppercase text-slate-900">
                    VENDOR PAYABLES PDF REPORT PREVIEW
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4 text-white" />
                    <span>PRINT REPORT / SAVE AS PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPayablesReportModal(false)}
                    className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold cursor-pointer"
                  >
                    ✕ CLOSE
                  </button>
                </div>
              </div>

              <div id="printable-pdf-modal" className="p-4 bg-white text-slate-900 font-sans space-y-4">
                <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
                  <div className="flex items-center gap-3">
                    {companyProfile.logoUrl ? (
                      <img src={companyProfile.logoUrl} className="w-14 h-14 object-contain rounded-lg border border-slate-300" alt="Logo" />
                    ) : (
                      <div className="w-12 h-12 bg-slate-900 text-white font-black text-xl rounded-xl flex items-center justify-center uppercase">
                        {(companyProfile.name || 'H').charAt(0)}
                      </div>
                    )}
                    <div>
                      <h1 className="text-xl font-black uppercase text-slate-900 tracking-wider">
                        {companyProfile.name || 'HUZAIFA BROTHERS'}
                      </h1>
                      <p className="text-xs font-bold text-slate-600">
                        {companyProfile.tagline || 'Sub branch of Adil Medicose'}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500">
                        {companyProfile.address || 'SHOP 24 ABDUL MEDICINE MARKET PESHAWAR'} | Phone: {companyProfile.phone || '+92 3325909293'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-sans">
                    <span className="px-3 py-1 bg-slate-900 text-white font-black text-xs rounded-lg uppercase tracking-wider inline-block">
                      VENDOR PAYABLES REPORT
                    </span>
                    <p className="text-[10px] font-bold text-slate-600 mt-1">
                      VENDOR ACCOUNTS
                    </p>
                    <p className="text-[10px] font-bold text-slate-500">
                      GENERATED: <strong>{new Date().toLocaleString()}</strong>
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse font-sans text-xs">
                    <thead>
                      <tr className="bg-slate-900 text-white font-extrabold uppercase text-[10px]">
                        <th className="py-2.5 px-3">VENDOR #</th>
                        <th className="py-2.5 px-3">VENDOR / COMPANY NAME</th>
                        <th className="py-2.5 px-3 text-right">PREVIOUS BAL</th>
                        <th className="py-2.5 px-3 text-right">NEW PURCHASES</th>
                        <th className="py-2.5 px-3 text-right">TOTAL AMT</th>
                        <th className="py-2.5 px-3 text-right">TOTAL PAID</th>
                        <th className="py-2.5 px-3 text-right">NET PAYABLE (PKR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {payableVendors.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-500 font-bold">
                            No pending vendor payable accounts found.
                          </td>
                        </tr>
                      ) : (
                        payableVendors.map((s) => {
                          const oldBal = Number(s.oldBalance || s.openingBalance || 0);
                          const newP = Number(s.newPurchases || s.totalPurchases || 0);
                          const totalAmt = oldBal + newP;
                          const paid = Number(s.totalPaid || 0);
                          const net = Number(s.netPayable || (totalAmt - paid));

                          return (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-3 font-extrabold text-blue-900">
                                #{s.vendorNo || s.id.slice(-4)}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900">{s.name}</div>
                                <div className="text-[10px] text-slate-500">{s.phone || 'N/A'}</div>
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                Rs. {oldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                              <td className={`py-2.5 px-3 text-right ${newP > 0 ? 'font-bold text-blue-700' : 'text-slate-500'}`}>
                                Rs. {newP.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold">
                                Rs. {totalAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                                Rs. {paid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right font-black text-rose-700">
                                Rs. {net.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 font-extrabold border-t-2 border-slate-800 text-xs">
                        <td colSpan={2} className="py-3 px-3 uppercase">TOTALS ({payableVendors.length} ACCOUNTS)</td>
                        <td className="py-3 px-3 text-right">Rs. {sumOld.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-right text-blue-700">Rs. {sumNewP.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-right">Rs. {sumTotalAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-right text-emerald-700">Rs. {sumPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-right text-rose-700">Rs. {sumNetPayable.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="bg-slate-900 text-white p-3.5 rounded-xl flex items-center justify-between font-sans">
                  <span className="font-extrabold uppercase text-xs tracking-wider">
                    TOTAL OUTSTANDING VENDOR PAYABLES DUE
                  </span>
                  <span className="font-black text-lg text-rose-400">
                    Rs. {sumNetPayable.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    
      {/* Link with Bank Modal */}
      {showLinkBankModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0b1020] border-slate-700 text-white'}`}>
            <div className="flex items-center justify-between border-b border-slate-700/40 pb-3">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-emerald-400" />
                <h3 className="font-extrabold text-sm uppercase tracking-wide">Link Bank Account</h3>
              </div>
              <button type="button" onClick={() => setShowLinkBankModal(false)} className="text-slate-400 hover:text-rose-400 font-bold text-sm cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleLinkBankSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Account Type</label>
                  <select value={bankAccountType} onChange={(e) => setBankAccountType(e.target.value)} className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-900 border-slate-700 text-white'}`}>
                    <option value="Bank">Commercial Bank</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="Easypaisa">Easypaisa</option>
                    <option value="SadaPay">SadaPay</option>
                    <option value="NayaPay">NayaPay</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Bank / Wallet Name *</label>
                  <input type="text" required value={bankNameInput} onChange={(e) => setBankNameInput(e.target.value)} placeholder="e.g. Meezan Bank / HBL" className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-900 border-slate-700 text-white'}`} />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Account Title *</label>
                <input type="text" required value={bankAccountTitle} onChange={(e) => setBankAccountTitle(e.target.value)} placeholder="Business or Owner Account Title" className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-900 border-slate-700 text-white'}`} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Account Number *</label>
                  <input type="text" required value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} placeholder="01234567890123" className={`w-full px-3 py-2 rounded-xl border font-mono ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-900 border-slate-700 text-white'}`} />
                </div>
                <div>
                  <label className="block font-bold mb-1">Branch Code</label>
                  <input type="text" value={bankBranchCode} onChange={(e) => setBankBranchCode(e.target.value)} placeholder="0412" className={`w-full px-3 py-2 rounded-xl border font-mono ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-900 border-slate-700 text-white'}`} />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">IBAN (Optional)</label>
                <input type="text" value={bankIban} onChange={(e) => setBankIban(e.target.value)} placeholder="PK36MEZN0002..." className={`w-full px-3 py-2 rounded-xl border font-mono uppercase ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-900 border-slate-700 text-white'}`} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex-1">
                  <label className="block font-bold mb-1">Opening Balance (Rs.)</label>
                  <input type="number" value={bankOpeningBalance} onChange={(e) => setBankOpeningBalance(e.target.value)} placeholder="0" className={`w-full px-3 py-2 rounded-xl border font-mono ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-900 border-slate-700 text-white'}`} />
                </div>
                <label className="flex items-center gap-2 pt-5 font-bold cursor-pointer">
                  <input type="checkbox" checked={bankIsDefault} onChange={(e) => setBankIsDefault(e.target.checked)} className="rounded" />
                  <span>Set as Primary</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowLinkBankModal(false)} className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'}`}>Cancel</button>
                <button type="submit" disabled={savingBank} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-60">{savingBank ? 'Linking...' : 'Link Bank Account'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
</div>
  );
}
