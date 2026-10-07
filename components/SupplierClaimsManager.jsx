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


import React, { useState, useEffect } from 'react';
import {
  RotateCcw,
  Truck,
  Building2,
  Package,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  DollarSign,
  Plus,
  Trash2,
  Printer,
  Search,
  RefreshCw,
  FileText,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function SupplierClaimsManager({ themeMode = 'light', isLight: propIsLight }) {
  const [localThemeMode] = useState(() => {
    return safeStorage.getItem('pos_theme') || 'light';
  });
  const isLight = propIsLight !== undefined ? propIsLight : (themeMode === 'light' || localThemeMode === 'light');

  // Active Tab: 'claimsList' | 'createClaim' | 'eligibleItems'
  const [activeTab, setActiveTab] = useState('claimsList');
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Core Data States
  const [claims, setClaims] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [eligibleItems, setEligibleItems] = useState([]);
  const [allProducts, setAllProducts] = useState([]);

  // Search Filters
  const [claimSearch, setClaimSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Create Claim Form State
  const [selectedVendorId, setSelectedVendorId] = useState('');
  const [claimType, setClaimType] = useState('ExpiredReturn');
  const [claimNotes, setClaimNotes] = useState('');
  const [returnItems, setReturnItems] = useState([]);

  // Printable Debit Note Modal State
  const [selectedClaimForPrint, setSelectedClaimForPrint] = useState(null);

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3800);
  };

  const fetchClaimsData = async () => {
    setLoading(true);
    try {
      const [claimsRes, vendorsRes, eligibleRes, prodsRes] = await Promise.all([
        apiClient.get('/claims'),
        apiClient.get('/vendors'),
        apiClient.get('/claims/eligible-returns'),
        apiClient.get('/products'),
      ]);

      if (Array.isArray(claimsRes)) setClaims(claimsRes);
      if (Array.isArray(vendorsRes)) {
        setVendors(vendorsRes);
        if (vendorsRes.length > 0 && !selectedVendorId) {
          setSelectedVendorId(vendorsRes[0].id);
        }
      }
      if (Array.isArray(eligibleRes)) setEligibleItems(eligibleRes);
      if (Array.isArray(prodsRes)) setAllProducts(prodsRes);
    } catch (err) {
      console.warn('Error fetching claims data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClaimsData();
  }, []);

  // Global Keyboard Navigation & Hotkeys (F1, F2, F4, Alt+S, Esc)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Escape key: Close modal or cancel create mode
      if (e.key === 'Escape') {
        if (selectedClaimForPrint) {
          setSelectedClaimForPrint(null);
        } else if (activeTab === 'createClaim') {
          setActiveTab('claimsList');
        }
        return;
      }

      // F1: Claims List Tab
      if (e.key === 'F1') {
        e.preventDefault();
        setActiveTab('claimsList');
        return;
      }

      // F2: Create Return Debit Note Tab
      if (e.key === 'F2') {
        e.preventDefault();
        setActiveTab('createClaim');
        return;
      }

      // F4: Expired Return Stock Tab
      if (e.key === 'F4') {
        e.preventDefault();
        setActiveTab('eligibleItems');
        return;
      }

      // Alt + S or Ctrl + Enter: Submit Debit Note
      if ((e.altKey && e.key.toLowerCase() === 's') || (e.ctrlKey && e.key === 'Enter')) {
        e.preventDefault();
        if (activeTab === 'createClaim') {
          document.getElementById('submit-claim-btn')?.click();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, selectedClaimForPrint]);

  // Add Item row to Return Note form
  const handleAddReturnRow = (prod) => {
    if (!prod) return;
    const exists = returnItems.some((item) => item.productId === prod.id);
    if (exists) {
      showToast(`Item ${prod.name} is already in the return list.`);
      return;
    }

    const newItem = {
      productId: prod.id,
      name: prod.name,
      productCode: prod.productCode,
      batchNo: prod.batchNo || 'BATCH-01',
      expiryDate: prod.expiryDate ? prod.expiryDate.split('T')[0] : '',
      unitPrice: prod.tradePrice || prod.purchasePrice || 0,
      quantity: 1,
      availableStock: prod.stockQuantity || 0,
      reason: prod.isQuarantined ? 'Quarantined / Recalled' : 'Expired Stock Return',
    };

    setReturnItems((prev) => [...prev, newItem]);
  };

  const handleUpdateItemRow = (index, field, val) => {
    setReturnItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
  };

  const handleRemoveItemRow = (index) => {
    setReturnItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Submit Create Claim
  const handleSubmitClaim = async (e) => {
    e.preventDefault();
    if (!selectedVendorId) {
      showToast('Please select a Supplier / Vendor.');
      return;
    }
    if (returnItems.length === 0) {
      showToast('Please add at least one medicine item to return.');
      return;
    }

    try {
      const payload = {
        vendorId: selectedVendorId,
        claimType,
        notes: claimNotes || 'Supplier Return Debit Note',
        createdByName: 'Admin',
        items: returnItems,
      };

      const res = await apiClient.post('/claims', payload);
      if (res && res.claimNo) {
        showToast(`✅ Supplier Claim ${res.claimNo} created successfully!`);
        setReturnItems([]);
        setClaimNotes('');
        setActiveTab('claimsList');
        fetchClaimsData();
      }
    } catch (err) {
      console.error('Error creating claim:', err);
      showToast('Failed to create supplier return debit note.');
    }
  };

  // Update Claim Status
  const handleUpdateStatus = async (claimId, newStatus) => {
    try {
      const res = await apiClient.patch(`/claims/${claimId}/status`, { status: newStatus });
      if (res && res.status) {
        showToast(`Claim status updated to ${newStatus}.`);
        fetchClaimsData();
      }
    } catch (err) {
      console.error('Error updating status:', err);
      showToast('Failed to update claim status.');
    }
  };

  // Filtered Claims
  const filteredClaims = claims.filter((c) => {
    const q = claimSearch.toLowerCase();
    const matchesSearch = !claimSearch || c.claimNo.toLowerCase().includes(q) || (c.vendor && c.vendor.name.toLowerCase().includes(q));
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Calculate Metrics
  const totalPendingVal = claims.filter((c) => c.status === 'Pending').reduce((s, c) => s + (c.totalAmount || 0), 0);
  const totalAdjustedVal = claims.filter((c) => c.status === 'Adjusted' || c.status === 'Approved').reduce((s, c) => s + (c.totalAmount || 0), 0);

  if (loading) {
    return (
      <div className={`p-8 text-center font-mono flex items-center justify-center gap-3 ${isLight ? 'text-blue-800 bg-slate-50' : 'text-blue-300 bg-[#04060c]'}`}>
        <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
        <span>Loading Supplier Claims & Expired Returns Manager...</span>
      </div>
    );
  }

  return (
    <div className={`max-w-7xl mx-auto w-full flex-1 min-h-0 flex flex-col justify-between space-y-4 font-sans select-none overflow-hidden h-full transition-colors duration-300 ${
      isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#04060c] text-slate-100'
    }`}>
      {/* Notification Banner */}
      {notification && (
        <div className={`fixed top-12 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce border ${
          isLight ? 'bg-blue-600 text-white border-blue-400' : 'bg-blue-800 text-white border-blue-500'
        }`}>
          <RotateCcw className="w-4 h-4 text-amber-300" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className={`border rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 transition-colors ${
        isLight
          ? 'bg-white border-amber-300 text-slate-900 shadow-slate-200'
          : 'bg-gradient-to-r from-slate-900 via-amber-950/40 to-slate-900 border-amber-500/40 text-white shadow-xl'
      }`}>
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl border shadow-inner ${
            isLight ? 'bg-amber-50 border-amber-300' : 'bg-amber-950/80 border-amber-500/50'
          }`}>
            <RotateCcw className={`w-8 h-8 ${isLight ? 'text-amber-700' : 'text-amber-400'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border uppercase ${
                isLight ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }`}>
                PHASE 10: SUPPLIER CLAIMS & RETURNS
              </span>
              <span className={`text-xs font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>• Expired Return Debit Notes & Financial Recoveries</span>
            </div>
            <h1 className={`text-xl md:text-2xl font-black tracking-wide font-sans mt-0.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Supplier Claims & Expired Return Manager
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTab('createClaim')}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-extrabold text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 transition-all cursor-pointer border border-amber-400/40"
          >
            <Plus className="w-4 h-4" />
            <span>CREATE RETURN DEBIT NOTE</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-xs">
        <div className={`border rounded-2xl p-4 space-y-1 ${isLight ? 'bg-white border-amber-200' : 'bg-[#070c18] border-amber-900/80'}`}>
          <span className={`font-bold text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>TOTAL CLAIMS FILED</span>
          <div className={`text-2xl font-black ${isLight ? 'text-amber-800' : 'text-amber-300'}`}>{claims.length} Claims</div>
          <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Active Return Slips</div>
        </div>

        <div className={`border rounded-2xl p-4 space-y-1 ${isLight ? 'bg-white border-yellow-200' : 'bg-[#070c18] border-yellow-900/80'}`}>
          <span className={`font-bold text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>PENDING CLAIM VALUE</span>
          <div className="text-2xl font-black text-amber-500">Rs. {totalPendingVal.toLocaleString()}</div>
          <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Awaiting Vendor Approval</div>
        </div>

        <div className={`border rounded-2xl p-4 space-y-1 ${isLight ? 'bg-white border-emerald-200' : 'bg-[#070c18] border-emerald-900/80'}`}>
          <span className={`font-bold text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>ADJUSTED / RECOVERED</span>
          <div className={`text-2xl font-black ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>Rs. {totalAdjustedVal.toLocaleString()}</div>
          <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Credit Notes Issued</div>
        </div>

        <div className={`border rounded-2xl p-4 space-y-1 ${isLight ? 'bg-white border-rose-200' : 'bg-[#070c18] border-rose-900/80'}`}>
          <span className={`font-bold text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>ELIGIBLE RETURN ITEMS</span>
          <div className={`text-2xl font-black ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>{eligibleItems.length} Products</div>
          <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Expired or Quarantined</div>
        </div>
      </div>

      {/* Tabs Header */}
      <div className={`flex items-center justify-between border-b pb-2 ${isLight ? 'border-slate-300' : 'border-slate-800'}`}>
        <div className="flex items-center gap-2 font-mono text-xs overflow-x-auto">
          <button
            onClick={() => setActiveTab('claimsList')}
            className={`px-4 py-2 rounded-xl font-extrabold transition-all cursor-pointer border flex items-center gap-2 ${
              activeTab === 'claimsList'
                ? isLight ? 'bg-amber-600 text-white border-amber-700 shadow-md' : 'bg-amber-950 text-amber-300 border-amber-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>1. ALL SUPPLIER DEBIT NOTES & CLAIMS</span>
          </button>

          <button
            onClick={() => setActiveTab('createClaim')}
            className={`px-4 py-2 rounded-xl font-extrabold transition-all cursor-pointer border flex items-center gap-2 ${
              activeTab === 'createClaim'
                ? isLight ? 'bg-amber-600 text-white border-amber-700 shadow-md' : 'bg-amber-950 text-amber-300 border-amber-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>2. + CREATE RETURN DEBIT NOTE</span>
          </button>

          <button
            onClick={() => setActiveTab('eligibleItems')}
            className={`px-4 py-2 rounded-xl font-extrabold transition-all cursor-pointer border flex items-center gap-2 ${
              activeTab === 'eligibleItems'
                ? isLight ? 'bg-rose-600 text-white border-rose-700 shadow-md' : 'bg-rose-950 text-rose-300 border-rose-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>3. EXPIRED & QUARANTINED RETURN STOCK ({eligibleItems.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: CLAIMS LIST */}
      {activeTab === 'claimsList' && (
        <div className="space-y-4 font-mono text-xs flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Search & Filter Strip */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="w-full sm:w-80 relative">
              <Search className={`w-4 h-4 absolute left-3 top-2.5 ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
              <input
                type="text"
                value={claimSearch}
                onChange={(e) => setClaimSearch(e.target.value)}
                placeholder="Search claim # or vendor..."
                className={`w-full pl-9 pr-3 py-1.5 rounded-xl border focus:outline-none ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#040812] border-slate-700 text-white'
                }`}
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
              {['ALL', 'Pending', 'Approved', 'Adjusted', 'Rejected'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer border transition-all ${
                    statusFilter === st
                      ? 'bg-amber-600 text-white border-amber-500 shadow-xs'
                      : isLight ? 'bg-white text-slate-700 border-slate-300' : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Claims Table */}
          <div className={`border rounded-2xl overflow-hidden flex-1 min-h-0 flex flex-col shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase ${
                    isLight ? 'bg-amber-100/70 border-slate-300 text-amber-950' : 'bg-[#091122] border-slate-800 text-amber-300'
                  }`}>
                    <th className="py-3 px-3">CLAIM #</th>
                    <th className="py-3 px-3">SUPPLIER / DISTRIBUTOR</th>
                    <th className="py-3 px-3">CLAIM TYPE</th>
                    <th className="py-3 px-2 text-center">RETURN ITEMS</th>
                    <th className="py-3 px-2 text-right">TOTAL CLAIM AMOUNT</th>
                    <th className="py-3 px-3 text-center">CLAIM STATUS</th>
                    <th className="py-3 px-3">CLAIM DATE</th>
                    <th className="py-3 px-3 text-center">COMMANDS</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                  {filteredClaims.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-slate-500">
                        No supplier return claims matching your search criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredClaims.map((claim) => (
                      <tr key={claim.id} className={`transition-colors hover:${isLight ? 'bg-amber-50/40' : 'bg-slate-900/60'}`}>
                        <td className={`py-3 px-3 font-black ${isLight ? 'text-amber-900' : 'text-amber-300'}`}>
                          {claim.claimNo}
                        </td>

                        <td className="py-3 px-3">
                          <div className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>{claim.vendor ? claim.vendor.name : 'Supplier'}</div>
                          <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Vendor #{claim.vendor ? claim.vendor.vendorNo : 'N/A'}</div>
                        </td>

                        <td className="py-3 px-3 font-bold">{claim.claimType}</td>

                        <td className="py-3 px-2 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isLight ? 'bg-slate-100 text-slate-800' : 'bg-slate-900 text-slate-300 border border-slate-700'
                          }`}>
                            {claim.items ? claim.items.length : 0} items
                          </span>
                        </td>

                        <td className={`py-3 px-2 text-right font-black text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>
                          Rs. {Number(claim.totalAmount).toFixed(2)}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <select
                            value={claim.status}
                            onChange={(e) => handleUpdateStatus(claim.id, e.target.value)}
                            className={`px-2.5 py-1 rounded-lg font-extrabold text-[11px] border cursor-pointer ${
                              claim.status === 'Pending'
                                ? 'bg-amber-950 text-amber-300 border-amber-700'
                                : claim.status === 'Approved'
                                ? 'bg-blue-950 text-blue-300 border-blue-700'
                                : claim.status === 'Adjusted'
                                ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                                : 'bg-rose-950 text-rose-300 border-rose-700'
                            }`}
                          >
                            <option value="Pending">Pending Approval</option>
                            <option value="Approved">Approved by Supplier</option>
                            <option value="Adjusted">Adjusted in Payable Bill</option>
                            <option value="Refunded">Refunded Cash</option>
                            <option value="Rejected">Rejected</option>
                          </select>
                        </td>

                        <td className={`py-3 px-3 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          {new Date(claim.createdAt).toLocaleDateString()}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => setSelectedClaimForPrint(claim)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border flex items-center gap-1 mx-auto ${
                              isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-slate-700'
                            }`}
                          >
                            <Printer className="w-3 h-3" />
                            <span>Print Slip</span>
                          </button>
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

      {/* TAB 2: CREATE RETURN DEBIT NOTE */}
      {activeTab === 'createClaim' && (
        <form onSubmit={handleSubmitClaim} className="space-y-4 font-mono text-xs flex-1 min-h-0 flex flex-col overflow-y-auto">
          <div className={`p-5 rounded-2xl border space-y-4 ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800'
          }`}>
            <h3 className={`font-black text-sm uppercase ${isLight ? 'text-amber-950' : 'text-amber-300'}`}>
              DEBIT NOTE HEADER DETAILS
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Select Supplier / Vendor *</label>
                <select
                  value={selectedVendorId}
                  onChange={(e) => setSelectedVendorId(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                  required
                >
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      Vendor #{v.vendorNo} - {v.name} ({v.area})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Return Reason / Claim Type *</label>
                <select
                  value={claimType}
                  onChange={(e) => setClaimType(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  <option value="ExpiredReturn">Expired Stock Return to Distributor</option>
                  <option value="DamagedGoods">Damaged in Transit / Storage</option>
                  <option value="Shortage">Bonus / Quantity Shortage Claim</option>
                  <option value="Recall">Manufacturer Quality Recall</option>
                </select>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Claim Notes / Reference</label>
                <input
                  type="text"
                  value={claimNotes}
                  onChange={(e) => setClaimNotes(e.target.value)}
                  placeholder="e.g. Return of 3 boxes expired Paracetamol batch #901"
                  className={`w-full px-3 py-2 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>
            </div>

            {/* Quick Product Selection */}
            <div>
              <label className={`block font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Quick Add Product to Return:</label>
              <select
                onChange={(e) => {
                  const prodId = e.target.value;
                  const prod = allProducts.find((p) => p.id === prodId);
                  if (prod) handleAddReturnRow(prod);
                }}
                defaultValue=""
                className={`w-full px-3 py-2 rounded-xl border font-bold ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                }`}
              >
                <option value="" disabled>-- Select Medicine Product to Add to Claim --</option>
                {allProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stock: {p.stockQuantity} {p.unit}) - STP: Rs. {p.tradePrice}
                  </option>
                ))}
              </select>
            </div>

            {/* Items Return Table */}
            <div className={`border rounded-xl overflow-hidden ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#040812] border-slate-800'
            }`}>
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase ${
                    isLight ? 'bg-amber-100/80 text-amber-950 border-slate-300' : 'bg-[#091122] text-amber-300 border-slate-800'
                  }`}>
                    <th className="py-2.5 px-3">MEDICINE ITEM</th>
                    <th className="py-2.5 px-3">BATCH #</th>
                    <th className="py-2.5 px-3">EXPIRY DATE</th>
                    <th className="py-2.5 px-2 text-right">STP RATE</th>
                    <th className="py-2.5 px-2 text-center">QTY TO RETURN</th>
                    <th className="py-2.5 px-2 text-right">CLAIM AMOUNT</th>
                    <th className="py-2.5 px-3 text-center">REMOVE</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                  {returnItems.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-500">
                        No items added to this return note yet. Select a product above or pick from eligible items tab.
                      </td>
                    </tr>
                  ) : (
                    returnItems.map((item, idx) => {
                      const lineAmount = (item.unitPrice || 0) * (item.quantity || 1);
                      return (
                        <tr key={item.productId + idx}>
                          <td className="py-2.5 px-3 font-bold">{item.name}</td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={item.batchNo}
                              onChange={(e) => handleUpdateItemRow(idx, 'batchNo', e.target.value)}
                              className={`w-28 px-2 py-1 rounded border font-mono ${
                                isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700 text-white'
                              }`}
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="date"
                              value={item.expiryDate}
                              onChange={(e) => handleUpdateItemRow(idx, 'expiryDate', e.target.value)}
                              className={`px-2 py-1 rounded border font-mono ${
                                isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700 text-white'
                              }`}
                            />
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <input
                              type="number"
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(e) => handleUpdateItemRow(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                              className={`w-24 px-2 py-1 rounded border text-right font-bold ${
                                isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700 text-white'
                              }`}
                            />
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <input
                              type="number"
                              min="1"
                              max={item.availableStock || 9999}
                              value={item.quantity}
                              onChange={(e) => handleUpdateItemRow(idx, 'quantity', parseInt(e.target.value, 10) || 1)}
                              className={`w-16 px-2 py-1 rounded border text-center font-black ${
                                isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700 text-white'
                              }`}
                            />
                          </td>
                          <td className="py-2.5 px-2 text-right font-black text-amber-500">
                            Rs. {lineAmount.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItemRow(idx)}
                              className="text-rose-500 hover:text-rose-700 cursor-pointer p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="text-sm font-black">
                Total Return Claim: <span className="text-amber-500 font-extrabold text-lg">
                  Rs. {returnItems.reduce((s, i) => s + (i.unitPrice || 0) * (i.quantity || 1), 0).toFixed(2)}
                </span>
              </div>
              <button
                id="submit-claim-btn"
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs shadow-lg cursor-pointer flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>POST SUPPLIER RETURN DEBIT NOTE (Alt+S)</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: EXPIRED & QUARANTINED RETURN ELIGIBILITY */}
      {activeTab === 'eligibleItems' && (
        <div className="space-y-4 font-mono text-xs flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className={`border rounded-2xl overflow-hidden flex-1 min-h-0 flex flex-col shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase ${
                    isLight ? 'bg-rose-100/80 border-slate-300 text-rose-950' : 'bg-[#091122] border-slate-800 text-rose-300'
                  }`}>
                    <th className="py-3 px-3">PRODUCT CODE</th>
                    <th className="py-3 px-3">MEDICINE BRAND NAME</th>
                    <th className="py-3 px-3">SUPPLIER / VENDOR</th>
                    <th className="py-3 px-3">BATCH #</th>
                    <th className="py-3 px-3">EXPIRY DATE</th>
                    <th className="py-3 px-2 text-center">STOCK QTY</th>
                    <th className="py-3 px-2 text-right">STP PRICE</th>
                    <th className="py-3 px-3 text-center">ACTION</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800'}`}>
                  {eligibleItems.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-slate-500">
                        No expired or quarantined medicines currently pending supplier return.
                      </td>
                    </tr>
                  ) : (
                    eligibleItems.map((prod) => (
                      <tr key={prod.id} className={`transition-colors hover:${isLight ? 'bg-rose-50/40' : 'bg-slate-900/60'}`}>
                        <td className={`py-3 px-3 font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>#{prod.productCode}</td>
                        <td className="py-3 px-3">
                          <div className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>{prod.name}</div>
                          <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{prod.genericName}</div>
                        </td>
                        <td className={`py-3 px-3 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{prod.vendor ? prod.vendor.name : 'Supplier'}</td>
                        <td className="py-3 px-3 font-bold">{prod.batchNo || 'N/A'}</td>
                        <td className="py-3 px-3 text-rose-500 font-extrabold">{prod.expiryDate ? new Date(prod.expiryDate).toLocaleDateString() : 'N/A'}</td>
                        <td className="py-3 px-2 text-center font-bold">{prod.stockQuantity} {prod.unit}</td>
                        <td className="py-3 px-2 text-right font-bold">Rs. {Number(prod.tradePrice || 0).toFixed(2)}</td>
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => {
                              handleAddReturnRow(prod);
                              setActiveTab('createClaim');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] cursor-pointer shadow-xs"
                          >
                            + Add to Claim Note
                          </button>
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

      {/* Printable Supplier Claim Debit Note Slip Modal */}
      {selectedClaimForPrint && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl font-mono text-xs ${
            isLight ? 'bg-white border-amber-300 text-slate-900' : 'bg-[#070c18] border-amber-500/80 text-white'
          }`}>
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-base font-black uppercase text-amber-500">SUPPLIER RETURN DEBIT NOTE</h2>
                <div className="text-[11px] font-bold">Claim #{selectedClaimForPrint.claimNo}</div>
              </div>
              <button onClick={() => setSelectedClaimForPrint(null)} className="font-bold text-xl cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-[11px] border-b pb-3">
              <div>
                <div><strong>Vendor:</strong> {selectedClaimForPrint.vendor ? selectedClaimForPrint.vendor.name : 'Supplier'}</div>
                <div><strong>Area:</strong> {selectedClaimForPrint.vendor ? selectedClaimForPrint.vendor.area : 'Main Market'}</div>
              </div>
              <div className="text-right">
                <div><strong>Claim Date:</strong> {new Date(selectedClaimForPrint.createdAt).toLocaleDateString()}</div>
                <div><strong>Status:</strong> <span className="text-amber-500 font-bold">{selectedClaimForPrint.status}</span></div>
              </div>
            </div>

            <div className="border rounded-xl overflow-hidden">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b bg-amber-950/40 text-amber-300 font-bold">
                    <th className="p-2">Item</th>
                    <th className="p-2">Batch</th>
                    <th className="p-2 text-center">Qty</th>
                    <th className="p-2 text-right">STP</th>
                    <th className="p-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {selectedClaimForPrint.items && selectedClaimForPrint.items.map((i) => (
                    <tr key={i.id}>
                      <td className="p-2">{i.product ? i.product.name : 'Medicine'}</td>
                      <td className="p-2">{i.batchNo || 'N/A'}</td>
                      <td className="p-2 text-center">{i.quantity}</td>
                      <td className="p-2 text-right">Rs. {Number(i.unitPrice).toFixed(2)}</td>
                      <td className="p-2 text-right font-bold">Rs. {Number(i.netAmount).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center pt-2">
              <div className="font-black text-sm">
                Total Debit Value: Rs. {Number(selectedClaimForPrint.totalAmount).toFixed(2)}
              </div>
              <div className="flex gap-2">
                <button onClick={() => setSelectedClaimForPrint(null)} className="px-4 py-2 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">Close</button>
                <button onClick={() => window.print()} className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black cursor-pointer">🖨️ Print Slip</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* KEYBOARD SHORTCUTS HINT BAR */}
      <div className={`p-2.5 rounded-xl border text-[11px] font-mono flex flex-wrap items-center justify-between gap-2 shrink-0 ${
        isLight ? 'bg-slate-900 text-white border-slate-700' : 'bg-[#091122] text-amber-300 border-amber-500/30'
      }`}>
        <div className="flex items-center gap-3 flex-wrap font-bold">
          <span className="text-amber-400">⌨️ KEYBOARD SHORTCUTS:</span>
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200">[F1] All Claims List</span>
          <span className="px-2 py-0.5 rounded bg-amber-900 border border-amber-600 text-white">[F2] New Return Note</span>
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200">[F4] Expired Return Stock</span>
          <span className="px-2 py-0.5 rounded bg-emerald-900 border border-emerald-600 text-white">[Alt + S] Post Debit Note</span>
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200">[Esc] Cancel / Close</span>
        </div>
        <div className="text-[10px] text-slate-400 font-sans">
          ⚡ Real-time PostgreSQL Stock Deduction & Vendor Ledger Credit
        </div>
      </div>
    </div>
  );
}
