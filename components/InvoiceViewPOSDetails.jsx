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


import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Printer,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Bell,
  Settings,
  HelpCircle,
  User,
  LayoutGrid,
  Calendar,
  Clock,
  CreditCard,
  Wallet,
  Receipt,
  FileText,
  Building2,
  CheckCircle,
  Edit3,
  RotateCcw,
  AlertTriangle,
  Undo2,
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function InvoiceViewPOSDetails({ themeMode = 'light', isLight: propIsLight, activeBusiness }) {
  const [localThemeMode] = useState(() => safeStorage.getItem('pos_theme') || 'light');
  const isLight = propIsLight !== undefined ? propIsLight : (themeMode === 'light' || localThemeMode === 'light');

  // Search input state for invoice number lookup
  const [searchInvoiceNo, setSearchInvoiceNo] = useState('');

  // PDF Invoice Print Template State ('modern' | 'thermal' | 'executive')
  const [invoiceTemplate, setInvoiceTemplate] = useState(() => {
    return safeStorage.getItem('pos_invoice_template') || 'modern';
  });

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
      const tmpl = e?.detail?.template || (typeof e?.detail === 'string' ? e.detail : null) || safeStorage.getItem('pos_invoice_template') || 'modern';
      const cfg = e?.detail?.config || (safeStorage.getItem('pos_invoice_custom_config') ? JSON.parse(safeStorage.getItem('pos_invoice_custom_config')) : null);
      setInvoiceTemplate(tmpl);
      if (cfg) setInvoiceConfig(cfg);
    };
    window.addEventListener('invoice_template_changed', handleTemplateChange);
    return () => window.removeEventListener('invoice_template_changed', handleTemplateChange);
  }, []);

  // Invoice list state & Loading state
  const [invoicesList, setInvoicesList] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  // Dynamic Company Profile (Name, Tagline, Address, Phone, Logo, NTN)
  const [companyProfile, setCompanyProfile] = useState({
    name: activeBusiness?.name || 'HUZAIFA BROTHERS',
    tagline: 'Wholesale & Retail Pharmacy Distribution',
    address: 'Main Wholesale Market',
    phone: '+92 300 0000000',
    ntnTaxNo: '',
    logoUrl: '',
  });

  const companyName = companyProfile.name;
  const [notification, setNotification] = useState(null);

  // Fetch Full Company Profile from Database
  useEffect(() => {
    apiClient.get('/company')
      .then((res) => {
        if (res && res.name) {
          setCompanyProfile({
            name: res.name || activeBusiness?.name || 'HUZAIFA BROTHERS',
            tagline: res.tagline || 'Wholesale & Retail Pharmacy Distribution',
            address: res.address || 'Main Wholesale Market',
            phone: res.phone || '+92 300 0000000',
            ntnTaxNo: res.ntnTaxNo || '',
            logoUrl: res.logoUrl || res.logo || '',
          });
        }
      })
      .catch(() => { });
  }, [activeBusiness]);

  // Currently loaded invoice details
  const [currentInvoice, setCurrentInvoice] = useState(null);

  // Dynamic table rows state
  const [invoiceRows, setInvoiceRows] = useState([]);

  // Return System States
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [returnRefundMethod, setReturnRefundMethod] = useState('Cash'); // 'Cash' | 'BankTransfer' | 'AccountCredit'
  const [returnBankRef, setReturnBankRef] = useState('');
  const [returnReason, setReturnReason] = useState('Customer Return');

  const triggerNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3500);
  };

  const loadInvoiceObject = useCallback((inv, indexInList = -1, liveCustomerBalance = null) => {
    if (!inv) return;

    const dateRaw = inv.createdAt || inv.invoiceDate;
    const d = dateRaw ? new Date(dateRaw) : new Date();
    const isValidDate = !isNaN(d.getTime());
    const day = isValidDate ? d.getDate() : 1;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = isValidDate ? months[d.getMonth()] : 'Sep';
    const year = isValidDate ? d.getFullYear() : 2026;

    const dateFormatted = `${day} ${month} ${year}`;
    const timeFormatted = isValidDate ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }) : '05:06 PM';

    const custName = inv.customerName || (inv.customer ? inv.customer.name : 'Counter Sale');
    const custAcc = inv.customer ? inv.customer.accountNo : (inv.customerAccNo || '1');
    const custAddr = inv.customerAddress || (inv.customer ? inv.customer.address : (inv.address || 'Local Wholesale Market'));

    const totalBill = parseFloat(inv.totalAmount || inv.netAmount || 0);
    const paidAmt = parseFloat(inv.paidAmount !== undefined ? inv.paidAmount : totalBill);
    const cashAmt = parseFloat(inv.cashPaid !== undefined ? inv.cashPaid : (inv.paymentMethod === 'Cash' || inv.paymentType === 'Cash' ? paidAmt : 0));
    const bankAmt = parseFloat(inv.bankPaid !== undefined ? inv.bankPaid : (inv.paymentMethod === 'BankTransfer' || inv.paymentType === 'BankTransfer' ? paidAmt : 0));
    const bankRefStr = inv.bankRef || inv.bankReference || '';

    const totalPaid = (cashAmt > 0 || bankAmt > 0) ? (cashAmt + bankAmt) : paidAmt;
    const balanceCredited = totalBill - totalPaid;
    const isEdited = inv.isEdited || inv.hasEdits || (inv.updatedAt && inv.createdAt && new Date(inv.updatedAt).getTime() - new Date(inv.createdAt).getTime() > 1000);

    const isCounterSale = String(custAcc) === '1' || custName.toLowerCase().includes('counter');
    const newBal = isCounterSale ? 0 : (liveCustomerBalance !== null ? liveCustomerBalance : balanceCredited);
    const prevBal = isCounterSale ? 0 : (newBal - balanceCredited);

    setCurrentInvoice({
      id: inv.id,
      invoiceNo: String(inv.invoiceNo || inv.id || '032'),
      dateFormatted,
      timeFormatted,
      customerAccNo: String(custAcc),
      customerName: custName,
      address: custAddr,
      salesman: inv.salesman || 'Counter Cashier',
      paymentMethod: inv.paymentMethod || inv.paymentType || 'Cash',
      totalBill,
      paidAmount: paidAmt,
      cashPaid: cashAmt,
      bankPaid: bankAmt,
      bankRef: bankRefStr,
      balanceCredited,
      prevBalance: prevBal,
      newBalance: newBal,
      items: inv.items || [],
      isEdited,
      status: inv.status || (inv.isReturned ? 'Returned' : 'Active'),
      isReturned: Boolean(inv.isReturned || inv.status === 'Returned'),
      returnDate: inv.returnDate,
      returnRefundMethod: inv.returnRefundMethod,
      returnRefundAmount: inv.returnRefundAmount,
      returnReason: inv.returnReason,
    });

    const mappedRows = (inv.items || []).map((item, idx) => {
      const prodCode = item.product ? item.product.productCode : (item.code || `${idx + 1}`);
      const prodName = item.product ? item.product.name : (item.name || item.itemName || `Ponstan Tab`);
      const stpVal = parseFloat(item.stp !== undefined ? item.stp : (item.price || item.unitPrice || 680.0));
      const qtyVal = parseInt(item.quantity !== undefined ? item.quantity : (item.qty || 1), 10);
      const bonVal = parseInt(item.bonus !== undefined ? item.bonus : (item.bon || 0), 10);
      const discVal = parseFloat(item.discount !== undefined ? item.discount : (item.disc || 0));
      const staxVal = parseFloat(item.salesTax !== undefined ? item.salesTax : (item.stax || 0));

      const gross = stpVal * qtyVal;
      const discAmt = gross * (discVal / 100);
      const staxAmt = (gross - discAmt) * (staxVal / 100);
      const netAmountVal = parseFloat(item.netAmount !== undefined ? item.netAmount : (gross - discAmt + staxAmt));

      return {
        id: item.id || idx,
        code: prodCode,
        itemName: prodName,
        stp: stpVal,
        qty: qtyVal,
        bon: bonVal,
        disc: discVal,
        stax: staxVal,
        netAmount: netAmountVal,
      };
    });

    setInvoiceRows(mappedRows);
    setSearchInvoiceNo(String(inv.invoiceNo || inv.id || ''));

    if (indexInList >= 0) {
      setCurrentIndex(indexInList);
    }
  }, []);

  // Ref to track currentInvoice without causing useEffect infinite re-render loop
  const currentInvoiceRef = useRef(currentInvoice);
  useEffect(() => {
    currentInvoiceRef.current = currentInvoice;
  }, [currentInvoice]);

  // Fetch Invoices from PostgreSQL Backend & Sort Ascending (Oldest -> Newest)
  const fetchInvoices = async (searchQuery = '') => {
    setLoading(true);
    try {
      const endpoint = searchQuery ? `/invoices?search=${encodeURIComponent(searchQuery)}` : '/invoices';
      const [data, agingData] = await Promise.all([
        apiClient.get(endpoint),
        apiClient.get('/accounts/customer-aging').catch(() => []),
      ]);

      if (Array.isArray(data) && data.length > 0) {
        const sortedData = [...data].sort((a, b) => {
          const numA = parseInt(String(a.invoiceNo || a.id).replace(/\D/g, ''), 10) || 0;
          const numB = parseInt(String(b.invoiceNo || b.id).replace(/\D/g, ''), 10) || 0;
          return numA - numB;
        });

        setInvoicesList(sortedData);
        // Preserve active invoice selection if user is viewing a specific invoice
        const activeInv = currentInvoiceRef.current;
        const existingIdx = activeInv?.id
          ? sortedData.findIndex((inv) => String(inv.id) === String(activeInv.id) || String(inv.invoiceNo) === String(activeInv.invoiceNo))
          : -1;
        const targetIdx = existingIdx >= 0 ? existingIdx : sortedData.length - 1;
        const selectedSummary = sortedData[targetIdx];

        // Fetch single enriched invoice directly from backend to guarantee fresh payment breakdowns
        if (selectedSummary && (selectedSummary.invoiceNo || selectedSummary.id)) {
          const invNo = selectedSummary.invoiceNo || selectedSummary.id;
          const freshInv = await apiClient.get(`/invoices/${invNo}`).catch(() => selectedSummary);

          // Find live customer ledger balance from Accounts aging payload
          let liveCustBal = null;
          if (freshInv?.customer?.id && Array.isArray(agingData)) {
            const matchCust = agingData.find((c) => String(c.id) === String(freshInv.customer.id) || c.name === freshInv.customer.name);
            if (matchCust) {
              liveCustBal = parseFloat(matchCust.currentBalance !== undefined ? matchCust.currentBalance : matchCust.totalDue || 0);
            }
          }

          loadInvoiceObject(freshInv || selectedSummary, targetIdx, liveCustBal);
        } else {
          loadInvoiceObject(selectedSummary, targetIdx, null);
        }

        if (searchQuery) {
          triggerNotification('success', `Found ${data.length} invoice(s) matching "${searchQuery}"`);
        }
      } else {
        setInvoicesList([]);
        setCurrentInvoice(null);
        setInvoiceRows([]);
        setSearchInvoiceNo('');
        if (searchQuery) {
          triggerNotification('error', `Invoice matching "${searchQuery}" not found in database.`);
        }
      }
    } catch (err) {
      console.warn('Error fetching invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();

    const handleInvoiceUpdate = () => {
      fetchInvoices();
    };

    window.addEventListener('invoice_created', handleInvoiceUpdate);
    window.addEventListener('invoice_updated', handleInvoiceUpdate);
    window.addEventListener('customer_ledger_updated', handleInvoiceUpdate);
    window.addEventListener('storage', handleInvoiceUpdate);
    return () => {
      window.removeEventListener('invoice_created', handleInvoiceUpdate);
      window.removeEventListener('invoice_updated', handleInvoiceUpdate);
      window.removeEventListener('customer_ledger_updated', handleInvoiceUpdate);
      window.removeEventListener('storage', handleInvoiceUpdate);
    };
  }, []);

  // Instant Search by Typing Invoice Number
  const handleTypingSearch = (val) => {
    setSearchInvoiceNo(val);
    if (!val.trim()) return;

    const query = val.trim().toLowerCase();
    const localIdx = invoicesList.findIndex(
      (inv) =>
        String(inv.invoiceNo || '').toLowerCase() === query ||
        String(inv.id || '').toLowerCase() === query ||
        (inv.customer && inv.customer.name.toLowerCase().includes(query))
    );

    if (localIdx >= 0) {
      loadInvoiceObject(invoicesList[localIdx], localIdx);
    }
  };

  const handleSearchInvoiceSubmit = (e) => {
    e.preventDefault();
    const query = searchInvoiceNo.trim();
    if (query) {
      const localIdx = invoicesList.findIndex(
        (inv) =>
          String(inv.invoiceNo || '').toLowerCase() === query.toLowerCase() ||
          String(inv.id || '').toLowerCase() === query.toLowerCase()
      );
      if (localIdx >= 0) {
        loadInvoiceObject(invoicesList[localIdx], localIdx);
        triggerNotification('success', `Loaded Invoice #${invoicesList[localIdx].invoiceNo || invoicesList[localIdx].id}`);
      } else {
        fetchInvoices(query);
      }
    } else {
      fetchInvoices();
    }
  };

  // Arrow Navigation Handlers
  const handlePrevInvoice = useCallback(() => {
    if (invoicesList.length === 0 || currentIndex <= 0) {
      triggerNotification('info', 'At the oldest invoice');
      return;
    }
    const newIdx = currentIndex - 1;
    loadInvoiceObject(invoicesList[newIdx], newIdx);
  }, [currentIndex, invoicesList, loadInvoiceObject]);

  const handleNextInvoice = useCallback(() => {
    if (invoicesList.length === 0 || currentIndex >= invoicesList.length - 1) {
      triggerNotification('info', 'At the latest invoice');
      return;
    }
    const newIdx = currentIndex + 1;
    loadInvoiceObject(invoicesList[newIdx], newIdx);
  }, [currentIndex, invoicesList, loadInvoiceObject]);

  // Share invoice directly via WhatsApp to Customer
  const handleShareOnWhatsApp = (targetInvoice = currentInvoice) => {
    if (!targetInvoice) return;

    let custPhone = '';
    if (targetInvoice.customer && (targetInvoice.customer.contactNo || targetInvoice.customer.contact || targetInvoice.customer.phone)) {
      custPhone = targetInvoice.customer.contactNo || targetInvoice.customer.contact || targetInvoice.customer.phone;
    } else if (targetInvoice.contactNo || targetInvoice.phone) {
      custPhone = targetInvoice.contactNo || targetInvoice.phone;
    }

    let cleanPhone = String(custPhone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('03') && cleanPhone.length === 11) {
      cleanPhone = '92' + cleanPhone.slice(1);
    }

    if (!cleanPhone || cleanPhone === '03000000000' || cleanPhone === '923000000000') {
      const entered = window.prompt(
        `Enter WhatsApp Phone Number for customer "${targetInvoice.customerName || targetInvoice.customer?.name || 'Customer'}":\n(e.g. 03001234567 or +923001234567)`
      );
      if (!entered || !entered.trim()) return;
      cleanPhone = entered.replace(/[^0-9]/g, '');
      if (cleanPhone.startsWith('03') && cleanPhone.length === 11) {
        cleanPhone = '92' + cleanPhone.slice(1);
      }
    }

    const bizName = companyProfile?.name || 'HUZAIFA BROTHERS';
    const invNo = targetInvoice.invoiceNo || 'INV';
    const invDate = targetInvoice.invoiceDate ? new Date(targetInvoice.invoiceDate).toLocaleDateString() : (targetInvoice.date || new Date().toLocaleDateString());
    const custName = targetInvoice.customerName || targetInvoice.customer?.name || 'Valued Customer';
    const total = parseFloat(targetInvoice.totalAmount || targetInvoice.grandTotal || 0).toFixed(2);
    const paid = parseFloat(targetInvoice.paidAmount || targetInvoice.cashReceived || total).toFixed(2);
    const due = Math.max(0, parseFloat(total) - parseFloat(paid)).toFixed(2);

    let itemsText = '';
    if (Array.isArray(targetInvoice.items)) {
      targetInvoice.items.forEach((item, idx) => {
        const iName = item.product?.name || item.name || `Item ${idx + 1}`;
        const iQty = item.quantity || item.qty || 1;
        const iPrice = item.stp || item.price || item.retailPrice || 0;
        const iNet = item.netAmount || item.net || (iQty * iPrice);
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

  // Handle Edit Bill (F2 shortcut or Edit button) -> Load current invoice into Window 1 POS Invoicing System
  const handleEditInvoice = useCallback(() => {
    if (!currentInvoice || !currentInvoice.id) {
      triggerNotification('error', 'No active invoice loaded to edit.');
      return;
    }
    if (currentInvoice.isReturned) {
      triggerNotification('error', `Invoice #${currentInvoice.invoiceNo} has been returned and cannot be edited.`);
      return;
    }

    const payload = {
      id: currentInvoice.id,
      invoiceNo: currentInvoice.invoiceNo,
      customerAccNo: currentInvoice.customerAccNo,
      customerName: currentInvoice.customerName,
      address: currentInvoice.address,
      salesman: currentInvoice.salesman,
      paidAmount: currentInvoice.paidAmount !== undefined ? currentInvoice.paidAmount : (currentInvoice.cashPaid + currentInvoice.bankPaid),
      cashPaid: currentInvoice.cashPaid || 0,
      bankPaid: currentInvoice.bankPaid || 0,
      totalBill: currentInvoice.totalBill || grandTotal,
      prevBalance: currentInvoice.prevBalance || 0,
      items: currentInvoice.items || [],
    };

    safeStorage.setItem('pos_edit_invoice', JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('load_invoice_for_editing', { detail: payload }));
    window.dispatchEvent(new CustomEvent('open_active_window', { detail: 'sale-invoice' }));
  }, [currentInvoice]);

  // Return Modal Handlers
  const handleOpenReturnModal = useCallback(() => {
    if (!currentInvoice) {
      triggerNotification('error', 'No active invoice loaded to return.');
      return;
    }
    if (currentInvoice.isReturned) {
      triggerNotification('error', `Invoice #${currentInvoice.invoiceNo} has already been returned.`);
      return;
    }
    const isCounter = String(currentInvoice.customerAccNo) === '1' || currentInvoice.customerName.toLowerCase().includes('counter');
    setReturnRefundMethod(isCounter ? 'Cash' : 'AccountCredit');
    setReturnBankRef('');
    setReturnReason('Customer Return');
    setShowReturnModal(true);
  }, [currentInvoice]);

  const handleExecuteReturn = async () => {
    if (!currentInvoice || !currentInvoice.invoiceNo) return;
    setReturnSubmitting(true);
    try {
      const res = await apiClient.post(`/invoices/${currentInvoice.invoiceNo}/return`, {
        refundMethod: returnRefundMethod,
        bankRef: returnBankRef,
        reason: returnReason,
        returnedBy: 'Admin',
      });

      if (res && res.success) {
        triggerNotification('success', res.message || `Invoice #${currentInvoice.invoiceNo} returned successfully!`);
        setShowReturnModal(false);
        window.dispatchEvent(new CustomEvent('invoice_updated', { detail: { invoiceNo: currentInvoice.invoiceNo } }));
        window.dispatchEvent(new CustomEvent('customer_ledger_updated'));
        await fetchInvoices(currentInvoice.invoiceNo);
      } else {
        triggerNotification('error', res?.error || 'Failed to process return.');
      }
    } catch (err) {
      console.error('Return execution error:', err);
      triggerNotification('error', err.response?.data?.error || err.message || 'Failed to process return.');
    } finally {
      setReturnSubmitting(false);
    }
  };

  // Global Keyboard Navigation & Shortcuts (F4: Print, F2: Edit, F7: Return, Left/Right: Navigate)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F4') {
        e.preventDefault();
        window.print();
        return;
      }
      if (e.key === 'F2') {
        e.preventDefault();
        handleEditInvoice();
        return;
      }
      if (e.key === 'F7') {
        e.preventDefault();
        handleOpenReturnModal();
        return;
      }

      const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevInvoice();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextInvoice();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePrevInvoice, handleNextInvoice, handleEditInvoice, handleOpenReturnModal]);

  // Total Item Quantity Count
  const totalItemCount = useMemo(() => {
    return invoiceRows.reduce((acc, item) => acc + item.qty, 0);
  }, [invoiceRows]);

  // Grand Total Calculation
  const grandTotal = useMemo(() => {
    return invoiceRows.reduce((acc, item) => {
      if (item.netAmount !== undefined && !isNaN(item.netAmount)) {
        return acc + item.netAmount;
      }
      const gross = item.stp * item.qty;
      const discAmt = gross * (item.disc / 100);
      const staxAmt = (gross - discAmt) * (item.stax / 100);
      return acc + (gross - discAmt + staxAmt);
    }, 0);
  }, [invoiceRows]);

  const formattedInvoiceRef = useMemo(() => {
    if (!currentInvoice || !currentInvoice.invoiceNo) return 'INV-000';
    const raw = String(currentInvoice.invoiceNo);
    if (raw.startsWith('INV-')) return raw;
    return `INV-${raw.padStart(3, '0')}`;
  }, [currentInvoice]);

  // Disable Boundary Flags
  const isAtOldest = currentIndex <= 0;
  const isAtLatest = currentIndex >= invoicesList.length - 1;

  return (
    <div className={`w-full font-sans select-none flex flex-col justify-between transition-colors duration-200 h-full min-h-screen ${isLight ? 'bg-slate-100 text-slate-900' : 'bg-slate-900 text-slate-100'
      }`}>
      {/* INNER CANVAS AREA */}
      <main className={`p-2.5 md:p-4 flex-1 w-full space-y-3 flex flex-col justify-between ${isLight ? 'bg-slate-100' : 'bg-[#0a1020]'
        }`}>
        <div className="space-y-3 w-full flex-1">
          {/* COMPACT TOP SUB-HEADER ROW */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 w-full px-1">
            <div className="flex items-center gap-3">
              <h1 className="text-base md:text-lg font-black text-slate-900 dark:text-blue-300 tracking-tight font-sans">
                View Invoice
              </h1>
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 uppercase">
                  PostgreSQL Active
                </span>
              </div>
            </div>

            {/* Compact Search & Navigation Box */}
            <div className="flex items-center gap-0 w-full sm:w-auto shadow-xs font-mono">
              <form onSubmit={handleSearchInvoiceSubmit} className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInvoiceNo}
                  onChange={(e) => handleTypingSearch(e.target.value)}
                  placeholder="Search Invoice No..."
                  className={`w-full pl-8 pr-3 py-1.5 rounded-l-lg rounded-r-none border text-xs font-bold focus:outline-none ${isLight
                    ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                    : 'bg-[#091124] border-slate-700 text-white placeholder:text-slate-500'
                    }`}
                />
              </form>

              <div className={`flex items-center border border-l-0 rounded-r-lg p-0.5 shrink-0 ${isLight ? 'bg-white border-slate-300' : 'bg-[#091124] border-slate-700'
                }`}>
                <button
                  type="button"
                  onClick={handlePrevInvoice}
                  disabled={isAtOldest}
                  className={`p-1.5 rounded-md disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer ${isLight ? 'text-slate-700 hover:bg-slate-200' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  title="Previous Invoice (Left Arrow ←)"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <div className={`w-px h-3.5 mx-0.5 ${isLight ? 'bg-slate-300' : 'bg-slate-700'}`}></div>
                <button
                  type="button"
                  onClick={handleNextInvoice}
                  disabled={isAtLatest}
                  className={`p-1.5 rounded-md disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer ${isLight ? 'text-slate-700 hover:bg-slate-200' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  title="Next Invoice (Right Arrow →)"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Toast Notification Alert */}
          {notification && (
            <div
              className={`p-2.5 rounded-lg border flex items-center justify-between text-xs font-bold shadow-xs w-full font-mono ${notification.type === 'success'
                ? isLight ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-emerald-950 border-emerald-700 text-emerald-300'
                : notification.type === 'info'
                  ? isLight ? 'bg-blue-50 border-blue-300 text-blue-900' : 'bg-blue-950 border-blue-700 text-blue-300'
                  : isLight ? 'bg-rose-50 border-rose-300 text-rose-900' : 'bg-rose-950 border-rose-700 text-rose-300'
                }`}
            >
              <span>{notification.message}</span>
              <button onClick={() => setNotification(null)} className="hover:bg-black/10 px-2 py-0.5 rounded cursor-pointer">
                ✕
              </button>
            </div>
          )}

          {/* MAIN CONTENT CANVAS AREA */}
          {!currentInvoice ? (
            <div className={`border rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-sm ${isLight ? 'bg-white border-slate-300' : 'bg-[#0b142b] border-slate-800'}`}>
              <div className="p-4 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
                <Receipt className="w-10 h-10" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-200">No Sale Invoices Found</h3>
                <p className="text-xs text-slate-500 max-w-sm">The database has been reset and contains 0 invoices. Create your first sale invoice on the POS Checkout screen to view invoice details here.</p>
              </div>
            </div>
          ) : (
            <>
              {/* HEADER INVOICE INFO CARD */}
              <div className={`border rounded-xl py-3 px-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3 w-full ${isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0b142b] border-slate-800 text-white'
                }`}>
                <div className="flex flex-wrap items-center gap-5 text-xs font-sans w-full md:w-auto">
                  {/* Customer Name */}
                  <div>
                    <span className={`font-black text-base block tracking-wide ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {currentInvoice.customerName}
                    </span>
                    <span className="text-xs font-mono font-extrabold text-indigo-600 dark:text-indigo-400 block">
                      Acc No: #{currentInvoice.customerAccNo}
                    </span>
                  </div>

                  <div className={`w-px h-7 hidden sm:block ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}></div>

                  {/* Address */}
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider block text-slate-400">Address</span>
                    <span className={`font-semibold text-xs block ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                      {currentInvoice.address}
                    </span>
                  </div>

                  <div className={`w-px h-7 hidden sm:block ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}></div>

                  {/* Salesman Badge */}
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-xs shadow-xs ${
                    isLight ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-amber-950/40 border-amber-600/60 text-amber-200'
                  }`}>
                    <span className="text-amber-700 dark:text-amber-400 font-extrabold text-[10px] uppercase">SALESMAN:</span>
                    <span className="font-black text-amber-900 dark:text-amber-200">
                      {currentInvoice.salesman || 'Counter Cashier'}
                    </span>
                  </div>

                  <div className={`w-px h-7 hidden sm:block ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}></div>

                  {/* PROMINENT BIGGER DATE & TIME BADGE (Format: e.g. "1 Sep 2026") */}
                  <div className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border shadow-xs font-mono ${isLight ? 'bg-cyan-50 border-cyan-300 text-cyan-950' : 'bg-[#050c1e] border-slate-700 text-cyan-300'
                    }`}>
                    <Clock className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    <div className="flex flex-col">
                      <span className="text-sm md:text-base font-black tracking-tight leading-none text-cyan-950 dark:text-cyan-200">
                        {currentInvoice.dateFormatted || '1 Sep 2026'}
                      </span>
                      <span className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 mt-0.5">
                        {currentInvoice.timeFormatted || '05:06 PM'}
                      </span>
                    </div>
                  </div>

                  {/* Payment Mode Badge */}
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-xs ${isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-900 border-slate-700 text-emerald-400'
                    }`}>
                    <span className="text-slate-500 dark:text-slate-400 font-bold text-[10px] uppercase">Payment:</span>
                    <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                      {currentInvoice.paymentMethod}
                    </span>
                  </div>

                  {/* BILL EDITED / UPDATED BADGE */}
                  {currentInvoice.isEdited && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-xs bg-amber-500/20 border-amber-500/50 text-amber-300 animate-pulse">
                      <span className="font-black text-amber-400">✏️ BILL EDITED / UPDATED</span>
                    </div>
                  )}

                  {/* PROMINENT RETURNED INVOICE BADGE */}
                  {currentInvoice.isReturned && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-xs bg-rose-500/20 border-rose-500 text-rose-300 animate-pulse">
                      <span className="font-black text-rose-400">⚠️ RETURNED INVOICE</span>
                    </div>
                  )}
                </div>

                {/* REFERENCE & Invoice Number */}
                <div className="text-right shrink-0 font-mono w-full md:w-auto border-t md:border-t-0 border-slate-200 dark:border-slate-800 pt-1.5 md:pt-0">
                  <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest block">
                    REFERENCE
                  </span>
                  <span className="text-xl md:text-2xl font-black text-slate-900 dark:text-blue-300 tracking-tight">
                    {formattedInvoiceRef}
                  </span>
                </div>
              </div>

              {/* PROMINENT RETURNED INVOICE AUDIT BANNER */}
              {currentInvoice.isReturned && (
                <div className="p-3 rounded-xl bg-rose-950/70 border-2 border-rose-500 text-rose-200 font-mono text-xs flex flex-wrap items-center justify-between gap-2 shadow-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center font-black text-sm shrink-0">
                      ✕
                    </div>
                    <div>
                      <span className="font-black text-sm text-rose-300 block uppercase tracking-wide">
                        THIS SALES INVOICE HAS BEEN RETURNED
                      </span>
                      <span className="text-[11px] text-rose-200/90">
                        Returned on: <strong>{currentInvoice.returnDate ? new Date(currentInvoice.returnDate).toLocaleString() : 'N/A'}</strong> | Mode: <strong>{currentInvoice.returnRefundMethod}</strong> {currentInvoice.returnReason ? `| Reason: ${currentInvoice.returnReason}` : ''}
                      </span>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-md bg-rose-600 text-white font-black text-xs uppercase tracking-wider shadow-sm">
                    STATUS: RETURNED
                  </span>
                </div>
              )}

              {/* DATAGRID TABLE WITH BIG RETURN WATERMARK */}
              <div className={`relative border rounded-xl shadow-xs overflow-hidden w-full ${isLight ? 'bg-white border-slate-300' : 'bg-[#091124] border-slate-800'
                }`}>
                {/* BIG WRITTEN "RETURN" WATERMARK */}
                {currentInvoice.isReturned && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10 select-none">
                    <div className="transform -rotate-12 border-8 border-rose-600/35 text-rose-600/35 font-black text-7xl sm:text-9xl tracking-widest px-10 py-5 rounded-3xl uppercase font-mono shadow-2xl">
                      RETURN
                    </div>
                  </div>
                )}
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left border-collapse font-sans text-xs">
                    <thead>
                      <tr className={`font-black uppercase tracking-wider text-[11px] border-b font-mono ${isLight ? 'bg-[#334155] text-white border-slate-400' : 'bg-[#52637a] text-white border-slate-700'
                        }`}>
                        <th className="py-2.5 px-5 border-r border-slate-400/40 font-sans">ITEM NAME</th>
                        <th className="py-2.5 px-4 border-r border-slate-400/40 text-right w-32">S.T.P</th>
                        <th className="py-2.5 px-4 border-r border-slate-400/40 text-center w-20">QTY</th>
                        <th className="py-2.5 px-4 border-r border-slate-400/40 text-center w-20">BON</th>
                        <th className="py-2.5 px-4 border-r border-slate-400/40 text-center w-24">DISC %</th>
                        <th className="py-2.5 px-4 border-r border-slate-400/40 text-center w-24">S.TAX</th>
                        <th className="py-2.5 px-5 text-right w-40 font-black">NET AMOUNT</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y font-mono ${isLight ? 'divide-slate-200 bg-white text-slate-900' : 'divide-slate-800 bg-[#070d1c] text-slate-100'
                      }`}>
                      {invoiceRows.length > 0 ? (
                        invoiceRows.map((row, idx) => {
                          const grossAmount = row.stp * row.qty;
                          const discountAmount = grossAmount * (row.disc / 100);
                          const taxAmount = (grossAmount - discountAmount) * (row.stax / 100);
                          const netAmount = row.netAmount !== undefined && !isNaN(row.netAmount) ? row.netAmount : (grossAmount - discountAmount + taxAmount);
                          const isEven = idx % 2 === 0;

                          return (
                            <tr
                              key={row.id || idx}
                              className={`transition-colors ${isLight
                                ? isEven ? 'bg-white hover:bg-slate-100' : 'bg-[#f8fafc] hover:bg-slate-100'
                                : isEven ? 'bg-[#070d1c] hover:bg-slate-800/60' : 'bg-[#091226] hover:bg-slate-800/60'
                                }`}
                            >
                              <td className={`py-3 px-5 font-extrabold text-sm border-r font-sans ${isLight ? 'text-slate-900 border-slate-200' : 'text-white border-slate-800'
                                }`}>
                                {row.itemName}
                              </td>
                              <td className={`py-3 px-4 text-right font-bold text-xs border-r ${isLight ? 'text-slate-800 border-slate-200' : 'text-slate-200 border-slate-800'
                                }`}>
                                {row.stp.toFixed(2)}
                              </td>
                              <td className={`py-3 px-4 text-center font-extrabold text-xs border-r ${isLight ? 'text-amber-800 border-slate-200' : 'text-amber-300 border-slate-800'
                                }`}>
                                {row.qty}
                              </td>
                              <td className={`py-3 px-4 text-center font-bold text-xs border-r ${isLight ? 'text-slate-500 border-slate-200' : 'text-slate-400 border-slate-800'
                                }`}>
                                {row.bon}
                              </td>
                              <td className={`py-3 px-4 text-center font-bold text-xs border-r ${isLight ? 'text-slate-700 border-slate-200' : 'text-slate-300 border-slate-800'
                                }`}>
                                {row.disc.toFixed(2)}
                              </td>
                              <td className={`py-3 px-4 text-center font-bold text-xs border-r ${isLight ? 'text-slate-700 border-slate-200' : 'text-slate-300 border-slate-800'
                                }`}>
                                {row.stax.toFixed(2)}
                              </td>
                              <td className={`py-3 px-5 text-right font-black text-base ${isLight ? 'text-indigo-700' : 'text-indigo-300'
                                }`}>
                                {netAmount.toFixed(2)}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="8" className="py-10 text-center text-slate-500 font-bold font-sans text-sm">
                            {loading ? 'Loading invoice details...' : 'No line items found for this invoice.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ANCHORED STICKY BOTTOM FOOTER BAR (EXCEL REMOVED) */}
              <div className={`sticky bottom-0 z-20 flex flex-col lg:flex-row items-stretch justify-between gap-3 pt-2.5 pb-1 mt-auto w-full border-t shadow-lg ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-[#0a1020] border-slate-800'
                }`}>
                {/* Left Action Buttons (Export Excel Removed) */}
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <button
                    type="button"
                    onClick={() => fetchInvoices()}
                    className={`px-4 py-2.5 rounded-xl font-bold text-xs shadow-xs border cursor-pointer flex items-center gap-2 transition-all ${isLight
                      ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
                      : 'bg-[#121c33] hover:bg-slate-800 text-white border-slate-700'
                      }`}
                  >
                    <RefreshCw className="w-4 h-4 text-cyan-400" />
                    <span>Refresh List</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareOnWhatsApp(currentInvoice)}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-extrabold text-xs shadow-md shadow-emerald-600/20 cursor-pointer flex items-center gap-2 border border-emerald-400 transition-all"
                    title="Share this invoice directly via WhatsApp to Customer"
                  >
                    <span className="text-sm">💬</span>
                    <span>Share WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleEditInvoice}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-md shadow-amber-500/20 cursor-pointer flex items-center gap-2 border border-amber-300 transition-all"
                    title="Load this bill into POS Sale Invoice for editing (Shortcut: F2)"
                  >
                    <Edit3 className="w-4 h-4 text-slate-950" />
                    <span>[F2] Edit Bill</span>
                  </button>

                  {/* RETURN BILL BUTTON (F7) */}
                  {currentInvoice.isReturned ? (
                    <button
                      type="button"
                      disabled
                      className="px-5 py-2.5 rounded-xl bg-rose-950/80 text-rose-300 font-extrabold text-xs border border-rose-700/60 flex items-center gap-2 cursor-not-allowed opacity-90 shadow-sm"
                      title="This invoice has already been returned"
                    >
                      <RotateCcw className="w-4 h-4 text-rose-400" />
                      <span>✓ Already Returned</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenReturnModal}
                      className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs shadow-md shadow-rose-600/30 cursor-pointer flex items-center gap-2 border border-rose-400 transition-all"
                      title="Return this sales invoice (Shortcut: F7)"
                    >
                      <RotateCcw className="w-4 h-4 text-white" />
                      <span>[F7] Return Bill</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-md shadow-indigo-600/30 cursor-pointer flex items-center gap-2 border border-indigo-400 transition-all"
                    title="Print Official Sales Invoice / Export PDF (Shortcut: F4)"
                  >
                    <Printer className="w-4 h-4 text-white" />
                    <span>[F4] Print Bill</span>
                  </button>
                </div>

                {/* Right Side Multi-Column Financial & Payment Breakdown Card */}
                <div className={`border rounded-xl p-3 shadow-sm flex flex-wrap items-center justify-between gap-3 font-mono text-xs flex-1 lg:flex-initial ${isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0b142b] border-slate-800 text-white'
                  }`}>
                  {/* Column 1: Items & Total Bill */}
                  <div className="px-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">
                      <Receipt className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>1. Total Bill</span>
                    </div>
                    <div className="text-base font-black text-cyan-700 dark:text-cyan-300">
                      Rs. {grandTotal.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-slate-500 font-semibold">
                      Total Items: <strong className="text-slate-900 dark:text-white">{totalItemCount}</strong>
                    </div>
                  </div>

                  <div className={`w-px h-9 hidden sm:block ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}></div>

                  {/* Column 2: Cash Received */}
                  <div className="px-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase tracking-wider mb-0.5">
                      <Wallet className="w-3.5 h-3.5 text-emerald-500" />
                      <span>2. Cash Received</span>
                    </div>
                    <div className="text-base font-black text-emerald-700 dark:text-emerald-300">
                      Rs. {Number(currentInvoice.cashPaid || (currentInvoice.paymentMethod === 'Cash' ? currentInvoice.paidAmount : 0)).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">
                      💵 Cash in Hand
                    </div>
                  </div>

                  <div className={`w-px h-9 hidden sm:block ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}></div>

                  {/* Column 3: Bank / Account Transfer */}
                  <div className="px-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider mb-0.5">
                      <CreditCard className="w-3.5 h-3.5 text-indigo-500" />
                      <span>3. Bank / Account</span>
                    </div>
                    <div className="text-base font-black text-indigo-700 dark:text-indigo-300">
                      Rs. {Number(currentInvoice.bankPaid || (currentInvoice.paymentMethod === 'BankTransfer' ? currentInvoice.paidAmount : 0)).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-indigo-700 dark:text-indigo-400 font-bold">
                      {currentInvoice.bankRef ? `Tx Ref: ${currentInvoice.bankRef}` : '💳 Bank / IBFT / Card'}
                    </div>
                  </div>

                  <div className={`w-px h-9 hidden sm:block ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}></div>

                  {/* Column 4: Customer Credit Outstanding */}
                  <div className="px-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-rose-600 dark:text-rose-400 font-bold uppercase tracking-wider mb-0.5">
                      <FileText className="w-3.5 h-3.5 text-rose-500" />
                      <span>4. Credited (Balance)</span>
                    </div>
                    <div className={`text-base font-black ${Number(currentInvoice.balanceCredited || 0) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      Rs. {Number(currentInvoice.balanceCredited || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-slate-500 font-semibold">
                      {Number(currentInvoice.balanceCredited || 0) > 0 ? '📝 Added to Customer Credit' : '✅ Full Paid (Zero Credit)'}
                    </div>
                  </div>

                  <div className={`w-px h-9 hidden sm:block ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}></div>

                  {/* Column 5: Customer Ledger Balance Summary */}
                  <div className={`px-2.5 py-1.5 text-right rounded-lg border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/80 border-slate-800'
                    }`}>
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Customer Ledger</span>
                    <div className="text-[10px] text-slate-600 dark:text-slate-300 font-bold">
                      Old Bal: <span className="text-amber-700 dark:text-amber-400 font-mono font-black">Rs. {Number(currentInvoice.prevBalance || 0).toLocaleString()}</span>
                    </div>
                    <div className="text-[11px] text-slate-900 dark:text-white font-black">
                      New Bal: <span className="text-emerald-700 dark:text-emerald-400 font-mono font-black">Rs. {Number(currentInvoice.newBalance || (currentInvoice.prevBalance || 0) + (currentInvoice.balanceCredited || 0)).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* PRINT-ONLY DEDICATED OFFICIAL SALE INVOICE & PDF RECEIPT     */}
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
          #official-invoice-print-area, #official-invoice-print-area * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          #official-invoice-print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: white !important;
            color: black !important;
            padding: 0 !important;
            margin: 0 !important;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
          }
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
        }
      `}</style>

      {currentInvoice && (
        <div id="official-invoice-print-area" className="hidden print:block bg-white text-slate-900 font-sans p-0 max-w-4xl mx-auto space-y-6 relative" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
          {/* BIG RETURN WATERMARK ON PRINT */}
          {currentInvoice.isReturned && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30 select-none">
              <div className="transform -rotate-12 border-8 border-rose-600/30 text-rose-600/30 font-black text-8xl tracking-widest px-12 py-6 rounded-3xl uppercase font-mono">
                RETURN
              </div>
            </div>
          )}

          {/* Green Header Banner */}
          <div
            className={`p-6 rounded-lg text-white flex items-center relative overflow-hidden shadow-md ${
              invoiceConfig.logoAlign === 'center' || invoiceConfig.logoAlign === 'middle'
                ? 'flex-col text-center justify-center space-y-3'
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
              {currentInvoice.isReturned ? (
                <div className="inline-block bg-[#b91c1c] text-white font-black text-xs px-4 py-1.5 rounded-md uppercase tracking-wider shadow-sm" style={{ backgroundColor: '#b91c1c', color: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                  RETURNED SALE INVOICE
                </div>
              ) : (
                <div className="inline-block bg-[#c69214] text-slate-900 font-black text-xs px-4 py-1.5 rounded-md uppercase tracking-wider shadow-sm" style={{ backgroundColor: '#c69214', color: '#0f172a', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                  SALE INVOICE
                </div>
              )}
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
                  <strong className="text-slate-900 text-sm font-black">#{currentInvoice.invoiceNo}</strong>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>Date & Time</span>
                  <strong className="text-slate-800 font-bold">{currentInvoice.dateFormatted}, {currentInvoice.timeFormatted}</strong>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>Salesman</span>
                  <strong className="text-slate-900 font-bold">{currentInvoice.salesman || 'Counter Cashier'}</strong>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>Payment Status</span>
                  <span className="bg-emerald-100 text-emerald-800 font-black px-2.5 py-0.5 rounded text-[11px] uppercase" style={{ backgroundColor: '#d1fae5', color: '#065f46', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                    {currentInvoice.paymentMethod || 'CASH'}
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
                  <strong className="text-slate-900 font-black text-sm">{currentInvoice.customerName}</strong>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>Account Code</span>
                  <strong className="text-slate-800 font-bold">Acc #{currentInvoice.customerAccNo}</strong>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>Market / Address</span>
                  <strong className="text-slate-800 font-bold truncate max-w-[180px]">{currentInvoice.address}</strong>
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
                  {invoiceConfig.showBatchExpiry && <th className="py-2.5 px-3 text-center">BATCH & EXPIRY</th>}
                  <th className="py-2.5 px-3 text-center">S.T.P</th>
                  <th className="py-2.5 px-3 text-center">QTY</th>
                  <th className="py-2.5 px-3 text-center">BONUS</th>
                  <th className="py-2.5 px-3 text-center">DISC %</th>
                  <th className="py-2.5 px-4 text-right">NET AMOUNT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-xs">
                {invoiceRows.map((row, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                    <td className="py-2.5 px-3 text-center text-slate-500 font-bold">#{idx + 1}</td>
                    <td className="py-2.5 px-3 text-center text-slate-500 font-bold">#{row.code}</td>
                    <td className="py-2.5 px-4 text-left font-sans font-extrabold text-slate-900">
                      <div>{row.itemName}</div>
                      {invoiceConfig.showGenericName && row.genericName && (
                        <div className="text-[10px] text-slate-500 italic font-normal">Formula: {row.genericName}</div>
                      )}
                    </td>
                    {invoiceConfig.showBatchExpiry && (
                      <td className="py-2.5 px-3 text-center text-slate-600 font-mono">
                        <div className="font-extrabold text-slate-800 text-xs">{row.batch || row.batchNo || 'B-9902'}</div>
                        <div className="text-[9.5px] text-slate-500 font-semibold leading-tight">Exp: {row.expiry || row.expiryDate || row.expDate || '12/2028'}</div>
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-center text-slate-700">Rs. {parseFloat(row.stp || 0).toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-center font-extrabold text-slate-900">{row.qty}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-emerald-600">{row.bon || 0}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-amber-700">{row.disc}%</td>
                    <td className="py-2.5 px-4 text-right font-black text-slate-900 text-xs">
                      Rs. {parseFloat(row.netAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
              const cashVal = parseFloat(currentInvoice.cashPaid !== undefined ? currentInvoice.cashPaid : (currentInvoice.paymentMethod === 'Cash' ? currentInvoice.paidAmount : 0)) || 0;
              const bankVal = parseFloat(currentInvoice.bankPaid || 0);
              const creditVal = Math.max(0, (grandTotal || 0) - (cashVal + bankVal));

              return (
                <div className="w-80 border border-slate-300 rounded-xl overflow-hidden shadow-xs font-mono bg-white">
                  <div className="p-3.5 space-y-1.5 text-xs">
                    {/* 1. Old Balance (if customer has prior ledger balance) */}
                    {currentInvoice.prevBalance !== undefined && Number(currentInvoice.prevBalance) !== 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Old Balance</span>
                        <strong className="text-amber-800 font-bold">Rs. {Number(currentInvoice.prevBalance).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                      </div>
                    )}

                    {/* 2. Current Invoice Total */}
                    <div className="flex justify-between text-slate-600 font-bold">
                      <span>Current Invoice</span>
                      <strong className="text-slate-900">Rs. {Number(grandTotal || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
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
                        <strong className="text-indigo-700 font-black">Rs. {bankVal.toLocaleString('en-US', { minimumFractionDigits: 2 })} {currentInvoice.bankRef ? `[${currentInvoice.bankRef}]` : ''}</strong>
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
                    {currentInvoice.newBalance !== undefined && Number(currentInvoice.newBalance) !== 0 && (
                      <div className="flex justify-between text-slate-600 pt-1.5 border-t border-slate-200">
                        <span>Net Outstanding Balance</span>
                        <strong className="text-rose-700 font-black">Rs. {Number(currentInvoice.newBalance).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                      </div>
                    )}

                    {/* Return Status Line on Print */}
                    {currentInvoice.isReturned && (
                      <div className="flex justify-between text-slate-700 pt-1.5 border-t border-rose-200 bg-rose-50 px-2 py-1 rounded">
                        <span className="font-bold text-rose-800">Status</span>
                        <strong className="text-rose-700 font-black">RETURNED ({currentInvoice.returnRefundMethod})</strong>
                      </div>
                    )}
                  </div>

                  {/* GRAND TOTAL NET Banner */}
                  <div className="text-white p-3.5 flex justify-between items-center" style={{ backgroundColor: invoiceConfig.headerColor || '#0a5c43', color: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                    <span className="font-black text-xs uppercase tracking-wider">GRAND TOTAL NET</span>
                    <span className="text-amber-300 font-black text-xl" style={{ color: '#fcd34d' }}>
                      Rs. {Number(grandTotal || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Optional Barcode Footer */}
          {invoiceConfig.showBarcodeFooter && (
            <div className="text-center pt-4 border-t border-slate-200 font-mono text-xs text-slate-500">
              <div className="tracking-widest font-bold text-slate-700">||||| ||||||| |||||| ||||||||| ||||| ||||||</div>
              <div className="text-[10px] font-bold text-slate-600 mt-0.5">INVOICE BARCODE #{currentInvoice.invoiceNo}</div>
            </div>
          )}
        </div>
      )}

      {/* DOUBLE CONFIRMATION RETURN INVOICE MODAL (WIDE 2-COLUMN LAYOUT) */}
      {showReturnModal && currentInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs font-sans">
          <div className={`w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden font-mono ${isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0b1429] border-slate-700 text-slate-100'
            }`}>
            {/* Modal Header */}
            <div className="p-3.5 px-5 bg-rose-700 text-white flex items-center justify-between shrink-0 shadow-md">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-300 animate-pulse" />
                <h3 className="text-base font-black uppercase tracking-wide">
                  Confirm Sales Return — Invoice #{currentInvoice.invoiceNo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReturnModal(false)}
                className="text-white/80 hover:text-white font-black text-xl p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body - 2 Columns Horizontal Layout */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1">
              {/* Top Row: Customer & Return Amount Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Left: Invoice & Customer Info */}
                <div className={`p-3 rounded-xl border flex items-center justify-between ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'
                  }`}>
                  <div>
                    <span className="text-[10px] text-slate-400 block font-bold uppercase">Invoice No</span>
                    <strong className="text-base font-black text-slate-900 dark:text-blue-300">
                      #{currentInvoice.invoiceNo}
                    </strong>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block font-bold uppercase">Customer</span>
                    <strong className="text-sm font-black text-slate-800 dark:text-white block">
                      {currentInvoice.customerName}
                    </strong>
                    <span className="text-[10px] text-slate-500 font-bold">Acc #{currentInvoice.customerAccNo}</span>
                  </div>
                </div>

                {/* Right: Total Return Value */}
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 flex items-center justify-between text-rose-300">
                  <span className="font-bold text-xs uppercase">Total Return Amount:</span>
                  <span className="text-2xl font-black text-rose-400">
                    Rs. {Number(currentInvoice.totalBill || grandTotal).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Main 2-Column Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
                {/* Column 1: Return Actions & Impact + Notes */}
                <div className="space-y-3">
                  <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl">
                    <p className="font-extrabold text-amber-500 uppercase flex items-center gap-1.5 text-xs">
                      <span>📦</span> Return Actions & Impact:
                    </p>
                    <ul className="list-disc list-inside space-y-0.5 text-slate-700 dark:text-slate-300 text-[11px]">
                      <li><strong>All {invoiceRows.length} item(s)</strong> ({totalItemCount} units) restocked to inventory.</li>
                      <li>Daily sales revenue and profit will be deducted.</li>
                      <li>Invoice will be stamped with big <strong>RETURN</strong>.</li>
                    </ul>
                  </div>

                  {/* Reason Input */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-500 font-bold block uppercase">
                      Return Reason / Notes (Optional):
                    </label>
                    <input
                      type="text"
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                      placeholder="e.g. Customer returned items, batch defect..."
                      className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-rose-500 ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-slate-100'
                        }`}
                    />
                  </div>
                </div>

                {/* Column 2: Financial Refund or Ledger Update */}
                <div>
                  {String(currentInvoice.customerAccNo) === '1' || currentInvoice.customerName.toLowerCase().includes('counter') ? (
                    /* COUNTER SALE (CODE 1): Ask Cash or Bank */
                    <div className="space-y-2 p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30">
                      <label className="block font-black text-xs uppercase text-blue-400">
                        💵 Counter Sale: How are you paying refund to customer? *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setReturnRefundMethod('Cash')}
                          className={`py-2 px-3 rounded-xl font-extrabold text-xs border flex items-center justify-center gap-2 cursor-pointer transition-all ${returnRefundMethod === 'Cash'
                              ? 'bg-emerald-600 text-white border-emerald-500 shadow-md'
                              : isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-slate-900 border-slate-700 text-slate-300'
                            }`}
                        >
                          <span>💵 Cash Refund</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setReturnRefundMethod('BankTransfer')}
                          className={`py-2 px-3 rounded-xl font-extrabold text-xs border flex items-center justify-center gap-2 cursor-pointer transition-all ${returnRefundMethod === 'BankTransfer'
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                              : isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-slate-900 border-slate-700 text-slate-300'
                            }`}
                        >
                          <span>💳 Bank / Online</span>
                        </button>
                      </div>

                      {returnRefundMethod === 'BankTransfer' && (
                        <div className="space-y-1 pt-1">
                          <label className="text-[10px] text-slate-400 font-bold block">
                            Bank Reference / Tx ID (Optional):
                          </label>
                          <input
                            type="text"
                            value={returnBankRef}
                            onChange={(e) => setReturnBankRef(e.target.value)}
                            placeholder="e.g. Meezan IBFT, HBL Online..."
                            className={`w-full px-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-slate-100'
                              }`}
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    /* REGISTERED CUSTOMER (CODE != 1): Customer Balance Deduction */
                    (() => {
                      const currentLedger = Number(currentInvoice.newBalance || 0);
                      const billAmt = Number(currentInvoice.totalBill || grandTotal);
                      const updatedBal = currentLedger - billAmt;
                      const isNegative = updatedBal < 0;

                      return (
                        <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/30 space-y-2">
                          <span className="font-black text-xs uppercase text-purple-400 block">
                            👤 Customer Account Ledger Balance Update
                          </span>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500">Current Ledger Due:</span>
                            <strong className="text-amber-500 font-bold">
                              Rs. {currentLedger.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-rose-400 font-bold">Minus This Returned Bill:</span>
                            <strong className="text-rose-500 font-black">
                              - Rs. {billAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="border-t border-purple-500/30 pt-1.5 flex justify-between items-center text-sm font-black">
                            <span className="text-purple-300">Updated Balance After Return:</span>
                            <strong className={isNegative ? 'text-cyan-400 font-black text-base' : 'text-emerald-400 font-black text-base'}>
                              {isNegative
                                ? `- Rs. ${Math.abs(updatedBal).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                                : `Rs. ${updatedBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
                            </strong>
                          </div>
                          {isNegative && (
                            <div className="text-[10px] text-cyan-300 font-semibold bg-cyan-950/40 border border-cyan-700/40 p-1.5 rounded leading-tight">
                              💡 Customer paid Rs. {Number(currentInvoice.cashPaid || currentInvoice.paidAmount || 0).toLocaleString()} earlier. Crediting this bill leaves an advance balance of <strong>-Rs. {Math.abs(updatedBal).toLocaleString()}</strong>.
                            </div>
                          )}
                        </div>
                      );
                    })()
                  )}
                </div>
              </div>
            </div>

            {/* Modal Actions - ALWAYS VISIBLE AT BOTTOM */}
            <div className={`p-3.5 px-5 border-t flex flex-wrap items-center justify-between gap-3 shrink-0 ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-[#080f1e] border-slate-800'
              }`}>
              <span className="text-[11px] text-slate-500 font-semibold hidden sm:inline">
                Please review the return details before confirming.
              </span>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setShowReturnModal(false)}
                  disabled={returnSubmitting}
                  className="px-5 py-2 rounded-xl font-extrabold text-xs text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer transition-all"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleExecuteReturn}
                  disabled={returnSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg shadow-rose-600/30 flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                >
                  {returnSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      <span>Processing Return...</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4 text-white" />
                      <span>Yes, Confirm & Process Return</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
