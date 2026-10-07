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
  Landmark,
  Building2,
  TrendingDown,
  TrendingUp,
  PlusCircle,
  Search,
  Filter,
  Printer,
  RefreshCw,
  Clock,
  Calendar,
  DollarSign,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Sliders,
  ChevronRight,
  Layers,
  Sparkles,
  ArrowRight,
  ExternalLink,
  Edit,
  Trash2,
  X,
  PieChart,
  HelpCircle,
  Info,
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function FixedAssetsValuationMaster({ themeMode = 'light', isLight: propIsLight }) {
  const [localThemeMode] = useState(() => {
    return safeStorage.getItem('pos_theme') || 'light';
  });
  const isLight = propIsLight !== undefined ? propIsLight : (themeMode === 'light' || localThemeMode === 'light');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notification, setNotification] = useState(null);

  // Data states
  const [assets, setAssets] = useState([]);
  const [netWorthData, setNetWorthData] = useState(null);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [selectedAssetForTimeline, setSelectedAssetForTimeline] = useState(null);
  const [showPrintReportModal, setShowPrintReportModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    category: 'Store Machinery & AC',
    purchaseDate: new Date().toISOString().split('T')[0],
    purchaseCost: '',
    usefulLifeYears: '10',
    annualDepreciation: '',
    salvageValue: '0',
    depreciationMethod: 'StraightLine',
    location: 'Main Shop Floor',
    supplierOrVendor: '',
    invoiceReceiptNo: '',
    paymentMethod: 'Cash',
    notes: '',
  });

  // Company info for PDF
  const [companyProfile, setCompanyProfile] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_company_info');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      name: 'HUZAIFA BROTHERS',
      tagline: 'SUB BRANCH OF ADIL MEDICOSE',
      address: 'Shop 24, Abdul Medicine Market, Peshawar',
      phone: '+92 332 5909293',
      email: 'info@pharmacareerp.com',
      logoUrl: '',
      drugLicenseNo: 'DL-KHI-2026-99',
      ntnTaxNo: 'NTN-8923411-9',
    };
  });

  const categoriesList = [
    'ALL',
    'Store Machinery & AC',
    'Electronics & IT',
    'Furniture & Fixtures',
    'Shop Renovation & Display',
    'Solar & Generators',
    'Refrigeration & Cooling',
    'Vehicles & Transport',
    'Other Store Equipment',
  ];

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3800);
  };

  const fetchAssetsAndValuation = async (spin = false) => {
    if (spin) setRefreshing(true);
    else setLoading(true);

    try {
      const [assetsRes, worthRes, companyRes] = await Promise.all([
        apiClient.get('/assets').catch(() => []),
        apiClient.get('/assets/business-net-worth').catch(() => null),
        apiClient.get('/company').catch(() => null),
      ]);

      if (Array.isArray(assetsRes)) setAssets(assetsRes);
      if (worthRes) setNetWorthData(worthRes);
      if (companyRes && companyRes.name) setCompanyProfile(companyRes);
    } catch (err) {
      console.error('Error fetching assets & valuation:', err);
      showToast('⚠️ Could not load assets data.');
    } finally {
      setLoading(false);
      if (spin) setTimeout(() => setRefreshing(false), 400);
    }
  };

  useEffect(() => {
    fetchAssetsAndValuation();

    const handleUpdate = () => fetchAssetsAndValuation(false);
    window.addEventListener('customer_ledger_updated', handleUpdate);
    window.addEventListener('invoice_created', handleUpdate);
    return () => {
      window.removeEventListener('customer_ledger_updated', handleUpdate);
      window.removeEventListener('invoice_created', handleUpdate);
    };
  }, []);

  // Filtered Assets list
  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const nameMatch = (a.name || '').toLowerCase().includes(q);
        const codeMatch = (a.assetCode || '').toLowerCase().includes(q);
        const locMatch = (a.location || '').toLowerCase().includes(q);
        const supMatch = (a.supplierOrVendor || '').toLowerCase().includes(q);
        if (!nameMatch && !codeMatch && !locMatch && !supMatch) return false;
      }
      return true;
    });
  }, [assets, categoryFilter, statusFilter, searchQuery]);

  // Live calculation preview in Add/Edit modal
  const modalLiveCalc = useMemo(() => {
    const cost = parseFloat(formData.purchaseCost) || 0;
    const life = parseFloat(formData.usefulLifeYears) || 10;
    const salvage = parseFloat(formData.salvageValue) || 0;
    let annual = parseFloat(formData.annualDepreciation) || 0;

    if (annual <= 0 && life > 0) {
      annual = Math.max(0, (cost - salvage) / life);
    }

    const monthly = annual / 12;

    const pDate = new Date(formData.purchaseDate || Date.now());
    const now = new Date();
    const diffDays = Math.max(0, (now - pDate) / (1000 * 60 * 60 * 24));
    const ageYrs = diffDays / 365.25;
    const accDep = Math.min(Math.max(0, cost - salvage), ageYrs * annual);
    const expectedValue = Math.max(salvage, cost - accDep);

    return {
      annual: Math.round(annual),
      monthly: Math.round(monthly),
      accDep: Math.round(accDep),
      expectedValue: Math.round(expectedValue),
      ageYears: Math.round(ageYrs * 10) / 10,
    };
  }, [formData]);

  const handleOpenAddModal = () => {
    setEditingAsset(null);
    setFormData({
      name: '',
      category: 'Store Machinery & AC',
      purchaseDate: new Date().toISOString().split('T')[0],
      purchaseCost: '',
      usefulLifeYears: '10',
      annualDepreciation: '',
      salvageValue: '0',
      depreciationMethod: 'StraightLine',
      location: 'Main Shop Floor',
      supplierOrVendor: '',
      invoiceReceiptNo: '',
      paymentMethod: 'Cash',
      notes: '',
    });
    setShowAddModal(true);
  };

  const handleOpenEditModal = (asset) => {
    setEditingAsset(asset);
    setFormData({
      name: asset.name || '',
      category: asset.category || 'Store Machinery & AC',
      purchaseDate: asset.purchaseDate ? new Date(asset.purchaseDate).toISOString().split('T')[0] : '',
      purchaseCost: String(asset.purchaseCost || ''),
      usefulLifeYears: String(asset.usefulLifeYears || '10'),
      annualDepreciation: String(asset.annualDepreciation || ''),
      salvageValue: String(asset.salvageValue || '0'),
      depreciationMethod: asset.depreciationMethod || 'StraightLine',
      location: asset.location || 'Main Shop Floor',
      supplierOrVendor: asset.supplierOrVendor || '',
      invoiceReceiptNo: asset.invoiceReceiptNo || '',
      paymentMethod: asset.paymentMethod || 'Cash',
      status: asset.status || 'Active',
      notes: asset.notes || '',
    });
    setShowAddModal(true);
  };

  const handleOpenTimeline = (asset) => {
    setSelectedAssetForTimeline(asset);
    setShowTimelineModal(true);
  };

  const handleSubmitAssetForm = async (e) => {
    e.preventDefault();
    const cost = parseFloat(formData.purchaseCost);
    if (!formData.name.trim() || isNaN(cost) || cost <= 0) {
      showToast('❌ Please provide a valid asset name and purchase cost.');
      return;
    }

    try {
      if (editingAsset) {
        await apiClient.put(`/assets/${editingAsset.id}`, formData);
        showToast(`✅ Fixed asset "${formData.name}" updated successfully!`);
      } else {
        await apiClient.post('/assets', formData);
        showToast(`✅ New fixed asset "${formData.name}" (Cost: Rs. ${cost.toLocaleString()}) registered!`);
      }

      setShowAddModal(false);
      setEditingAsset(null);
      fetchAssetsAndValuation();
    } catch (err) {
      console.error('Error saving asset:', err);
      const errMsg = err?.response?.data?.error || err?.message || 'Failed to save asset record.';
      showToast(`❌ ${errMsg}`);
    }
  };

  const handleDeleteAsset = async (asset) => {
    if (!window.confirm(`Are you sure you want to delete/dispose asset ${asset.assetCode}: "${asset.name}"?\n\nThis will remove it from the fixed assets register and adjust the business net worth.`)) {
      return;
    }

    try {
      await apiClient.delete(`/assets/${asset.id}`);
      showToast(`🗑️ Asset "${asset.name}" deleted.`);
      fetchAssetsAndValuation();
    } catch (err) {
      console.error('Error deleting asset:', err);
      showToast('❌ Failed to delete asset.');
    }
  };

  const printViaIframe = (htmlContent) => {
    try {
      let iframe = document.getElementById('pos_pdf_print_iframe');
      if (iframe) iframe.remove();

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
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      }, 350);
    } catch (e) {
      console.error('Print iframe error:', e);
      window.print();
    }
  };

  const handlePrintAssetsAndValuationReport = () => {
    const nw = netWorthData || {
      totalBusinessNetWorth: 0,
      totalAssetsWithFixed: 0,
      totalLiabilities: 0,
      fixedAssets: { originalCost: 0, currentExpectedValueRightNow: 0, accumulatedDepreciation: 0, totalAssetsCount: 0 },
      currentAssetsBreakdown: { cashInHand: 0, bankBalance: 0, inventoryCostValue: 0, customerReceivables: 0, totalLiquidFunds: 0 },
      liabilitiesBreakdown: { supplierPayables: 0 },
    };

    const nowStr = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Fixed Assets Register & Business Net Worth Valuation - ${companyProfile.name || 'HUZAIFA ERP'}</title>
        <style>
          @page { size: A4 portrait; margin: 8mm 10mm; }
          @media print { html, body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          * { box-sizing: border-box; }
          body { font-family: 'Segoe UI', -apple-system, Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; background: #fff; line-height: 1.3; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2.5px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; }
          .title { font-size: 20px; font-weight: 900; text-transform: uppercase; color: #0f172a; }
          .subtitle { font-size: 10.5px; font-weight: 700; color: #475569; }
          .badge { background: #0f172a; color: #fff; font-size: 10px; font-weight: 900; padding: 4px 10px; border-radius: 6px; text-transform: uppercase; display: inline-block; }
          
          .hero-box { background: #0f172a; color: #fff; border-radius: 8px; padding: 12px 16px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
          .hero-title { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; }
          .hero-val { font-size: 22px; font-weight: 900; color: #38bdf8; font-family: 'Consolas', monospace; }
          
          .grid-summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
          .stat-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; text-align: center; }
          .stat-lbl { font-size: 8px; font-weight: 800; color: #64748b; text-transform: uppercase; }
          .stat-num { font-size: 12px; font-weight: 900; font-family: 'Consolas', monospace; margin-top: 2px; }

          table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 9.5px; border: 1px solid #cbd5e1; }
          th { background: #0f172a; color: #fff; font-weight: 800; text-transform: uppercase; padding: 6px 7px; text-align: left; font-size: 8px; border: 1px solid #0f172a; }
          th.num, td.num { text-align: right; }
          td { padding: 5.5px 7px; border: 1px solid #e2e8f0; font-family: 'Segoe UI', sans-serif; }
          tr:nth-child(even) { background-color: #f8fafc; }
          .num-font { font-family: 'Consolas', monospace; font-weight: 700; }
          .footer-tr { background: #0f172a; color: #fff; font-weight: 900; }
          .footer-tr td { border: 1px solid #0f172a; color: #fff; font-size: 9.5px; }

          .balance-sheet-box { border: 1.5px solid #0f172a; border-radius: 6px; padding: 10px; margin-bottom: 14px; background: #fafafa; }
          .bs-title { font-size: 11px; font-weight: 900; text-transform: uppercase; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 6px; }
          .bs-row { display: flex; justify-content: space-between; padding: 3px 0; font-size: 9.5px; border-bottom: 1px dashed #e2e8f0; }
          .bs-total { font-weight: 900; font-size: 11px; border-top: 1.5px solid #0f172a; border-bottom: none; padding-top: 4px; margin-top: 4px; }

          .footer-signatures { margin-top: 25px; display: flex; justify-content: space-between; font-size: 9px; font-weight: 700; color: #334155; page-break-inside: avoid; }
          .sig-box { text-align: center; width: 170px; }
          .sig-line { border-bottom: 1.5px solid #64748b; height: 30px; margin-bottom: 4px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">${companyProfile.name || 'HUZAIFA BROTHERS'}</div>
            <div class="subtitle">${companyProfile.tagline || 'Sub branch of Adil Medicose'} • ${companyProfile.address || 'Shop 24 Abdul Medicine Market Peshawar'}</div>
            <div class="subtitle">NTN: ${companyProfile.ntnTaxNo || 'NTN-8923411-9'} | Phone: ${companyProfile.phone || '+92 3325909293'}</div>
          </div>
          <div style="text-align: right;">
            <div class="badge">STORE ASSETS & VALUATION REPORT</div>
            <div style="font-size: 9px; font-weight: 700; color: #64748b; margin-top: 4px;">AUDIT DATE: <strong>${nowStr}</strong></div>
          </div>
        </div>

        <div class="hero-box">
          <div>
            <div class="hero-title">TOTAL STORE VALUATION / BUSINESS NET WORTH</div>
            <div style="font-size: 9.5px; color: #cbd5e1; margin-top: 2px;">
              Total Assets (Cash + Bank + Stock + Receivables + Fixed Assets) - Supplier Payables
            </div>
          </div>
          <div class="hero-val">
            Rs. ${Number(nw.totalBusinessNetWorth || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
        </div>

        <div class="grid-summary">
          <div class="stat-card">
            <div class="stat-lbl">1. FIXED ASSETS (CURRENT VALUE)</div>
            <div class="stat-num" style="color: #0284c7;">Rs. ${Number(nw.fixedAssets?.currentExpectedValueRightNow || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
            <div style="font-size: 7.5px; color: #64748b;">Orig: Rs. ${Number(nw.fixedAssets?.originalCost || 0).toLocaleString()}</div>
          </div>
          <div class="stat-card">
            <div class="stat-lbl">2. STOCK INVENTORY (COST)</div>
            <div class="stat-num" style="color: #0d9488;">Rs. ${Number(nw.currentAssetsBreakdown?.inventoryCostValue || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
            <div style="font-size: 7.5px; color: #64748b;">${nw.currentAssetsBreakdown?.totalStockUnits || 0} Units in Store</div>
          </div>
          <div class="stat-card">
            <div class="stat-lbl">3. LIQUID CASH & BANK</div>
            <div class="stat-num" style="color: #16a34a;">Rs. ${Number(nw.currentAssetsBreakdown?.totalLiquidFunds || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
            <div style="font-size: 7.5px; color: #64748b;">Till: Rs. ${Number(nw.currentAssetsBreakdown?.cashInHand || 0).toLocaleString()}</div>
          </div>
          <div class="stat-card">
            <div class="stat-lbl">4. MARKET RECEIVABLES</div>
            <div class="stat-num" style="color: #ea580c;">Rs. ${Number(nw.currentAssetsBreakdown?.customerReceivables || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
            <div style="font-size: 7.5px; color: #64748b;">Customer Credit Balance</div>
          </div>
        </div>

        <div style="font-size: 11px; font-weight: 900; text-transform: uppercase; color: #0f172a; margin-bottom: 6px;">
          PHYSICAL FIXED ASSETS INVENTORY REGISTER (${assets.length} ASSETS)
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 65px;">CODE</th>
              <th>ASSET NAME & CATEGORY</th>
              <th style="width: 80px;">BOUGHT IN</th>
              <th class="num" style="width: 80px;">ORIGINAL COST</th>
              <th class="num" style="width: 75px;">DEP / YEAR</th>
              <th style="width: 70px;">AGE</th>
              <th class="num" style="width: 85px;">TOTAL DEPRECIATION</th>
              <th class="num" style="width: 95px;">EXPECTED VALUE NOW</th>
            </tr>
          </thead>
          <tbody>
            ${
              assets.length === 0
                ? `<tr><td colspan="8" style="text-align: center; padding: 15px; color: #64748b; font-weight: bold;">No fixed assets registered in system.</td></tr>`
                : assets.map((a) => `
                    <tr>
                      <td style="font-weight: 800; color: #0369a1;">${a.assetCode}</td>
                      <td>
                        <strong>${a.name}</strong>
                        <div style="font-size: 8px; color: #64748b;">${a.category} • ${a.location || 'Shop Floor'}</div>
                      </td>
                      <td>${a.purchaseDateFormatted} (${a.purchaseYear})</td>
                      <td class="num num-font">Rs. ${Number(a.purchaseCost).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
                      <td class="num num-font" style="color: #e11d48;">-Rs. ${Number(a.annualDepreciation).toLocaleString()}</td>
                      <td>${a.ageFormatted}</td>
                      <td class="num num-font" style="color: #e11d48;">-Rs. ${Number(a.accumulatedDepreciation).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
                      <td class="num num-font" style="color: #0369a1; font-weight: 900;">Rs. ${Number(a.currentValueRightNow).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  `).join('')
            }
          </tbody>
          <tfoot>
            <tr class="footer-tr">
              <td colspan="3" style="text-align: right;">GRAND TOTALS (${assets.length} ASSETS)</td>
              <td class="num num-font">Rs. ${Number(nw.fixedAssets?.originalCost || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
              <td></td>
              <td></td>
              <td class="num num-font" style="color: #fca5a5;">-Rs. ${Number(nw.fixedAssets?.accumulatedDepreciation || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
              <td class="num num-font" style="color: #7dd3fc;">Rs. ${Number(nw.fixedAssets?.currentExpectedValueRightNow || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
            </tr>
          </tfoot>
        </table>

        <div class="balance-sheet-box">
          <div class="bs-title">COMPREHENSIVE BALANCE SHEET VALUATION BREAKDOWN</div>
          <div class="bs-row">
            <span>1. Liquid Cash in Register & Bank Accounts</span>
            <span class="num-font">Rs. ${Number(nw.currentAssetsBreakdown?.totalLiquidFunds || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="bs-row">
            <span>2. Medicine Stock Inventory (Valued at Purchase Cost)</span>
            <span class="num-font">Rs. ${Number(nw.currentAssetsBreakdown?.inventoryCostValue || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="bs-row">
            <span>3. Market Receivables (Customer Credit Ledger)</span>
            <span class="num-font">Rs. ${Number(nw.currentAssetsBreakdown?.customerReceivables || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="bs-row">
            <span>4. Store Physical Fixed Assets (Depreciated Net Book Value)</span>
            <span class="num-font" style="color: #0284c7;">+ Rs. ${Number(nw.fixedAssets?.currentExpectedValueRightNow || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="bs-row" style="color: #e11d48;">
            <span>5. Less: Supplier Payables (Vendor Credit Owed)</span>
            <span class="num-font">- Rs. ${Number(nw.liabilitiesBreakdown?.supplierPayables || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="bs-row bs-total">
            <span>TOTAL BUSINESS VALUATION / TRUE NET WORTH</span>
            <span class="num-font" style="color: #0369a1; font-size: 13px;">Rs. ${Number(nw.totalBusinessNetWorth || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        <div class="footer-signatures">
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Prepared By (Store Manager)</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Verified By (Accounts Auditor)</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div>Authorized Owner Signature</div>
          </div>
        </div>
      </body>
      </html>
    `;

    printViaIframe(htmlContent);
  };

  return (
    <div className={`p-4 md:p-6 space-y-6 max-w-7xl mx-auto font-sans transition-colors duration-200 ${
      isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#030712] text-slate-100'
    }`}>
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl bg-slate-900/95 text-white border border-cyan-500/50 shadow-2xl backdrop-blur-md flex items-center gap-3 animate-bounce">
          <span className="text-base">💎</span>
          <span className="font-bold text-xs">{notification}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className={`p-5 md:p-6 rounded-3xl border shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all ${
        isLight
          ? 'bg-gradient-to-r from-blue-50 via-indigo-50/50 to-white border-blue-200/80 shadow-blue-500/5'
          : 'bg-gradient-to-r from-slate-900 via-blue-950/80 to-slate-900 border-blue-500/30 shadow-2xl'
      }`}>
        <div className="flex items-center gap-4">
          <div className={`p-3.5 rounded-2xl border shadow-inner ${
            isLight ? 'bg-blue-600 text-white border-blue-400' : 'bg-blue-600 text-white border-blue-400'
          }`}>
            <Building2 className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-sans font-black px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${
                isLight ? 'bg-blue-100 text-blue-900 border-blue-300' : 'bg-blue-500/20 text-blue-300 border-blue-500/40'
              }`}>
                PHASE 13: FIXED ASSETS & STORE VALUATION
              </span>
              <span className={`text-xs font-sans ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                • Physical Assets, Depreciation Timeline & Business Worth
              </span>
            </div>
            <h1 className={`text-xl md:text-2xl font-black tracking-tight font-sans mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Store Fixed Assets Register & Net Worth Engine
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => fetchAssetsAndValuation(true)}
            disabled={refreshing}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-all shadow-xs ${
              isLight ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-500' : ''}`} />
            <span>{refreshing ? 'AUDITING ASSETS...' : 'REFRESH & RECALCULATE'}</span>
          </button>

          <button
            onClick={handlePrintAssetsAndValuationReport}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs shadow-lg shadow-indigo-500/20 flex items-center gap-2 transition-all cursor-pointer border border-indigo-400/40 active:scale-98"
          >
            <Printer className="w-4 h-4 text-white" />
            <span>PRINT VALUATION PDF</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs shadow-lg shadow-cyan-500/20 flex items-center gap-2 transition-all cursor-pointer border border-cyan-400/40 active:scale-98"
          >
            <PlusCircle className="w-4 h-4 text-white" />
            <span>REGISTER NEW ASSET</span>
          </button>
        </div>
      </div>

      {/* 5 Core Valuation KPI Cards */}
      {netWorthData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 font-sans text-xs">
          {/* Hero Card 1: Total Business Net Worth */}
          <div className={`p-4 rounded-3xl border flex flex-col justify-between shadow-xl sm:col-span-2 lg:col-span-1 relative overflow-hidden ${
            isLight
              ? 'bg-gradient-to-br from-blue-900 via-indigo-950 to-slate-900 text-white border-blue-500/50'
              : 'bg-gradient-to-br from-blue-950 via-indigo-950 to-slate-950 text-white border-cyan-500/50 shadow-cyan-500/10'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-cyan-300 tracking-wider">
                👑 TOTAL BUSINESS NET WORTH
              </span>
              <Sparkles className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="my-2">
              <p className="text-2xl lg:text-3xl font-black font-mono text-cyan-300">
                Rs. {Number(netWorthData.totalBusinessNetWorth || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="text-[10px] text-slate-300 font-semibold flex items-center justify-between border-t border-cyan-500/30 pt-1.5">
              <span>All Assets Minus Liabilities</span>
              <span className="text-cyan-400 font-bold">Live Valuation</span>
            </div>
          </div>

          {/* Card 2: Fixed Assets Current Expected Value Right Now */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs ${
            isLight ? 'bg-white border-sky-300 text-slate-900' : 'bg-[#070c18] border-sky-500/50 text-white'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400 uppercase">
                🏛️ Fixed Assets (Value Right Now)
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-black">
                {assets.length} Items
              </span>
            </div>
            <p className="text-xl font-black mt-1 font-mono text-sky-700 dark:text-sky-300">
              Rs. {Number(netWorthData.fixedAssets?.currentExpectedValueRightNow || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[10px] text-slate-500 font-semibold mt-1">
              Orig Cost: Rs. {Number(netWorthData.fixedAssets?.originalCost || 0).toLocaleString()}
            </span>
          </div>

          {/* Card 3: Total Accumulated Depreciation */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs ${
            isLight ? 'bg-white border-rose-300 text-slate-900' : 'bg-[#070c18] border-rose-500/50 text-white'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase">
                📉 Total Accumulated Depreciation
              </span>
              <TrendingDown className="w-4 h-4 text-rose-500" />
            </div>
            <p className="text-xl font-black mt-1 font-mono text-rose-700 dark:text-rose-400">
              -Rs. {Number(netWorthData.fixedAssets?.accumulatedDepreciation || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
              Value reduced over time
            </span>
          </div>

          {/* Card 4: Medicine Stock Inventory Value */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs ${
            isLight ? 'bg-white border-teal-300 text-slate-900' : 'bg-[#070c18] border-teal-500/50 text-white'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase">
                📦 Medicine Stock (At Cost)
              </span>
              <span className="text-[10px] text-teal-600 dark:text-teal-400 font-bold">
                {netWorthData.currentAssetsBreakdown?.totalStockUnits || 0} Units
              </span>
            </div>
            <p className="text-xl font-black mt-1 font-mono text-teal-700 dark:text-teal-300">
              Rs. {Number(netWorthData.currentAssetsBreakdown?.inventoryCostValue || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[10px] text-slate-500 font-semibold mt-1">
              Retail Worth: Rs. {Number(netWorthData.currentAssetsBreakdown?.inventoryRetailValue || 0).toLocaleString()}
            </span>
          </div>

          {/* Card 5: Liquid Funds & Receivables vs Payables */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-xs ${
            isLight ? 'bg-white border-amber-300 text-slate-900' : 'bg-[#070c18] border-amber-500/50 text-white'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase">
                💵 Liquid Cash & Bank
              </span>
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">Till & IBFT</span>
            </div>
            <p className="text-xl font-black mt-1 font-mono text-amber-700 dark:text-amber-300">
              Rs. {Number(netWorthData.currentAssetsBreakdown?.totalLiquidFunds || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
            </p>
            <div className="flex items-center justify-between text-[10px] text-slate-500 font-semibold mt-1">
              <span>Rec: Rs. {Number(netWorthData.currentAssetsBreakdown?.customerReceivables || 0).toLocaleString()}</span>
              <span className="text-rose-500">Pay: Rs. {Number(netWorthData.liabilitiesBreakdown?.supplierPayables || 0).toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}

      {/* Category Pills & Search Controls */}
      <div className={`p-4 rounded-2xl border shadow-xs space-y-3 ${
        isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Asset Name (e.g. AC, Chair, Laptop, Printer, Racks)..."
              className={`w-full pl-9 pr-4 py-2 rounded-xl border text-xs font-bold ${
                isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-cyan-500' : 'bg-slate-950 border-slate-700 text-white focus:border-cyan-500'
              }`}
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-900 border-slate-700 text-slate-200'
              }`}
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active & Operational</option>
              <option value="UnderMaintenance">Under Maintenance</option>
              <option value="Sold">Sold / Retired</option>
            </select>
          </div>
        </div>

        {/* Category Selector Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {categoriesList.map((cat) => {
            const count = cat === 'ALL' ? assets.length : assets.filter((a) => a.category === cat).length;
            const isSelected = categoryFilter === cat;

            return (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-xl border font-bold text-[11px] whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-500/20'
                    : isLight
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border-slate-800'
                }`}
              >
                <span>{cat}</span>
                <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-mono font-black ${
                  isSelected ? 'bg-white/20 text-white' : isLight ? 'bg-slate-200 text-slate-800' : 'bg-slate-800 text-slate-300'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Assets Data Table */}
      <div className={`border rounded-2xl overflow-hidden shadow-md font-sans text-xs ${
        isLight ? 'bg-white border-slate-300' : 'bg-[#060b17] border-slate-800'
      }`}>
        <div className="px-4 py-3 border-b flex items-center justify-between bg-slate-50 dark:bg-slate-900/80 border-slate-300 dark:border-slate-800">
          <span className="font-extrabold uppercase text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-cyan-500" />
            Store Assets Inventory & Expected Valuation ({filteredAssets.length} Assets)
          </span>
          <span className="text-[11px] text-slate-500 font-bold">
            Live real-time depreciation calculated up to today ({new Date().toLocaleDateString('en-GB')})
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={`border-b font-black text-[11px] uppercase ${
                isLight ? 'bg-slate-200 text-slate-900 border-slate-300' : 'bg-[#0a1224] text-blue-300 border-slate-800'
              }`}>
                <th className="py-2.5 px-3 w-24">Asset Tag</th>
                <th className="py-2.5 px-3">Asset Name & Details</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-center">Bought In</th>
                <th className="py-2.5 px-3 text-right">Original Cost</th>
                <th className="py-2.5 px-3 text-right">Depreciation/Yr</th>
                <th className="py-2.5 px-3 text-center">Age / In Use</th>
                <th className="py-2.5 px-3 text-right">Total Depreciated</th>
                <th className="py-2.5 px-4 text-right">Expected Value Right Now</th>
                <th className="py-2.5 px-3 text-center w-36">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-sans">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500 font-bold">
                    <div className="space-y-2">
                      <p className="text-base">No store assets found for the selected filter.</p>
                      <button
                        onClick={handleOpenAddModal}
                        className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs cursor-pointer shadow-md inline-flex items-center gap-1.5"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>Register First Asset (e.g. Gree AC, Office Chair, Laptop)</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => {
                  return (
                    <tr
                      key={asset.id}
                      className={`hover:bg-blue-50/40 dark:hover:bg-slate-800/40 transition-colors ${
                        asset.status === 'Disposed' ? 'opacity-60' : ''
                      }`}
                    >
                      {/* Asset Code */}
                      <td className="py-3 px-3 font-mono font-black text-blue-700 dark:text-cyan-400">
                        {asset.assetCode}
                      </td>

                      {/* Name & Details */}
                      <td className="py-3 px-3">
                        <div className="font-black text-slate-900 dark:text-white text-sm">
                          {asset.name}
                        </div>
                        <div className="text-[10px] text-slate-500 font-medium flex items-center gap-2 mt-0.5">
                          <span>📍 {asset.location || 'Shop Floor'}</span>
                          {asset.supplierOrVendor && <span>• 🏬 {asset.supplierOrVendor}</span>}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3">
                        <span className={`text-[10.5px] px-2 py-0.5 rounded-md font-bold border ${
                          isLight ? 'bg-slate-100 text-slate-800 border-slate-300' : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}>
                          {asset.category}
                        </span>
                      </td>

                      {/* Bought In Date & Year */}
                      <td className="py-3 px-3 text-center">
                        <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {asset.purchaseYear}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {asset.purchaseDateFormatted}
                        </div>
                      </td>

                      {/* Original Cost */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                        Rs. {Number(asset.purchaseCost).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                      </td>

                      {/* Annual Depreciation */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                        -Rs. {Number(asset.annualDepreciation).toLocaleString()}/yr
                        <div className="text-[9.5px] text-slate-500">
                          (-Rs. {Number(asset.monthlyDepreciation).toLocaleString()}/mo)
                        </div>
                      </td>

                      {/* Age in Use */}
                      <td className="py-3 px-3 text-center font-mono font-semibold text-slate-600 dark:text-slate-400">
                        {asset.ageFormatted}
                      </td>

                      {/* Total Depreciated */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                        -Rs. {Number(asset.accumulatedDepreciation).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                        <div className="text-[9.5px] text-slate-500">
                          ({asset.depreciationPercent}% lost)
                        </div>
                      </td>

                      {/* EXPECTED VALUE RIGHT NOW */}
                      <td className="py-3 px-4 text-right">
                        <div className="inline-block p-1.5 px-2.5 rounded-xl border bg-gradient-to-r from-cyan-50 to-blue-50 dark:from-cyan-950/60 dark:to-blue-950/60 border-cyan-400/60">
                          <div className="font-mono font-black text-sm text-cyan-800 dark:text-cyan-300">
                            💎 Rs. {Number(asset.currentValueRightNow).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <div className="flex-1 h-1.5 w-16 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-cyan-500 rounded-full"
                                style={{ width: `${Math.min(100, asset.remainingPercent)}%` }}
                              ></div>
                            </div>
                            <span className="text-[9px] font-bold text-slate-500">{asset.remainingPercent}% worth</span>
                          </div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenTimeline(asset)}
                            className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-950/80 hover:bg-blue-200 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700 cursor-pointer transition-colors"
                            title="View Year-by-Year Valuation Timeline"
                          >
                            <Clock className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(asset)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 cursor-pointer transition-colors"
                            title="Edit Asset"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteAsset(asset)}
                            className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-950/80 hover:bg-rose-200 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-700 cursor-pointer transition-colors"
                            title="Delete Asset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredAssets.length > 0 && (
              <tfoot>
                <tr className={`border-t-2 font-black text-xs uppercase ${
                  isLight ? 'bg-slate-100 text-slate-900 border-slate-400' : 'bg-slate-900 text-white border-slate-700'
                }`}>
                  <td colSpan={4} className="py-3 px-3 text-right">
                    TOTALS ({filteredAssets.length} ASSETS)
                  </td>
                  <td className="py-3 px-3 text-right font-mono">
                    Rs. {filteredAssets.reduce((sum, a) => sum + (parseFloat(a.purchaseCost) || 0), 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                  </td>
                  <td></td>
                  <td></td>
                  <td className="py-3 px-3 text-right font-mono text-rose-600 dark:text-rose-400">
                    -Rs. {filteredAssets.reduce((sum, a) => sum + (parseFloat(a.accumulatedDepreciation) || 0), 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-cyan-700 dark:text-cyan-300 text-sm">
                    Rs. {filteredAssets.reduce((sum, a) => sum + (parseFloat(a.currentValueRightNow) || 0), 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* MODAL: Year-by-Year Valuation Timeline */}
      {showTimelineModal && selectedAssetForTimeline && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowTimelineModal(false);
          }}
          className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-hidden"
        >
          <div className={`border rounded-2xl sm:rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col p-4 sm:p-5 shadow-2xl font-sans text-xs overflow-hidden ${
            isLight ? 'bg-white border-blue-300 text-slate-900 shadow-slate-400' : 'bg-[#070c18] border-blue-500/80 text-white'
          }`}>
            {/* Modal Header */}
            <div className={`flex items-center justify-between border-b pb-3 mb-3 shrink-0 ${
              isLight ? 'border-slate-200' : 'border-slate-800'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-500/20 text-blue-500 border border-blue-500/40">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-black text-sm uppercase ${isLight ? 'text-blue-950' : 'text-blue-300'}`}>
                    VALUATION & DEPRECIATION TIMELINE
                  </h3>
                  <p className="text-[11px] font-bold text-slate-500">
                    <span className="text-blue-600 dark:text-cyan-400">{selectedAssetForTimeline.name}</span> ({selectedAssetForTimeline.assetCode}) • Bought in <strong>{selectedAssetForTimeline.purchaseYear}</strong> for <strong>Rs. {Number(selectedAssetForTimeline.purchaseCost).toLocaleString()}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTimelineModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-base cursor-pointer text-slate-400 hover:text-slate-700 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                title="Close"
              >
                ✕
              </button>
            </div>

            {/* Current Value Hero Card */}
            <div className="p-3 sm:p-3.5 rounded-xl bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 text-white flex items-center justify-between shadow-md shrink-0 mb-3">
              <div>
                <span className="text-[9.5px] font-black uppercase tracking-wider opacity-85">
                  💎 LIVE EXPECTED VALUE TODAY RIGHT NOW ({new Date().getFullYear()})
                </span>
                <p className="text-xl sm:text-2xl font-black font-mono mt-0.5">
                  Rs. {Number(selectedAssetForTimeline.currentValueRightNow).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </p>
                <div className="text-[10px] opacity-90 mt-0.5 font-medium flex items-center gap-2">
                  <span>Age: <strong>{selectedAssetForTimeline.ageFormatted}</strong></span>
                  <span>•</span>
                  <span>Total Value Depreciated: <strong>-Rs. {Number(selectedAssetForTimeline.accumulatedDepreciation).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong></span>
                </div>
              </div>
              <div className="p-2 sm:p-2.5 bg-white/20 rounded-xl font-mono font-black text-center backdrop-blur-xs">
                <div className="text-base sm:text-lg">{selectedAssetForTimeline.remainingPercent}%</div>
                <div className="text-[8.5px] uppercase tracking-wider opacity-90">Remaining</div>
              </div>
            </div>

            {/* Scrollable Year-by-Year Timeline Table */}
            <div className="flex-1 min-h-[160px] overflow-y-auto border rounded-xl font-mono text-xs shadow-inner border-slate-300 dark:border-slate-800">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 shadow-xs">
                  <tr className={`border-b font-black text-[10.5px] uppercase ${
                    isLight ? 'bg-slate-200 text-slate-900 border-slate-300' : 'bg-slate-900 text-blue-300 border-slate-800'
                  }`}>
                    <th className="py-2.5 px-3">Timeline Year</th>
                    <th className="py-2.5 px-3 text-right">Opening Value</th>
                    <th className="py-2.5 px-3 text-right">Depreciation</th>
                    <th className="py-2.5 px-3 text-right">Year-End / Expected</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {(selectedAssetForTimeline.yearlyTimeline || []).map((step) => {
                    return (
                      <tr
                        key={step.year}
                        className={`transition-colors ${
                          step.isCurrentYear
                            ? isLight
                              ? 'bg-cyan-50 font-black'
                              : 'bg-cyan-950/40 font-black text-cyan-200'
                            : step.isPast
                            ? 'opacity-65'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-bold">
                          {step.yearLabel}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          Rs. {step.openingValue.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-rose-600 dark:text-rose-400 font-bold">
                          -Rs. {step.depreciationAmount.toLocaleString()}
                        </td>
                        <td className={`py-2.5 px-3 text-right font-mono font-black ${
                          step.isCurrentYear ? 'text-cyan-700 dark:text-cyan-300 text-sm' : ''
                        }`}>
                          Rs. {step.closingValue.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {step.isCurrentYear ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-cyan-600 text-white text-[9.5px] font-black uppercase tracking-wider inline-block shadow-xs">
                              CURRENT YEAR
                            </span>
                          ) : step.isPast ? (
                            <span className="text-[9.5px] text-slate-400 font-semibold">Past Year</span>
                          ) : (
                            <span className="text-[9.5px] text-blue-500 dark:text-blue-400 font-bold">Projected</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Modal Footer */}
            <div className={`flex items-center justify-between border-t pt-3 mt-3 shrink-0 ${
              isLight ? 'border-slate-200' : 'border-slate-800'
            }`}>
              <div className="text-[11px] text-slate-500 font-medium">
                Showing <strong>{selectedAssetForTimeline.yearlyTimeline?.length || 0} years</strong> forecast up to salvage value.
              </div>
              <button
                type="button"
                onClick={() => setShowTimelineModal(false)}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-800 dark:hover:bg-slate-700 font-bold cursor-pointer text-xs transition-colors shadow-sm"
              >
                Close Timeline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Fixed Asset */}
      {showAddModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddModal(false);
          }}
          className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-hidden"
        >
          <div className={`border rounded-2xl sm:rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col p-4 sm:p-6 shadow-2xl font-sans text-xs overflow-hidden ${
            isLight ? 'bg-white border-cyan-300 text-slate-900 shadow-slate-400' : 'bg-[#070c18] border-cyan-500/80 text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 mb-3 shrink-0 ${
              isLight ? 'border-cyan-200' : 'border-cyan-900/50'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-500 border border-cyan-500/40">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-black text-sm uppercase ${isLight ? 'text-cyan-950' : 'text-cyan-300'}`}>
                    {editingAsset ? `EDIT ASSET: ${editingAsset.name}` : 'REGISTER NEW STORE FIXED ASSET'}
                  </h3>
                  <p className="text-[10.5px] text-slate-500">
                    Chairs, Laptops, ACs, Printers, Display Racks, Solar, etc.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-base cursor-pointer text-slate-400 hover:text-slate-700 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitAssetForm} className="flex-1 overflow-y-auto space-y-3.5 pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1">Asset Name / Title *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Gree 1.5 Ton Inverter AC / Executive Counter Chair / HP Core i5 Laptop"
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-cyan-500' : 'bg-slate-950 border-slate-700 text-white focus:border-cyan-500'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    {categoriesList.filter((c) => c !== 'ALL').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1">Purchase Date *</label>
                  <input
                    type="date"
                    value={formData.purchaseDate}
                    onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">Purchase Cost (PKR) *</label>
                  <input
                    type="number"
                    value={formData.purchaseCost}
                    onChange={(e) => setFormData({ ...formData, purchaseCost: e.target.value })}
                    placeholder="100000"
                    className={`w-full px-3 py-2 rounded-xl border font-black text-cyan-600 dark:text-cyan-300 text-sm ${
                      isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                    }`}
                    required
                    min="1"
                    step="any"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Useful Lifespan (Years) *</label>
                  <input
                    type="number"
                    value={formData.usefulLifeYears}
                    onChange={(e) => setFormData({ ...formData, usefulLifeYears: e.target.value })}
                    placeholder="10"
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                    required
                    min="0.5"
                    step="any"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Annual Dep. (Optional)</label>
                  <input
                    type="number"
                    value={formData.annualDepreciation}
                    onChange={(e) => setFormData({ ...formData, annualDepreciation: e.target.value })}
                    placeholder="e.g. 10000 (Auto)"
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              {/* Live Calculation Preview Box */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-500/10 via-cyan-500/10 to-transparent border border-cyan-500/30 space-y-1.5 font-mono">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-600 dark:text-slate-300">💡 Computed Yearly Depreciation:</span>
                  <span className="text-rose-600 dark:text-rose-400 font-black">-Rs. {modalLiveCalc.annual.toLocaleString()} / year</span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-600 dark:text-slate-300">💡 Monthly Value Loss:</span>
                  <span className="text-rose-600 dark:text-rose-400 font-bold">-Rs. {modalLiveCalc.monthly.toLocaleString()} / month</span>
                </div>
                <div className="flex items-center justify-between text-[11.5px] font-black border-t border-cyan-500/30 pt-1">
                  <span className="text-cyan-800 dark:text-cyan-300">💎 Expected Worth Right Now ({modalLiveCalc.ageYears} yrs in use):</span>
                  <span className="text-cyan-600 dark:text-cyan-300 text-sm">Rs. {modalLiveCalc.expectedValue.toLocaleString()}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Physical Location</label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="e.g. Main Cash Counter / Hall / Office"
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Funding / Payment Source</label>
                  <select
                    value={formData.paymentMethod}
                    onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    <option value="Cash">💵 Shop Cash in Register</option>
                    <option value="BankTransfer">🏦 Shop Bank / IBFT</option>
                    <option value="OwnerPersonalFunds">👑 Owner's Personal Pocket (Capital Inflow)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Supplier / Purchased From</label>
                  <input
                    type="text"
                    value={formData.supplierOrVendor}
                    onChange={(e) => setFormData({ ...formData, supplierOrVendor: e.target.value })}
                    placeholder="e.g. Haji Electronics / Haier Store"
                    className={`w-full px-3 py-2 rounded-xl border ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Receipt / Invoice No.</label>
                  <input
                    type="text"
                    value={formData.invoiceReceiptNo}
                    onChange={(e) => setFormData({ ...formData, invoiceReceiptNo: e.target.value })}
                    placeholder="e.g. INV-992381"
                    className={`w-full px-3 py-2 rounded-xl border ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Notes / Warranty Details</label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="e.g. 5 Years Compressor Warranty, 1 Year Parts Warranty"
                  className={`w-full px-3 py-2 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div className={`flex items-center justify-end gap-3 border-t pt-3 mt-3 shrink-0 ${
                isLight ? 'border-slate-200' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className={`px-4 py-2 rounded-xl font-bold cursor-pointer border ${
                    isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs shadow-lg shadow-cyan-600/30 flex items-center gap-2 cursor-pointer border border-cyan-400/40 active:scale-98"
                >
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>{editingAsset ? 'SAVE CHANGES' : 'REGISTER ASSET'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
