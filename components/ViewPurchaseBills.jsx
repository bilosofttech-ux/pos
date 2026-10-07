'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Search, Calendar, FileText, User, RefreshCw, ChevronLeft, ChevronRight, Sun, Moon, ArrowUp, ArrowDown, ShieldCheck, Tag, Layers, Hash, Edit3, Printer, X, Plus, Trash2, Check, MapPin, Phone, Building2 } from 'lucide-react';
import apiClient from '../services/apiClient';

// ─────────────────────────────────────────────────────────────
// 📄 NEW A4 PURCHASE INVOICE TEMPLATE (Matching User PDF Design)
// ─────────────────────────────────────────────────────────────
function PurchaseInvoiceA4Document({ selectedPurchase, rawItems, companyProfile, selectedVendorOldBal }) {
  if (!selectedPurchase) return null;

  const pNoStr = String(selectedPurchase.purchaseNo || selectedPurchase.id || '1');
  const formattedInvoiceNo = pNoStr.startsWith('P') ? `#${pNoStr}` : `CARD #${pNoStr} (#P-${pNoStr.padStart(3, '0')})`;

  const pDate = new Date(selectedPurchase.createdAt || selectedPurchase.purchaseDate || Date.now());
  const formattedDate = !isNaN(pDate.getTime()) 
    ? pDate.toLocaleString('en-US', {
        month: 'numeric',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : new Date().toLocaleString();

  const supplierName = selectedPurchase.vendorName || (selectedPurchase.vendor ? selectedPurchase.vendor.name : 'General Vendor');
  const supplierCode = `#${selectedPurchase.vendor ? (selectedPurchase.vendor.vendorNo || '1') : '1'}`;
  const supplierArea = selectedPurchase.vendorArea || selectedPurchase.vendor?.area || 'Main Wholesale Market';
  const supplierAddress = selectedPurchase.vendorArea || selectedPurchase.vendor?.address || selectedPurchase.vendor?.area || 'Main Wholesale Market';

  const balVal = typeof selectedVendorOldBal === 'number' ? selectedVendorOldBal : 0;

  const totalQty = rawItems.reduce((sum, item) => sum + parseInt(item.quantity || item.qty1 || 1, 10), 0);
  const totalTax = rawItems.reduce((sum, item) => sum + parseFloat(item.salesTax || item.stax || 0), 0);
  const totalAmount = parseFloat(selectedPurchase.totalAmount || 0);

  return (
    <div 
      className="w-full bg-white text-slate-900 font-sans p-5 sm:p-7 space-y-3.5 select-text" 
      style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
    >
      {/* ───────────────────────────────────────────────────────────── */}
      {/* 1. EMERALD GREEN HEADER BANNER                                 */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div 
        className="rounded-2xl p-4 sm:p-5 text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-3 shadow-sm"
        style={{ 
          backgroundColor: '#0a5c43', 
          color: '#ffffff',
          WebkitPrintColorAdjust: 'exact', 
          printColorAdjust: 'exact' 
        }}
      >
        {/* Left: Brand Logo + Company Details */}
        <div className="flex items-center gap-3.5">
          <div 
            className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center font-black text-xl font-mono shadow-md shrink-0"
            style={{ 
              color: '#0a5c43',
              backgroundColor: '#ffffff',
              WebkitPrintColorAdjust: 'exact', 
              printColorAdjust: 'exact' 
            }}
          >
            {companyProfile?.logoUrl ? (
              <img src={companyProfile.logoUrl} alt="Logo" className="w-full h-full object-contain p-1 rounded-2xl" />
            ) : (
              'HB'
            )}
          </div>

          <div className="space-y-0.5">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight uppercase leading-none text-white">
              {companyProfile?.name || 'HUZAIFA BROTHERS'}
            </h1>
            <p 
              className="text-[11px] font-black uppercase tracking-widest pt-0.5"
              style={{ color: '#fbbf24' }}
            >
              {companyProfile?.tagline || 'SUB BRANCH OF ADIL MEDICOSE'}
            </p>
            <p className="text-[10.5px] text-emerald-100 font-sans pt-0.5">
              {companyProfile?.address || 'Shop 24, Abdul Medicine Market, Peshawar, Peshawar'}
            </p>
            <p className="text-[10.5px] text-emerald-100 font-mono">
              {companyProfile?.phone || '+92 332 5909293'} <span className="opacity-60">|</span> {companyProfile?.email || 'info@pharmacareerp.com'}
            </p>
          </div>
        </div>

        {/* Right: Blue Badge + Drug Lic / NTN Details */}
        <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0">
          <div 
            className="px-3.5 py-1 rounded-md font-black text-xs uppercase tracking-wider text-white shadow-sm"
            style={{ 
              backgroundColor: '#2563eb', 
              color: '#ffffff',
              WebkitPrintColorAdjust: 'exact', 
              printColorAdjust: 'exact' 
            }}
          >
            PURCHASE INVOICE
          </div>
          <div className="text-left md:text-right text-[10.5px] space-y-0.5 font-sans">
            <div className="text-white">
              <span className="opacity-90 font-medium">Drug Lic #: </span>
              <strong className="font-extrabold">{companyProfile?.drugLicNo || 'DL-KHI-2026-99'}</strong>
            </div>
            <div className="text-white">
              <span className="opacity-90 font-medium">NTN Tax #: </span>
              <strong className="font-extrabold">{companyProfile?.ntnTaxNo || 'NTN-8923411-9'}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2. SPECIFICATION CARDS (SIDE BY SIDE)                          */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs font-sans">
        {/* Left: Purchase Specifications */}
        <div 
          className="p-3.5 rounded-xl border border-slate-200 border-l-4 space-y-2"
          style={{ 
            backgroundColor: '#f8fafc',
            borderLeftColor: '#2563eb',
            WebkitPrintColorAdjust: 'exact', 
            printColorAdjust: 'exact' 
          }}
        >
          <div 
            className="font-black text-xs uppercase tracking-wider pb-1 border-b border-slate-200"
            style={{ color: '#2563eb' }}
          >
            PURCHASE SPECIFICATIONS
          </div>

          <div className="flex justify-between items-center text-slate-600">
            <span>Purchase Card / Invoice</span>
            <strong className="text-slate-900 font-extrabold text-sm">{formattedInvoiceNo}</strong>
          </div>

          <div className="flex justify-between items-center text-slate-600">
            <span>Date & Time</span>
            <strong className="text-slate-900 font-extrabold font-mono text-[11px]">{formattedDate}</strong>
          </div>

          <div className="flex justify-between items-center text-slate-600">
            <span>Payment Status</span>
            <span 
              className="px-2 py-0.5 rounded font-black text-[10px] tracking-wider uppercase border"
              style={{ 
                backgroundColor: '#fef3c7', 
                color: '#92400e',
                borderColor: '#fde68a',
                WebkitPrintColorAdjust: 'exact', 
                printColorAdjust: 'exact' 
              }}
            >
              {selectedPurchase.paymentStatus || selectedPurchase.paymentMethod || 'CREDIT'}
            </span>
          </div>
        </div>

        {/* Right: Supplier Information */}
        <div 
          className="p-3.5 rounded-xl border border-slate-200 border-l-4 space-y-1.5"
          style={{ 
            backgroundColor: '#f8fafc',
            borderLeftColor: '#2563eb',
            WebkitPrintColorAdjust: 'exact', 
            printColorAdjust: 'exact' 
          }}
        >
          <div 
            className="font-black text-xs uppercase tracking-wider pb-1 border-b border-slate-200"
            style={{ color: '#2563eb' }}
          >
            SUPPLIER INFORMATION
          </div>

          <div className="flex justify-between items-center text-slate-600">
            <span>Vendor Name</span>
            <strong className="text-slate-900 font-extrabold text-right truncate max-w-[200px]">{supplierName}</strong>
          </div>

          <div className="flex justify-between items-center text-slate-600">
            <span>Vendor Code</span>
            <strong className="text-slate-800 font-bold">{supplierCode}</strong>
          </div>

          <div className="flex justify-between items-center text-slate-600">
            <span>Area / Market</span>
            <strong className="text-cyan-700 bg-cyan-50 px-1.5 py-0.2 rounded border border-cyan-200 font-bold text-[10.5px]">
              📍 {supplierArea}
            </strong>
          </div>

          <div className="flex justify-between items-center text-slate-600">
            <span>Vendor Balance</span>
            <span 
              className={`font-black font-mono text-[10.5px] px-1.5 py-0.2 rounded border ${
                balVal > 0 
                  ? 'bg-rose-50 text-rose-800 border-rose-200' 
                  : balVal < 0 
                  ? 'bg-blue-50 text-blue-800 border-blue-200' 
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {balVal < 0 ? `- Rs. ${Math.abs(balVal).toFixed(2)} (Advance)` : `Rs. ${balVal.toFixed(2)}`}
            </span>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 3. ITEMS TABLE (MATCHING EXACT WINDOW 5 COLUMNS)               */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 shadow-xs">
        <table className="w-full text-left border-collapse text-xs font-sans">
          <thead>
            <tr 
              className="text-white text-[10.5px] font-black uppercase tracking-wider"
              style={{ 
                backgroundColor: '#2563eb', 
                color: '#ffffff',
                WebkitPrintColorAdjust: 'exact', 
                printColorAdjust: 'exact' 
              }}
            >
              <th className="py-2.5 px-2 text-center w-10 border-r border-blue-400/30">SR #</th>
              <th className="py-2.5 px-2 text-center w-14 border-r border-blue-400/30">CODE</th>
              <th className="py-2.5 px-3 text-left border-r border-blue-400/30">ITEM NAME</th>
              <th className="py-2.5 px-2 text-center w-20 border-r border-blue-400/30">BATCH</th>
              <th className="py-2.5 px-2 text-right w-22 border-r border-blue-400/30">S.T.P (RS.)</th>
              <th className="py-2.5 px-2 text-center w-12 border-r border-blue-400/30">QTY</th>
              <th className="py-2.5 px-2 text-center w-12 border-r border-blue-400/30">BONUS</th>
              <th className="py-2.5 px-2 text-center w-16 border-r border-blue-400/30 text-amber-300 font-black">DISC %</th>
              <th className="py-2.5 px-2 text-center w-16 border-r border-blue-400/30 text-emerald-300 font-black">EX.DISC %</th>
              <th className="py-2.5 px-2 text-center w-16 border-r border-blue-400/30">S.TAX</th>
              <th className="py-2.5 px-3 text-right w-28 font-black">NET AMOUNT (PKR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rawItems.map((item, idx) => {
              const itemName = item.product ? item.product.name : item.name || `Medicine Item #${idx + 1}`;
              const prodCode = item.product ? (item.product.productCode || item.code) : (item.code || idx + 1);
              const batchNo = item.batchNo || (item.product ? item.product.batchNo : item.batch) || 'B-101';
              
              const stpVal = parseFloat(item.stp !== undefined ? item.stp : (item.price || item.purchasePrice || 0));
              const qtyVal = parseInt(item.quantity !== undefined ? item.quantity : (item.qty1 || 1), 10);
              const bonVal = parseInt(item.bonus !== undefined ? item.bonus : (item.bon || 0), 10);

              const discStr = item.discount !== undefined ? String(item.discount) : (item.disc ? String(item.disc) : '0%');
              const discVal = discStr.includes('%') ? discStr : `${item.discount}%`;

              const exDiscStr = item.extraDiscount !== undefined ? String(item.extraDiscount) : (item.exDisc ? String(item.exDisc) : '0%');
              const exDiscVal = exDiscStr.includes('%') ? exDiscStr : `${item.extraDiscount}%`;

              const taxNum = parseFloat(item.salesTax !== undefined ? item.salesTax : (item.stax || 0));
              const taxVal = `Rs. ${taxNum.toFixed(2)}`;

              const netVal = parseFloat(item.netAmount !== undefined ? item.netAmount : (item.net || 0));

              return (
                <tr 
                  key={idx} 
                  className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}
                >
                  <td className="py-2 px-2 text-center text-slate-400 font-bold border-r border-slate-200">#{idx + 1}</td>
                  <td className="py-2 px-2 text-center text-slate-500 font-bold border-r border-slate-200">#{prodCode}</td>
                  <td className="py-2 px-3 text-left font-black text-slate-900 border-r border-slate-200">{itemName}</td>
                  <td className="py-2 px-2 text-center font-mono text-slate-700 border-r border-slate-200">{batchNo}</td>
                  <td className="py-2 px-2 text-right font-mono text-slate-800 border-r border-slate-200">
                    Rs. {stpVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2 px-2 text-center font-extrabold text-slate-900 border-r border-slate-200">{qtyVal}</td>
                  <td className="py-2 px-2 text-center font-bold text-slate-600 border-r border-slate-200">{bonVal}</td>
                  <td className="py-2 px-2 text-center font-black text-amber-600 border-r border-slate-200">
                    {discVal}
                  </td>
                  <td className="py-2 px-2 text-center font-black text-emerald-600 border-r border-slate-200">
                    {exDiscVal}
                  </td>
                  <td className="py-2 px-2 text-center font-mono text-slate-700 border-r border-slate-200">
                    {taxVal}
                  </td>
                  <td className="py-2 px-3 text-right font-black font-mono text-slate-900">
                    Rs. {netVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 4. PURCHASE TERMS & FINANCIAL TOTALS (SIDE BY SIDE)            */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
        {/* Left: Purchase Terms */}
        <div className="space-y-2 pt-1 text-slate-600 text-[11px] font-sans leading-relaxed">
          <div 
            className="font-black text-xs uppercase tracking-wider"
            style={{ color: '#2563eb' }}
          >
            PURCHASE TERMS
          </div>
          <ul className="space-y-1.5 list-none pl-0">
            <li className="flex items-start gap-1.5">
              <span className="text-slate-400">•</span>
              <span>Goods received are subject to verification of batch, quantity, and expiry against this invoice.</span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="text-slate-400">•</span>
              <span>Cold-chain items must be confirmed for proper storage condition on receipt.</span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="text-slate-400">•</span>
              <span>Any discrepancy must be reported to the supplier within 48 hours of receipt.</span>
            </li>
          </ul>
        </div>

        {/* Right: Summary Box */}
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 shadow-xs font-sans text-xs">
          <div className="p-3.5 space-y-2">
            <div className="flex justify-between items-center text-slate-600">
              <span>Total Line Items</span>
              <strong className="text-slate-900 font-bold">{rawItems.length} Product{rawItems.length === 1 ? '' : 's'}</strong>
            </div>
            <div className="flex justify-between items-center text-slate-600">
              <span>Total Quantity</span>
              <strong className="text-slate-900 font-bold">{totalQty} Units</strong>
            </div>
            <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200">
              <span>Amount Payable</span>
              <strong className="text-slate-900 font-extrabold font-mono">
                Rs. {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </strong>
            </div>
          </div>

          {/* Grand Total Net Banner */}
          <div 
            className="p-3 px-4 flex items-center justify-between text-white"
            style={{ 
              backgroundColor: '#2563eb', 
              color: '#ffffff',
              WebkitPrintColorAdjust: 'exact', 
              printColorAdjust: 'exact' 
            }}
          >
            <span className="font-black text-xs uppercase tracking-wider">
              GRAND TOTAL NET
            </span>
            <span 
              className="text-xl font-black font-mono tracking-tight"
              style={{ color: '#fcd34d' }}
            >
              Rs. {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 5. SIGNATURES                                                  */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-12 pt-12 pb-3 font-mono text-[11px] text-center">
        <div className="border-t border-slate-300 pt-2 font-bold text-slate-500 uppercase tracking-wider">
          RECEIVED BY / STORE STAMP
        </div>
        <div className="border-t border-slate-300 pt-2 font-bold text-slate-500 uppercase tracking-wider">
          SUPPLIER / AUTHORIZED SIGN
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 6. SYSTEM FOOTER                                               */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="border-t border-slate-200 pt-2 text-center text-[10px] text-slate-400 font-sans">
        {companyProfile?.name || 'Huzaifa Brothers'} · Generated by POS Desktop Application · This is a system-generated document
      </div>
    </div>
  );
}

export default function ViewPurchaseBills({ onEditPurchase }) {
  const [purchases, setPurchases] = useState([]);
  const [supplierAgingList, setSupplierAgingList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchCardInput, setSearchCardInput] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedItemIndex, setSelectedItemIndex] = useState(-1);
  const [themeMode, setThemeMode] = useState('light'); // 'light' | 'dark'
  const [notification, setNotification] = useState(null);

  // Print Settings & Preview Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printFormat, setPrintFormat] = useState('laser'); // 'laser' | 'thermal'

  // Dynamic Company Profile
  const [companyProfile, setCompanyProfile] = useState({
    name: 'HUZAIFA BROTHERS',
    tagline: 'SUB BRANCH OF ADIL MEDICOSE',
    address: 'Shop 24, Abdul Medicine Market, Peshawar, Peshawar',
    phone: '+92 332 5909293',
    email: 'info@pharmacareerp.com',
    drugLicNo: 'DL-KHI-2026-99',
    ntnTaxNo: 'NTN-8923411-9',
    logoUrl: '',
  });

  useEffect(() => {
    apiClient.get('/company')
      .then((res) => {
        if (res && res.name) {
          setCompanyProfile({
            name: res.name || 'HUZAIFA BROTHERS',
            tagline: res.tagline || 'SUB BRANCH OF ADIL MEDICOSE',
            address: res.address || 'Shop 24, Abdul Medicine Market, Peshawar, Peshawar',
            phone: res.phone || '+92 332 5909293',
            email: res.email || 'info@pharmacareerp.com',
            drugLicNo: res.drugLicNo || 'DL-KHI-2026-99',
            ntnTaxNo: res.ntnTaxNo || 'NTN-8923411-9',
            logoUrl: res.logoUrl || res.logo || '',
          });
        }
      })
      .catch(() => {});
  }, []);

  const searchInputRef = useRef(null);
  const itemRefs = useRef([]);

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  // Fetch Purchase Bills & Supplier Aging from PostgreSQL Backend
  const fetchPurchases = async () => {
    setLoading(true);
    try {
      const [data, suppData] = await Promise.all([
        apiClient.get('/purchases'),
        apiClient.get('/accounts/supplier-aging'),
      ]);

      if (Array.isArray(suppData)) {
        setSupplierAgingList(suppData);
      }

      if (Array.isArray(data)) {
        const sorted = [...data].sort((a, b) => {
          const numA = parseInt(a.purchaseNo || a.id, 10);
          const numB = parseInt(b.purchaseNo || b.id, 10);
          if (!isNaN(numA) && !isNaN(numB)) return numB - numA;
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });

        setPurchases(sorted);
        setSelectedIndex(0);
        setSelectedItemIndex(-1);
      }
    } catch (err) {
      console.warn('Failed to fetch purchase bills:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchases();
  }, []);

  const selectedPurchase = purchases[selectedIndex] || purchases[0] || null;
  const rawItems = selectedPurchase && selectedPurchase.items ? selectedPurchase.items : [];

  const selectedVendorAging = useMemo(() => {
    if (!selectedPurchase || !supplierAgingList.length) return null;
    const vName = selectedPurchase.vendor ? selectedPurchase.vendor.name : selectedPurchase.vendorName;
    const vNo = selectedPurchase.vendor ? String(selectedPurchase.vendor.vendorNo) : '';
    return supplierAgingList.find(
      (s) =>
        (vNo && String(s.vendorNo) === vNo) ||
        (s.name && vName && s.name.toLowerCase().trim() === vName.toLowerCase().trim())
    );
  }, [selectedPurchase, supplierAgingList]);

  const selectedVendorOldBal = useMemo(() => {
    const rawBal = selectedVendorAging ? (selectedVendorAging.netPayable !== undefined ? selectedVendorAging.netPayable : 0) : 0;
    const billAmt = parseFloat(selectedPurchase?.totalAmount || 0);
    // Since selectedPurchase is already posted to the database ledger, subtract billAmt to get true Old Balance BEFORE this bill
    return rawBal - billAmt;
  }, [selectedVendorAging, selectedPurchase]);

  const totalPurchaseNetDue = useMemo(() => {
    const billAmt = parseFloat(selectedPurchase?.totalAmount || 0);
    return selectedVendorOldBal + billAmt;
  }, [selectedVendorOldBal, selectedPurchase]);

  useEffect(() => {
    setSelectedItemIndex(-1);
  }, [selectedIndex]);

  useEffect(() => {
    if (selectedItemIndex >= 0 && itemRefs.current[selectedItemIndex]) {
      itemRefs.current[selectedItemIndex].scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      });
    }
  }, [selectedItemIndex]);

  // Keyboard navigation callback
  const handleKeyDown = useCallback(
    (e) => {
      if (isPrintModalOpen) return;
      if (document.activeElement === searchInputRef.current) return;
      if (purchases.length === 0) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, purchases.length - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (rawItems.length > 0) {
          setSelectedItemIndex((prev) => (prev < 0 ? 0 : Math.min(prev + 1, rawItems.length - 1)));
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (rawItems.length > 0) {
          setSelectedItemIndex((prev) => (prev < 0 ? rawItems.length - 1 : Math.max(prev - 1, 0)));
        }
      }
    },
    [purchases.length, rawItems.length, isPrintModalOpen]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleCardSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const q = searchCardInput.trim();
      if (!q) return;

      const matchedIndex = purchases.findIndex(
        (p) => String(p.purchaseNo) === q || String(p.id) === q
      );

      if (matchedIndex !== -1) {
        setSelectedIndex(matchedIndex);
      } else {
        const nameMatchIndex = purchases.findIndex(
          (p) => p.vendor && p.vendor.name.toLowerCase().includes(q.toLowerCase())
        );
        if (nameMatchIndex !== -1) {
          setSelectedIndex(nameMatchIndex);
        }
      }
    }
  };

  // 1. EDIT BUTTON: PASSES SELECTED PURCHASE BILL TO WINDOW 3 (AddProductForm)
  const handleOpenEditModal = () => {
    if (!selectedPurchase) return;
    if (onEditPurchase) {
      onEditPurchase(selectedPurchase);
    }
  };

  // 2. TRIGGER PRINT
  const handlePrintNow = () => {
    window.print();
  };

  const isLight = themeMode === 'light';
  const olderCardObj = selectedIndex < purchases.length - 1 ? purchases[selectedIndex + 1] : null;
  const newerCardObj = selectedIndex > 0 ? purchases[selectedIndex - 1] : null;

  return (
    <div className={`min-h-screen font-sans p-3 md:p-4 flex flex-col justify-between select-none transition-colors duration-300 ${isLight ? 'bg-[#edf2f7] text-slate-900' : 'bg-[#04060c] text-slate-100'
      }`}>
      {/* ───────────────────────────────────────────────────────────── */}
      {/* PRINT-ONLY CSS INJECTION: HIDES ENTIRE UI & SHOWS CLEAN SHEET   */}
      {/* ───────────────────────────────────────────────────────────── */}
      <style>{`
        @media print {
          /* Hide all application elements */
          body * {
            visibility: hidden !important;
          }
          
          /* Show ONLY the printable purchase bill container */
          #printable-purchase-bill-container,
          #printable-purchase-bill-container * {
            visibility: visible !important;
          }

          #printable-purchase-bill-container {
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
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          ${printFormat === 'thermal'
          ? `
            @page {
              size: 80mm auto;
              margin: 0mm;
            }
            #printable-purchase-bill-container {
              width: 78mm !important;
              margin: 0 auto !important;
              padding: 3mm !important;
              font-family: 'Courier New', Courier, monospace !important;
              font-size: 10px !important;
              color: #000 !important;
            }
          `
          : `
            @page {
              size: A4 portrait;
              margin: 6mm 8mm;
            }
            #printable-purchase-bill-container {
              width: 100% !important;
              padding: 0 !important;
              font-family: system-ui, -apple-system, sans-serif !important;
              color: #000 !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          `
        }
        }
      `}</style>

      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-16 right-6 z-50 bg-emerald-800 text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce border border-emerald-500">
          <ShieldCheck className="w-4 h-4 text-emerald-300" />
          <span>{notification}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto w-full flex-1 min-h-0 flex flex-col space-y-2 overflow-hidden">
        {/* ───────────────────────────────────────────────────────────── */}
        {/* COMPACT TOP BAR: PURCHASE VIEW WINDOW & NAVIGATION            */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={`border rounded-xl px-3.5 py-2 flex flex-col sm:flex-row items-center justify-between gap-2 shadow-xs transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.12)]'
          }`}>
          {/* Main Title & Indicator Badges */}
          <div className="flex items-center gap-2.5">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-sm shadow-xs ${isLight ? 'bg-[#1e293b] text-cyan-300' : 'bg-gradient-to-br from-cyan-600 to-teal-700 text-white'
              }`}>
              📜
            </div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-sm tracking-wide uppercase">
                PURCHASE VIEW WINDOW
              </h1>
              <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-mono font-extrabold border ${isLight ? 'bg-cyan-100 text-cyan-900 border-cyan-300' : 'bg-cyan-950 text-cyan-300 border-cyan-800'
                }`}>
                CARD {selectedIndex + 1} OF {purchases.length}
              </span>
            </div>
          </div>

          {/* EDIT & PRINT BUTTONS IN TOP BAR */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenEditModal}
              disabled={!selectedPurchase}
              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-extrabold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Edit Current Purchase Bill in Window 3 Engine"
            >
              <Edit3 className="w-4 h-4" />
              <span>EDIT BILL</span>
            </button>

            <button
              onClick={() => setIsPrintModalOpen(true)}
              disabled={!selectedPurchase}
              className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-extrabold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Print Current Purchase Bill (Laser or Thermal Printer)"
            >
              <Printer className="w-4 h-4" />
              <span>PRINT BILL</span>
            </button>
          </div>

          {/* Jump to Card & Date Filter Inputs */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            {/* Jump to Date Filter */}
            <div className="flex items-center gap-1">
              <input
                type="date"
                onChange={(e) => {
                  const targetDate = e.target.value;
                  if (!targetDate) return;
                  const matchIdx = purchases.findIndex((p) => {
                    const rawDate = p.purchaseDate || p.createdAt;
                    if (!rawDate) return false;
                    const d = new Date(rawDate);
                    const y = d.getFullYear();
                    const m = String(d.getMonth() + 1).padStart(2, '0');
                    const day = String(d.getDate()).padStart(2, '0');
                    return `${y}-${m}-${day}` === targetDate;
                  });
                  if (matchIdx !== -1) {
                    setSelectedIndex(matchIdx);
                    showToast(`📅 Found Card #${purchases[matchIdx].purchaseNo || purchases[matchIdx].id} on ${targetDate}`);
                  } else {
                    showToast(`ℹ️ No purchase bills recorded on ${targetDate}`);
                  }
                }}
                className={`px-2 py-1 rounded-lg font-bold text-xs border focus:outline-none focus:ring-1 cursor-pointer ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500'
                    : 'bg-[#050b17] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                }`}
                title="Jump to Bill on Selected Date"
              />
            </div>

            {/* Jump to Card Input */}
            <div className="relative w-36">
              <input
                ref={searchInputRef}
                type="text"
                value={searchCardInput}
                onChange={(e) => setSearchCardInput(e.target.value)}
                onKeyDown={handleCardSearchKeyDown}
                placeholder="Jump Card # (e.g. 2)..."
                className={`w-full pl-7 pr-2.5 py-1 rounded-lg font-bold text-xs border focus:outline-none focus:ring-1 ${isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:ring-cyan-500'
                    : 'bg-[#050b17] border-slate-700 text-cyan-200 focus:ring-cyan-400'
                  }`}
                title="Type Card Number (1, 2, 3) and press Enter"
              />
              <Hash className="w-3 h-3 text-slate-400 absolute left-2 top-2" />
            </div>

            {/* BACKWARD / OLDER Card Button (← Left Arrow) */}
            <button
              onClick={() => setSelectedIndex((prev) => Math.min(prev + 1, purchases.length - 1))}
              disabled={selectedIndex === purchases.length - 1}
              className={`px-2.5 py-1 rounded-lg border text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-xs ${selectedIndex === purchases.length - 1
                  ? 'opacity-40 cursor-not-allowed bg-slate-100 text-slate-400 border-slate-200'
                  : isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                    : 'bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border-cyan-800'
                }`}
              title="Move Backward to Older Card (Shortcut: Left Arrow ←)"
            >
              <ChevronLeft className="w-3.5 h-3.5 text-cyan-500" />
              <span>← ({olderCardObj ? `CARD #${olderCardObj.purchaseNo || olderCardObj.id}` : 'END'})</span>
            </button>

            {/* FORWARD / NEWER Card Button (→ Right Arrow) */}
            <button
              onClick={() => setSelectedIndex((prev) => Math.max(prev - 1, 0))}
              disabled={selectedIndex === 0}
              className={`px-2.5 py-1 rounded-lg border text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-xs ${selectedIndex === 0
                  ? 'opacity-40 cursor-not-allowed bg-slate-100 text-slate-400 border-slate-200'
                  : isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                    : 'bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border-cyan-800'
                }`}
              title="Move Forward to Newer Card (Shortcut: Right Arrow →)"
            >
              <span>({newerCardObj ? `CARD #${newerCardObj.purchaseNo || newerCardObj.id}` : 'LATEST'}) →</span>
              <ChevronRight className="w-3.5 h-3.5 text-cyan-500" />
            </button>

            {/* Refresh Button */}
            <button
              onClick={fetchPurchases}
              className={`p-1.5 rounded-lg border font-bold text-xs transition-all cursor-pointer ${isLight
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                  : 'bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border-cyan-800'
                }`}
              title="Refresh Purchase Bills"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {/* Theme Toggle Button */}
            <button
              onClick={() => setThemeMode(isLight ? 'dark' : 'light')}
              className={`p-1.5 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-[#0e1c30] hover:bg-[#152a48] text-cyan-300 border-cyan-500/50'
                }`}
              title="Toggle Light / Dark Theme"
            >
              {isLight ? <Moon className="w-3.5 h-3.5 text-indigo-600" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
            </button>
          </div>
        </div>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* COMPACT VENDOR & PROMINENT BIGGER CARD NUMBER STRIP           */}
        {/* ───────────────────────────────────────────────────────────── */}
        {selectedPurchase ? (
          <div className={`border rounded-xl p-2.5 shadow-xs flex-1 min-h-0 flex flex-col justify-between overflow-hidden transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-cyan-500/40'
            }`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                {/* PROMINENT BIGGER CARD NUMBER BADGE */}
                <span className={`font-mono font-black text-xl md:text-2xl px-4 py-1.5 rounded-xl border shadow-sm ${isLight ? 'bg-[#1e293b] text-cyan-300 border-slate-700' : 'bg-cyan-950 text-cyan-300 border-cyan-700'
                  }`}>
                  CARD #{selectedPurchase.purchaseNo || selectedPurchase.id}
                </span>

                <div className="flex items-baseline gap-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400">VENDOR:</span>
                  <h2 className={`font-black text-lg ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    {selectedPurchase.vendor ? selectedPurchase.vendor.name : selectedPurchase.vendorName || 'General Vendor'}
                  </h2>
                </div>
              </div>

              {/* Extended Vendor Info */}
              <div className="flex items-center gap-6 text-xs font-mono">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase mr-1">VENDOR CODE:</span>
                  <strong className={isLight ? 'text-slate-900' : 'text-slate-200'}>
                    #{selectedPurchase.vendor ? selectedPurchase.vendor.vendorNo : '1'}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase mr-1">AREA / MARKET:</span>
                  <strong className="text-cyan-600 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
                    📍 {selectedPurchase.vendor?.area || 'Main Wholesale Market'}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase mr-1">DATE:</span>
                  <strong className={isLight ? 'text-slate-900' : 'text-cyan-300'}>
                    {new Date(selectedPurchase.createdAt || selectedPurchase.purchaseDate).toLocaleString('en-US', {
                      month: 'numeric',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </strong>
                </div>

                {/* Live Vendor Balance Badge */}
                <div
                  className={`font-bold px-2.5 py-0.5 rounded-lg border text-[11px] font-mono flex items-center gap-1 shadow-xs ${
                    selectedVendorOldBal > 0
                      ? isLight ? 'bg-rose-100 text-rose-900 border-rose-300' : 'bg-rose-950/80 text-rose-300 border-rose-800'
                      : selectedVendorOldBal < 0
                      ? isLight ? 'bg-blue-100 text-blue-900 border-blue-300' : 'bg-blue-950/80 text-cyan-300 border-blue-800'
                      : isLight ? 'bg-emerald-100 text-emerald-900 border-emerald-300' : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                  }`}
                  title={selectedVendorOldBal < 0 ? 'Advance payment made to vendor' : 'Outstanding balance payable to vendor'}
                >
                  <span className="text-[10px]">{selectedVendorOldBal > 0 ? '🔴 Bal Due:' : selectedVendorOldBal < 0 ? '🔵 Advance Paid:' : '🟢 Bal:'}</span>
                  <span className="font-black">
                    {selectedVendorOldBal < 0
                      ? `- Rs. ${Math.abs(selectedVendorOldBal).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                      : `Rs. ${selectedVendorOldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                    }
                  </span>
                </div>
              </div>
            </div>

            {/* ───────────────────────────────────────────────────────────── */}
            {/* EXPANDED VIEWPORT DATAGRID TABLE FOR 60-70 PRODUCTS           */}
            {/* ───────────────────────────────────────────────────────────── */}
            <div className={`border rounded-xl overflow-hidden flex-1 min-h-0 flex flex-col my-2 transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#040812] border-slate-800'
              }`}>
              <div className="overflow-x-auto overflow-y-auto min-h-0 flex-1">
                <table className="w-full text-left border-collapse font-sans text-xs">
                  <thead>
                    <tr className={`border-b font-black uppercase tracking-wider text-[11px] select-none sticky top-0 z-10 ${isLight ? 'bg-[#e0f2fe] border-slate-300 text-[#0f172a]' : 'bg-[#091122] border-cyan-500/40 text-teal-300'
                      }`}>
                      <th className="py-2.5 px-3 text-center w-12 border-r border-slate-300/60">SR #</th>
                      <th className="py-2.5 px-4 text-center w-20 border-r border-slate-300/60">CODE</th>
                      <th className="py-2.5 px-4 text-left border-r border-slate-300/60">ITEM NAME</th>
                      <th className="py-2.5 px-3 text-center border-r border-slate-300/60">BATCH</th>
                      <th className="py-2.5 px-3 text-center border-r border-slate-300/60">S.T.P (RS.)</th>
                      <th className="py-2.5 px-3 text-center border-r border-slate-300/60">QTY</th>
                      <th className="py-2.5 px-3 text-center border-r border-slate-300/60">BONUS</th>
                      <th className="py-2.5 px-3 text-center border-r border-slate-300/60 font-bold text-amber-700">DISC %</th>
                      <th className="py-2.5 px-3 text-center border-r border-slate-300/60 font-bold text-emerald-700">EX.DISC %</th>
                      <th className="py-2.5 px-3 text-center border-r border-slate-300/60">S.TAX</th>
                      <th className="py-2.5 px-4 text-right font-black">NET AMOUNT (PKR)</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800/40'}`}>
                    {rawItems.length > 0 ? (
                      rawItems.map((item, idx) => {
                        const isSelectedRow = idx === selectedItemIndex;
                        const isEven = idx % 2 === 0;
                        const itemName = item.product ? item.product.name : item.name || `Medicine Item #${idx + 1}`;
                        const prodCode = item.product ? item.product.productCode : item.code || idx + 1;
                        const batchNo = item.product ? item.product.batchNo || 'B-101' : item.batch || 'B-101';
                        const stpVal = item.stp !== undefined ? item.stp : item.price || 0;
                        const qtyVal = item.quantity !== undefined ? item.quantity : item.qty1 || 1;
                        const bonVal = item.bonus !== undefined ? item.bonus : item.bon || 0;
                        const discVal = item.discount !== undefined ? (String(item.discount).includes('%') ? item.discount : `${item.discount}%`) : item.disc || '0%';
                        const exDiscVal = item.extraDiscount !== undefined ? (String(item.extraDiscount).includes('%') ? item.extraDiscount : `${item.extraDiscount}%`) : item.exDisc || '0%';
                        const taxVal = item.salesTax !== undefined ? item.salesTax : item.stax || 0;
                        const netVal = item.netAmount !== undefined ? item.netAmount : item.net || 0;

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
                                  ? isEven ? 'bg-white hover:bg-slate-100' : 'bg-[#f8fafc] hover:bg-slate-100'
                                  : isEven ? 'bg-[#080f1e] hover:bg-[#15233b]' : 'bg-[#0d162b] hover:bg-[#15233b]'
                              }`}
                          >
                            <td className={`py-2 px-3 text-center font-mono font-bold border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-500 border-slate-200' : 'text-slate-500 border-slate-800/40'
                              }`}>
                              #{idx + 1}
                            </td>
                            <td className={`py-2 px-4 text-center font-mono font-black border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-700 border-slate-200' : 'text-cyan-400 border-slate-800/40'
                              }`}>
                              #{prodCode}
                            </td>
                            <td className={`py-2 px-4 text-left font-bold border-r ${isSelectedRow ? 'text-white font-black' : isLight ? 'text-[#0f172a] border-slate-200' : 'text-slate-100 border-slate-800/40'
                              }`}>
                              {itemName}
                            </td>
                            <td className={`py-2 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-400 border-slate-800/40'
                              }`}>
                              {batchNo}
                            </td>
                            <td className={`py-2 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-300 border-slate-800/40'
                              }`}>
                              Rs. {parseFloat(stpVal).toFixed(2)}
                            </td>
                            <td className={`py-2 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white font-black' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-200 border-slate-800/40'
                              }`}>
                              {qtyVal}
                            </td>
                            <td className={`py-2 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-400 border-slate-800/40'
                              }`}>
                              {bonVal}
                            </td>
                            <td className={`py-2 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white font-black' : isLight ? 'text-amber-800 border-slate-200' : 'text-amber-400 border-slate-800/40'
                              }`}>
                              {discVal}
                            </td>
                            <td className={`py-2 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white font-black' : isLight ? 'text-emerald-800 border-slate-200' : 'text-emerald-400 border-slate-800/40'
                              }`}>
                              {exDiscVal}
                            </td>
                            <td className={`py-2 px-3 text-center font-mono border-r ${isSelectedRow ? 'text-white' : isLight ? 'text-slate-800 border-slate-200' : 'text-slate-400 border-slate-800/40'
                              }`}>
                              Rs. {parseFloat(taxVal).toFixed(2)}
                            </td>
                            <td className={`py-2 px-4 text-right font-mono font-black text-xs ${isSelectedRow ? 'text-white text-sm' : isLight ? 'text-[#0f172a]' : 'text-emerald-300'
                              }`}>
                              Rs. {parseFloat(netVal).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="11" className="py-12 text-center text-slate-400 font-semibold">
                          No product items recorded in this bill.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* COMPACT FOOTER SUMMARY STRIP */}
            <div className={`border rounded-xl p-2.5 flex items-center justify-between shadow-2xs transition-colors ${isLight ? 'bg-white border-slate-300' : 'bg-[#050b17] border-cyan-900 shadow-inner'
              }`}>
              <div className={`font-mono font-black text-xs px-4 py-1.5 rounded-lg border ${isLight ? 'bg-slate-100 border-slate-300 text-[#0f172a]' : 'bg-[#0b1629] border-cyan-500/60 text-cyan-300'
                }`}>
                TOTAL : {rawItems.length} PRODUCTS IN BILL ({rawItems.reduce((sum, i) => sum + parseInt(i.quantity || i.qty1 || 1, 10), 0)} TOTAL UNITS) {selectedItemIndex >= 0 ? `(ACTIVE ROW: #${selectedItemIndex + 1})` : ''}
              </div>

              <div className="hidden md:flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                <span>Press Down (<kbd className="px-1 py-0.5 bg-slate-200 text-slate-900 font-bold rounded text-[10px]">↓</kbd>) or Up (<kbd className="px-1 py-0.5 bg-slate-200 text-slate-900 font-bold rounded text-[10px]">↑</kbd>) Arrow to highlight table items</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono">
                <div className={`border rounded-lg px-3 py-1 text-right shadow-2xs ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-[#081020] border-slate-800'}`}>
                  <span className="text-[8px] font-black uppercase text-cyan-500 block">1. Bill Total</span>
                  <span className={`text-xs font-black ${isLight ? 'text-slate-900' : 'text-cyan-300'}`}>
                    Rs. {parseFloat(selectedPurchase.totalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className={`border rounded-lg px-3 py-1 text-right shadow-2xs ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-[#081020] border-slate-800'}`}>
                  <span className="text-[8px] font-black uppercase text-amber-500 block">2. Vendor Old Bal</span>
                  <span className={`text-xs font-black ${selectedVendorOldBal < 0 ? 'text-blue-500' : selectedVendorOldBal > 0 ? 'text-rose-500' : 'text-slate-400'}`}>
                    {selectedVendorOldBal < 0
                      ? `- Rs. ${Math.abs(selectedVendorOldBal).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                      : `Rs. ${selectedVendorOldBal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                    }
                  </span>
                </div>

                <div className={`border-2 rounded-xl px-4 py-1 text-right shadow-sm ${isLight ? 'border-sky-400 bg-[#e0f2fe]' : 'border-emerald-400 bg-gradient-to-br from-[#04281b] to-[#071f16]'}`}>
                  <span className={`text-[8.5px] font-black uppercase tracking-wider block ${isLight ? 'text-[#0369a1]' : 'text-emerald-400'}`}>
                    3. Net Payable (PKR)
                  </span>
                  <span className={`font-mono font-black text-base md:text-lg ${totalPurchaseNetDue < 0 ? 'text-blue-400' : isLight ? 'text-[#0f172a]' : 'text-emerald-300 drop-shadow-[0_0_10px_rgba(52,211,153,0.5)]'}`}>
                    {totalPurchaseNetDue < 0
                      ? `- Rs. ${Math.abs(totalPurchaseNetDue).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                      : `Rs. ${totalPurchaseNetDue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    }
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-24 text-center text-slate-400 space-y-3 bg-white border border-slate-300 rounded-xl shadow-xs">
            <Layers className="w-10 h-10 text-cyan-500 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">No Purchase Bills Recorded Yet</h3>
          </div>
        )}
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* FULL-SCREEN LIVE PRINT PREVIEW MODAL WITH COMPACT SELECTOR    */}
      {/* ───────────────────────────────────────────────────────────── */}
      {isPrintModalOpen && selectedPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 bg-slate-950/85 backdrop-blur-xs">
          <div className="bg-white border border-slate-300 rounded-2xl w-full max-w-6xl h-[97vh] flex flex-col shadow-2xl text-slate-900 overflow-hidden">
            {/* Compact Modal Header with Integrated Format Switcher */}
            <div className="bg-indigo-900 text-white px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-md">
              <div className="flex items-center gap-2.5">
                <Printer className="w-5 h-5 text-indigo-300" />
                <h3 className="font-extrabold text-sm sm:text-base tracking-wide">
                  PRINT PURCHASE BILL CARD #{selectedPurchase.purchaseNo}
                </h3>
              </div>

              {/* Compact Sleek Format Switcher */}
              <div className="flex items-center gap-2 bg-indigo-950/80 p-1 rounded-xl border border-indigo-700/50">
                <button
                  type="button"
                  onClick={() => setPrintFormat('laser')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    printFormat === 'laser'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-indigo-200 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Laser / A4 Full Page</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPrintFormat('thermal')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    printFormat === 'thermal'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-indigo-200 hover:text-white'
                  }`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Thermal (80mm Roll)</span>
                </button>
              </div>

              {/* Quick Actions */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrintNow}
                  className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>PRINT NOW</span>
                </button>
                <button 
                  onClick={() => setIsPrintModalOpen(false)} 
                  className="text-slate-300 hover:text-white cursor-pointer font-black text-xl p-1"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body: FULL-SCREEN INVOICE PREVIEW */}
            <div className="flex-1 p-2 sm:p-4 overflow-y-auto bg-slate-200/90 flex justify-center items-start">
              {printFormat === 'laser' ? (
                /* Full-Width Laser A4 Invoice */
                <div className="w-full max-w-4xl bg-white shadow-2xl rounded-2xl overflow-hidden border border-slate-300 my-1">
                  <PurchaseInvoiceA4Document 
                    selectedPurchase={selectedPurchase} 
                    rawItems={rawItems} 
                    companyProfile={companyProfile} 
                    selectedVendorOldBal={selectedVendorOldBal}
                  />
                </div>
              ) : (
                /* 🖨️ HIGH-PRECISION THERMAL 80mm RECEIPT PREVIEW */
                <div className="w-[320px] mx-auto p-3 font-mono text-[10px] text-black bg-white border-2 border-black shadow-xl space-y-2 leading-snug rounded-xl my-4">
                  <div className="text-center font-black border-b-2 border-black pb-2 space-y-0.5">
                    <div className="text-xs font-black tracking-wide uppercase">*** WHOLESALE PHARMA ERP ***</div>
                    <div className="text-[9.5px] font-bold text-slate-900">Main Wholesale Medicine Market</div>
                    <div className="text-[11px] font-black text-black mt-1">
                      PURCHASE BILL CARD #{selectedPurchase.purchaseNo}
                    </div>
                  </div>

                  <div className="text-[9.5px] space-y-0.5 border-b-2 border-black pb-1.5 font-bold text-black">
                    <div className="flex justify-between">
                      <span>DATE & TIME:</span>
                      <span className="font-black">{new Date(selectedPurchase.createdAt || selectedPurchase.purchaseDate).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>SUPPLIER:</span>
                      <span className="truncate max-w-[150px] font-black">{selectedPurchase.vendor ? selectedPurchase.vendor.name : selectedPurchase.vendorName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>SALESMAN:</span>
                      <span className="font-black">{selectedPurchase.salesman || 'Admin'}</span>
                    </div>
                  </div>

                  <div>
                    <div className="font-black text-[9.5px] border-b-2 border-black pb-1 flex justify-between uppercase text-black">
                      <span className="w-5 text-center">SR</span>
                      <span className="flex-1 text-left">ITEM NAME</span>
                      <span className="w-8 text-center">QTY</span>
                      <span className="w-10 text-center">STP</span>
                      <span className="w-14 text-right">NET(PKR)</span>
                    </div>

                    <div className="divide-y divide-slate-400 py-1">
                      {rawItems.map((i, idx) => (
                        <div key={idx} className="py-1.5 text-[9.5px]">
                          <div className="flex justify-between items-baseline font-black text-black">
                            <span className="w-5 text-center">#{idx + 1}</span>
                            <span className="flex-1 text-left truncate pr-1 text-black font-extrabold">
                              {i.product ? i.product.name : i.name}
                            </span>
                            <span className="w-8 text-center font-black">{i.quantity || i.qty1}</span>
                            <span className="w-10 text-center font-bold">{parseFloat(i.stp || i.price || 0).toFixed(0)}</span>
                            <span className="w-14 text-right font-black">
                              {parseFloat(i.netAmount || i.net || 0).toFixed(2)}
                            </span>
                          </div>

                          <div className="pl-5 text-[9px] font-bold text-black flex justify-between mt-1 pt-0.5 border-t border-slate-200 font-mono">
                            <span>Code: #{i.product ? i.product.productCode : i.code} | B:{i.product ? i.product.batchNo : i.batch || 'B-101'}</span>
                            <span className="font-black text-black">
                              Bon:{i.bonus || i.bon || 0} <strong className="font-black text-black bg-slate-200 px-1 rounded">DISC:{i.discount || i.disc || '0'}%</strong> Tax:{i.salesTax || i.stax || 0}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t-2 border-black pt-1.5 space-y-1 font-bold text-black">
                    <div className="flex justify-between text-[9.5px]">
                      <span>TOTAL ITEMS IN BILL:</span>
                      <span className="font-black">{rawItems.length} Products</span>
                    </div>
                    <div className="flex justify-between text-[9.5px]">
                      <span>TOTAL QUANTITY:</span>
                      <span className="font-black">{rawItems.reduce((sum, item) => sum + parseInt(item.quantity || item.qty1 || 1, 10), 0)} Units</span>
                    </div>

                    <div className="flex justify-between text-xs font-black border-t-2 border-b-2 border-black py-1 mt-1 bg-slate-100">
                      <span>GRAND TOTAL PKR:</span>
                      <span className="text-sm font-black">Rs. {parseFloat(selectedPurchase.totalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>

                  <div className="text-center text-[9px] pt-1 space-y-0.5 text-black font-bold">
                    <div>--------------------------------------------------</div>
                    <div className="font-black">*** OFFICIAL STOCK PURCHASE VOUCHER ***</div>
                    <div>Software Powered by POS ERP</div>
                  </div>
                </div>
              )}
            </div>

            {/* Compact Modal Footer */}
            <div className="px-5 py-2.5 bg-slate-50 border-t flex items-center justify-between text-xs shrink-0">
              <span className="font-mono text-slate-600">
                Print Format: <strong className="text-slate-900">{printFormat === 'laser' ? 'Laser / InkJet (A4 Executive Sheet)' : 'Thermal (80mm Roll)'}</strong>
              </span>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsPrintModalOpen(false)}
                  className="px-4 py-1.5 rounded-xl border border-slate-300 font-bold text-xs hover:bg-slate-200 cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={handlePrintNow}
                  className="px-5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>PRINT NOW</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* HIDDEN PRINT-ONLY TARGET DOM ELEMENT                           */}
      {/* ───────────────────────────────────────────────────────────── */}
      {selectedPurchase && (
        <div id="printable-purchase-bill-container" className="hidden">
          {printFormat === 'laser' ? (
            /* 📄 LASER / INKJET A4 FULL PAGE SHEET (Matching User PDF Design) */
            <PurchaseInvoiceA4Document 
              selectedPurchase={selectedPurchase} 
              rawItems={rawItems} 
              companyProfile={companyProfile} 
              selectedVendorOldBal={selectedVendorOldBal}
            />
          ) : (
            /* 🖨️ THERMAL PRINT SHEET */
            <div className="w-[76mm] mx-auto p-2 font-mono text-[10px] text-black bg-white space-y-2 leading-snug select-none">
              <div className="text-center font-black border-b-2 border-black pb-2 space-y-0.5">
                <div className="text-xs font-black tracking-wide uppercase">*** WHOLESALE PHARMA ERP ***</div>
                <div className="text-[9.5px] font-bold text-black">Main Wholesale Medicine Market</div>
                <div className="text-[11px] font-black text-black mt-1">
                  PURCHASE BILL CARD #{selectedPurchase.purchaseNo}
                </div>
              </div>

              <div className="text-[9.5px] space-y-0.5 border-b-2 border-black pb-1.5 font-black text-black">
                <div className="flex justify-between">
                  <span>DATE & TIME:</span>
                  <span className="font-black">{new Date(selectedPurchase.createdAt || selectedPurchase.purchaseDate).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>SUPPLIER:</span>
                  <span className="truncate max-w-[150px] font-black">{selectedPurchase.vendor ? selectedPurchase.vendor.name : selectedPurchase.vendorName}</span>
                </div>
                <div className="flex justify-between">
                  <span>SALESMAN:</span>
                  <span className="font-black">{selectedPurchase.salesman || 'Admin'}</span>
                </div>
              </div>

              <div>
                <div className="font-black text-[9.5px] border-b-2 border-black pb-1 flex justify-between uppercase text-black">
                  <span className="w-5 text-center">SR</span>
                  <span className="flex-1 text-left">ITEM NAME</span>
                  <span className="w-8 text-center">QTY</span>
                  <span className="w-10 text-center">STP</span>
                  <span className="w-14 text-right">NET(PKR)</span>
                </div>

                <div className="divide-y divide-slate-400 py-1">
                  {rawItems.map((i, idx) => (
                    <div key={idx} className="py-1.5 text-[9.5px]">
                      <div className="flex justify-between items-baseline font-black text-black">
                        <span className="w-5 text-center">#{idx + 1}</span>
                        <span className="flex-1 text-left truncate pr-1 text-black font-extrabold">
                          {i.product ? i.product.name : i.name}
                        </span>
                        <span className="w-8 text-center font-black">{i.quantity || i.qty1}</span>
                        <span className="w-10 text-center font-bold">{parseFloat(i.stp || i.price || 0).toFixed(0)}</span>
                        <span className="w-14 text-right font-black">
                          {parseFloat(i.netAmount || i.net || 0).toFixed(2)}
                        </span>
                      </div>

                      <div className="pl-5 text-[9px] font-bold text-black flex justify-between mt-1 pt-0.5 border-t border-slate-200 font-mono">
                        <span>Code: #{i.product ? i.product.productCode : i.code} | B:{i.product ? i.product.batchNo : i.batch || 'B-101'}</span>
                        <span className="font-black text-black">
                          Bon:{i.bonus || i.bon || 0} <strong className="font-black text-black bg-slate-200 px-1 rounded">DISC:{i.discount || i.disc || '0'}%</strong> Tax:{i.salesTax || i.stax || 0}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t-2 border-black pt-1.5 space-y-1 font-bold text-black">
                <div className="flex justify-between text-[9.5px]">
                  <span>TOTAL ITEMS IN BILL:</span>
                  <span className="font-black">{rawItems.length} Products</span>
                </div>
                <div className="flex justify-between text-[9.5px]">
                  <span>TOTAL QUANTITY:</span>
                  <span className="font-black">{rawItems.reduce((sum, item) => sum + parseInt(item.quantity || item.qty1 || 1, 10), 0)} Units</span>
                </div>

                <div className="flex justify-between text-xs font-black border-t-2 border-b-2 border-black py-1 mt-1 bg-slate-100">
                  <span>GRAND TOTAL PKR:</span>
                  <span className="text-sm font-black">Rs. {parseFloat(selectedPurchase.totalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>

              <div className="text-center text-[9px] pt-1 space-y-0.5 text-black font-bold">
                <div>--------------------------------------------------</div>
                <div className="font-black">*** OFFICIAL STOCK PURCHASE VOUCHER ***</div>
                <div>Software Powered by POS ERP</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
